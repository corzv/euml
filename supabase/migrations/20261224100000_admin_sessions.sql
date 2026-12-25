-- Visitantes en el panel de admin: cada visita con su recorrido y lo que hizo la persona.
--
-- Una visita junta las páginas de una persona (del sitio y del editor) con menos de 30 minutos entre una y otra.
--   admin_sessions       por visita: recorrido, si creó su cuenta, dibujó, exportó o le salió un error
--   admin_views          cada página vista
--   admin_visitor_list   por persona, con su plan y los días en que vino
--   admin_faces          quién vino hoy y ayer, en la hora de su última página

create function private.panel_views(p_days integer, p_q text, p_bots boolean)
returns table (who text, visitor_id uuid, user_id uuid, email text, name text, at timestamptz, site text, path text, duration_ms integer, country text, city text,
  network text, network_kind text, device text, browser text, os text, source text, bot boolean, is_new boolean, n integer, visit bigint)
language sql stable security definer set search_path = '' as $$
  with j as (
    select coalesce(v.user_id::text, v.id::text) who, p.visitor_id, v.user_id, u.email::text email, pr.name, p.at, p.site, p.path, p.duration_ms, p.country, p.city,
      p.network, p.network_kind, p.device, p.browser, p.os, coalesce(nullif(v.first_source, ''), nullif(v.first_referrer, '')) source, p.bot, p.is_new
    from public.page_views p join public.visitors v on v.id = p.visitor_id
    left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id
    where p.at >= now() - make_interval(days => p_days) and (p_bots or not p.bot)
      and (p_q is null or p_q = '' or u.email ilike '%' || p_q || '%' or pr.name ilike '%' || p_q || '%' or p.city ilike '%' || p_q || '%' or p.network ilike '%' || p_q || '%'
        or v.first_source ilike '%' || p_q || '%' or v.first_referrer ilike '%' || p_q || '%' or p.country = upper(p_q))
  ), g as (
    select j.*, case when j.at - lag(j.at) over (partition by j.who order by j.at) < interval '30 minutes' then 0 else 1 end cut from j
  )
  select g.who, g.visitor_id, g.user_id, g.email, g.name, g.at, g.site, g.path, g.duration_ms, g.country, g.city, g.network, g.network_kind, g.device, g.browser, g.os,
    g.source, g.bot, g.is_new, g.cut, sum(g.cut) over (partition by g.who order by g.at) from g
$$;

create function public.admin_sessions(p_days integer, p_tz text, site_ text, p_q text, p_bots boolean, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as materialized (
    select who, visit, max(at) at, min(at) from_, (array_agg(visitor_id order by at desc))[1] visitor_id, max(user_id::text)::uuid user_id, max(email) email, max(name) name,
      bool_or(is_new) first, bool_and(bot) bot, count(*) views, array_agg(path order by at) filter (where site = 'web') paths, bool_or(site = 'app') app,
      coalesce(sum(duration_ms), 0)::bigint ms, (array_agg(country order by at desc))[1] country, (array_agg(city order by at desc))[1] city,
      (array_agg(network order by at desc))[1] network, (array_agg(network_kind order by at desc))[1] network_kind, (array_agg(device order by at desc))[1] device,
      (array_agg(browser order by at desc))[1] browser, (array_agg(os order by at desc))[1] os, max(source) source
    from private.panel_views(p_days, p_q, p_bots) group by who, visit having site_ is null or bool_or(site = site_)
  ), pg as (
    select s.*, to_char(s.at at time zone p_tz, 'YYYY-MM-DD') d, s.at > now() - interval '5 minutes' live from s order by s.at desc limit p_limit offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from s), 'people', (select count(distinct who) from s),
    'suspicious', (select count(distinct p.visitor_id) from public.page_views p where p.bot and p.at >= now() - make_interval(days => p_days)),
    'days', (select coalesce(jsonb_object_agg(d, n), '{}'::jsonb) from (select to_char(at at time zone p_tz, 'YYYY-MM-DD') d, count(*) n from s group by 1) x where d in (select d from pg)),
    'rows', (select coalesce(jsonb_agg(to_jsonb(pg) || jsonb_build_object(
      'signup', exists (select 1 from auth.users u where u.id = pg.user_id and u.created_at between pg.from_ - interval '5 minutes' and pg.at + interval '30 minutes'),
      'diagrams', (select count(*) from public.diagrams d where d.created_by = pg.user_id and d.created_at between pg.from_ and pg.at + interval '30 minutes'),
      'exports', (select count(*) from public.events e where e.visitor_id = pg.visitor_id and e.name = 'export' and e.at between pg.from_ and pg.at + interval '30 minutes'),
      'errors', (select count(*) from public.api_requests r where r.user_id = pg.user_id and r.status >= 500 and r.at between pg.from_ and pg.at + interval '30 minutes')
    ) order by pg.at desc), '[]'::jsonb) from pg)
  )
