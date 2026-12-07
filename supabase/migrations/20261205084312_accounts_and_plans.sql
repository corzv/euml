-- eUML: cuentas, espacios de trabajo, planes y diagramas en la nube.
--
-- Modelo
--   Cada persona tiene un espacio Personal (se crea solo al registrarse). Los equipos son espacios de tipo team.
--   El plan vive en el espacio, no en la persona: Personal puede ser free o pro; un equipo es team (o free mientras no paga).
--   Proyectos, diagramas y actividad pertenecen a un espacio. El documento .euml completo va en diagrams.doc (jsonb).
--
-- Seguridad
--   RLS en todas las tablas. Lo que toca dinero (plan, asientos, ids de Stripe) solo lo escribe el servidor con la
--   llave de servicio (webhooks de Stripe); el navegador no puede cambiarlo aunque sea dueño del espacio.
--   Las acciones con reglas (crear equipo, invitar, aceptar) son funciones security definer con sus propias comprobaciones.
--   Los errores salen como códigos en inglés (free_limit, seats_full...): el editor los traduce al mostrarlos.
--
-- Límites (se cumplen en la base, no solo en la interfaz)
--   free: 3 diagramas en la nube (sin contar la papelera). pro y team: sin límite.
--   team: invitar solo con el plan activo y sin pasar del número de asientos pagados.

-- ---------------------------------------------------------------- tipos

create type public.plan_tier as enum ('free', 'pro', 'team');
create type public.member_role as enum ('owner', 'admin', 'editor', 'commenter', 'viewer');

-- ---------------------------------------------------------------- tablas

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  avatar_seed text not null default substr(md5(random()::text), 1, 8),
  framework text not null default 'kruchten',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('personal', 'team')),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users (id) on delete cascade,
  plan public.plan_tier not null default 'free',
  -- Asientos pagados (team). Personal siempre 1.
  seats integer not null default 1 check (seats >= 1),
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  subscription_status text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Un solo espacio Personal por persona.
create unique index workspaces_one_personal on public.workspaces (owner_id) where kind = 'personal';

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'editor',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user on public.workspace_members (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  role public.member_role not null default 'editor' check (role <> 'owner'),
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz
);
create index invitations_workspace on public.invitations (workspace_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  framework text not null,
  views jsonb not null default '[]'::jsonb,
  pinned boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_workspace on public.projects (workspace_id);

create table public.diagrams (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  view_key text,
  title text not null check (char_length(title) between 1 and 200),
  doc jsonb not null,
  -- Cifras para la lista sin descargar el documento.
  stats jsonb not null default '{"nodes":0,"edges":0,"zones":0}'::jsonb,
  pinned boolean not null default false,
  opened_at timestamptz,
  deleted_at timestamptz,
  -- Sube en cada guardado: el cliente detecta si otra pestaña o persona guardó antes.
  version integer not null default 1,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 2 MB por documento: de sobra para un diagrama y un tope contra abusos.
  constraint diagrams_doc_size check (pg_column_size(doc) <= 2097152)
);
create index diagrams_workspace on public.diagrams (workspace_id) where deleted_at is null;
create index diagrams_project on public.diagrams (project_id);

create table public.activity (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  text text not null check (char_length(text) <= 300),
  diagram_id uuid references public.diagrams (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  at timestamptz not null default now()
);
create index activity_workspace_at on public.activity (workspace_id, at desc);

-- Llaves para la API y el MCP. Solo se guarda el hash; la llave completa se muestra una vez al crearla (la crea el servidor).
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  prefix text not null,
  hash text not null unique,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index api_keys_user on public.api_keys (user_id);

-- Eventos de Stripe ya procesados: el webhook puede llegar repetido.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- utilidades

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger workspaces_touch before update on public.workspaces for each row execute function public.touch_updated_at();
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();

-- Rol de la persona actual en un espacio (null si no es miembro). security definer: lo usan las políticas sin recursión.
create function public.role_in(ws uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.workspace_members m where m.workspace_id = ws and m.user_id = auth.uid()
$$;

create function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = auth.uid())
$$;

create function public.can_edit(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.role_in(ws) in ('owner', 'admin', 'editor'), false)
$$;

create function public.can_admin(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.role_in(ws) in ('owner', 'admin'), false)
$$;

-- ---------------------------------------------------------------- alta de cuenta

-- Al registrarse: su perfil (con el nombre que traiga GitHub o Google), su espacio Personal y su lugar como dueño.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
  display text := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'user_name', ''),
    split_part(new.email, '@', 1),
    ''
  );
