-- Ajustes de los avisos de Supabase sobre accounts_and_plans (base todavía vacía).
--
-- 1. Las funciones auxiliares de RLS pasan a un esquema privado: no quedan expuestas como RPC en la Data API.
-- 2. Las políticas llaman a auth.uid() una vez por consulta, no por fila: (select auth.uid()).
-- 3. Índices para las claves foráneas que no tenían (borrados en cascada y búsquedas por autor).

-- ---------------------------------------------------------------- funciones auxiliares, fuera de la API

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create function private.role_in(ws uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid())
$$;

create function private.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()))
$$;

create function private.can_edit(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(ws) in ('owner', 'admin', 'editor'), false)
$$;

create function private.can_admin(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.role_in(ws) in ('owner', 'admin'), false)
$$;

revoke execute on function private.role_in(uuid), private.is_member(uuid), private.can_edit(uuid), private.can_admin(uuid) from public, anon;
grant execute on function private.role_in(uuid), private.is_member(uuid), private.can_edit(uuid), private.can_admin(uuid) to authenticated, service_role;

-- Las acciones que las usaban apuntan a las nuevas.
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

create or replace function public.workspace_people(ws uuid)
returns table (user_id uuid, name text, avatar_seed text, email text, role public.member_role, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.name, p.avatar_seed, u.email::text, m.role, m.created_at
  from public.workspace_members m
  join public.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.workspace_id = ws and private.is_member(ws)
  order by m.created_at
$$;

create or replace function public.workspace_usage(ws uuid) returns table (diagrams integer, members integer, pending_invites integer)
language sql stable security definer set search_path = '' as $$
  select
    (select count(*)::int from public.diagrams d where d.workspace_id = ws and d.deleted_at is null),
    (select count(*)::int from public.workspace_members m where m.workspace_id = ws),
    (select count(*)::int from public.invitations i where i.workspace_id = ws and i.accepted_at is null and i.expires_at > now())
  where private.is_member(ws)
$$;

-- ---------------------------------------------------------------- políticas, con auth.uid() una vez por consulta

drop policy profiles_read on public.profiles;
drop policy profiles_update on public.profiles;
drop policy workspaces_read on public.workspaces;
drop policy workspaces_rename on public.workspaces;
drop policy workspaces_delete on public.workspaces;
drop policy members_read on public.workspace_members;
drop policy members_update on public.workspace_members;
drop policy members_delete on public.workspace_members;
drop policy invitations_read on public.invitations;
drop policy invitations_delete on public.invitations;
drop policy projects_read on public.projects;
drop policy projects_insert on public.projects;
drop policy projects_update on public.projects;
drop policy projects_delete on public.projects;
drop policy diagrams_read on public.diagrams;
drop policy diagrams_insert on public.diagrams;
drop policy diagrams_update on public.diagrams;
drop policy diagrams_delete on public.diagrams;
drop policy activity_read on public.activity;
drop policy activity_insert on public.activity;
drop policy api_keys_read on public.api_keys;
drop policy api_keys_revoke on public.api_keys;

-- Perfiles: el propio y los de quienes comparten un espacio contigo.
create policy profiles_read on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.workspace_members a join public.workspace_members b on a.workspace_id = b.workspace_id
    where a.user_id = (select auth.uid()) and b.user_id = profiles.id
  )
);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Espacios: los ve quien es miembro; el nombre lo cambia quien administra; solo el dueño borra un equipo.
create policy workspaces_read on public.workspaces for select to authenticated using (private.is_member(id));
create policy workspaces_rename on public.workspaces for update to authenticated using (private.can_admin(id)) with check (private.can_admin(id));
create policy workspaces_delete on public.workspaces for delete to authenticated using (owner_id = (select auth.uid()) and kind = 'team');

-- Miembros: se ven entre sí; quien administra cambia roles y saca gente; cualquiera puede salir.
create policy members_read on public.workspace_members for select to authenticated using (private.is_member(workspace_id));
create policy members_update on public.workspace_members for update to authenticated using (private.can_admin(workspace_id)) with check (private.can_admin(workspace_id));
create policy members_delete on public.workspace_members for delete to authenticated using (user_id = (select auth.uid()) or private.can_admin(workspace_id));

-- Invitaciones: las ve y las cancela quien administra.
create policy invitations_read on public.invitations for select to authenticated using (private.can_admin(workspace_id));
create policy invitations_delete on public.invitations for delete to authenticated using (private.can_admin(workspace_id));

-- Proyectos y diagramas: leen los miembros; escriben dueños, admins y editores.
create policy projects_read on public.projects for select to authenticated using (private.is_member(workspace_id));
create policy projects_insert on public.projects for insert to authenticated with check (private.can_edit(workspace_id) and created_by = (select auth.uid()));
create policy projects_update on public.projects for update to authenticated using (private.can_edit(workspace_id)) with check (private.can_edit(workspace_id));
create policy projects_delete on public.projects for delete to authenticated using (private.can_edit(workspace_id));

create policy diagrams_read on public.diagrams for select to authenticated using (private.is_member(workspace_id));
create policy diagrams_insert on public.diagrams for insert to authenticated with check (private.can_edit(workspace_id) and created_by = (select auth.uid()));
create policy diagrams_update on public.diagrams for update to authenticated using (private.can_edit(workspace_id)) with check (private.can_edit(workspace_id));
create policy diagrams_delete on public.diagrams for delete to authenticated using (private.can_edit(workspace_id));

create policy activity_read on public.activity for select to authenticated using (private.is_member(workspace_id));
create policy activity_insert on public.activity for insert to authenticated with check (private.can_edit(workspace_id) and user_id = (select auth.uid()));

-- Llaves de API: cada quien ve y revoca las suyas.
create policy api_keys_read on public.api_keys for select to authenticated using (user_id = (select auth.uid()));
create policy api_keys_revoke on public.api_keys for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Las de public ya no las usa nadie.
drop function public.can_edit(uuid);
drop function public.can_admin(uuid);
drop function public.is_member(uuid);
drop function public.role_in(uuid);

-- ---------------------------------------------------------------- índices de claves foráneas

create index activity_diagram on public.activity (diagram_id);
create index activity_project on public.activity (project_id);
create index activity_user on public.activity (user_id);
create index api_keys_workspace on public.api_keys (workspace_id);
create index diagrams_created_by on public.diagrams (created_by);
create index diagrams_updated_by on public.diagrams (updated_by);
create index invitations_invited_by on public.invitations (invited_by);
create index projects_created_by on public.projects (created_by);
