-- Respuesta de la API, errores, quién estaba dentro, publicaciones y espacio usado.
create function public.admin_health(p_tz text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as materialized (
    select * from public.api_requests where at >= now() - interval '30 days' and route not like '/api/admin/%'
  ), t as (select generate_series(date_bin('15 minutes', now() - interval '36 hours', timestamptz '2026-01-01'), now(), interval '15 minutes') t),
  b as (select date_bin('15 minutes', at, timestamptz '2026-01-01') t, count(*) n, percentile_cont(0.5) within group (order by ms)::int p50, percentile_cont(0.95) within group (order by ms)::int p95,
    count(*) filter (where status >= 500) e from r where at >= now() - interval '37 hours' group by 1)
  select jsonb_build_object(
    'line', (select jsonb_agg(jsonb_build_array(extract(epoch from t.t)::bigint, coalesce(b.n, 0), b.p50, b.p95, coalesce(b.e, 0)) order by t.t) from t left join b on b.t = t.t),
    'inside', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(v.user_id, v.id) who, v.user_id, (array_agg(v.id))[1] visitor_id, u.email::text email, pr.name,
      extract(epoch from min(p.at))::bigint a, extract(epoch from max(p.at + make_interval(secs => coalesce(p.duration_ms, 0) / 1000.0)))::bigint b
      from public.page_views p join public.visitors v on v.id = p.visitor_id left join auth.users u on u.id = v.user_id left join public.profiles pr on pr.id = v.user_id
      where p.site = 'app' and not p.bot and p.at >= now() - interval '36 hours' group by 1, 2, 4, 5, p.session_id order by 6 desc limit 60) x),
    'days', (select jsonb_agg(jsonb_build_object('d', to_char(d, 'YYYY-MM-DD'), 'n', coalesce(n, 0), 'e', coalesce(e, 0)) order by d)
      from generate_series(date_trunc('day', now() at time zone p_tz) - interval '29 days', date_trunc('day', now() at time zone p_tz), interval '1 day') d
      left join (select date_trunc('day', at at time zone p_tz) k, count(*) n, count(*) filter (where status >= 500) e from r group by 1) q on q.k = d),
    'routes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select route, count(*) n, count(*) filter (where status >= 500) errors, percentile_cont(0.5) within group (order by ms)::int p50,
      percentile_cont(0.95) within group (order by ms)::int p95, max(at) at,
      (select jsonb_agg(coalesce(h.n, 0) order by g) from generate_series(1, 24) g left join (select least(24, greatest(1, width_bucket(ln(greatest(r2.ms, 1)), ln(5), ln(20000), 24))) k, count(*) n from r r2 where r2.route = r.route group by 1) h on h.k = g) hist
      from r group by route order by 2 desc limit 30) x),
    'errors', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select route, coalesce(error, 'http_' || status) error, max(status) status, count(*) n, max(at) at, min(at) first_at,
      count(distinct user_id) people from r where status >= 500 group by 1, 2 order by max(at) desc limit 12) x),
    'releases', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select sha, message, at from public.releases where at >= now() - interval '30 days' order by at desc limit 30) x),
    'db_bytes', pg_database_size(current_database()),
    'mails', (select jsonb_build_object('month', count(*), 'bad', count(*) filter (where status in ('bounced', 'failed', 'complained')), 'at', max(at)) from public.email_log where at >= date_trunc('month', now())),
    'networks', (select count(*) from public.ip_networks),
    'mcp_people', (select count(distinct user_id) from r where route = '/api/mcp')
  )
$$;

revoke execute on function public.admin_health(text) from public, anon, authenticated;
grant execute on function public.admin_health(text) to service_role;
