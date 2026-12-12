-- Ficha de un visitante: además, otros visitantes de la misma red (prefijo de IP) el mismo día. Sirve para ver que un
-- visitante anónimo puede ser la misma persona que una cuenta (otro navegador en la misma casa u oficina) sin unirlos
-- a ciegas: en redes escolares o de datos móviles muchas personas comparten IP, así que solo se muestran como pista.
create or replace function public.admin_visitor(vid uuid, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with views as (select * from public.page_views p where p.visitor_id = vid and not p.bot),
  tl as (
    select p.at, 'view' kind, p.site, p.path, null::text name, '{}'::jsonb props, p.session_id, p.duration_ms, p.scroll, p.referrer from views p
    union all
    select e.at, 'event', e.site, e.path, e.name, e.props, e.session_id, null::integer, null::integer, null::text
    from public.events e where e.visitor_id = vid and e.name <> 'usage'
  ),
  mine as (select distinct ip_prefix, date_trunc('day', at) d from views where ip_prefix is not null and coalesce(network_kind, '') not in ('edu', 'mobile', 'hosting'))
  select jsonb_build_object(
    'visitor', (select (to_jsonb(v) - 'fp') || jsonb_build_object('email', u.email, 'name', pr.name)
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
    'days', (select coalesce(jsonb_agg(x order by x.d), '[]'::jsonb) from (select to_char(date_trunc('day', at), 'YYYY-MM-DD') d, count(*) n from views group by 1) x),
    'paths', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select site, path, count(*) n, coalesce(sum(duration_ms), 0)::bigint ms from views group by 1, 2 order by 3 desc limit 8) x),
    'related', (select coalesce(jsonb_agg(x order by x.last_at desc), '[]'::jsonb) from (
      select v.id, v.user_id, u.email::text email, pr.name, max(p.at) last_at, string_agg(distinct p.browser, ', ') browsers, string_agg(distinct p.os, ', ') os
      from public.page_views p join mine m on m.ip_prefix = p.ip_prefix and m.d = date_trunc('day', p.at)
      join public.visitors v on v.id = p.visitor_id left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id
      where p.visitor_id <> vid and not p.bot group by 1, 2, 3, 4 limit 8) x),
    'total', (select count(*) from tl),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (select * from tl order by at desc limit p_limit offset p_offset) x)
  )
$$;
