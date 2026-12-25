-- Qué pasa con los diagramas, quién vuelve, qué se conecta con qué, qué no se encontró y cómo dibuja Claude.
create function public.admin_product(p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with d as materialized (
    select g.id, g.created_by, g.created_at, g.updated_at, g.title, g.deleted_at, coalesce((g.stats ->> 'nodes')::int, 0) nodes, coalesce((g.stats ->> 'edges')::int, 0) edges,
      exists (select 1 from public.diagram_shares s where s.diagram_id = g.id and s.revoked_at is null) shared,
      coalesce((select e.props ->> 'origin' from public.events e where e.name = 'diagram_create' and e.props ->> 'diagram' = g.id::text order by e.at limit 1),
        case when exists (select 1 from public.events e where e.name = 'mcp_diagram' and e.props ->> 'diagram' = g.id::text and e.props ->> 'tool' = 'create') then 'claude' end, 'unknown') origin
    from public.diagrams g where g.created_at >= now() - make_interval(days => p_days)
  ), acc as (
    select u.id, u.email::text email, p.name, u.created_at from auth.users u left join public.profiles p on p.id = u.id order by u.created_at desc limit 40
  ), links as (
    select a.v ->> 'stereotype' a, b.v ->> 'stereotype' b, c.v ->> 'type' kind, g.id
    from public.diagrams g
    cross join lateral jsonb_each(case when jsonb_typeof(g.doc -> 'model' -> 'connectors') = 'object' then g.doc -> 'model' -> 'connectors' else '{}'::jsonb end) c(k, v)
    cross join lateral (select g.doc -> 'model' -> 'elements' -> (c.v ->> 'from')) a(v)
    cross join lateral (select g.doc -> 'model' -> 'elements' -> (c.v ->> 'to')) b(v)
    where g.deleted_at is null
  ), mcp as (
    select e.at, e.user_id, e.props ->> 'diagram' diagram, coalesce((e.props ->> 'issues')::int, 0) issues, coalesce(e.props -> 'kinds', '{}'::jsonb) kinds,
      row_number() over (partition by e.props ->> 'diagram' order by e.at) try_
    from public.events e where e.name = 'mcp_diagram' and e.at >= now() - make_interval(days => p_days)
  )
  select jsonb_build_object(
    'accounts', (select count(*) from auth.users), 'saved', (select count(*) from public.diagrams where deleted_at is null),
    'funnel', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select origin, count(*) started, count(*) filter (where nodes >= 2) drew, count(*) filter (where edges >= 1) joined,
      count(*) filter (where edges >= 1 and updated_at > created_at + interval '12 hours') came_back, count(*) filter (where shared) shared from d group by 1 order by 2 desc) x),
    'recent', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select d.id, d.created_at at, d.nodes, d.edges, d.shared, d.origin, case when d.shared then d.title end title,
      case when d.shared then (select g.doc from public.diagrams g where g.id = d.id) end doc, u.id user_id, u.email::text email, p.name
      from d join auth.users u on u.id = d.created_by left join public.profiles p on p.id = u.id where d.deleted_at is null and d.nodes > 0 order by d.shared desc, d.created_at desc limit 8) x),
    'back', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.id, 'email', a.email, 'name', a.name, 'created_at', a.created_at, 'weeks',
      (select coalesce(jsonb_agg(z), '[]'::jsonb) from (select q.w, sum(q.ms)::bigint ms from (select floor(extract(epoch from e.at - a.created_at) / 604800)::int w, coalesce((e.props ->> 'active_ms')::bigint, 0) ms
        from public.events e where e.user_id = a.id and e.name = 'usage' and e.at >= a.created_at) q where q.w < 5 group by q.w) z)) order by a.created_at), '[]'::jsonb) from acc a),
    'pairs', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select a, b, mode() within group (order by kind) kind, count(*) n, count(distinct id) diagrams
      from links where a is not null and b is not null group by 1, 2 order by 4 desc limit 6) x),
    'misses', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select lower(e.props ->> 'q') q, count(*) n, max(e.at) at from public.events e
      where e.name = 'palette_miss' and e.at >= now() - make_interval(days => p_days) group by 1 order by 2 desc, 3 desc limit 6) x),
    'claude', jsonb_build_object(
      'diagrams', (select count(distinct diagram) from mcp), 'tries', (select round(avg(n), 1) from (select count(*) n from mcp group by diagram) x),
      'steps', (select coalesce(jsonb_agg(x order by x.try_), '[]'::jsonb) from (select least(try_, 5)::int try_, count(*) n, round(avg(issues), 1) issues, count(*) filter (where issues = 0) clean from mcp group by 1) x),
      'kinds', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select k, sum(v::int) n from mcp, jsonb_each_text(kinds) t(k, v) group by k order by 2 desc limit 6) x),
      'users', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select u.id user_id, u.email::text email, p.name, count(*) calls, max(r.at) at,
        (select count(distinct m.diagram) from mcp m where m.user_id = u.id) diagrams
        from public.api_requests r join auth.users u on u.id = r.user_id left join public.profiles p on p.id = u.id
        where r.route = '/api/mcp' and r.at >= now() - make_interval(days => p_days) group by 1, 2, 3 order by 4 desc limit 6) x))
  )
$$;

revoke execute on function public.admin_product(integer) from public, anon, authenticated;
grant execute on function public.admin_product(integer) to service_role;
