-- Personas en el panel de admin: la misma gente antes y después de registrarse.
--
-- Una persona es su cuenta o, sin cuenta, su id de visitante. La etapa dice hasta dónde ha llegado:
--   0 vio el sitio, 1 abrió el editor, 2 creó su cuenta, 3 hizo diagramas, 4 tiene un plan.
-- El plan sale de todos sus espacios, no solo del Personal: puede pagarlo, tenerlo otorgado o recibirlo de su equipo.
-- Solo se agregan funciones; las anteriores siguen sirviendo al panel publicado.

-- ---------------------------------------------------------------- notas del equipo sobre una cuenta

create table public.admin_notes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index admin_notes_updated_by on public.admin_notes (updated_by);
alter table public.admin_notes enable row level security;
revoke all on public.admin_notes from anon, authenticated;
grant select, insert, update, delete on public.admin_notes to service_role;

-- ---------------------------------------------------------------- planes de una cuenta

-- Todos los planes vigentes de una cuenta, primero el que más pesa: el que paga, el otorgado y el de su equipo.
create function private.user_plans(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) - 'rank_' order by x.rank_, x.plan desc), '[]'::jsonb) from (
    select w.id workspace_id, w.name workspace, w.kind, w.plan, w.seats,
      case when w.owner_id = uid then w.plan_source else 'team' end source,
      case when w.owner_id <> uid then 3 when w.plan_source = 'billing' then 1 else 2 end rank_,
      w.subscription_status status, w.current_period_end period_end, w.cancel_at_period_end cancels,
      case when w.owner_id = uid and w.plan_source = 'billing' then case w.billing_plan when 'pro' then 8 when 'team' then 12 * w.billing_seats else 0 end else 0 end amount_usd,
      (select count(*) from public.workspace_members m2 where m2.workspace_id = w.id) members,
      g.id grant_id, g.created_at granted_at, w.plan_grant_until until, g.note,
      case when w.owner_id <> uid then (select jsonb_build_object('id', u.id, 'email', u.email, 'name', p.name)
        from auth.users u left join public.profiles p on p.id = u.id where u.id = w.owner_id) end payer
    from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id
    left join lateral (select pg.id, pg.created_at, pg.note from public.plan_grants pg
      where w.plan_source = 'grant' and pg.workspace_id = w.id and pg.revoked_at is null and pg.starts_at <= now()
        and (pg.expires_at is null or pg.expires_at > now())
      order by pg.plan desc, pg.expires_at desc nulls first limit 1) g on true
    where m.user_id = uid and w.plan <> 'free'
  ) x
$$;

-- ---------------------------------------------------------------- tablero y lista

