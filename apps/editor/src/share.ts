// Links para compartir (app.euml.dev/s/<id>): abrir uno y guardar en el original desde un link de editar.
// El servidor está en server/routes/share.ts.
import { parseDocument, type EumlDocument } from '@euml/core';
import { api } from './cloud/session';
import { messageOf } from './cloud/errors';

export type ShareAccess = 'view' | 'edit';

/** El link con que se abrió el editor. canEdit: es de editar y hay sesión. */
export interface OpenedShare { id: string; access: ShareAccess; diagramId: string; title: string; canEdit: boolean; version: number }

/** El id del link si la página es /s/<id>. */
export const shareIdFromPath = () => /^\/s\/([0-9A-Za-z]{10})\/?$/.exec(location.pathname)?.[1] ?? null;
export const shareUrl = (id: string) => `${location.origin}/s/${id}`;

let opened: OpenedShare | null = null;
/** El documento tal como llegó: el primer guardado del editor (sin cambios todavía) no se sube. */
let base: EumlDocument | null = null;
export const openedShare = () => opened;

export async function openShareLink(id: string) {
  const r = await api<{ access: ShareAccess; diagramId: string; title: string; doc: unknown; version: number; canEdit: boolean }>('/share/open', { id });
  const doc = parseDocument(r.doc);
  opened = { id, access: r.access, diagramId: r.diagramId, title: r.title, canEdit: r.canEdit, version: r.version };
  base = doc;
  return { doc, share: opened };
}

// ---------------------------------------------------------------- guardar desde un link de editar

const notifyError = (e: unknown) => dispatchEvent(new CustomEvent('euml:cloud', { detail: { kind: 'error', message: messageOf(e) } }));

let timer: ReturnType<typeof setTimeout> | undefined;
let latest: EumlDocument | null = null;
let queue: Promise<unknown> = Promise.resolve();
let running = 0;

/** Guarda en el original unos instantes después del último cambio (como el hub con los diagramas propios). */
export function saveShared(doc: EumlDocument) {
  if (!opened?.canEdit || doc === base) return;
  latest = doc;
  clearTimeout(timer);
  timer = setTimeout(flushShared, 700);
}

/** Sube ya lo que estaba esperando (al salir del editor). */
export function flushShared() {
  clearTimeout(timer);
  timer = undefined;
  const doc = latest, share = opened;
  latest = null;
  if (!doc || !share) return queue;
  running++;
  queue = queue.then(async () => {
    try { share.version = (await api<{ version: number }>('/share/save', { id: share.id, doc })).version; }
    catch (e) { notifyError(e); }
    finally { running--; }
  });
  return queue;
}
export const sharedPending = () => latest !== null || running > 0;
