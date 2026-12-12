-- Visitantes por persona, no por id de navegador. Un navegador con Global Privacy Control (Brave lo manda siempre)
-- guarda el id solo en la pestaña, así que cada pestaña nueva es un id nuevo; y una misma cuenta entra desde varios
-- navegadores. La lista agrupa por cuenta (user_id) y, sin cuenta, por id; la fila sube con su última visita. La ficha
-- de un visitante con cuenta junta las vistas y eventos de todos sus ids. Las visitas sueltas traen la cuenta del
-- visitante aunque la página se viera antes de entrar.

create or replace function public.admin_visitors(p_days integer, site_ text, p_q text, p_sort text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with j as (
    select p.*, v.user_id vuser, coalesce(v.user_id::text, v.id::text) who
    from public.page_views p join public.visitors v on v.id = p.visitor_id
    where p.at >= now() - make_interval(days => p_days) and not p.bot and (site_ is null or p.site = site_)
  ), agg as (
    select who, max(vuser::text)::uuid user_id, count(*) pv, count(distinct session_id) sessions, coalesce(sum(duration_ms), 0)::bigint time_ms,
      max(at) last_at, min(at) first_at, array_agg(distinct site) sites, count(distinct visitor_id) ids,
      count(distinct coalesce(browser, '?') || coalesce(os, '?')) devices, (array_agg(visitor_id order by at desc))[1] id
    from j group by who
  ), lastpv as (
    select distinct on (who) who, country, region, city, device, browser, os, network, network_kind, lang, path last_path, site last_site
    from j order by who, at desc
  ), hist as (
    -- Desde siempre (no solo el periodo): cuándo llegó por primera vez, por dónde y cuántas visitas suma.
    select coalesce(v.user_id::text, v.id::text) who, min(v.first_seen) first_seen, sum(v.visits) visits,
      (array_agg(v.first_source order by v.first_seen))[1] first_source, (array_agg(v.first_referrer order by v.first_seen))[1] first_referrer,
      (array_agg(v.first_path order by v.first_seen))[1] first_path
    from public.visitors v where coalesce(v.user_id::text, v.id::text) in (select who from agg) group by 1
  ), base as (
    select a.id, a.user_id, a.who, h.first_seen, h.visits, u.email::text email, pr.name, h.first_source, h.first_referrer, h.first_path,
      a.pv, a.sessions, a.time_ms, a.last_at, a.first_at, a.sites, a.ids, a.devices,
      l.country, l.region, l.city, l.device, l.browser, l.os, l.network, l.network_kind, l.lang, l.last_path, l.last_site,
      a.last_at > now() - interval '5 minutes' live
    from agg a join lastpv l on l.who = a.who join hist h on h.who = a.who
    left join auth.users u on u.id = a.user_id left join public.profiles pr on pr.id = a.user_id
    where p_q is null or p_q = '' or u.email ilike '%' || p_q || '%' or pr.name ilike '%' || p_q || '%' or l.city ilike '%' || p_q || '%'
      or l.network ilike '%' || p_q || '%' or a.who = p_q or a.id::text = p_q or l.country = upper(p_q)
  ), page as (
    select b.*, row_number() over (order by
      case when p_sort = 'pv' then b.pv end desc nulls last,
      case when p_sort = 'time' then b.time_ms end desc nulls last,
      case when p_sort = 'first' then b.first_seen end desc nulls last,
      b.last_at desc, b.who) rn
    from base b
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'live', (select count(*) from base where live),
    'known', (select count(*) from base where user_id is not null),
    'rows', (select coalesce(jsonb_agg(to_jsonb(x) - 'rn' order by x.rn), '[]'::jsonb) from (select * from page where rn > p_offset and rn <= p_offset + p_limit) x)
  )
$$;

create or replace function public.admin_visitor(vid uuid, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select v.user_id from public.visitors v where v.id = vid),
  ids as (select v.id from public.visitors v where v.id = vid or (v.user_id is not null and v.user_id = (select user_id from me))),
  views as (select * from public.page_views p where p.visitor_id in (select id from ids) and not p.bot),
  tl as (
    select p.at, 'view' kind, p.site, p.path, null::text name, '{}'::jsonb props, p.session_id, p.duration_ms, p.scroll, p.referrer from views p
    union all
    select e.at, 'event', e.site, e.path, e.name, e.props, e.session_id, null::integer, null::integer, null::text
    from public.events e where e.visitor_id in (select id from ids) and e.name <> 'usage'
  ),
  mine as (select distinct ip_prefix, date_trunc('day', at) d from views where ip_prefix is not null and coalesce(network_kind, '') not in ('edu', 'mobile', 'hosting'))
  select jsonb_build_object(
    'visitor', (select (to_jsonb(v) - 'fp') || jsonb_build_object('email', u.email, 'name', pr.name,
        'first_seen', (select min(x.first_seen) from public.visitors x where x.id in (select id from ids)),
        'visits', (select sum(x.visits) from public.visitors x where x.id in (select id from ids)),
        'ids', (select count(*) from ids))
      from public.visitors v left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id where v.id = vid),
    'last', (select jsonb_build_object('at', p.at, 'country', p.country, 'region', p.region, 'city', p.city, 'lat', p.lat, 'lon', p.lon, 'timezone', p.timezone,
      'ip_prefix', p.ip_prefix, 'network', p.network, 'network_kind', p.network_kind, 'device', p.device, 'browser', p.browser, 'os', p.os, 'screen', p.screen,
      'lang', p.lang, 'browser_lang', p.browser_lang) from views p order by p.at desc limit 1),
    'stats', jsonb_build_object(
      'pv', (select count(*) from views),
      'sessions', (select count(distinct session_id) from views),
      'time_ms', (select coalesce(sum(duration_ms), 0)::bigint from views),
      'scroll', (select coalesce(avg(scroll) filter (where scroll is not null and site = 'web'), 0)::int from views),
      'events', (select count(*) from tl where kind = 'event')),
    'devices', (select coalesce(jsonb_agg(x order by x.last_at desc), '[]'::jsonb) from (select browser, os, device, count(*) n, max(at) last_at from views group by 1, 2, 3) x),
    'days', (select coalesce(jsonb_agg(x order by x.d), '[]'::jsonb) from (select to_char(date_trunc('day', at), 'YYYY-MM-DD') d, count(*) n from views group by 1) x),
    'paths', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select site, path, count(*) n, coalesce(sum(duration_ms), 0)::bigint ms from views group by 1, 2 order by 3 desc limit 8) x),
    'related', (select coalesce(jsonb_agg(x order by x.last_at desc), '[]'::jsonb) from (
      select (array_agg(v.id order by p.at desc))[1] id, v.user_id, u.email::text email, pr.name, max(p.at) last_at,
        string_agg(distinct p.browser, ', ') browsers, string_agg(distinct p.os, ', ') os
      from public.page_views p join mine m on m.ip_prefix = p.ip_prefix and m.d = date_trunc('day', p.at)
      join public.visitors v on v.id = p.visitor_id left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id
      where p.visitor_id not in (select id from ids) and not p.bot
        and (v.user_id is null or v.user_id is distinct from (select user_id from me))
      group by coalesce(v.user_id::text, v.id::text), v.user_id, u.email, pr.name limit 8) x),
    'total', (select count(*) from tl),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (select * from tl order by at desc limit p_limit offset p_offset) x)
  )
$$;

create or replace function public.admin_visits(p_days integer, site_ text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with p as (select * from public.page_views where at >= now() - make_interval(days => p_days) and not bot and (site_ is null or site = site_))
  select jsonb_build_object(
    'total', (select count(*) from p),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select p.at, p.site, p.path, p.lang, p.country, p.city, p.ip_prefix, p.network, p.network_kind, p.device, p.browser, p.os, p.referrer,
        p.duration_ms, p.is_new, p.visitor_id, coalesce(p.user_id, v.user_id) user_id, u.email::text email, pr.name
      from p join public.visitors v on v.id = p.visitor_id left join auth.users u on u.id = coalesce(p.user_id, v.user_id)
      left join public.profiles pr on pr.id = coalesce(p.user_id, v.user_id) order by p.at desc limit p_limit offset p_offset) x)
  )
$$;