begin
  insert into public.profiles (id, name) values (new.id, left(display, 80));
  insert into public.workspaces (kind, name, owner_id) values ('personal', 'Personal', new.id) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, new.id, 'owner');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- límites del plan

-- free: hasta 3 diagramas en la nube por espacio (la papelera no cuenta). Se revisa al crear y al sacar de la papelera.
create function public.enforce_diagram_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.plan_tier;
  n integer;
begin
  if tg_op = 'UPDATE' and not (old.deleted_at is not null and new.deleted_at is null) then
    return new;
  end if;
  if new.deleted_at is not null then
    return new;
  end if;
  select w.plan into p from public.workspaces w where w.id = new.workspace_id;
  if p = 'free' then
    select count(*) into n from public.diagrams d
      where d.workspace_id = new.workspace_id and d.deleted_at is null and d.id <> new.id;
    if n >= 3 then
      raise exception 'free_limit' using errcode = 'P0001', hint = 'The Free plan keeps up to 3 diagrams in the cloud.';
    end if;
  end if;
  return new;
end $$;

create trigger diagrams_limit before insert or update of deleted_at on public.diagrams
  for each row execute function public.enforce_diagram_limit();

-- Cada guardado sube la versión y anota quién y cuándo. El espacio de un diagrama no cambia.
create function public.diagrams_on_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.workspace_id <> old.workspace_id then
    raise exception 'diagram_workspace_immutable' using errcode = 'P0001';
  end if;
  if new.doc is distinct from old.doc then
    new.version := old.version + 1;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger diagrams_update before update on public.diagrams for each row execute function public.diagrams_on_update();

-- Un proyecto y sus diagramas viven en el mismo espacio.
create function public.diagrams_same_workspace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.project_id is not null and not exists (
    select 1 from public.projects p where p.id = new.project_id and p.workspace_id = new.workspace_id
  ) then
    raise exception 'project_other_workspace' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger diagrams_project_check before insert or update of project_id on public.diagrams
  for each row execute function public.diagrams_same_workspace();

-- ---------------------------------------------------------------- equipos e invitaciones

-- Crea un equipo con quien lo pide como dueño. Empieza en free; el plan team llega con el pago (webhook de Stripe).
create function public.create_team(team_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if char_length(trim(team_name)) = 0 then raise exception 'team_name_required' using errcode = 'P0001'; end if;
  insert into public.workspaces (kind, name, owner_id, seats) values ('team', left(trim(team_name), 80), auth.uid(), 2) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, auth.uid(), 'owner');
  return ws;
end $$;

-- Invita por correo. Solo dueños y admins, solo con Team activo y sin pasar de los asientos (miembros + invitaciones vigentes).
create function public.invite_member(ws uuid, invite_email text, invite_role public.member_role default 'editor') returns text
language plpgsql security definer set search_path = '' as $$
declare
  w public.workspaces;
  used integer;
  tok text;
  mail text := lower(trim(invite_email));
begin
  if not public.can_admin(ws) then raise exception 'not_admin' using errcode = '42501'; end if;
  if invite_role = 'owner' then raise exception 'invite_owner_role' using errcode = 'P0001'; end if;
  select * into w from public.workspaces where id = ws;
  if w.kind <> 'team' or w.plan <> 'team' or coalesce(w.subscription_status, '') not in ('active', 'trialing') then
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

-- Acepta una invitación con su token. Debe usarse con la cuenta del correo invitado.
create function public.accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitations;
  mail text;
  w public.workspaces;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select * into inv from public.invitations where token = invite_token;
  if inv.id is null or inv.accepted_at is not null or inv.expires_at < now() then
    raise exception 'invite_invalid' using errcode = 'P0001', hint = 'The invitation was already used or expired.';
  end if;
  select lower(email) into mail from auth.users where id = auth.uid();
  if mail is distinct from inv.email then
    raise exception 'invite_email' using errcode = 'P0001', hint = 'The invitation is for another email.';
  end if;
  select * into w from public.workspaces where id = inv.workspace_id;
  if (select count(*) from public.workspace_members m where m.workspace_id = w.id) >= w.seats then
    raise exception 'seats_full' using errcode = 'P0001', hint = 'The team has no free seats.';
  end if;
  insert into public.workspace_members (workspace_id, user_id, role) values (inv.workspace_id, auth.uid(), inv.role)
    on conflict (workspace_id, user_id) do nothing;
  update public.invitations set accepted_at = now() where id = inv.id;
  return inv.workspace_id;
