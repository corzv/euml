// Lectura y escritura de proyectos, diagramas y actividad en Supabase, con las mismas formas que usa el hub
// (hub/workspace.ts). Aquí no hay estado: el almacén decide cuándo llamar y qué hacer con un error.
import { parseDocument, type EumlDocument } from '@euml/core';
import type { Activity, DiagramMeta, Project } from '../hub/workspace';
import { supabase } from './client';
import { t } from '../i18n';

const db = () => {
  if (!supabase) throw new Error('server_misconfigured');
  return supabase;
};
const ms = (t: string | null | undefined) => (t ? Date.parse(t) : undefined);
const iso = (t: number | undefined) => (t ? new Date(t).toISOString() : null);

interface ProjectRow { id: string; name: string; framework: string; views: Project['views']; pinned: boolean; created_at: string; updated_at: string }
interface DiagramRow {
  id: string; title: string; project_id: string | null; view_key: string | null; stats: DiagramMeta['stats']; pinned: boolean;
  opened_at: string | null; deleted_at: string | null; version: number; created_at: string; updated_at: string;
}
const META_COLS = 'id,title,project_id,view_key,stats,pinned,opened_at,deleted_at,version,created_at,updated_at';

export const toProject = (r: ProjectRow): Project => ({
  id: r.id, name: r.name, framework: r.framework as Project['framework'], views: r.views, pinned: r.pinned || undefined,
  createdAt: ms(r.created_at)!, updatedAt: ms(r.updated_at)!,
});
export const toMeta = (r: DiagramRow): DiagramMeta => ({
  id: r.id, title: r.title, projectId: r.project_id ?? undefined, viewKey: r.view_key ?? undefined, stats: r.stats,
  pinned: r.pinned || undefined, openedAt: ms(r.opened_at), deletedAt: ms(r.deleted_at), version: r.version,
  createdAt: ms(r.created_at)!, updatedAt: ms(r.updated_at)!,
});

/** Proyectos, diagramas (sin el documento) y la actividad reciente de un espacio. */
export async function fetchIndex(workspaceId: string) {
  const [p, d, a] = await Promise.all([
    db().from('projects').select('id,name,framework,views,pinned,created_at,updated_at').eq('workspace_id', workspaceId).order('updated_at', { ascending: false }),
    db().from('diagrams').select(META_COLS).eq('workspace_id', workspaceId).order('updated_at', { ascending: false }),
    db().from('activity').select('at,text,diagram_id,project_id').eq('workspace_id', workspaceId).order('at', { ascending: false }).limit(40),
  ]);
  if (p.error) throw p.error;
  if (d.error) throw d.error;
  return {
    projects: (p.data as ProjectRow[]).map(toProject),
    diagrams: (d.data as DiagramRow[]).map(toMeta),
    activity: (a.data ?? []).map((r): Activity => ({ at: ms(r.at)!, text: r.text, diagramId: r.diagram_id ?? undefined, projectId: r.project_id ?? undefined })),
  };
}

/** Documentos completos de varios diagramas, en tandas. */
export async function fetchDocs(ids: string[]) {
  const out = new Map<string, { doc: EumlDocument; version: number }>();
  for (let i = 0; i < ids.length; i += 40) {
    const { data, error } = await db().from('diagrams').select('id,doc,version').in('id', ids.slice(i, i + 40));
    if (error) throw error;
    for (const r of data) {
      try { out.set(r.id, { doc: parseDocument(r.doc), version: r.version }); } catch { /* un documento dañado no frena a los demás */ }
    }
  }
  return out;
}

/** Versión y ficha de un diagrama, sin el documento (para saber si alguien más lo guardó). */
export async function fetchVersion(id: string) {
  const { data, error } = await db().from('diagrams').select(META_COLS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? toMeta(data as DiagramRow) : null;
}

export async function insertProject(workspaceId: string, userId: string, p: Project) {
  const { error } = await db().from('projects').insert({
    id: p.id, workspace_id: workspaceId, name: p.name, framework: p.framework, views: p.views, pinned: !!p.pinned, created_by: userId,
    created_at: iso(p.createdAt),
  });
  if (error) throw error;
}

export async function updateProject(id: string, patch: Partial<Project>) {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.views !== undefined) row.views = patch.views;
  if (patch.pinned !== undefined) row.pinned = !!patch.pinned;
  if (patch.framework !== undefined) row.framework = patch.framework;
  if (!Object.keys(row).length) return;
  const { error } = await db().from('projects').update(row).eq('id', id);
  if (error) throw error;
}

export async function deleteProject(id: string) {
  const { error } = await db().from('projects').delete().eq('id', id);
  if (error) throw error;
}

export async function insertDiagram(workspaceId: string, userId: string, m: DiagramMeta, doc: EumlDocument) {
  const { data, error } = await db().from('diagrams').insert({
    id: m.id, workspace_id: workspaceId, project_id: m.projectId ?? null, view_key: m.viewKey ?? null, title: m.title.slice(0, 200) || t('Diagrama sin título'),
    doc, stats: m.stats, pinned: !!m.pinned, deleted_at: iso(m.deletedAt), created_by: userId, created_at: iso(m.createdAt),
  }).select('version').single();
  if (error) throw error;
  return data.version as number;
}

/** Cambios de la ficha del diagrama (no del documento). */
export async function updateMeta(id: string, patch: Partial<DiagramMeta>) {
  const row: Record<string, unknown> = {};
  if ('title' in patch && patch.title) row.title = patch.title.slice(0, 200);
  if ('projectId' in patch) row.project_id = patch.projectId ?? null;
  if ('viewKey' in patch) row.view_key = patch.viewKey ?? null;
  if ('pinned' in patch) row.pinned = !!patch.pinned;
  if ('deletedAt' in patch) row.deleted_at = iso(patch.deletedAt);
  if ('openedAt' in patch) row.opened_at = iso(patch.openedAt);
  if (!Object.keys(row).length) return;
  const { error } = await db().from('diagrams').update(row).eq('id', id);
  if (error) throw error;
}

/** Guarda el documento; devuelve la versión nueva. */
export async function saveDoc(id: string, doc: EumlDocument, stats: DiagramMeta['stats']) {
  const { data, error } = await db().from('diagrams').update({ doc, stats, title: (doc.title || t('Diagrama sin título')).slice(0, 200) }).eq('id', id).select('version').single();
  if (error) throw error;
  return data.version as number;
}

export async function deleteDiagram(id: string) {
  const { error } = await db().from('diagrams').delete().eq('id', id);
  if (error) throw error;
}

export async function logActivity(workspaceId: string, userId: string, a: Activity) {
  // La actividad es informativa: si falla, no se avisa.
  await db().from('activity').insert({ workspace_id: workspaceId, user_id: userId, text: a.text.slice(0, 300), diagram_id: a.diagramId ?? null, project_id: a.projectId ?? null });
}
