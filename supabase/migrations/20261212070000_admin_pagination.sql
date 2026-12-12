-- Panel de super admin: listas con paginación real ({ total, rows }) en lugar de "los últimos N", visitantes
-- individuales con su ficha, y la serie del resumen con páginas vistas y el periodo anterior (para las curvas
-- punteadas y las mini gráficas de las cifras). Solo funciones de lectura: no cambia ninguna tabla.

-- ---------------------------------------------------------------- resumen: la serie gana pv, sesiones y periodo anterior

create or replace function public.admin_overview(p_days integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  since timestamptz := now() - make_interval(days => p_days);
  prev timestamptz := now() - make_interval(days => p_days * 2);
  out jsonb;
begin
  with pv as (
    select p.*, coalesce(v.user_id::text, v.id::text) as who from public.page_views p join public.visitors v on v.id = p.visitor_id
    where p.at >= prev and not p.bot
  ), cur as (select * from pv where at >= since), old as (select * from pv where at < since),
  sess as (select session_id, count(*) n, sum(coalesce(duration_ms, 0)) ms from cur where site = 'web' group by session_id),
  osess as (select session_id, count(*) n, sum(coalesce(duration_ms, 0)) ms from old where site = 'web' group by session_id),
  days_ as (select generate_series(date_trunc('day', since), date_trunc('day', now()), interval '1 day') d)
  select jsonb_build_object(
    'kpis', jsonb_build_object(
      'visitors', (select count(distinct who) from cur where site = 'web'),
      'visitors_prev', (select count(distinct who) from old where site = 'web'),
      'pageviews', (select count(*) from cur where site = 'web'),
      'pageviews_prev', (select count(*) from old where site = 'web'),
      'sessions', (select count(*) from sess),
      'sessions_prev', (select count(*) from osess),
      'avg_session_ms', (select coalesce(avg(ms), 0)::bigint from sess),
      'avg_session_ms_prev', (select coalesce(avg(ms), 0)::bigint from osess),
      'bounce', (select coalesce(round(100.0 * count(*) filter (where n = 1) / nullif(count(*), 0)), 0) from sess),
      'bounce_prev', (select coalesce(round(100.0 * count(*) filter (where n = 1) / nullif(count(*), 0)), 0) from osess),
      'app_visitors', (select count(distinct who) from cur where site = 'app'),
      'app_visitors_prev', (select count(distinct who) from old where site = 'app'),
      'users', (select count(*) from auth.users),
      'signups', (select count(*) from auth.users where created_at >= since),
      'signups_prev', (select count(*) from auth.users where created_at >= prev and created_at < since),
      'dau', (select count(distinct user_id) from public.events where at > now() - interval '1 day' and user_id is not null),
      'wau', (select count(distinct user_id) from public.events where at > now() - interval '7 days' and user_id is not null),
      'mau', (select count(distinct user_id) from public.events where at > now() - interval '30 days' and user_id is not null),
      'live', (select count(distinct visitor_id) from public.page_views where at > now() - interval '5 minutes' and not bot),
      'diagrams', (select count(*) from public.diagrams where deleted_at is null),
      'diagrams_new', (select count(*) from public.diagrams where created_at >= since),
      'diagrams_new_prev', (select count(*) from public.diagrams where created_at >= prev and created_at < since),
      'pro', (select count(*) from public.workspaces where plan = 'pro'),
      'team', (select count(*) from public.workspaces where plan = 'team'),
      'granted', (select count(*) from public.workspaces where plan_source = 'grant'),
      'mrr_usd', (select coalesce(sum(case when billing_plan = 'pro' then 8 when billing_plan = 'team' then 12 * billing_seats else 0 end), 0)
        from public.workspaces where subscription_status in ('active', 'trialing', 'past_due')),
      'alerts_open', (select count(*) from public.alerts where acked_at is null)
    ),
    'series', (select coalesce(jsonb_agg(jsonb_build_object(
        'd', to_char(d, 'YYYY-MM-DD'),
        'web', (select count(distinct who) from cur where site = 'web' and date_trunc('day', at) = d),
        'web_prev', (select count(distinct who) from old where site = 'web' and date_trunc('day', at) = d - make_interval(days => p_days)),
        'app', (select count(distinct who) from cur where site = 'app' and date_trunc('day', at) = d),
        'pv', (select count(*) from cur where site = 'web' and date_trunc('day', at) = d),
        'sessions', (select count(*) from (select distinct session_id from cur where site = 'web' and date_trunc('day', at) = d) s),
        'signups', (select count(*) from auth.users where date_trunc('day', created_at) = d),
        'diagrams', (select count(*) from public.diagrams where date_trunc('day', created_at) = d)
      ) order by d), '[]'::jsonb) from days_),
    'funnel', jsonb_build_object(
      'web', (select count(distinct visitor_id) from cur where site = 'web'),
      'app', (select count(distinct c1.visitor_id) from cur c1 where c1.site = 'app' and exists (select 1 from cur c2 where c2.visitor_id = c1.visitor_id and c2.site = 'web')),
      'signup', (select count(distinct v.user_id) from public.visitors v join auth.users u on u.id = v.user_id
        where u.created_at >= since and v.first_site = 'web'),
      'diagram', (select count(distinct v.user_id) from public.visitors v join auth.users u on u.id = v.user_id
        where u.created_at >= since and v.first_site = 'web' and exists (select 1 from public.diagrams d where d.created_by = v.user_id)),
      'paid', (select count(distinct v.user_id) from public.visitors v join auth.users u on u.id = v.user_id
        join public.workspaces w on w.owner_id = v.user_id and w.billing_plan <> 'free'
        where u.created_at >= since and v.first_site = 'web')
    ),
    'top_pages', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select path, count(*) pv, count(distinct who) visitors from cur where site = 'web' group by path order by 2 desc limit 8) x),
    'top_sources', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(nullif(utm_source, ''), nullif(referrer, ''), 'directo') source, count(distinct who) visitors
      from cur where site = 'web' group by 1 order by 2 desc limit 8) x)
  ) into out;
  return out;