$$;

create function public.admin_views(p_days integer, p_tz text, site_ text, p_q text, p_bots boolean, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with s as materialized (select * from private.panel_views(p_days, p_q, p_bots) where site_ is null or site = site_),
  pg as (select s.*, to_char(s.at at time zone p_tz, 'YYYY-MM-DD') d, s.at > now() - interval '5 minutes' live from s order by s.at desc limit p_limit offset p_offset)
  select jsonb_build_object(
    'total', (select count(*) from s), 'people', (select count(distinct who) from s),
    'suspicious', (select count(distinct p.visitor_id) from public.page_views p where p.bot and p.at >= now() - make_interval(days => p_days)),
    'days', (select coalesce(jsonb_object_agg(d, n), '{}'::jsonb) from (select to_char(at at time zone p_tz, 'YYYY-MM-DD') d, count(*) n from s group by 1) x where d in (select d from pg)),
    'rows', (select coalesce(jsonb_agg(to_jsonb(pg) order by pg.at desc), '[]'::jsonb) from pg))
$$;

create function public.admin_visitor_list(p_days integer, p_tz text, site_ text, p_q text, p_sort text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with a as materialized (select public.admin_visitors(p_days, site_, p_q, p_sort, p_limit, p_offset) j)
  select a.j || jsonb_build_object('people', a.j -> 'total', 'rows', (select coalesce(jsonb_agg(r.v || jsonb_build_object(
      'plans', case when r.v ->> 'user_id' is null then '[]'::jsonb else private.user_plans((r.v ->> 'user_id')::uuid) end,
      'days', (select coalesce(jsonb_agg(distinct to_char(p.at at time zone p_tz, 'YYYY-MM-DD')), '[]'::jsonb) from public.page_views p join public.visitors v on v.id = p.visitor_id
        where (v.id::text = r.v ->> 'who' or v.user_id::text = r.v ->> 'who') and p.at >= now() - make_interval(days => p_days) and not p.bot)
    ) order by r.n), '[]'::jsonb) from jsonb_array_elements(a.j -> 'rows') with ordinality r(v, n))) from a
$$;

create function public.admin_faces(p_tz text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.at), '[]'::jsonb) from (
    select coalesce(v.user_id::text, v.id::text) who, (array_agg(v.id order by p.at desc))[1] visitor_id, v.user_id, u.email::text email, pr.name, max(p.at) at,
      to_char(max(p.at) at time zone p_tz, 'YYYY-MM-DD') d, extract(hour from max(p.at) at time zone p_tz)::int h, max(p.at) > now() - interval '5 minutes' live
    from public.page_views p join public.visitors v on v.id = p.visitor_id
    left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id
    where not p.bot and p.at >= (date_trunc('day', now() at time zone p_tz) - interval '1 day') at time zone p_tz
    group by coalesce(v.user_id::text, v.id::text), v.user_id, u.email, pr.name, (p.at at time zone p_tz)::date
  ) x
$$;

revoke execute on function private.panel_views(integer, text, boolean) from public, anon, authenticated;
revoke execute on function public.admin_sessions(integer, text, text, text, boolean, integer, integer), public.admin_views(integer, text, text, text, boolean, integer, integer),
  public.admin_visitor_list(integer, text, text, text, text, integer, integer), public.admin_faces(text) from public, anon, authenticated;
grant execute on function public.admin_sessions(integer, text, text, text, boolean, integer, integer), public.admin_views(integer, text, text, text, boolean, integer, integer),
  public.admin_visitor_list(integer, text, text, text, text, integer, integer), public.admin_faces(text) to service_role;