end $$;

-- Lo que se ve de una invitación antes de aceptarla (nombre del equipo y quién invita), sin ser miembro todavía.
create function public.invitation_preview(invite_token text)
returns table (workspace_name text, invited_by_name text, email text, role public.member_role, expired boolean)
language sql stable security definer set search_path = '' as $$
  select w.name, p.name, i.email, i.role, (i.accepted_at is not null or i.expires_at < now())
  from public.invitations i
  join public.workspaces w on w.id = i.workspace_id
  left join public.profiles p on p.id = i.invited_by
  where i.token = invite_token
$$;

-- Miembros de un espacio con su correo (solo para quien es miembro).
create function public.workspace_people(ws uuid)
returns table (user_id uuid, name text, avatar_seed text, email text, role public.member_role, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.name, p.avatar_seed, u.email::text, m.role, m.created_at
  from public.workspace_members m
  join public.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.workspace_id = ws and public.is_member(ws)
  order by m.created_at
$$;

-- Uso del espacio para mostrar el límite del plan.
create function public.workspace_usage(ws uuid) returns table (diagrams integer, members integer, pending_invites integer)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.diagrams d where d.workspace_id = ws and d.deleted_at is null),
    (select count(*)::int from public.workspace_members m where m.workspace_id = ws),
    (select count(*)::int from public.invitations i where i.workspace_id = ws and i.accepted_at is null and i.expires_at > now())
  where public.is_member(ws)
$$;

-- El dueño no puede quedarse fuera ni cambiar su propio rol desde la tabla.
-- Al borrar el equipo o la cuenta, la cascada sí se lleva su fila (el espacio o la persona ya no existen).
create function public.members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.role = 'owner'
      and exists (select 1 from public.workspaces w where w.id = old.workspace_id)
      and exists (select 1 from auth.users u where u.id = old.user_id) then
      raise exception 'owner_cannot_leave' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if old.role = 'owner' or new.role = 'owner' then
    raise exception 'owner_role_locked' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger members_guard before update or delete on public.workspace_members
  for each row execute function public.members_guard();

-- ---------------------------------------------------------------- RLS

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;
alter table public.projects enable row level security;
alter table public.diagrams enable row level security;
alter table public.activity enable row level security;
alter table public.api_keys enable row level security;
alter table public.stripe_events enable row level security;

-- Perfiles: el propio y los de quienes comparten un espacio contigo.
create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = auth.uid() and b.user_id = profiles.id
  )
);
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Espacios: los ve quien es miembro; el nombre lo cambia quien administra. Plan y Stripe no se pueden escribir desde aquí.
create policy workspaces_read on public.workspaces for select to authenticated using (public.is_member(id));
create policy workspaces_rename on public.workspaces for update to authenticated using (public.can_admin(id)) with check (public.can_admin(id));
-- Solo el dueño borra un equipo (el Personal no se borra).
create policy workspaces_delete on public.workspaces for delete to authenticated using (owner_id = auth.uid() and kind = 'team');

-- Miembros: se ven entre sí; quien administra cambia roles y saca gente; cualquiera puede salir.
create policy members_read on public.workspace_members for select to authenticated using (public.is_member(workspace_id));
create policy members_update on public.workspace_members for update to authenticated using (public.can_admin(workspace_id)) with check (public.can_admin(workspace_id));
create policy members_delete on public.workspace_members for delete to authenticated using (user_id = auth.uid() or public.can_admin(workspace_id));

-- Invitaciones: las ve y las cancela quien administra (se crean y aceptan con las funciones de arriba).
create policy invitations_read on public.invitations for select to authenticated using (public.can_admin(workspace_id));
create policy invitations_delete on public.invitations for delete to authenticated using (public.can_admin(workspace_id));