create function public.admin_people(p_days integer, p_tz text, p_q text, p_filter text, p_stage integer, p_board boolean, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ids as materialized (
    select coalesce(v.user_id::text, v.id::text) who, v.* from public.visitors v
  ), pv as materialized (
    select i.who, p.* from public.page_views p join ids i on i.id = p.visitor_id where p.at >= now() - make_interval(days => p_days)
  ), seen as (
    select who, max(at) last_at, (array_agg(visitor_id order by at desc))[1] visitor_id, bool_and(bot) sus, bool_or(site = 'app' and not bot) app,
      count(*) filter (where site = 'web' and not bot) pages, array_agg(distinct to_char(at at time zone p_tz, 'YYYY-MM-DD')) days
    from pv group by who
  ), lastpv as (
    select distinct on (who) who, country, city, network, network_kind, device, browser, os from pv order by who, at desc
  ), hist as (
    select who, max(last_seen) last_seen, (array_agg(id order by last_seen desc))[1] visitor_id,
      (array_agg(first_source order by first_seen))[1] source, (array_agg(first_referrer order by first_seen))[1] referrer,
      (array_agg(first_path order by first_seen))[1] first_path, (array_agg(country order by last_seen desc))[1] country
    from ids group by who
  ), used as (
    select i.who, sum((e.props ->> 'active_ms')::bigint)::bigint app_ms from public.events e join ids i on i.id = e.visitor_id
    where e.name = 'usage' and e.at >= now() - make_interval(days => p_days) group by i.who
  ), who_ as (
    select who from seen union select id::text from auth.users
  ), base as (
    select w.who, u.id user_id, coalesce(s.visitor_id, h.visitor_id) visitor_id, u.email::text email, pr.name, u.created_at,
      greatest(s.last_at, h.last_seen, u.last_sign_in_at) last_at, coalesce(s.sus, false) and u.id is null sus,
      coalesce(s.app, false) app, coalesce(s.pages, 0) pages, coalesce(s.days, '{}') days, coalesce(us.app_ms, 0) app_ms,
      coalesce(l.country, h.country) country, l.city, l.network, l.network_kind, l.device, l.browser, l.os,
      h.source, h.referrer, h.first_path,
      u.id is not null and u.email_confirmed_at is null unconfirmed, coalesce(u.banned_until > now(), false) banned,
      exists (select 1 from public.admins a where a.user_id = u.id) is_admin,
      case when u.id is null then 0 else (select count(*) from public.diagrams d where d.created_by = u.id and d.deleted_at is null) end diagrams,
      case when u.id is null then 0 else (select count(*) from public.api_requests r where r.user_id = u.id and r.status >= 500 and r.at >= now() - make_interval(days => p_days)) end errors,
      case when u.id is null then false else coalesce((select m.status in ('bounced', 'complained', 'failed') from public.email_log m
        where m.user_id = u.id or lower(m.to_email) = lower(u.email::text) order by m.at desc limit 1), false) end bad_mail,
      case when u.id is null then '[]'::jsonb else private.user_plans(u.id) end plans,
      case when u.id is null then false else exists (select 1 from public.workspaces ws where ws.owner_id = u.id
        and ws.subscription_status in ('past_due', 'unpaid', 'incomplete')) end late
    from who_ w
    left join seen s on s.who = w.who left join lastpv l on l.who = w.who left join hist h on h.who = w.who left join used us on us.who = w.who
    left join auth.users u on u.id::text = w.who left join public.profiles pr on pr.id = u.id
  ), staged as (
    select b.*, case when jsonb_array_length(b.plans) > 0 then 4 when b.user_id is not null and b.diagrams > 0 then 3
      when b.user_id is not null then 2 when b.app then 1 else 0 end stage,
      b.unconfirmed or b.banned or b.late or b.bad_mail or b.errors > 0 problem
    from base b
  ), found as materialized (
    select * from staged s where p_q is null or p_q = '' or s.email ilike '%' || p_q || '%' or s.name ilike '%' || p_q || '%' or s.city ilike '%' || p_q || '%'
      or s.network ilike '%' || p_q || '%' or s.who = p_q or s.country = upper(p_q)
  ), f as (
    select * from found where case p_filter when 'accounts' then user_id is not null when 'plan' then stage = 4 when 'problems' then problem
      when 'anon' then user_id is null and not sus when 'suspicious' then sus else not sus end
  ), ranked as (
    select f.*, row_number() over (partition by stage order by last_at desc nulls last, who) in_stage,
      row_number() over (order by (user_id is not null) desc, last_at desc nulls last, who) rn
    from f where p_stage is null or stage = p_stage
  )
  select jsonb_build_object(
    'total', (select count(*) from ranked),
    'counts', (select jsonb_build_object('all', count(*) filter (where not sus), 'accounts', count(*) filter (where user_id is not null),
      'plan', count(*) filter (where stage = 4), 'problems', count(*) filter (where problem),
      'anon', count(*) filter (where user_id is null and not sus), 'suspicious', count(*) filter (where sus)) from found),
    'stages', (select jsonb_agg((select count(*) from f where f.stage = n) order by n) from generate_series(0, 4) n),
    'rows', (select coalesce(jsonb_agg(to_jsonb(r) - 'rn' - 'in_stage' order by r.rn), '[]'::jsonb) from ranked r
      where case when p_board then r.in_stage <= p_limit else r.rn > p_offset and r.rn <= p_offset + p_limit end)
  )
$$;

-- ---------------------------------------------------------------- la ficha de una persona

-- p_id: una cuenta o un visitante. Todo lo que se sabe, con el historial paginado y por tipo.
-- De los diagramas solo se dan título y contenido si la persona los compartió con un link vigente.
create function public.admin_person(p_id uuid, p_tz text, p_kind text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as materialized (
    select coalesce((select u.id from auth.users u where u.id = p_id), (select v.user_id from public.visitors v where v.id = p_id)) uid
  ), ids as materialized (
    select v.* from public.visitors v where v.id = p_id or v.user_id = (select uid from me)
  ), acc as materialized (
    select u.id, u.email::text email, u.created_at, u.last_sign_in_at, u.banned_until, u.email_confirmed_at, u.raw_app_meta_data, p.name, p.locale
    from auth.users u left join public.profiles p on p.id = u.id where u.id = (select uid from me)
  ), allpv as materialized (
    select * from public.page_views p where p.visitor_id in (select id from ids)
  ), sus as (
    select (select uid from me) is null and coalesce(bool_and(bot), false) v from allpv
  ), views as materialized (
    select * from allpv where not bot or (select v from sus)
  ), ev as materialized (
    select * from public.events e where e.visitor_id in (select id from ids)
  ), dg as materialized (
    select d.id, d.created_at, coalesce((d.stats ->> 'nodes')::int, 0) nodes, s.shared,
      case when s.shared then d.title end title, case when s.shared then d.doc end doc
    from public.diagrams d cross join lateral (select exists (select 1 from public.diagram_shares x where x.diagram_id = d.id and x.revoked_at is null) shared) s
    where d.created_by = (select uid from me) and d.deleted_at is null
  ), mails as materialized (
    select m.* from public.email_log m, acc a where m.user_id = a.id or lower(m.to_email) = lower(a.email)
  ), tl as materialized (
    select at, 'web' kind, 'view' what, jsonb_build_object('path', path, 'ms', duration_ms, 'scroll', scroll, 'referrer', referrer) data, false bad from views where site = 'web'
    union all
    select at, 'web', name, jsonb_build_object('path', path, 'label', left(props ->> 'label', 80)), false from ev where site = 'web'
    union all
    select max(at), 'editor', 'session', jsonb_build_object('ms', coalesce(sum(ms), 0), 'exports', sum(ex), 'opened', max(origin)), false from (
      select session_id, at, 0::bigint ms, 0 ex, null::text origin from views where site = 'app'
      union all
      select session_id, at, coalesce((props ->> 'active_ms')::bigint, 0), (name = 'export')::int, props ->> 'origin' from ev where site = 'app' and name not in ('sign_up', 'sign_in', 'sign_out')
    ) s group by session_id
    union all
    select created_at, 'editor', 'diagram', jsonb_build_object('id', id, 'nodes', nodes, 'shared', shared, 'title', title), false from dg
    union all
    select created_at, 'account', 'signup', jsonb_build_object('provider', coalesce(raw_app_meta_data ->> 'provider', 'email')), false from acc
    union all
    select at, 'error', 'api', jsonb_build_object('route', route, 'status', status, 'error', error), true from public.api_requests
      where user_id = (select uid from me) and status >= 500
    union all
    select at, 'mail', coalesce(type, 'other'), jsonb_build_object('id', id, 'subject', subject, 'status', status), status in ('bounced', 'complained', 'failed') from mails
    union all
    select g.created_at, 'plan', 'granted', jsonb_build_object('plan', g.plan, 'until', g.expires_at, 'note', g.note, 'workspace', w.name), false
      from public.plan_grants g join public.workspaces w on w.id = g.workspace_id where w.owner_id = (select uid from me)
    union all
    select g.revoked_at, 'plan', 'revoked', jsonb_build_object('plan', g.plan, 'workspace', w.name), false
      from public.plan_grants g join public.workspaces w on w.id = g.workspace_id where w.owner_id = (select uid from me) and g.revoked_at is not null
  ), plans as (
    select case when (select uid from me) is null then '[]'::jsonb else private.user_plans((select uid from me)) end v
  ), old as (
    select public.admin_visitor((select id from ids order by last_seen desc limit 1), 1, 0) v
  ), pg as (
    select path, count(*) n, coalesce(sum(duration_ms), 0)::bigint ms from views where site = 'web' group by path order by 3 desc, 2 desc limit 5
  )
  select jsonb_build_object(
    'id', coalesce((select uid::text from me), (select id::text from ids limit 1)),
    'visitor_id', (select id from ids order by last_seen desc limit 1),
    'account', (select jsonb_build_object('id', id, 'email', email, 'name', name, 'locale', locale, 'created_at', created_at, 'last_sign_in_at', last_sign_in_at,
      'banned_until', banned_until, 'confirmed', email_confirmed_at is not null,
      'providers', (select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = acc.id),
      'mfa_totp', exists (select 1 from auth.mfa_factors f where f.user_id = acc.id and f.status = 'verified'),
      'mfa_email', coalesce((raw_app_meta_data ->> 'mfa_email')::boolean, false),
      'is_admin', exists (select 1 from public.admins a where a.user_id = acc.id)) from acc),
    'suspicious', (select v from sus),
    'first', (select jsonb_build_object('at', first_seen, 'path', first_path, 'source', first_source, 'referrer', first_referrer) from ids order by first_seen limit 1),
    'last', (select jsonb_build_object('at', at, 'country', country, 'city', city, 'lat', lat, 'lon', lon, 'network', network, 'network_kind', network_kind,
      'device', device, 'browser', browser, 'os', os, 'screen', screen, 'lang', browser_lang) from views order by at desc limit 1),
    'plans', (select v from plans),
    'milestones', jsonb_build_array(
      (select min(first_seen) from ids),
      (select min(at) from views where site = 'app'),
      (select created_at from acc),
      (select min(created_at) from dg),
      (select min(coalesce(g.created_at, w.created_at)) from public.workspaces w left join public.plan_grants g on g.workspace_id = w.id and w.plan_source = 'grant' and g.revoked_at is null
        where w.id in (select (x ->> 'workspace_id')::uuid from plans, jsonb_array_elements(plans.v) x where x ->> 'source' <> 'billing'))),
    'stats', jsonb_build_object(
      'days', (select count(distinct (at at time zone p_tz)::date) from views),
      'app_ms', (select coalesce(sum((props ->> 'active_ms')::bigint), 0)::bigint from ev where name = 'usage'),
      'diagrams', (select count(*) from dg), 'pages', (select count(*) from views where site = 'web'),
      'errors', (select count(*) from tl where kind = 'error'),
      'paid_month', (select coalesce(sum((x ->> 'amount_usd')::numeric), 0) from plans, jsonb_array_elements(plans.v) x)),
    'lanes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select to_char(at at time zone p_tz, 'YYYY-MM-DD') d, kind, count(*) n, coalesce(sum((data ->> 'ms')::bigint), 0)::bigint ms, bool_or(bad) bad
      from tl where at > now() - interval '36 days' group by 1, 2) x),
    'workspaces', case when (select uid from me) is null then '[]'::jsonb else public.admin_user((select uid from me)) -> 'workspaces' end,
    'keys', case when (select uid from me) is null then '[]'::jsonb else public.admin_user((select uid from me)) -> 'keys' end,
    'diagrams', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) from (select * from dg order by created_at desc limit 4) x),
    'pages', (select coalesce(jsonb_agg(pg), '[]'::jsonb) from pg),
    'devices', coalesce((select v -> 'devices' from old), '[]'::jsonb),
    'related', coalesce((select v -> 'related' from old), '[]'::jsonb),
    'note', (select jsonb_build_object('body', n.body, 'at', n.updated_at) from public.admin_notes n where n.user_id = (select uid from me)),
    'counts', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from tl group by kind) x),
    'total', (select count(*) from tl where p_kind is null or kind = p_kind),
    'rows', (select coalesce(jsonb_agg(x order by x.at desc), '[]'::jsonb) from (
      select * from tl where p_kind is null or kind = p_kind order by at desc limit p_limit offset p_offset) x)
  )
$$;

-- ---------------------------------------------------------------- permisos

revoke execute on function private.user_plans(uuid) from public, anon, authenticated;
revoke execute on function public.admin_people(integer, text, text, text, integer, boolean, integer, integer), public.admin_person(uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_people(integer, text, text, text, integer, boolean, integer, integer), public.admin_person(uuid, text, text, integer, integer) to service_role;
