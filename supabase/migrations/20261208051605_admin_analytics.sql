-- Super admin (admin.euml.dev) y analítica propia.
--
-- Tracking
--   La landing (euml.dev) y el editor (app.euml.dev) mandan sus eventos a su mismo dominio (/api/e): nada sale a otros
--   dominios ni se carga código de terceros. El servidor agrega lo que sabe de la petición (país y ciudad aproximados de
--   Vercel, la IP recortada a /24 o /48 y un hash con sal de la IP completa, que nunca se guarda) y llama a track_ingest.
--   Un visitante es un id aleatorio en una cookie de .euml.dev (con copia en localStorage). Si el navegador lo perdió
--   (incógnito, limpieza), el servidor lo reconoce por su huella del día (red, navegador, idioma, zona y pantalla) salvo
--   en redes escolares, donde muchas personas comparten IP y equipo y se contarían como una sola.
--
-- Panel
--   Todo lo de aquí lo lee y escribe solo la llave de servicio: RLS encendido sin políticas y permisos solo para
--   service_role. La API (/api/admin/*) comprueba que quien llama esté en admins y llama a las funciones admin_*.
--
-- Planes otorgados
--   workspaces.plan sigue siendo el plan efectivo que leen el editor, las políticas y los límites. Stripe ahora escribe
--   billing_plan y billing_seats; un trigger calcula plan y seats con lo mayor entre el cobro y un plan otorgado vigente
--   (plan_grants, con fecha de fin o sin fin). pg_cron recalcula cada hora para que los otorgados venzan solos.

create extension if not exists pg_cron with schema pg_catalog;

-- ---------------------------------------------------------------- configuración global

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.app_settings (key, value) values
  ('tracking_enabled', 'true'),
  ('track_app', 'true'),
  ('merge_visitors', 'true'),
  ('track_rate_per_min', '120'),
  ('api_rate_per_min', '300'),
  ('alert_5xx_per_5min', '20'),
  ('alert_signups_per_hour', '50'),
  ('retention_days', '180'),
  ('signups_enabled', 'true'),
  ('alert_email', '""');

-- Un valor de la configuración (security definer: la leen triggers que corren con el rol de quien escribe).
create function private.setting(k text, fallback jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.value from public.app_settings s where s.key = k), fallback)
$$;

-- ---------------------------------------------------------------- super admins y auditoría

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.admin_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null,
  target text,
  detail jsonb not null default '{}'::jsonb
);
create index admin_audit_at on public.admin_audit (at desc);
create index admin_audit_admin on public.admin_audit (admin_id);

-- ---------------------------------------------------------------- tracking

create table public.visitors (
  id uuid primary key,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  -- Se llena cuando el visitante entra con su cuenta en el editor: une la landing con la cuenta.
  user_id uuid references auth.users (id) on delete set null,
  -- Huella del día para reconocer a quien perdió su id (hash, sin datos legibles).
  fp text,
  first_site text,
  first_path text,
  first_referrer text,
  first_source text,
  country text,
  lang text,
  visits integer not null default 1
);
create index visitors_user on public.visitors (user_id) where user_id is not null;
create index visitors_fp on public.visitors (fp, last_seen desc) where fp is not null;
create index visitors_last_seen on public.visitors (last_seen desc);

-- Una fila por página vista; la duración y el scroll llegan al salir (mismo id, generado en el navegador).
create table public.page_views (
  id uuid primary key,
  at timestamptz not null default now(),
  visitor_id uuid not null references public.visitors (id) on delete cascade,
  session_id text not null,
  site text not null check (site in ('web', 'app')),
  path text not null,
  title text,
  referrer text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  -- Idioma de la página (en/es) y el del navegador.
  lang text,
  browser_lang text,
  country text,
  region text,
  city text,
  lat numeric(6, 3),
  lon numeric(7, 3),
  timezone text,
  ip_prefix text,
  ip_hash text,
  asn integer,
  network text,
  network_kind text,
  device text,
  browser text,
  os text,
  screen text,
  duration_ms integer,
  scroll integer,
  bot boolean not null default false,
  is_new boolean not null default false,
  user_id uuid references auth.users (id) on delete set null
);
create index page_views_at on public.page_views (at desc);
create index page_views_site_at on public.page_views (site, at desc);
create index page_views_visitor on public.page_views (visitor_id);
create index page_views_user on public.page_views (user_id) where user_id is not null;
create index page_views_ip_prefix on public.page_views (ip_prefix) where asn is null;

-- Eventos: clics de la landing, uso del editor (contadores agrupados) y hitos (registro, diagrama, exportar...).
create table public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor_id uuid references public.visitors (id) on delete cascade,
  session_id text,
  site text not null check (site in ('web', 'app')),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) <= 40),
  path text,
  props jsonb not null default '{}'::jsonb
);
create index events_at on public.events (at desc);
create index events_name_at on public.events (name, at desc);
create index events_user_at on public.events (user_id, at desc) where user_id is not null;
create index events_visitor on public.events (visitor_id);

-- Redes por prefijo (/24 o /48): sistema autónomo, nombre y tipo. Se consulta una vez por prefijo (IPINFO_TOKEN).
create table public.ip_networks (
  prefix text primary key,
  asn integer,
  name text,
  domain text,
  kind text,
  country text,
  fetched_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- API, límites y alertas

create table public.api_requests (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  route text not null,
  method text not null,
  status integer not null,
  ms integer not null,
  user_id uuid references auth.users (id) on delete set null,
  key_id uuid references public.api_keys (id) on delete set null,
  ip_prefix text,
  ip_hash text,
  country text,
  error text
);
create index api_requests_at on public.api_requests (at desc);
create index api_requests_route_at on public.api_requests (route, at desc);
create index api_requests_user on public.api_requests (user_id) where user_id is not null;
create index api_requests_key on public.api_requests (key_id) where key_id is not null;

create table public.rate_counters (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

create table public.alerts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  kind text not null,
  severity text not null check (severity in ('info', 'warn', 'critical')),
  title text not null,
  detail jsonb not null default '{}'::jsonb,
  dedupe_key text not null,
  count integer not null default 1,
  acked_at timestamptz,
  acked_by uuid references auth.users (id) on delete set null
);
-- Una alerta abierta por llave: si se repite, sube su cuenta.
create unique index alerts_open on public.alerts (dedupe_key) where acked_at is null;
create index alerts_at on public.alerts (last_at desc);

-- Correos que manda la plataforma y su estado según los webhooks de Resend (también los de Supabase Auth por SMTP).
create table public.email_log (
  id text primary key,
  at timestamptz not null default now(),
  to_email text,
  sender text,
  type text,
  subject text,
  status text not null default 'sent',
  last_event_at timestamptz,
  events jsonb not null default '[]'::jsonb,
  user_id uuid references auth.users (id) on delete set null
);
create index email_log_at on public.email_log (at desc);
create index email_log_status on public.email_log (status);
create index email_log_user on public.email_log (user_id) where user_id is not null;

-- ---------------------------------------------------------------- planes otorgados

create table public.plan_grants (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  plan public.plan_tier not null check (plan <> 'free'),
  seats integer not null default 1 check (seats >= 1),
  starts_at timestamptz not null default now(),
  -- null: sin fin.
  expires_at timestamptz,
  note text check (char_length(note) <= 300),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (expires_at is null or expires_at > starts_at)
);
create index plan_grants_workspace on public.plan_grants (workspace_id);
create index plan_grants_granted_by on public.plan_grants (granted_by);

alter table public.workspaces
  add column billing_plan public.plan_tier not null default 'free',
  add column billing_seats integer not null default 1 check (billing_seats >= 1),
  -- Lo que el editor muestra: de dónde viene el plan y, si es otorgado, hasta cuándo (null: sin fin).
  add column plan_source text not null default 'free' check (plan_source in ('free', 'billing', 'grant')),
  add column plan_grant_until timestamptz;

-- Lo que hay hoy vino de Stripe (o es free).
update public.workspaces set billing_plan = plan, billing_seats = seats, plan_source = case when plan = 'free' then 'free' else 'billing' end;

-- Plan efectivo: el mayor entre el cobro y el otorgado vigente (el enum va free < pro < team).
create function private.apply_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  g record;
begin
  -- Compatibilidad: si alguien escribe plan o seats directo (como hacía el webhook), eso es lo que dice el cobro.
  if tg_op = 'UPDATE' then
    if new.plan is distinct from old.plan and new.billing_plan is not distinct from old.billing_plan then new.billing_plan := new.plan; end if;
    if new.seats is distinct from old.seats and new.billing_seats is not distinct from old.billing_seats then new.billing_seats := new.seats; end if;
  end if;
  select pg.plan, pg.seats, pg.expires_at into g from public.plan_grants pg
    where pg.workspace_id = new.id and pg.revoked_at is null and pg.starts_at <= now() and (pg.expires_at is null or pg.expires_at > now())
    order by pg.plan desc, pg.expires_at desc nulls first limit 1;
  if g.plan is not null and g.plan >= new.billing_plan then
    new.plan := g.plan;
    new.plan_source := 'grant';
    new.plan_grant_until := g.expires_at;
    new.seats := case when g.plan = 'team' then greatest(g.seats, case when new.billing_plan = 'team' then new.billing_seats else 1 end) else new.billing_seats end;
  else
    new.plan := new.billing_plan;
    new.plan_source := case when new.billing_plan = 'free' then 'free' else 'billing' end;
    new.plan_grant_until := null;
    new.seats := new.billing_seats;
  end if;
  return new;
end $$;

create trigger workspaces_apply_plan before update of plan, seats, billing_plan, billing_seats on public.workspaces
  for each row execute function private.apply_plan();

-- Equipos nuevos: create_team pone seats = 2; billing_seats lo copia para que el recálculo no lo pierda.
create function private.workspaces_seed_billing() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.billing_seats := greatest(new.billing_seats, new.seats);
  return new;
end $$;
create trigger workspaces_seed_billing before insert on public.workspaces for each row execute function private.workspaces_seed_billing();

-- Al otorgar o revocar, se recalcula el espacio (el update "vacío" de billing_plan dispara apply_plan).
create function private.grants_touch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.workspaces set billing_plan = billing_plan where id = coalesce(new.workspace_id, old.workspace_id);
  return null;
end $$;
create trigger plan_grants_touch after insert or update or delete on public.plan_grants for each row execute function private.grants_touch();

-- Invitar pide Team activo: por cobro (active, trialing) o por un plan otorgado.
create or replace function public.invite_member(ws uuid, invite_email text, invite_role public.member_role default 'editor') returns text
language plpgsql security definer set search_path = '' as $$
declare
  w public.workspaces;
  used integer;
  tok text;
  mail text := lower(trim(invite_email));
begin
  if not private.can_admin(ws) then raise exception 'not_admin' using errcode = '42501'; end if;
  if invite_role = 'owner' then raise exception 'invite_owner_role' using errcode = 'P0001'; end if;
  select * into w from public.workspaces where id = ws;
  if w.kind <> 'team' or w.plan <> 'team'
    or (w.plan_source <> 'grant' and coalesce(w.subscription_status, '') not in ('active', 'trialing')) then
    raise exception 'team_inactive' using errcode = 'P0001', hint = 'Inviting requires an active Team plan.';
  end if;
  if exists (select 1 from public.workspace_members m join auth.users u on u.id = m.user_id where m.workspace_id = ws and lower(u.email) = mail) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  select (select count(*) from public.workspace_members m where m.workspace_id = ws)
       + (select count(*) from public.invitations i where i.workspace_id = ws and i.accepted_at is null and i.expires_at > now() and i.email <> mail)
    into used;
  if used >= w.seats then
    raise exception 'seats_full' using errcode = 'P0001', hint = 'Add seats to invite more people.';
  end if;
  delete from public.invitations i where i.workspace_id = ws and i.email = mail and i.accepted_at is null;
  insert into public.invitations (workspace_id, email, role, invited_by) values (ws, mail, invite_role, auth.uid()) returning token into tok;
  return tok;
end $$;

-- Interruptor de emergencia: con signups_enabled en false no se crean cuentas nuevas.
create function private.guard_signups() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.setting('signups_enabled', 'true') = 'false'::jsonb then
    raise exception 'signups_closed' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger on_auth_user_guard before insert on auth.users for each row execute function private.guard_signups();

-- ---------------------------------------------------------------- límites y alertas

-- Suma un golpe al contador de la ventana actual y devuelve cuántos lleva.
create function private.hit(b text, win integer) returns integer
language sql security definer set search_path = '' as $$
  insert into public.rate_counters (bucket, window_start, hits)
  values (b, to_timestamp(floor(extract(epoch from now()) / win) * win), 1)
  on conflict (bucket, window_start) do update set hits = public.rate_counters.hits + 1
  returning hits
$$;

-- Abre una alerta o, si ya hay una abierta con la misma llave, sube su cuenta. Devuelve true si es nueva.
create function private.raise_alert(k text, sev text, ttl text, det jsonb, dedupe text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  fresh boolean;
begin
  insert into public.alerts (kind, severity, title, detail, dedupe_key) values (k, sev, ttl, det, dedupe)
  on conflict (dedupe_key) where acked_at is null
  do update set count = public.alerts.count + 1, last_at = now(), detail = excluded.detail
  returning (xmax = 0) into fresh;
  return fresh;
end $$;

-- Muchas cuentas nuevas en una hora (bots o abuso).
create function private.watch_signups() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n integer := private.hit('signups', 3600);
  lim integer := coalesce((private.setting('alert_signups_per_hour', '50'))::text::integer, 50);
begin
  if n = lim then
    perform private.raise_alert('signup_spike', 'warn', format('%s cuentas nuevas en la última hora', n), jsonb_build_object('count', n), 'signup_spike:' || to_char(now(), 'YYYY-MM-DD"T"HH24'));
  end if;
  return new;
end $$;
create trigger on_auth_user_watch after insert on auth.users for each row execute function private.watch_signups();

-- ---------------------------------------------------------------- ingesta de tracking

-- ctx: lo que el servidor sabe de la petición. evs: [{t:'pv',...}, {t:'leave',...}, {t:'ev',...}].
-- Devuelve el id de visitante que debe guardar el navegador (puede cambiar si se reconoció a alguien que lo perdió),
-- si hay que buscar la red del prefijo y si se abrió una alerta nueva.
create function public.track_ingest(ctx jsonb, evs jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  vid uuid := (ctx ->> 'vid')::uuid;
  uid uuid := nullif(ctx ->> 'user_id', '')::uuid;
  known boolean;
  alias uuid;
  net public.ip_networks;
  n integer;
  lim integer := coalesce((private.setting('track_rate_per_min', '120'))::text::integer, 120);
  alerted boolean := false;
  e jsonb;
  first_pv jsonb;
begin
  if private.setting('tracking_enabled', 'true') = 'false'::jsonb then return jsonb_build_object('off', true); end if;
  if ctx ->> 'site' = 'app' and private.setting('track_app', 'true') = 'false'::jsonb then return jsonb_build_object('off', true); end if;

  -- Límite por IP: lo que pase de ahí no se guarda y abre una alerta.
  if ctx ->> 'ip_hash' is not null then
    n := private.hit('track:' || (ctx ->> 'ip_hash'), 60);
    if n > lim then
      if n = lim + 1 then
        alerted := private.raise_alert('track_flood', 'warn', format('Más de %s eventos por minuto desde %s', lim, coalesce(ctx ->> 'ip_prefix', '?')),
          jsonb_build_object('ip_prefix', ctx ->> 'ip_prefix', 'country', ctx ->> 'country', 'network', ctx ->> 'network'),
          'track_flood:' || (ctx ->> 'ip_hash'));
      end if;
      return jsonb_build_object('dropped', true, 'alerted', alerted);
    end if;
  end if;

  select * into net from public.ip_networks where prefix = ctx ->> 'ip_prefix';

  select true into known from public.visitors where id = vid;
  if known is null and (ctx ->> 'fresh')::boolean and ctx ->> 'fp' is not null
    and private.setting('merge_visitors', 'true') = 'true'::jsonb and coalesce(net.kind, '') <> 'edu' then
    -- Id recién creado en el navegador: si la misma huella se vio en las últimas 24 h, es la misma persona.
    select v.id into alias from public.visitors v where v.fp = ctx ->> 'fp' and v.last_seen > now() - interval '24 hours'
      order by v.last_seen desc limit 1;
    if alias is not null then vid := alias; known := true; end if;
  end if;

  select x into first_pv from jsonb_array_elements(evs) x where x ->> 't' = 'pv' limit 1;
  if known is null then
    insert into public.visitors (id, fp, first_site, first_path, first_referrer, first_source, country, lang, user_id)
    values (vid, ctx ->> 'fp', ctx ->> 'site', left(first_pv ->> 'path', 300), left(first_pv ->> 'ref', 300),
      left(first_pv ->> 'utm_source', 100), ctx ->> 'country', coalesce(first_pv ->> 'lang', ctx ->> 'browser_lang'), uid)
    on conflict (id) do nothing;
  else
    update public.visitors set last_seen = now(), fp = coalesce(ctx ->> 'fp', fp), user_id = coalesce(uid, user_id),
      country = coalesce(ctx ->> 'country', country),
      visits = visits + case when ctx ->> 'new_session' = 'true' then 1 else 0 end
    where id = vid;
  end if;

  for e in select * from jsonb_array_elements(evs) loop
    if e ->> 't' = 'pv' then
      insert into public.page_views (id, visitor_id, session_id, site, path, title, referrer, utm_source, utm_medium, utm_campaign,
        lang, browser_lang, country, region, city, lat, lon, timezone, ip_prefix, ip_hash, asn, network, network_kind,
        device, browser, os, screen, bot, is_new, user_id)
      values ((e ->> 'id')::uuid, vid, ctx ->> 'sid', ctx ->> 'site', left(e ->> 'path', 300), left(e ->> 'title', 200),
        left(e ->> 'ref', 300), left(e ->> 'utm_source', 100), left(e ->> 'utm_medium', 100), left(e ->> 'utm_campaign', 100),
        left(e ->> 'lang', 10), ctx ->> 'browser_lang', ctx ->> 'country', ctx ->> 'region', ctx ->> 'city',
        (ctx ->> 'lat')::numeric(6, 3), (ctx ->> 'lon')::numeric(7, 3), ctx ->> 'tz', ctx ->> 'ip_prefix', ctx ->> 'ip_hash',
        net.asn, net.name, net.kind, ctx ->> 'device', ctx ->> 'browser', ctx ->> 'os', ctx ->> 'screen',
        coalesce((ctx ->> 'bot')::boolean, false) or coalesce(net.kind, '') = 'hosting', known is null, uid)
      on conflict (id) do nothing;
    elsif e ->> 't' = 'leave' then
      update public.page_views set duration_ms = least(greatest((e ->> 'ms')::integer, 0), 6 * 3600 * 1000),
        scroll = least(greatest((e ->> 'scroll')::integer, 0), 100)
      where id = (e ->> 'id')::uuid and visitor_id = vid;
    elsif e ->> 't' = 'ev' then
      insert into public.events (visitor_id, session_id, site, user_id, name, path, props)
      values (vid, ctx ->> 'sid', ctx ->> 'site', uid, left(e ->> 'name', 40), left(e ->> 'path', 300), coalesce(e -> 'props', '{}'::jsonb));
    end if;
  end loop;

  return jsonb_build_object('vid', vid, 'lookup', net.prefix is null and ctx ->> 'ip_prefix' is not null, 'alerted', alerted);
end $$;

-- La red de un prefijo llegó (IPinfo): se guarda y se completa en las páginas vistas que la esperaban.
create function public.track_network(p text, a integer, nm text, dom text, k text, c text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ip_networks (prefix, asn, name, domain, kind, country) values (p, a, nm, dom, k, c)
  on conflict (prefix) do update set asn = excluded.asn, name = excluded.name, domain = excluded.domain, kind = excluded.kind,
    country = excluded.country, fetched_at = now();
  update public.page_views set asn = a, network = nm, network_kind = k, bot = bot or k = 'hosting'
  where ip_prefix = p and asn is null;
end $$;

-- Cada llamada a /api (menos /api/e): se guarda y se vigila el ritmo por IP, por llave y de errores.
create function public.log_api_request(r jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
  fresh boolean := false;
  out_alerts jsonb := '[]'::jsonb;
  lim integer := coalesce((private.setting('api_rate_per_min', '300'))::text::integer, 300);
  lim5 integer := coalesce((private.setting('alert_5xx_per_5min', '20'))::text::integer, 20);
begin
  insert into public.api_requests (route, method, status, ms, user_id, key_id, ip_prefix, ip_hash, country, error)
  values (left(r ->> 'route', 120), left(r ->> 'method', 10), (r ->> 'status')::integer, (r ->> 'ms')::integer,
    nullif(r ->> 'user_id', '')::uuid, nullif(r ->> 'key_id', '')::uuid, r ->> 'ip_prefix', r ->> 'ip_hash', r ->> 'country', left(r ->> 'error', 200));

  if r ->> 'ip_hash' is not null then
    n := private.hit('api:' || (r ->> 'ip_hash'), 60);
    if n = lim + 1 then
      fresh := private.raise_alert('api_flood', 'critical', format('Más de %s peticiones por minuto a la API desde %s', lim, coalesce(r ->> 'ip_prefix', '?')),
        jsonb_build_object('ip_prefix', r ->> 'ip_prefix', 'country', r ->> 'country', 'route', r ->> 'route'), 'api_flood:' || (r ->> 'ip_hash'));
      if fresh then out_alerts := out_alerts || jsonb_build_object('kind', 'api_flood', 'ip_prefix', r ->> 'ip_prefix'); end if;
    end if;
  end if;
  if nullif(r ->> 'key_id', '') is not null then
    n := private.hit('key:' || (r ->> 'key_id'), 60);
    if n = lim + 1 then
      fresh := private.raise_alert('key_flood', 'critical', format('Una llave de API pasó de %s peticiones por minuto', lim),
        jsonb_build_object('key_id', r ->> 'key_id', 'route', r ->> 'route'), 'key_flood:' || (r ->> 'key_id'));
      if fresh then out_alerts := out_alerts || jsonb_build_object('kind', 'key_flood', 'key_id', r ->> 'key_id'); end if;
    end if;
  end if;
  if (r ->> 'status')::integer >= 500 then
    n := private.hit('api:5xx', 300);
    if n = lim5 then
      fresh := private.raise_alert('api_errors', 'critical', format('%s errores del servidor en 5 minutos', n),
        jsonb_build_object('route', r ->> 'route', 'error', r ->> 'error'), 'api_errors:' || to_char(now(), 'YYYY-MM-DD"T"HH24'));
      if fresh then out_alerts := out_alerts || jsonb_build_object('kind', 'api_errors'); end if;
    end if;
  end if;
  return jsonb_build_object('alerts', out_alerts);
end $$;

-- Un evento de Resend (webhook): actualiza el estado del correo. El orden de importancia evita que "delivered" tape
-- un "bounced" que llegó antes.
create function public.email_event(eid text, typ text, at_ timestamptz, payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  st text := replace(typ, 'email.', '');
  rank_new integer;
  cur text;
begin
  rank_new := case st when 'complained' then 6 when 'bounced' then 5 when 'failed' then 5 when 'clicked' then 4 when 'opened' then 3
    when 'delivered' then 2 when 'delivery_delayed' then 1 else 0 end;
  insert into public.email_log (id, at, to_email, sender, subject, type, status, last_event_at, events)
  values (eid, coalesce((payload ->> 'created_at')::timestamptz, at_), payload -> 'to' ->> 0, payload ->> 'from', payload ->> 'subject',
    (select t ->> 'value' from jsonb_array_elements(coalesce(payload -> 'tags', '[]'::jsonb)) t where t ->> 'name' = 'type' limit 1),
    st, at_, jsonb_build_array(jsonb_build_object('type', st, 'at', at_)))
  on conflict (id) do update set
    events = public.email_log.events || jsonb_build_array(jsonb_build_object('type', st, 'at', at_)),
    last_event_at = greatest(public.email_log.last_event_at, at_),
    status = case when rank_new >= (case public.email_log.status when 'complained' then 6 when 'bounced' then 5 when 'failed' then 5
      when 'clicked' then 4 when 'opened' then 3 when 'delivered' then 2 when 'delivery_delayed' then 1 else 0 end)
      then st else public.email_log.status end
  returning status into cur;
  if st in ('bounced', 'complained') then
    perform private.raise_alert('email_' || st, case when st = 'complained' then 'critical' else 'warn' end,
      case when st = 'complained' then 'Un correo se marcó como spam' else 'Un correo rebotó' end,
      jsonb_build_object('to', payload -> 'to' ->> 0, 'subject', payload ->> 'subject'), 'email_' || st || ':' || to_char(now(), 'YYYY-MM-DD'));
  end if;
  return cur;
end $$;

-- ---------------------------------------------------------------- lecturas del panel

create function public.admin_overview(p_days integer) returns jsonb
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
      'users', (select count(*) from auth.users),
      'signups', (select count(*) from auth.users where created_at >= since),
      'signups_prev', (select count(*) from auth.users where created_at >= prev and created_at < since),
      'dau', (select count(distinct user_id) from public.events where at > now() - interval '1 day' and user_id is not null),
      'wau', (select count(distinct user_id) from public.events where at > now() - interval '7 days' and user_id is not null),
      'mau', (select count(distinct user_id) from public.events where at > now() - interval '30 days' and user_id is not null),
      'live', (select count(distinct visitor_id) from public.page_views where at > now() - interval '5 minutes' and not bot),
      'diagrams', (select count(*) from public.diagrams where deleted_at is null),
      'diagrams_new', (select count(*) from public.diagrams where created_at >= since),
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
        'app', (select count(distinct who) from cur where site = 'app' and date_trunc('day', at) = d),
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

create function public.admin_traffic(p_days integer, site_ text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  since timestamptz := now() - make_interval(days => p_days);
  out jsonb;
begin
  with cur as (
    select p.*, coalesce(v.user_id::text, v.id::text) as who from public.page_views p join public.visitors v on v.id = p.visitor_id
    where p.at >= since and not p.bot and (site_ is null or p.site = site_)
  )
  select jsonb_build_object(
    'countries', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(country, '??') country, count(distinct who) visitors, count(*) pv,
      count(distinct who) filter (where lang = 'es') es, count(distinct who) filter (where lang = 'en') en
      from cur group by 1 order by 2 desc limit 60) x),
    'points', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select city, country, round(lat, 1) lat, round(lon, 1) lon,
      count(distinct who) filter (where lang = 'es') es, count(distinct who) filter (where lang = 'en') en,
      count(distinct who) filter (where coalesce(lang, '') not in ('es', 'en')) other, count(distinct who) visitors
      from cur where lat is not null group by 1, 2, 3, 4 order by visitors desc limit 400) x),
    'langs', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(lang, '?') lang, count(distinct who) visitors, count(*) pv from cur group by 1 order by 2 desc) x),
    'browser_langs', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(split_part(browser_lang, '-', 1), '?') lang, count(distinct who) visitors from cur group by 1 order by 2 desc limit 12) x),
    'paths', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select site, path, count(*) pv, count(distinct who) visitors,
      coalesce(avg(duration_ms) filter (where duration_ms is not null), 0)::bigint avg_ms, coalesce(avg(scroll) filter (where scroll is not null), 0)::int avg_scroll
      from cur group by 1, 2 order by 3 desc limit 40) x),
    'entries', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select path, count(*) sessions from (select distinct on (session_id) session_id, path from cur order by session_id, at) s group by 1 order by 2 desc limit 15) x),
    'referrers', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(nullif(referrer, ''), 'directo') referrer, count(distinct who) visitors from cur group by 1 order by 2 desc limit 25) x),
    'campaigns', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select utm_source source, coalesce(utm_medium, '') medium, coalesce(utm_campaign, '') campaign, count(distinct who) visitors
      from cur where utm_source is not null group by 1, 2, 3 order by 4 desc limit 25) x),
    'devices', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(device, '?') k, count(distinct who) visitors from cur group by 1 order by 2 desc) x),
    'browsers', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(browser, '?') k, count(distinct who) visitors from cur group by 1 order by 2 desc limit 10) x),
    'os', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(os, '?') k, count(distinct who) visitors from cur group by 1 order by 2 desc limit 10) x),
    'networks', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(network, 'Sin identificar') network, max(asn) asn, coalesce(max(network_kind), '?') kind,
      max(country) country, count(distinct who) visitors, count(distinct ip_prefix) prefixes from cur group by 1 order by 5 desc limit 40) x),
    'network_kinds', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(network_kind, '?') k, count(distinct who) visitors from cur group by 1 order by 2 desc) x),
    'hours', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select extract(isodow from at at time zone coalesce(timezone, 'UTC'))::int dow,
      extract(hour from at at time zone coalesce(timezone, 'UTC'))::int h, count(*) pv from cur group by 1, 2) x),
    'returning', jsonb_build_object('new', (select count(distinct who) from cur where is_new), 'returning', (select count(distinct who) from cur c where not c.is_new
      and not exists (select 1 from cur c2 where c2.visitor_id = c.visitor_id and c2.is_new))),
    'bots', (select count(*) from public.page_views where at >= since and bot and (site_ is null or site = site_)),
    'recent', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select p.at, p.site, p.path, p.lang, p.country, p.city, p.ip_prefix, p.network, p.network_kind,
      p.device, p.browser, p.os, p.referrer, p.duration_ms, p.is_new, p.visitor_id, p.user_id, u.email
      from public.page_views p left join auth.users u on u.id = p.user_id
      where p.at >= since and (site_ is null or p.site = site_) order by p.at desc limit 80) x)
  ) into out;
  return out;
end $$;

create function public.admin_editor(p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with ev as (select * from public.events where at >= now() - make_interval(days => p_days) and site = 'app'),
  usage as (select * from ev where name = 'usage'),
  days_ as (select generate_series(date_trunc('day', now() - make_interval(days => p_days)), date_trunc('day', now()), interval '1 day') d)
  select jsonb_build_object(
    'active', (select coalesce(jsonb_agg(jsonb_build_object('d', to_char(d, 'YYYY-MM-DD'),
      'users', (select count(distinct user_id) from ev where date_trunc('day', at) = d and user_id is not null),
      'guests', (select count(distinct visitor_id) from ev where date_trunc('day', at) = d and user_id is null),
      'minutes', (select coalesce(sum((props ->> 'active_ms')::bigint), 0) / 60000 from usage where date_trunc('day', at) = d)
    ) order by d), '[]'::jsonb) from days_),
    'events', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select name, count(*) n, count(distinct coalesce(user_id::text, visitor_id::text)) people
      from ev where name <> 'usage' group by 1 order by 2 desc) x),
    'actions', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (select k, sum(v::bigint) n
      from usage, jsonb_each_text(props -> 'n') as t(k, v) group by k) x),
    'stereotypes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select k stereotype, sum(v::bigint) n
      from usage, jsonb_each_text(props -> 'nodes') as t(k, v) group by k order by 2 desc limit 25) x),
    'exports', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select props ->> 'format' format, count(*) n from ev where name = 'export' group by 1 order by 2 desc) x),
    'opens', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(props ->> 'origin', '?') origin, count(*) n from ev where name = 'editor_open' group by 1 order by 2 desc) x),
    'active_minutes', (select coalesce(sum((props ->> 'active_ms')::bigint), 0) / 60000 from usage),
    'sessions', (select count(distinct session_id) from usage),
    'frameworks', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select framework, count(*) n from public.projects group by 1 order by 2 desc) x),
    'diagrams', jsonb_build_object(
      'total', (select count(*) from public.diagrams where deleted_at is null),
      'trash', (select count(*) from public.diagrams where deleted_at is not null),
      'new', (select count(*) from public.diagrams where created_at >= now() - make_interval(days => p_days)),
      'updated', (select count(*) from public.diagrams where updated_at >= now() - make_interval(days => p_days)),
      'projects', (select count(*) from public.projects),
      'shares', (select count(*) from public.diagram_shares where revoked_at is null),
      'avg_nodes', (select coalesce(round(avg((stats ->> 'nodes')::int)), 0) from public.diagrams where deleted_at is null),
      'size_mb', (select coalesce(round(sum(pg_column_size(doc)) / 1048576.0, 2), 0) from public.diagrams)
    ),
    'top_users', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select u.id, u.email, p.name, sum((e.props ->> 'active_ms')::bigint) / 60000 minutes,
      count(distinct e.session_id) sessions from usage e join auth.users u on u.id = e.user_id left join public.profiles p on p.id = u.id
      group by 1, 2, 3 order by 4 desc limit 15) x),
    'recent', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select e.at, e.name, e.props, e.user_id, u.email from ev e left join auth.users u on u.id = e.user_id
      where e.name <> 'usage' order by e.at desc limit 60) x)
  )
$$;

create function public.admin_users(p_q text, p_filter text, p_limit integer, p_offset integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with base as (
    select u.id, u.email::text email, u.created_at, u.last_sign_in_at, u.banned_until, u.email_confirmed_at,
      coalesce(u.raw_app_meta_data ->> 'provider', 'email') provider, p.name, p.locale,
      w.plan, w.plan_source, w.plan_grant_until, w.subscription_status,
      (select count(*) from public.workspace_members m where m.user_id = u.id) workspaces,
      (select count(*) from public.diagrams d where d.created_by = u.id and d.deleted_at is null) diagrams,
      (select max(e.at) from public.events e where e.user_id = u.id) last_seen,
      (select v.country from public.visitors v where v.user_id = u.id order by v.last_seen desc limit 1) country,
      exists (select 1 from public.admins a where a.user_id = u.id) is_admin,
      exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified') or coalesce((u.raw_app_meta_data ->> 'mfa_email')::boolean, false) mfa
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.workspaces w on w.owner_id = u.id and w.kind = 'personal'
    where (p_q is null or p_q = '' or u.email ilike '%' || p_q || '%' or p.name ilike '%' || p_q || '%' or u.id::text = p_q)
  ), f as (
    select * from base where p_filter is null or p_filter = 'all'
      or (p_filter = 'paid' and plan <> 'free') or (p_filter = 'granted' and plan_source = 'grant')
      or (p_filter = 'banned' and banned_until > now()) or (p_filter = 'admins' and is_admin)
      or (p_filter = 'active' and last_seen > now() - interval '7 days') or (p_filter = 'unconfirmed' and email_confirmed_at is null)
  )
  select jsonb_build_object('total', (select count(*) from f),
    'rows', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select * from f order by created_at desc limit p_limit offset p_offset) x))
$$;

create function public.admin_user(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'user', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
      'banned_until', u.banned_until, 'email_confirmed_at', u.email_confirmed_at, 'providers', (select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = u.id),
      'name', p.name, 'locale', p.locale, 'framework', p.framework,
      'mfa_totp', exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
      'mfa_email', coalesce((u.raw_app_meta_data ->> 'mfa_email')::boolean, false),
      'is_admin', exists (select 1 from public.admins a where a.user_id = u.id))
      from auth.users u left join public.profiles p on p.id = u.id where u.id = uid),
    'workspaces', (select coalesce(jsonb_agg(x order by x.kind desc, x.name), '[]'::jsonb) from (
      select w.id, w.kind, w.name, w.plan, w.seats, w.billing_plan, w.billing_seats, w.plan_source, w.plan_grant_until, w.subscription_status,
        w.current_period_end, w.cancel_at_period_end, w.stripe_customer_id, m.role, w.owner_id = uid is_owner,
        (select count(*) from public.workspace_members m2 where m2.workspace_id = w.id) members,
        (select count(*) from public.diagrams d where d.workspace_id = w.id and d.deleted_at is null) diagrams,
        (select coalesce(jsonb_agg(g order by g.created_at desc), '[]'::jsonb) from (select pg.id, pg.plan, pg.seats, pg.starts_at, pg.expires_at, pg.note,
          pg.created_at, pg.revoked_at, gb.email granted_by from public.plan_grants pg left join auth.users gb on gb.id = pg.granted_by where pg.workspace_id = w.id) g) grants
      from public.workspace_members m join public.workspaces w on w.id = m.workspace_id where m.user_id = uid) x),
    'visits', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select p.at, p.site, p.path, p.country, p.city, p.ip_prefix, p.network, p.device, p.browser, p.os
      from public.page_views p where p.user_id = uid or p.visitor_id in (select v.id from public.visitors v where v.user_id = uid) order by p.at desc limit 40) x),
    'first_touch', (select jsonb_build_object('first_seen', v.first_seen, 'first_path', v.first_path, 'first_referrer', v.first_referrer, 'first_source', v.first_source)
      from public.visitors v where v.user_id = uid order by v.first_seen limit 1),
    'events', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select e.at, e.name, e.props from public.events e where e.user_id = uid and e.name <> 'usage' order by e.at desc limit 40) x),
    'usage', (select jsonb_build_object('minutes_30d', coalesce(sum((e.props ->> 'active_ms')::bigint), 0) / 60000, 'sessions_30d', count(distinct e.session_id))
      from public.events e where e.user_id = uid and e.name = 'usage' and e.at > now() - interval '30 days'),
    'keys', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select k.id, k.name, k.prefix, k.created_at, k.last_used_at, k.revoked_at from public.api_keys k where k.user_id = uid) x),
    'emails', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select l.at, l.type, l.subject, l.status from public.email_log l
      where l.user_id = uid or l.to_email = (select u.email::text from auth.users u where u.id = uid) order by l.at desc limit 20) x)
  )
$$;

create function public.admin_api(p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with r as (select * from public.api_requests where at >= now() - make_interval(days => p_days)),
  days_ as (select generate_series(date_trunc('day', now() - make_interval(days => p_days)), date_trunc('day', now()), interval '1 day') d)
  select jsonb_build_object(
    'totals', jsonb_build_object('requests', (select count(*) from r), 'errors', (select count(*) from r where status >= 500),
      'client_errors', (select count(*) from r where status between 400 and 499), 'mcp', (select count(*) from r where route like '/api/mcp%'),
      'p95_ms', (select coalesce(percentile_cont(0.95) within group (order by ms), 0)::int from r),
      'rate_limited', (select count(*) from r where status = 429)),
    'series', (select coalesce(jsonb_agg(jsonb_build_object('d', to_char(d, 'YYYY-MM-DD'),
      'ok', (select count(*) from r where date_trunc('day', at) = d and status < 400),
      'c4', (select count(*) from r where date_trunc('day', at) = d and status between 400 and 499),
      'c5', (select count(*) from r where date_trunc('day', at) = d and status >= 500)) order by d), '[]'::jsonb) from days_),
    'routes', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select route, count(*) n, count(*) filter (where status >= 500) errors,
      count(*) filter (where status between 400 and 499) client_errors,
      percentile_cont(0.5) within group (order by ms)::int p50, percentile_cont(0.95) within group (order by ms)::int p95
      from r group by 1 order by 2 desc) x),
    'callers', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select r.ip_prefix, max(r.country) country, count(*) n, count(distinct r.user_id) users,
      max(n.name) network from r left join public.ip_networks n on n.prefix = r.ip_prefix group by 1 order by 3 desc limit 20) x),
    'keys', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select k.id, k.name, k.prefix, k.created_at, k.last_used_at, k.revoked_at, u.email,
      (select count(*) from r where r.key_id = k.id) n from public.api_keys k join auth.users u on u.id = k.user_id order by k.last_used_at desc nulls last limit 50) x),
    'errors', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select at, route, method, status, error, ms, ip_prefix from r where status >= 500 or status = 429 order by at desc limit 50) x)
  )
$$;

create function public.admin_emails(p_days integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (select * from public.email_log where at >= now() - make_interval(days => p_days))
  select jsonb_build_object(
    'status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from l group by 1) x),
    'types', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select coalesce(type, 'auth') type, count(*) n,
      count(*) filter (where status in ('delivered', 'opened', 'clicked')) delivered, count(*) filter (where status in ('bounced', 'failed', 'complained')) failed
      from l group by 1 order by 2 desc) x),
    'recent', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select id, at, to_email, sender, type, subject, status, last_event_at, events from l order by at desc limit 150) x)
  )
$$;

-- Cierra todas las sesiones de una cuenta (el panel lo usa al suspender o si una cuenta parece comprometida).
create function public.admin_sign_out(uid uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = uid
$$;

-- ---------------------------------------------------------------- mantenimiento (pg_cron)

create function private.maintenance() returns void
language plpgsql security definer set search_path = '' as $$
declare
  keep integer := coalesce((private.setting('retention_days', '180'))::text::integer, 180);
begin
  -- Los planes otorgados que vencieron dejan de contar.
  update public.workspaces set billing_plan = billing_plan
  where plan_source = 'grant' and plan_grant_until is not null and plan_grant_until <= now();
  delete from public.rate_counters where window_start < now() - interval '2 hours';
  delete from public.page_views where at < now() - make_interval(days => keep);
  delete from public.events where at < now() - make_interval(days => keep);
  delete from public.api_requests where at < now() - make_interval(days => keep);
  delete from public.visitors v where v.last_seen < now() - make_interval(days => keep) and v.user_id is null;
  delete from public.alerts where acked_at is not null and acked_at < now() - interval '90 days';
end $$;

select cron.schedule('euml-maintenance', '7 * * * *', $$select private.maintenance()$$);

-- ---------------------------------------------------------------- seguridad

alter table public.app_settings enable row level security;
alter table public.admins enable row level security;
alter table public.admin_audit enable row level security;
alter table public.visitors enable row level security;
alter table public.page_views enable row level security;
alter table public.events enable row level security;
alter table public.ip_networks enable row level security;
alter table public.api_requests enable row level security;
alter table public.rate_counters enable row level security;
alter table public.alerts enable row level security;
alter table public.email_log enable row level security;
alter table public.plan_grants enable row level security;

-- Solo la llave de servicio (la API); el navegador no ve nada de esto.
grant select, insert, update, delete on public.app_settings, public.admins, public.admin_audit, public.visitors, public.page_views,
  public.events, public.ip_networks, public.api_requests, public.rate_counters, public.alerts, public.email_log, public.plan_grants to service_role;
revoke all on public.app_settings, public.admins, public.admin_audit, public.visitors, public.page_views, public.events, public.ip_networks,
  public.api_requests, public.rate_counters, public.alerts, public.email_log, public.plan_grants from anon, authenticated;

revoke execute on function private.setting(text, jsonb), private.apply_plan(), private.workspaces_seed_billing(), private.grants_touch(),
  private.guard_signups(), private.hit(text, integer), private.raise_alert(text, text, text, jsonb, text), private.watch_signups(),
  private.maintenance() from public, anon, authenticated;
revoke execute on function public.track_ingest(jsonb, jsonb), public.track_network(text, integer, text, text, text, text),
  public.log_api_request(jsonb), public.email_event(text, text, timestamptz, jsonb), public.admin_overview(integer),
  public.admin_traffic(integer, text), public.admin_editor(integer), public.admin_users(text, text, integer, integer),
  public.admin_user(uuid), public.admin_api(integer), public.admin_emails(integer), public.admin_sign_out(uuid) from public, anon, authenticated;
grant execute on function public.track_ingest(jsonb, jsonb), public.track_network(text, integer, text, text, text, text),
  public.log_api_request(jsonb), public.email_event(text, text, timestamptz, jsonb), public.admin_overview(integer),
  public.admin_traffic(integer, text), public.admin_editor(integer), public.admin_users(text, text, integer, integer),
  public.admin_user(uuid), public.admin_api(integer), public.admin_emails(integer), public.admin_sign_out(uuid) to service_role;