-- Proyectos y diagramas: leen los miembros; escriben dueños, admins y editores.
create policy projects_read on public.projects for select to authenticated using (public.is_member(workspace_id));
create policy projects_insert on public.projects for insert to authenticated with check (public.can_edit(workspace_id) and created_by = auth.uid());
create policy projects_update on public.projects for update to authenticated using (public.can_edit(workspace_id)) with check (public.can_edit(workspace_id));
create policy projects_delete on public.projects for delete to authenticated using (public.can_edit(workspace_id));

create policy diagrams_read on public.diagrams for select to authenticated using (public.is_member(workspace_id));
create policy diagrams_insert on public.diagrams for insert to authenticated with check (public.can_edit(workspace_id) and created_by = auth.uid());
create policy diagrams_update on public.diagrams for update to authenticated using (public.can_edit(workspace_id)) with check (public.can_edit(workspace_id));
create policy diagrams_delete on public.diagrams for delete to authenticated using (public.can_edit(workspace_id));

create policy activity_read on public.activity for select to authenticated using (public.is_member(workspace_id));
create policy activity_insert on public.activity for insert to authenticated with check (public.can_edit(workspace_id) and user_id = auth.uid());

-- Llaves de API: cada quien ve y revoca las suyas; las crea el servidor.
create policy api_keys_read on public.api_keys for select to authenticated using (user_id = auth.uid());
create policy api_keys_revoke on public.api_keys for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- stripe_events: sin políticas; solo la llave de servicio.

-- ---------------------------------------------------------------- permisos

-- En este proyecto las tablas y funciones nuevas no se exponen solas a la Data API: cada permiso va explícito y mínimo.
-- RLS decide qué filas; estos GRANT, qué tablas, columnas y funciones. anon no toca nada salvo ver una invitación.

-- El servidor (llave secreta) puede todo; es quien escribe planes, Stripe y llaves.
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role, authenticated;

-- Perfiles: leer y cambiar el propio (nombre, avatar y marco).
grant select on public.profiles to authenticated;
grant update (name, avatar_seed, framework) on public.profiles to authenticated;
-- Espacios: leer, renombrar y borrar un equipo propio. Plan, asientos e ids de Stripe no se escriben desde el navegador.
grant select, delete on public.workspaces to authenticated;
grant update (name) on public.workspaces to authenticated;
-- Miembros: leer, cambiar el rol y salir o sacar a alguien (las altas van por accept_invitation).
grant select, delete on public.workspace_members to authenticated;
grant update (role) on public.workspace_members to authenticated;
-- Invitaciones: ver y cancelar (se crean con invite_member).
grant select, delete on public.invitations to authenticated;
-- Proyectos y diagramas: todo, filtrado por RLS según el rol.
grant select, insert, update, delete on public.projects, public.diagrams to authenticated;
grant select, insert on public.activity to authenticated;
-- Llaves: ver las propias y revocarlas (las crea el servidor).
grant select on public.api_keys to authenticated;
grant update (revoked_at) on public.api_keys to authenticated;
-- stripe_events: solo service_role.

-- Funciones: las de RLS las evalúan las políticas con el rol de quien consulta; las acciones se llaman como RPC con sesión.
-- Solo las funciones de esta migración (en public también vive rls_auto_enable, de Supabase, que no se toca).
revoke execute on function public.touch_updated_at(), public.role_in(uuid), public.is_member(uuid), public.can_edit(uuid),
  public.can_admin(uuid), public.handle_new_user(), public.enforce_diagram_limit(), public.diagrams_on_update(),
  public.diagrams_same_workspace(), public.create_team(text), public.invite_member(uuid, text, public.member_role),
  public.accept_invitation(text), public.invitation_preview(text), public.workspace_people(uuid), public.workspace_usage(uuid),
  public.members_guard() from public, anon, authenticated;
grant execute on function public.role_in(uuid), public.is_member(uuid), public.can_edit(uuid), public.can_admin(uuid) to authenticated;
grant execute on function public.create_team(text), public.invite_member(uuid, text, public.member_role),
  public.accept_invitation(text), public.workspace_people(uuid), public.workspace_usage(uuid) to authenticated;
grant execute on function public.invitation_preview(text) to anon, authenticated;

-- ---------------------------------------------------------------- tiempo real

-- El editor escucha los cambios de proyectos y diagramas de su espacio (para equipos); RLS también filtra estos eventos.
alter publication supabase_realtime add table public.projects, public.diagrams;