end $$;

-- ---------------------------------------------------------------- visitantes

-- Una fila por visitante con visitas en el periodo: lo último que se sabe de él (lugar, equipo, red) y sus totales.
create function public.admin_visitors(p_days integer, site_ text, p_q text, p_sort text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with pv as (
    select p.* from public.page_views p
    where p.at >= now() - make_interval(days => p_days) and not p.bot and (site_ is null or p.site = site_)
  ), agg as (
    select visitor_id, count(*) pv, count(distinct session_id) sessions, coalesce(sum(duration_ms), 0)::bigint time_ms,
      max(at) last_at, min(at) first_at, array_agg(distinct site) sites
    from pv group by 1
  ), lastpv as (
    select distinct on (visitor_id) visitor_id, country, region, city, device, browser, os, network, network_kind, lang, path last_path, site last_site
    from pv order by visitor_id, at desc
  ), base as (
    select v.id, v.first_seen, v.visits, v.user_id, u.email::text email, pr.name, v.first_source, v.first_referrer, v.first_path,
      a.pv, a.sessions, a.time_ms, a.last_at, a.first_at, a.sites,
      l.country, l.region, l.city, l.device, l.browser, l.os, l.network, l.network_kind, l.lang, l.last_path, l.last_site,
      a.last_at > now() - interval '5 minutes' live
    from agg a
    join public.visitors v on v.id = a.visitor_id
    join lastpv l on l.visitor_id = a.visitor_id
    left join auth.users u on u.id = v.user_id
    left join public.profiles pr on pr.id = v.user_id
    where p_q is null or p_q = '' or u.email ilike '%' || p_q || '%' or pr.name ilike '%' || p_q || '%' or l.city ilike '%' || p_q || '%'
      or l.network ilike '%' || p_q || '%' or v.id::text = p_q or l.country = upper(p_q)
  ), page as (
    select b.*, row_number() over (order by
      case when p_sort = 'pv' then b.pv end desc nulls last,
      case when p_sort = 'time' then b.time_ms end desc nulls last,
      case when p_sort = 'first' then b.first_seen end desc nulls last,
      b.last_at desc, b.id) rn
    from base b
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'live', (select count(*) from base where live),
    'known', (select count(*) from base where user_id is not null),
    'rows', (select coalesce(jsonb_agg(to_jsonb(x) - 'rn' order by x.rn), '[]'::jsonb) from (select * from page where rn > p_offset and rn <= p_offset + p_limit) x)
  )
$$;

-- Ficha de un visitante: quién es, de dónde, su historia por día y su línea de tiempo (vistas y eventos) paginada.
create function public.admin_visitor(vid uuid, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with views as (select * from public.page_views p where p.visitor_id = vid and not p.bot),
  tl as (
    select p.at, 'view' kind, p.site, p.path, null::text name, '{}'::jsonb props, p.session_id, p.duration_ms, p.scroll, p.referrer from views p
    union all
    select e.at, 'event', e.site, e.path, e.name, e.props, e.session_id, null::integer, null::integer, null::text
    from public.events e where e.visitor_id = vid and e.name <> 'usage'
  )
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
    'total', (select count(*) from tl),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (select * from tl order by at desc limit p_limit offset p_offset) x)
  )
$$;

-- ---------------------------------------------------------------- listas paginadas

