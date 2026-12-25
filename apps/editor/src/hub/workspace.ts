// Proyectos y diagramas del espacio abierto. Sin sesión, el espacio es este navegador; con sesión, un espacio de la
// nube (Personal o un equipo) y lo de aquí es su caché: se lee al instante y cada cambio se sube a Supabase en orden.
// El índice (proyectos y datos de cada diagrama) vive en una llave; cada documento en la suya, para no reescribir todo
// en cada guardado.
import { create } from 'zustand';
import { emptyDocument, parseDocument, symbolOf, type DiagramType, type EumlDocument } from '@euml/core';
import * as remote from '../cloud/remote';
import { messageOf } from '../cloud/errors';
import { AI_VIEW, frameworkOf, type Framework, type ViewDef } from './frameworks';
import { t } from '../i18n';

export interface Project {
  id: string;
  name: string;
  framework: Framework['id'];
  views: ViewDef[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
}

export interface DiagramMeta {
  id: string;
  title: string;
  /** Sin proyecto es un diagrama suelto. */
  projectId?: string;
  viewKey?: string;
  createdAt: number;
  updatedAt: number;
  openedAt?: number;
  pinned?: boolean;
  /** En la papelera desde esta fecha. */
  deletedAt?: number;
  /** Cifras para la lista sin abrir el documento. */
  stats: { nodes: number; edges: number; zones: number };
  /** Versión en la nube (sube en cada guardado); sin valor, solo en este navegador. */
  version?: number;
  /** Solo en lo guardado sin cuenta: ya se subió a la nube (para no subirlo dos veces). */
  uploadedAt?: number;
}

interface Index { projects: Project[]; diagrams: DiagramMeta[]; activity: Activity[] }
export interface Activity { at: number; text: string; diagramId?: string; projectId?: string }

// ---------------------------------------------------------------- espacio abierto

/** Dónde viven los datos: este navegador o un espacio de la nube (con su plan y si se puede editar). */
export type Scope =
  | { kind: 'local' }
  | { kind: 'cloud'; workspaceId: string; userId: string; plan: 'free' | 'pro' | 'team'; canEdit: boolean };
let scope: Scope = { kind: 'local' };
export const currentScope = () => scope;

/** Diagramas en la nube que permite el plan Gratis. */
export const FREE_LIMIT = 3;

// Las llaves del espacio local son las de siempre; cada espacio de la nube tiene las suyas (su caché).
const INDEX = () => (scope.kind === 'local' ? 'euml.workspace' : `euml.ws.${scope.workspaceId}`);
const DOC = (id: string) => (scope.kind === 'local' ? `euml.doc.${id}` : `euml.ws.${scope.workspaceId}.doc.${id}`);
const LEGACY = 'euml.editor.doc';

/** Avisos para la interfaz: límite del plan, solo lectura o un error al subir. */
export type CloudNotice = { kind: 'limit' } | { kind: 'readonly' } | { kind: 'error'; message: string };
const notify = (n: CloudNotice) => dispatchEvent(new CustomEvent<CloudNotice>('euml:cloud', { detail: n }));

/** Error que corta una acción que el plan o el rol no permiten (la interfaz ya avisó). */
export class BlockedError extends Error {}

// Todo lo que va a la nube pasa por una cola, en orden: un diagrama existe antes que su actividad o su documento.
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
const push = (job: () => Promise<unknown>) => {
  if (scope.kind !== 'cloud') return;
  pending++;
  const at = scope.workspaceId;
  queue = queue.then(async () => {
    try { if (scope.kind === 'cloud' && scope.workspaceId === at) await job(); }
    catch (e) { notify({ kind: 'error', message: messageOf(e) }); }
    finally { pending--; }
  });
};
/** ¿Quedan cambios por subir? (para avisar antes de cerrar la pestaña). */
export const hasPendingSync = () => pending > 0 || docTimers.size > 0;

// Guardar mientras se edita: el documento sube unos instantes después del último cambio.
const docTimers = new Map<string, ReturnType<typeof setTimeout>>();
const scheduleDoc = (id: string) => {
  if (scope.kind !== 'cloud') return;
  clearTimeout(docTimers.get(id));
  docTimers.set(id, setTimeout(() => {
    docTimers.delete(id);
    push(async () => {
      const doc = loadDoc(id);
      if (!doc) return;
      const version = await remote.saveDoc(id, doc, statsOf(doc));
      useWorkspace.setState((s) => ({ diagrams: s.diagrams.map((m) => (m.id === id ? { ...m, version } : m)) }));
      persist(useWorkspace.getState());
    });
  }, 700));
};
/** Sube ya lo que estaba esperando (al salir del editor). */
export function flushSync() {
  for (const [id, t] of docTimers) { clearTimeout(t); docTimers.delete(id); scheduleNow(id); }
  return queue;
}
/**
 * Trae el documento del diagrama abierto si otra parte lo guardó después (Claude por MCP, otra pestaña o una persona del
 * equipo). Mientras hay cambios propios por subir no se pregunta: lo propio sale primero. Devuelve el documento nuevo o null.
 */
export async function pullDoc(id: string): Promise<EumlDocument | null> {
  if (scope.kind !== 'cloud' || pending > 0 || docTimers.has(id)) return null;
  const at = scope.workspaceId;
  const meta = await remote.fetchVersion(id);
  const known = useWorkspace.getState().diagrams.find((m) => m.id === id);
  if (!meta || !known || meta.version === known.version || pending > 0 || docTimers.has(id) || scope.kind !== 'cloud' || scope.workspaceId !== at) return null;
  const doc = (await remote.fetchDocs([id])).get(id)?.doc;
  if (!doc || pending > 0 || docTimers.has(id)) return null;
  writeDoc(id, doc);
  useWorkspace.setState((s) => ({ diagrams: s.diagrams.map((m) => (m.id === id ? { ...m, version: meta.version, title: meta.title, stats: meta.stats, updatedAt: meta.updatedAt } : m)) }));
  persist(useWorkspace.getState());
  return doc;
}
const scheduleNow = (id: string) => push(async () => { const doc = loadDoc(id); if (doc) await remote.saveDoc(id, doc, statsOf(doc)); });

const uid = () => crypto.randomUUID();
/** ¿Falta subirlo? Nuevo (nunca subió) o editado después de la última vez que subió. */
const pendingUpload = (m: DiagramMeta) => !m.deletedAt && (!m.uploadedAt || m.updatedAt > m.uploadedAt);
const statsOf = (doc: EumlDocument) => ({ nodes: Object.keys(doc.model.elements).length, edges: Object.keys(doc.model.connectors).length, zones: Object.keys(doc.model.zones).length });

function readIndex(): Index {
  try {
    const raw = localStorage.getItem(INDEX());
    if (raw) { const i = JSON.parse(raw) as Index; return { projects: i.projects ?? [], diagrams: i.diagrams ?? [], activity: i.activity ?? [] }; }
  } catch { /* sin almacenamiento */ }
  return { projects: [], diagrams: [], activity: [] };
}
function writeIndex(i: Index) {
  try {
    // El índice de este navegador guarda también qué copia de la nube le tocó a cada diagrama subido (cloudProjects):
    // al guardar sin cuenta se conserva, o el siguiente guardado ya no reconocería la copia y subiría un duplicado.
    let extra = {};
    if (scope.kind === 'local') { const prev = JSON.parse(localStorage.getItem(INDEX()) ?? 'null') as { cloudProjects?: unknown } | null; if (prev?.cloudProjects) extra = { cloudProjects: prev.cloudProjects }; }
    localStorage.setItem(INDEX(), JSON.stringify({ ...i, ...extra }));
  } catch { /* lleno o privado */ }
}

export function loadDoc(id: string): EumlDocument | null {
  try {
    const raw = localStorage.getItem(DOC(id));
    return raw ? parseDocument(JSON.parse(raw)) : null;
  } catch { return null; }
}
function writeDoc(id: string, doc: EumlDocument) {
  try { localStorage.setItem(DOC(id), JSON.stringify(doc)); } catch { /* lleno o privado */ }
}

/** El tipo de diagrama que más se parece a lo que tiene dibujado, según los diagramas donde se usa cada elemento. */
export function diagramTypeOf(doc: EumlDocument): DiagramType | null {
  const score = new Map<DiagramType, number>();
  for (const el of Object.values(doc.model.elements)) {
    const def = symbolOf(el.stereotype);
    for (const d of def?.diagrams ?? []) score.set(d, (score.get(d) ?? 0) + 1 / (def!.diagrams.length || 1));
  }
  if (doc.views.main?.kind === 'sequence') return 'sequence';
  let best: DiagramType | null = null, top = 0;
  for (const [d, v] of score) if (v > top) { top = v; best = d; }
  return best;
}
/** La vista del proyecto que corresponde a un diagrama: la primera que sugiere su tipo, o la primera de todas. */
export function viewFor(project: Project, doc: EumlDocument | null): string {
  const t = doc && diagramTypeOf(doc);
  return (t && project.views.find((v) => v.diagrams.includes(t))?.key) || project.views[0]!.key;
}

export type DiagramOrigin = 'blank' | 'example' | 'pattern' | 'link' | 'file' | 'copy' | 'claude' | 'guest';

interface WorkspaceState extends Index {
  /** Cambia de espacio: carga su caché al instante y, si es de la nube, lo trae de Supabase. */
  bind: (next: Scope) => Promise<void>;
  /** Vuelve a leer el espacio de la nube (al entrar, al volver a la pestaña o por un cambio de otra persona). */
  pull: () => Promise<void>;
  /** ¿Se puede crear un diagrama más en este espacio? Si no, avisa (límite o solo lectura). */
  canCreate: () => boolean;
  /** Sube a la nube lo guardado en este navegador sin cuenta. Devuelve cuántos diagramas subió y cuántos no cupieron. */
  /** Sube a la nube lo guardado sin cuenta en este navegador: lo nuevo y lo que cambió después de subirlo. */
  uploadLocal: () => Promise<{ uploaded: number; updated: number; skipped: number }>;
  /** ¿Hay algo guardado en este navegador sin cuenta? */
  localCount: () => number;
  createProject: (p: { name: string; framework: Framework['id']; aiView: boolean }) => Project;
  /** `origin`: con qué empezó (lo registra track.ts); sin él, un lienzo vacío. */
  createDiagram: (p: { title?: string; projectId?: string; viewKey?: string; doc?: EumlDocument; origin?: DiagramOrigin }) => DiagramMeta;
  saveDoc: (id: string, doc: EumlDocument) => void;
  update: (id: string, patch: Partial<DiagramMeta>) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  move: (id: string, projectId: string | undefined, viewKey?: string) => void;
  trash: (id: string) => void;
  restore: (id: string) => void;
  purge: (id: string) => void;
  duplicate: (id: string) => DiagramMeta | null;
  opened: (id: string) => void;
  /** Cambia el nombre del diagrama, también dentro de su documento. */
  renameDiagram: (id: string, title: string) => void;
  /** Borra el proyecto; sus diagramas van a la papelera y, si se restauran, quedan sueltos. */
  deleteProject: (id: string) => void;
  /** Respaldo de todo lo guardado en este navegador, y su lectura. */
  exportAll: () => string;
  importAll: (json: string) => number;
}

const persist = (s: Index) => writeIndex({ projects: s.projects, diagrams: s.diagrams, activity: s.activity.slice(0, 40) });
const log = (s: Index, a: Omit<Activity, 'at'>): Activity[] => [{ at: Date.now(), ...a }, ...s.activity].slice(0, 40);

export const useWorkspace = create<WorkspaceState>()((set, get) => {
  const commit = (next: Partial<Index>) => { set(next); persist({ ...get(), ...next }); };
  const cloud = () => (scope.kind === 'cloud' ? scope : null);
  /** En un espacio de solo lectura (lector o comentarista) no se cambia nada. */
  const writable = () => { if (scope.kind === 'cloud' && !scope.canEdit) { notify({ kind: 'readonly' }); throw new BlockedError('readonly'); } };
  const remoteLog = (a: Omit<Activity, 'at'>) => { const c = cloud(); if (c) push(() => remote.logActivity(c.workspaceId, c.userId, { at: Date.now(), ...a })); };
  const live = () => get().diagrams.filter((m) => !m.deletedAt).length;
  return {
    ...readIndex(),

    bind: async (next) => {
      for (const t of docTimers.values()) clearTimeout(t);
      docTimers.clear();
      scope = next;
      set(readIndex());
      if (next.kind === 'cloud') await get().pull();
    },

    pull: async () => {
      const c = cloud();
      if (!c) return;
      const at = c.workspaceId;
      const index = await remote.fetchIndex(at);
      if (scope.kind !== 'cloud' || scope.workspaceId !== at) return;
      // Solo se descargan los documentos que cambiaron desde la última vez (o que no están en la caché).
      const known = new Map(get().diagrams.map((m) => [m.id, m.version]));
      const stale = index.diagrams.filter((m) => m.version !== known.get(m.id) || !loadDoc(m.id)).map((m) => m.id);
      if (stale.length) for (const [id, { doc }] of await remote.fetchDocs(stale)) writeDoc(id, doc);
      // Lo que se borró en otro lado sale de la caché.
      const keep = new Set(index.diagrams.map((m) => m.id));
      for (const m of get().diagrams) if (!keep.has(m.id)) { try { localStorage.removeItem(DOC(m.id)); } catch { /* nada */ } }
      // Lo que se está subiendo en este momento manda sobre lo que llegó.
      const editing = new Set(docTimers.keys());
      const diagrams = index.diagrams.map((m) => (editing.has(m.id) ? get().diagrams.find((x) => x.id === m.id) ?? m : m));
      commit({ projects: index.projects, diagrams, activity: index.activity });
    },

    canCreate: () => {
      const c = cloud();
      if (!c) return true;
      if (!c.canEdit) { notify({ kind: 'readonly' }); return false; }
      if (c.plan === 'free' && live() >= FREE_LIMIT) { notify({ kind: 'limit' }); return false; }
      return true;
    },

    localCount: () => {
      try { const raw = localStorage.getItem('euml.workspace'); return raw ? (JSON.parse(raw) as Index).diagrams.filter(pendingUpload).length : 0; } catch { return 0; }
    },

    uploadLocal: async () => {
      const c = cloud();
      if (!c) return { uploaded: 0, updated: 0, skipped: 0 };
      // Primero lo que ya hay en la nube: sin esto, con la caché vacía (otro navegador) no se reconocen las copias que
      // ya subieron ni se cuenta bien el límite del plan Gratis.
      await get().pull();
      let local: Index;
      try { local = JSON.parse(localStorage.getItem('euml.workspace') ?? 'null') ?? { projects: [], diagrams: [], activity: [] }; } catch { return { uploaded: 0, updated: 0, skipped: 0 }; }
      const ids = new Map<string, string>();
      const fresh = (old: string) => { if (!ids.has(old)) ids.set(old, uid()); return ids.get(old)!; };
      const cloudIds = (local as Index & { cloudProjects?: Record<string, string> }).cloudProjects ?? {};
      // Lo que ya subió y no cambió no se repite. Lo que cambió después de subirlo (se volvió a editar sin cuenta) se
      // actualiza en su copia de la nube si sigue ahí; si ya no está, sube como nuevo.
      const items = local.diagrams.filter(pendingUpload);
      const inCloud = (m: DiagramMeta) => (m.uploadedAt && cloudIds[m.id] && get().diagrams.some((d) => d.id === cloudIds[m.id]) ? cloudIds[m.id]! : null);
      const updates = items.filter((m) => inCloud(m)), creates = items.filter((m) => !inCloud(m)).sort((a, b) => b.updatedAt - a.updatedAt);
      const room = c.plan === 'free' ? Math.max(0, FREE_LIMIT - live()) : Infinity;
      // Si no caben todos, entran los más recientes; y suben del más viejo al más nuevo, para que lo que se acaba de
      // guardar quede primero en el gestor (la nube les pone la fecha en que llegan).
      const take = creates.slice(0, room === Infinity ? creates.length : room).reverse();
      const save = () => { try { localStorage.setItem('euml.workspace', JSON.stringify({ ...local, cloudProjects: Object.fromEntries(ids) })); } catch { /* nada */ } };
      for (const [old, id] of Object.entries(cloudIds)) if (get().diagrams.some((d) => d.id === id)) ids.set(old, id);
      let updated = 0;
      for (const m of updates) {
        let doc: EumlDocument | null = null;
        try { const raw = localStorage.getItem(`euml.doc.${m.id}`); doc = raw ? parseDocument(JSON.parse(raw)) : null; } catch { /* dañado */ }
        if (!doc) continue;
        await remote.saveDoc(inCloud(m)!, doc, statsOf(doc));
        updated++;
        m.uploadedAt = Date.now();
        save();
      }
      // Solo los proyectos que tienen algún diagrama que sube (o vacíos, que no cuentan para el límite).
      // Proyectos: los que tienen algún diagrama que sube; un proyecto ya subido se reconoce por su id en la nube.
      const used = new Set(take.map((m) => m.projectId).filter(Boolean));
      for (const [old, id] of Object.entries(cloudIds)) if (get().projects.some((p) => p.id === id)) ids.set(old, id);
      const projects = local.projects.filter((p) => !ids.has(p.id) && (used.has(p.id) || !local.diagrams.some((m) => m.projectId === p.id))).map((p) => ({ ...p, id: fresh(p.id) }));
      for (const p of projects) await remote.insertProject(c.workspaceId, c.userId, p);
      let uploaded = 0;
      for (const m of take) {
        let doc: EumlDocument | null = null;
        try { const raw = localStorage.getItem(`euml.doc.${m.id}`); doc = raw ? parseDocument(JSON.parse(raw)) : null; } catch { /* dañado */ }
        if (!doc) continue;
        // Un id nuevo siempre: si tenía uno de la nube, esa copia ya no existe.
        ids.delete(m.id);
        const meta: DiagramMeta = { ...m, id: fresh(m.id), uploadedAt: undefined, projectId: m.projectId && ids.has(m.projectId) ? ids.get(m.projectId) : undefined, deletedAt: undefined };
        if (!meta.projectId) meta.viewKey = undefined;
        await remote.insertDiagram(c.workspaceId, c.userId, meta, doc);
        uploaded++;
        // Se marca enseguida: si algo falla a la mitad, lo ya subido no se repite al reintentar.
        m.uploadedAt = Date.now();
        save();
      }
      await get().pull();
      return { uploaded, updated, skipped: creates.length - uploaded };
    },

    createProject: ({ name, framework, aiView }) => {
      const fw = frameworkOf(framework);
      writable();
      const p: Project = { id: uid(), name: name.trim() || t('Proyecto sin nombre'), framework: fw.id, views: [...fw.views, ...(aiView ? [AI_VIEW] : [])], createdAt: Date.now(), updatedAt: Date.now() };
      const text = t('Creaste el proyecto {0} con el marco {1}', p.name, fw.name);
      commit({ projects: [p, ...get().projects], activity: log(get(), { text, projectId: p.id }) });
      const c = cloud();
      if (c) push(() => remote.insertProject(c.workspaceId, c.userId, p));
      remoteLog({ text, projectId: p.id });
      return p;
    },

    createDiagram: ({ title, projectId, viewKey, doc }) => {
      // Copia: el documento del editor viene congelado (immer) y aquí se le pone el título.
      // Fuera del límite o sin permiso se avisa y se corta (quien llama no sigue).
      if (!get().canCreate()) throw new BlockedError('limit');
      const d = doc ? structuredClone(doc) : emptyDocument(title ?? t('Diagrama sin título'));
      if (title) d.title = title;
      const meta: DiagramMeta = { id: uid(), title: d.title, projectId, viewKey, createdAt: Date.now(), updatedAt: Date.now(), stats: statsOf(d) };
      writeDoc(meta.id, d);
      commit({ diagrams: [meta, ...get().diagrams], activity: log(get(), { text: `Creaste ${meta.title}`, diagramId: meta.id, projectId }) });
      const c = cloud();
      if (c) push(async () => {
        try {
          const version = await remote.insertDiagram(c.workspaceId, c.userId, meta, d);
          set({ diagrams: get().diagrams.map((m) => (m.id === meta.id ? { ...m, version } : m)) });
          persist(get());
        } catch (e) {
          // Si la nube lo rechaza (por ejemplo, el límite se alcanzó desde otra pestaña), se quita de la caché.
          set({ diagrams: get().diagrams.filter((m) => m.id !== meta.id) });
          persist(get());
          throw e;
        }
      });
      remoteLog({ text: `Creaste ${meta.title}`, diagramId: meta.id, projectId });
      return meta;
    },

    saveDoc: (id, doc) => {
      if (scope.kind === 'cloud' && !scope.canEdit) return;
      writeDoc(id, doc);
      scheduleDoc(id);
      const at = Date.now();
      const diagrams = get().diagrams.map((m) => (m.id === id ? { ...m, title: doc.title, updatedAt: at, stats: statsOf(doc) } : m));
      const meta = diagrams.find((m) => m.id === id);
      const projects = meta?.projectId ? get().projects.map((p) => (p.id === meta.projectId ? { ...p, updatedAt: at } : p)) : get().projects;
      commit({ diagrams, projects });
    },

    update: (id, patch) => {
      writable();
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
      push(() => remote.updateMeta(id, patch));
    },
    updateProject: (id, patch) => {
      writable();
      commit({ projects: get().projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
      push(() => remote.updateProject(id, patch));
    },

    move: (id, projectId, viewKey) => {
      writable();
      const project = get().projects.find((p) => p.id === projectId);
      const key = project ? (viewKey ?? viewFor(project, loadDoc(id))) : undefined;
      const meta = get().diagrams.find((m) => m.id === id);
      const view = project?.views.find((v) => v.key === key);
      commit({
        diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, projectId, viewKey: key, updatedAt: Date.now() } : m)),
        activity: log(get(), { text: project ? t('Moviste {0} a {1}, {2}', meta?.title, project.name, view?.name) : t('{0} quedó sin proyecto', meta?.title), diagramId: id, projectId }),
      });
      push(() => remote.updateMeta(id, { projectId, viewKey: key }));
      remoteLog({ text: get().activity[0]!.text, diagramId: id, projectId });
    },

    trash: (id) => {
      writable();
      const at = Date.now();
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, deletedAt: at } : m)) });
      push(() => remote.updateMeta(id, { deletedAt: at }));
    },
    restore: (id) => {
      // Sacar de la papelera vuelve a contar para el límite del plan Gratis.
      if (!get().canCreate()) return;
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, deletedAt: undefined } : m)) });
      push(async () => {
        try { await remote.updateMeta(id, { deletedAt: undefined }); }
        catch (e) { await get().pull(); throw e; }
      });
    },
    purge: (id) => {
      writable();
      try { localStorage.removeItem(DOC(id)); } catch { /* nada */ }
      commit({ diagrams: get().diagrams.filter((m) => m.id !== id) });
      push(() => remote.deleteDiagram(id));
    },

    duplicate: (id) => {
      const meta = get().diagrams.find((m) => m.id === id), doc = loadDoc(id);
      if (!meta || !doc) return null;
      doc.title = `${meta.title} (copia)`;
      return get().createDiagram({ title: doc.title, projectId: meta.projectId, viewKey: meta.viewKey, doc, origin: 'copy' });
    },

    renameDiagram: (id, title) => {
      writable();
      const t = title.trim();
      if (!t) return;
      const doc = loadDoc(id);
      if (doc) { doc.title = t; writeDoc(id, doc); scheduleDoc(id); }
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, title: t, updatedAt: Date.now() } : m)) });
      push(() => remote.updateMeta(id, { title: t }));
    },

    deleteProject: (id) => {
      writable();
      const p = get().projects.find((x) => x.id === id);
      const at = Date.now();
      const affected = get().diagrams.filter((m) => m.projectId === id);
      // En la nube: sus diagramas a la papelera y sueltos, y luego el proyecto.
      push(async () => {
        for (const m of affected) await remote.updateMeta(m.id, { projectId: undefined, viewKey: undefined, deletedAt: m.deletedAt ?? at });
        await remote.deleteProject(id);
      });
      commit({
        projects: get().projects.filter((x) => x.id !== id),
        diagrams: get().diagrams.map((m) => (m.projectId === id ? { ...m, projectId: undefined, viewKey: undefined, deletedAt: m.deletedAt ?? at } : m)),
        activity: log(get(), { text: t('Borraste el proyecto {0}; sus diagramas están en la papelera', p?.name ?? '') }),
      });
    },

    exportAll: () => JSON.stringify({ euml: 'workspace', ...readIndex(), docs: Object.fromEntries(get().diagrams.map((m) => [m.id, loadDoc(m.id)])) }, null, 2),

    importAll: (json) => {
      writable();
      const data = JSON.parse(json) as Index & { docs?: Record<string, EumlDocument> };
      if (!Array.isArray(data.diagrams)) throw new Error(t('No es un respaldo de eUML'));
      if (cloud()) {
        // En la nube: ids nuevos y por las acciones de siempre, así sube en orden y respeta el límite del plan.
        const ids = new Map<string, string>();
        for (const p of data.projects ?? []) {
          const made = get().createProject({ name: p.name, framework: p.framework, aiView: false });
          get().updateProject(made.id, { views: p.views });
          ids.set(p.id, made.id);
        }
        let n = 0;
        for (const m of data.diagrams.filter((x) => !x.deletedAt && data.docs?.[x.id])) {
          try {
            get().createDiagram({ title: m.title, projectId: m.projectId ? ids.get(m.projectId) : undefined, viewKey: m.projectId ? m.viewKey : undefined, doc: parseDocument(data.docs![m.id]), origin: 'file' });
            n++;
          } catch (e) { if (e instanceof BlockedError) break; }
        }
        return n;
      }
      const have = new Set(get().diagrams.map((m) => m.id)), haveP = new Set(get().projects.map((p) => p.id));
      const diagrams = data.diagrams.filter((m) => !have.has(m.id) && data.docs?.[m.id]);
      for (const m of diagrams) writeDoc(m.id, parseDocument(data.docs![m.id]));
      commit({ projects: [...get().projects, ...(data.projects ?? []).filter((p) => !haveP.has(p.id))], diagrams: [...get().diagrams, ...diagrams] });
      return diagrams.length;
    },

    opened: (id) => {
      const at = Date.now();
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, openedAt: at } : m)) });
      if (scope.kind === 'cloud' && scope.canEdit) push(() => remote.updateMeta(id, { openedAt: at }));
    },
  };
});

