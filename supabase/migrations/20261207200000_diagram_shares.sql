-- Links para compartir un diagrama: app.euml.dev/s/<id>.
--
--   view: cualquiera con el link lo ve, sin cuenta, siempre en su última versión.
--   edit: quien lo abre con sesión iniciada edita el original (el último guardado gana); sin sesión, lo ve y se le pide entrar.
--
-- Un diagrama tiene a lo más un link activo de cada tipo; desactivarlo (revoked_at) lo apaga para siempre y el siguiente
-- es uno nuevo. Todo pasa por la API (/api/share/*) con la llave de servicio: el navegador no lee ni escribe esta tabla,
-- así un link no se puede adivinar listando filas. La imagen para las redes (og:image) es la misma para todos los links.
-- (La primera versión aplicada creó un bucket share-previews para una imagen por diagrama; se borró el mismo día.)

create table public.diagram_shares (
  -- 10 caracteres base62 (≈ 59 bits): corto para el link y sin forma práctica de adivinarlo.
  id text primary key check (id ~ '^[0-9A-Za-z]{10}$'),
  diagram_id uuid not null references public.diagrams (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  access text not null check (access in ('view', 'edit')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index diagram_shares_active on public.diagram_shares (diagram_id, access) where revoked_at is null;
create index diagram_shares_workspace on public.diagram_shares (workspace_id);

-- Sin políticas: con RLS encendido solo la llave de servicio la toca.
alter table public.diagram_shares enable row level security;