-- Visitas (páginas vistas), las más recientes primero.
create function public.admin_visits(p_days integer, site_ text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with p as (select * from public.page_views where at >= now() - make_interval(days => p_days) and not bot and (site_ is null or site = site_))
  select jsonb_build_object(
    'total', (select count(*) from p),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select p.at, p.site, p.path, p.lang, p.country, p.city, p.ip_prefix, p.network, p.network_kind, p.device, p.browser, p.os, p.referrer,
        p.duration_ms, p.is_new, p.visitor_id, p.user_id, u.email::text email
      from p left join auth.users u on u.id = p.user_id order by p.at desc limit p_limit offset p_offset) x)
  )
$$;

-- Actividad del editor: los eventos iguales y seguidos de una misma persona (menos de una hora entre uno y otro) van
-- en una sola fila con su cuenta, para que la lista no se llene de "Abrió el editor" repetido.
create function public.admin_activity(p_days integer, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (
    select e.at, e.name, e.props, e.user_id, e.visitor_id, coalesce(e.user_id::text, e.visitor_id::text, '?') who,
      e.name || '|' || coalesce(e.props ->> 'origin', '') || '|' || coalesce(e.props ->> 'format', '') sig
    from public.events e where e.site = 'app' and e.name <> 'usage' and e.at >= now() - make_interval(days => p_days)
  ), m as (
    select ev.*, case when lag(sig) over w = sig and at - lag(at) over w < interval '1 hour' then 0 else 1 end brk
    from ev window w as (partition by who order by at)
  ), g as (select m.*, sum(brk) over (partition by who order by at rows unbounded preceding) grp from m),
  r as (
    select who, grp, min(at) first_at, max(at) at, count(*) n, min(name) name, (array_agg(props order by at desc))[1] props,
      max(user_id::text)::uuid user_id, max(visitor_id::text)::uuid visitor_id
    from g group by who, grp
  )
  select jsonb_build_object(
    'total', (select count(*) from r),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select r.first_at, r.at, r.n, r.name, r.props, r.user_id, r.visitor_id, u.email::text email
      from r left join auth.users u on u.id = r.user_id order by r.at desc limit p_limit offset p_offset) x)
  )
$$;

create function public.admin_email_list(p_days integer, p_problems boolean, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select * from public.email_log where at >= now() - make_interval(days => p_days)
      and (not coalesce(p_problems, false) or status in ('bounced', 'failed', 'complained', 'delivery_delayed'))
  )
  select jsonb_build_object(
    'total', (select count(*) from l),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select id, at, to_email, sender, type, subject, status, last_event_at, events from l order by at desc limit p_limit offset p_offset) x)
  )
$$;

create function public.admin_api_errors(p_days integer, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.api_requests where at >= now() - make_interval(days => p_days) and (status >= 500 or status = 429))
  select jsonb_build_object(
    'total', (select count(*) from r),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select at, route, method, status, error, ms, ip_prefix from r order by at desc limit p_limit offset p_offset) x)
  )
$$;

create function public.admin_alert_list(p_acked boolean, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with a as (select * from public.alerts where (acked_at is not null) = coalesce(p_acked, false))
  select jsonb_build_object(
    'total', (select count(*) from a),
    'rows', (select coalesce(jsonb_agg(x order by x.last_at desc), '[]'::jsonb) from (
      select id, at, last_at, kind, severity, title, detail, count, acked_at from a order by last_at desc limit p_limit offset p_offset) x)
  )
$$;

create function public.admin_audit_list(p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total', (select count(*) from public.admin_audit),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select l.id, l.at, u.email::text admin, l.action, l.target, l.detail
      from public.admin_audit l left join auth.users u on u.id = l.admin_id order by l.at desc limit p_limit offset p_offset) x)
  )
$$;

-- ---------------------------------------------------------------- seguridad: solo la llave de servicio (la API)

revoke execute on function public.admin_visitors(integer, text, text, text, integer, integer), public.admin_visitor(uuid, integer, integer),
  public.admin_visits(integer, text, integer, integer), public.admin_activity(integer, integer, integer),
  public.admin_email_list(integer, boolean, integer, integer), public.admin_api_errors(integer, integer, integer),
  public.admin_alert_list(boolean, integer, integer), public.admin_audit_list(integer, integer) from public, anon, authenticated;
grant execute on function public.admin_visitors(integer, text, text, text, integer, integer), public.admin_visitor(uuid, integer, integer),
  public.admin_visits(integer, text, integer, integer), public.admin_activity(integer, integer, integer),
  public.admin_email_list(integer, boolean, integer, integer), public.admin_api_errors(integer, integer, integer),
  public.admin_alert_list(boolean, integer, integer), public.admin_audit_list(integer, integer) to service_role;
