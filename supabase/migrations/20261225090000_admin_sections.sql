-- Lecturas de las secciones nuevas del panel: Hoy, Tráfico, Producto, Ingresos, Correos y Salud.
--
--   admin_crowd     las personas y sus páginas del periodo y del anterior: el panel filtra sobre esto sin volver a pedir

--   admin_revenue   planes vigentes y señales de interés por cuenta (los cobros se leen de Stripe)
-- Solo se agregan tablas y funciones; las anteriores siguen sirviendo al panel publicado.

-- Cada versión publicada, anotada por la propia API la primera vez que arranca con ella.
create table public.releases (
  sha text primary key check (char_length(sha) between 7 and 64),
  message text check (char_length(message) <= 300),
  at timestamptz not null default now()
);
create index releases_at on public.releases (at desc);

-- El contenido de los correos que manda la plataforma. Los que llevan un código o un enlace de acceso no se guardan.
create table public.email_bodies (
  id text primary key references public.email_log (id) on delete cascade,
  html text not null,
  text text
);

alter table public.releases enable row level security;
alter table public.email_bodies enable row level security;
revoke all on public.releases, public.email_bodies from anon, authenticated;
grant select, insert, update, delete on public.releases, public.email_bodies to service_role;

-- ---------------------------------------------------------------- personas y visitas del periodo

-- visits: [persona, segundos, 0 sitio o 1 editor, ruta, ms]. Tope de 20 000 páginas, las más recientes.
create function public.admin_crowd(p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with pv as materialized (
    select coalesce(v.user_id::text, v.id::text) who, p.* from public.page_views p join public.visitors v on v.id = p.visitor_id
    where p.at >= now() - make_interval(days => p_days * 2) order by p.at desc limit 20000
  ), lastpv as (
    select distinct on (who) who, visitor_id, country, city, lat, lon, network, network_kind, device, browser, os, screen, browser_lang from pv order by who, at desc
  ), sus as (
    select who, bool_and(bot) sus from pv group by who
  ), hist as (
    select coalesce(v.user_id::text, v.id::text) who, min(v.first_seen) first_at, (array_agg(v.id order by v.last_seen desc))[1] visitor_id,
      (array_agg(v.first_source order by v.first_seen))[1] source, (array_agg(v.first_referrer order by v.first_seen))[1] referrer
    from public.visitors v where coalesce(v.user_id::text, v.id::text) in (select who from pv union select id::text from auth.users) group by 1
  ), who_ as (
    select who from sus union select id::text from auth.users
  ), base as (
    select w.who, u.id user_id, coalesce(l.visitor_id, h.visitor_id) visitor_id, u.email::text email, pr.name, u.created_at, h.first_at,
      coalesce(s.sus, false) and u.id is null sus, l.country, l.city, l.lat, l.lon, l.network, l.network_kind, l.device, l.browser, l.os, l.screen,
      split_part(l.browser_lang, '-', 1) lang, coalesce(nullif(h.source, ''), nullif(h.referrer, '')) source,
      case when u.id is null then '[]'::jsonb else private.user_plans(u.id) end plans,
      case when u.id is null then '[]'::jsonb else (select coalesce(jsonb_agg(extract(epoch from d.created_at)::bigint order by d.created_at), '[]'::jsonb)
        from public.diagrams d where d.created_by = u.id) end diagrams,
      u.id is not null and u.email_confirmed_at is null unconfirmed,
      case when u.id is null then false else coalesce((select m.status in ('bounced', 'complained', 'failed') from public.email_log m
        where m.user_id = u.id or lower(m.to_email) = lower(u.email::text) order by m.at desc limit 1), false) end bad_mail
    from who_ w left join sus s on s.who = w.who left join lastpv l on l.who = w.who left join hist h on h.who = w.who
    left join auth.users u on u.id::text = w.who left join public.profiles pr on pr.id = u.id
  ), num as materialized (select base.*, (row_number() over (order by who) - 1)::int i from base)
  select jsonb_build_object(
    'people', (select coalesce(jsonb_agg(to_jsonb(num) - 'i' order by i), '[]'::jsonb) from num),
    'visits', (select coalesce(jsonb_agg(jsonb_build_array(n.i, extract(epoch from pv.at)::bigint, case when pv.site = 'app' then 1 else 0 end, pv.path, coalesce(pv.duration_ms, 0)) order by pv.at desc), '[]'::jsonb)
      from pv join num n on n.who = pv.who),
    'capped', (select count(*) >= 20000 from pv),
    'releases', (select coalesce(jsonb_agg(r order by r.at desc), '[]'::jsonb) from (select sha, message, at from public.releases where at >= now() - make_interval(days => p_days) order by at desc limit 30) r)
  )
$$;

-- ---------------------------------------------------------------- ingresos

create function public.admin_revenue() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.created_at), '[]'::jsonb) from (
    select u.id user_id, u.email::text email, p.name, u.created_at, private.user_plans(u.id) plans,
      (select coalesce(jsonb_agg(w.stripe_customer_id), '[]'::jsonb) from public.workspaces w where w.owner_id = u.id and w.stripe_customer_id is not null) customers,
      (select min(v.first_seen) from public.visitors v where v.user_id = u.id) first_at,
      (select min(pv.at) from public.page_views pv join public.visitors v on v.id = pv.visitor_id where v.user_id = u.id and pv.site = 'web' and pv.path ~ '/pricing/?$') pricing_at,
      (select count(distinct pv.at::date) from public.page_views pv join public.visitors v on v.id = pv.visitor_id where v.user_id = u.id) days,
      (select count(*) from public.diagrams d where d.created_by = u.id and d.deleted_at is null and coalesce((d.stats ->> 'nodes')::int, 0) > 0) diagrams,
      exists (select 1 from public.api_requests r where r.user_id = u.id and r.route = '/api/mcp') claude,
      exists (select 1 from public.events e where e.user_id = u.id and e.name = 'export') exported
    from auth.users u left join public.profiles p on p.id = u.id
    order by u.created_at desc limit 500
  ) x
$$;

revoke execute on function public.admin_crowd(integer), public.admin_revenue() from public, anon, authenticated;
grant execute on function public.admin_crowd(integer), public.admin_revenue() to service_role;
