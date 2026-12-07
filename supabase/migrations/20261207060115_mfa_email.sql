-- Verificación en dos pasos por correo (opcional, además de la app autenticadora). Supabase no la trae como factor:
-- la API de eUML envía un código de 6 dígitos y, al acertarlo, marca como verificada la sesión (session_id del token).
-- La marca de que la cuenta la usa vive en app_metadata.mfa_email (solo el servidor la escribe).
-- Las dos tablas tienen RLS sin políticas: solo la API (llave de servicio) las lee y escribe.

create table public.mfa_email_codes (
  session_id uuid primary key references auth.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('signin', 'enable')),
  code_hash text not null,
  attempts integer not null default 0,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index mfa_email_codes_user on public.mfa_email_codes (user_id);
alter table public.mfa_email_codes enable row level security;

create table public.mfa_email_sessions (
  session_id uuid primary key references auth.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  verified_at timestamptz not null default now()
);
create index mfa_email_sessions_user on public.mfa_email_sessions (user_id);
alter table public.mfa_email_sessions enable row level security;

-- El segundo paso vale por la app (aal2) o por el correo (sesión verificada). Sin ninguno activo, basta aal1.
create or replace function private.mfa_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
      or exists (
        select 1 from public.mfa_email_sessions s
        where s.session_id = nullif((select auth.jwt() ->> 'session_id'), '')::uuid and s.user_id = (select auth.uid())
      )
      or (
        not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
        and not coalesce((select (u.raw_app_meta_data ->> 'mfa_email')::boolean from auth.users u where u.id = (select auth.uid())), false)
      )
$$;

-- Es la función del event trigger que enciende RLS en las tablas nuevas: no se llama por la API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