/** Lo que el editor guardaba antes en una sola llave pasa una vez a ser un diagrama suelto. */
/**
 * Al cerrar sesión: se borra de este navegador la copia de los espacios de la nube y las copias locales que ya se
 * subieron a una cuenta. Lo que nunca se subió (borradores sin cuenta) se queda, para ofrecerse al volver a entrar.
 */
export function forgetCloud() {
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (k.startsWith('euml.ws.') || k === 'euml.cloud.workspace') drop.push(k); }
    const raw = localStorage.getItem('euml.workspace');
    if (raw) {
      const idx = JSON.parse(raw) as { diagrams: DiagramMeta[] };
      const gone = idx.diagrams.filter((m) => m.uploadedAt);
      for (const m of gone) drop.push(`euml.doc.${m.id}`);
      idx.diagrams = idx.diagrams.filter((m) => !m.uploadedAt);
      localStorage.setItem('euml.workspace', JSON.stringify(idx));
    }
    for (const k of drop) localStorage.removeItem(k);
  } catch { /* sin almacenamiento */ }
}

export function migrateLegacy() {
  try {
    const raw = localStorage.getItem(LEGACY);
    if (!raw) return;
    const doc = parseDocument(JSON.parse(raw));
    useWorkspace.getState().createDiagram({ title: doc.title || t('Mi diagrama'), doc, origin: 'guest' });
    localStorage.removeItem(LEGACY);
  } catch { /* si no se puede leer, se deja como estaba */ }
}

