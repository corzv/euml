-- Verificación en dos pasos (TOTP): si una cuenta tiene un factor verificado, sus datos solo se leen y escriben con una
-- sesión que ya pasó el segundo paso (aal2). Sin factores, todo sigue igual (aal1 basta).
-- Patrón de Supabase: una política restrictiva por tabla más la misma comprobación en las funciones con security definer.

create function private.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
$$;
revoke all on function private.mfa_ok() from public;
grant execute on function private.mfa_ok() to authenticated;

-- Las funciones de rol cubren las políticas que ya las usan y las RPC (invitar, personas, uso).
create or replace function private.role_in(ws uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.workspace_members m
  where m.workspace_id = ws and m.user_id = (select auth.uid()) and (select private.mfa_ok())
$$;

create or replace function private.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.mfa_ok()) and exists (select 1 from public.workspace_members m where m.workspace_id = ws and m.user_id = (select auth.uid()))
$$;

-- Política restrictiva: se suma (AND) a las permisivas de cada tabla.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'workspaces', 'workspace_members', 'invitations', 'projects', 'diagrams', 'activity', 'api_keys'] loop
    execute format('create policy mfa_required on public.%I as restrictive for all to authenticated using ((select private.mfa_ok())) with check ((select private.mfa_ok()))', t);
  end loop;
end $$;

-- Las RPC que no pasan por las funciones de rol.
create or replace function public.create_team(team_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  ws uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.mfa_ok() then raise exception 'mfa_required' using errcode = '42501'; end if;
  if char_length(trim(team_name)) = 0 then raise exception 'team_name_required' using errcode = 'P0001'; end if;
  insert into public.workspaces (kind, name, owner_id, seats) values ('team', left(trim(team_name), 80), auth.uid(), 2) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, auth.uid(), 'owner');
  return ws;
end $$;

create or replace function public.accept_invitation(invite_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invitations;
  mail text;
  w public.workspaces;
begin
  if auth.uid() is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  if not private.mfa_ok() then raise exception 'mfa_required' using errcode = '42501'; end if;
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