/** Elementos con el mismo nombre y estereotipo en más de un proyecto: lo que conviene cuidar entre proyectos. */
export function sharedElements(projects: readonly Project[], diagrams: readonly DiagramMeta[]) {
  const where = new Map<string, { name: string; stereotype: string; projects: Set<string> }>();
  for (const m of diagrams) {
    if (!m.projectId || m.deletedAt) continue;
    const doc = loadDoc(m.id);
    if (!doc) continue;
    for (const el of Object.values(doc.model.elements)) {
      const key = `${el.stereotype}|${el.name.trim().toLowerCase()}`;
      if (!el.name.trim() || el.stereotype === 'note') continue;
      const e = where.get(key) ?? { name: el.name, stereotype: el.stereotype, projects: new Set<string>() };
      e.projects.add(m.projectId);
      where.set(key, e);
    }
  }
  const names = new Map(projects.map((p) => [p.id, p.name]));
  return [...where.values()].filter((e) => e.projects.size > 1)
    .map((e) => ({ ...e, projectNames: [...e.projects].map((id) => names.get(id) ?? '?') }))
    .sort((a, b) => b.projects.size - a.projects.size);
}

/** Otros diagramas del mismo proyecto que comparten elementos con este. */
export function relatedDiagrams(id: string, diagrams: readonly DiagramMeta[], projects: readonly Project[]) {
  const doc = loadDoc(id);
  if (!doc) return [];
  const keys = new Set(Object.values(doc.model.elements).filter((e) => e.name.trim() && e.stereotype !== 'note').map((e) => `${e.stereotype}|${e.name.trim().toLowerCase()}`));
  const out: { meta: DiagramMeta; where: string; count: number }[] = [];
  for (const m of diagrams) {
    if (m.id === id || m.deletedAt) continue;
    const other = loadDoc(m.id);
    if (!other) continue;
    const count = Object.values(other.model.elements).filter((e) => keys.has(`${e.stereotype}|${e.name.trim().toLowerCase()}`)).length;
    if (!count) continue;
    const p = projects.find((x) => x.id === m.projectId);
    const v = p?.views.find((x) => x.key === m.viewKey);
    out.push({ meta: m, where: p ? `${v?.short ?? ''} / ${m.title}` : t('Suelto / {0}', m.title), count });
  }
  return out.sort((a, b) => b.count - a.count).slice(0, 6);
}
