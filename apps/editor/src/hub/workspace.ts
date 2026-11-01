// Proyectos y diagramas guardados en este navegador. Cuando haya cuentas, esto pasa a la nube con la misma forma.
// El índice (proyectos y datos de cada diagrama) vive en una llave; cada documento en la suya, para no reescribir todo
// en cada guardado.
import { create } from 'zustand';
import { emptyDocument, parseDocument, symbolOf, type DiagramType, type EumlDocument } from '@euml/core';
import { AI_VIEW, frameworkOf, type Framework, type ViewDef } from './frameworks';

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
}

interface Index { projects: Project[]; diagrams: DiagramMeta[]; activity: Activity[] }
export interface Activity { at: number; text: string; diagramId?: string; projectId?: string }

const INDEX = 'euml.workspace';
const DOC = (id: string) => `euml.doc.${id}`;
const LEGACY = 'euml.editor.doc';

const uid = () => Math.random().toString(36).slice(2, 10);
const statsOf = (doc: EumlDocument) => ({ nodes: Object.keys(doc.model.elements).length, edges: Object.keys(doc.model.connectors).length, zones: Object.keys(doc.model.zones).length });

function readIndex(): Index {
  try {
    const raw = localStorage.getItem(INDEX);
    if (raw) { const i = JSON.parse(raw) as Index; return { projects: i.projects ?? [], diagrams: i.diagrams ?? [], activity: i.activity ?? [] }; }
  } catch { /* sin almacenamiento */ }
  return { projects: [], diagrams: [], activity: [] };
}
function writeIndex(i: Index) {
  try { localStorage.setItem(INDEX, JSON.stringify(i)); } catch { /* lleno o privado */ }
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

interface WorkspaceState extends Index {
  createProject: (p: { name: string; framework: Framework['id']; aiView: boolean }) => Project;
  createDiagram: (p: { title?: string; projectId?: string; viewKey?: string; doc?: EumlDocument }) => DiagramMeta;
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
  return {
    ...readIndex(),

    createProject: ({ name, framework, aiView }) => {
      const fw = frameworkOf(framework);
      const p: Project = { id: uid(), name: name.trim() || 'Proyecto sin nombre', framework: fw.id, views: [...fw.views, ...(aiView ? [AI_VIEW] : [])], createdAt: Date.now(), updatedAt: Date.now() };
      commit({ projects: [p, ...get().projects], activity: log(get(), { text: `Creaste el proyecto ${p.name} con el marco ${fw.name}`, projectId: p.id }) });
      return p;
    },

    createDiagram: ({ title, projectId, viewKey, doc }) => {
      // Copia: el documento del editor viene congelado (immer) y aquí se le pone el título.
      const d = doc ? structuredClone(doc) : emptyDocument(title ?? 'Diagrama sin título');
      if (title) d.title = title;
      const meta: DiagramMeta = { id: uid(), title: d.title, projectId, viewKey, createdAt: Date.now(), updatedAt: Date.now(), stats: statsOf(d) };
      writeDoc(meta.id, d);
      commit({ diagrams: [meta, ...get().diagrams], activity: log(get(), { text: `Creaste ${meta.title}`, diagramId: meta.id, projectId }) });
      return meta;
    },

    saveDoc: (id, doc) => {
      writeDoc(id, doc);
      const at = Date.now();
      const diagrams = get().diagrams.map((m) => (m.id === id ? { ...m, title: doc.title, updatedAt: at, stats: statsOf(doc) } : m));
      const meta = diagrams.find((m) => m.id === id);
      const projects = meta?.projectId ? get().projects.map((p) => (p.id === meta.projectId ? { ...p, updatedAt: at } : p)) : get().projects;
      commit({ diagrams, projects });
    },

    update: (id, patch) => commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, ...patch } : m)) }),
    updateProject: (id, patch) => commit({ projects: get().projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }),

    move: (id, projectId, viewKey) => {
      const project = get().projects.find((p) => p.id === projectId);
      const key = project ? (viewKey ?? viewFor(project, loadDoc(id))) : undefined;
      const meta = get().diagrams.find((m) => m.id === id);
      const view = project?.views.find((v) => v.key === key);
      commit({
        diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, projectId, viewKey: key, updatedAt: Date.now() } : m)),
        activity: log(get(), { text: project ? `Moviste ${meta?.title} a ${project.name}, ${view?.name}` : `${meta?.title} quedó como diagrama suelto`, diagramId: id, projectId }),
      });
    },

    trash: (id) => commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, deletedAt: Date.now() } : m)) }),
    restore: (id) => commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, deletedAt: undefined } : m)) }),
    purge: (id) => {
      try { localStorage.removeItem(DOC(id)); } catch { /* nada */ }
      commit({ diagrams: get().diagrams.filter((m) => m.id !== id) });
    },

    duplicate: (id) => {
      const meta = get().diagrams.find((m) => m.id === id), doc = loadDoc(id);
      if (!meta || !doc) return null;
      doc.title = `${meta.title} (copia)`;
      return get().createDiagram({ title: doc.title, projectId: meta.projectId, viewKey: meta.viewKey, doc });
    },

    renameDiagram: (id, title) => {
      const t = title.trim();
      if (!t) return;
      const doc = loadDoc(id);
      if (doc) { doc.title = t; writeDoc(id, doc); }
      commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, title: t, updatedAt: Date.now() } : m)) });
    },

    deleteProject: (id) => {
      const p = get().projects.find((x) => x.id === id);
      const at = Date.now();
      commit({
        projects: get().projects.filter((x) => x.id !== id),
        diagrams: get().diagrams.map((m) => (m.projectId === id ? { ...m, projectId: undefined, viewKey: undefined, deletedAt: m.deletedAt ?? at } : m)),
        activity: log(get(), { text: `Borraste el proyecto ${p?.name ?? ''}; sus diagramas están en la papelera` }),
      });
    },

    exportAll: () => JSON.stringify({ euml: 'workspace', ...readIndex(), docs: Object.fromEntries(get().diagrams.map((m) => [m.id, loadDoc(m.id)])) }, null, 2),

    importAll: (json) => {
      const data = JSON.parse(json) as Index & { docs?: Record<string, EumlDocument> };
      if (!Array.isArray(data.diagrams)) throw new Error('No es un respaldo de eUML');
      const have = new Set(get().diagrams.map((m) => m.id)), haveP = new Set(get().projects.map((p) => p.id));
      const diagrams = data.diagrams.filter((m) => !have.has(m.id) && data.docs?.[m.id]);
      for (const m of diagrams) writeDoc(m.id, parseDocument(data.docs![m.id]));
      commit({ projects: [...get().projects, ...(data.projects ?? []).filter((p) => !haveP.has(p.id))], diagrams: [...get().diagrams, ...diagrams] });
      return diagrams.length;
    },

    opened: (id) => commit({ diagrams: get().diagrams.map((m) => (m.id === id ? { ...m, openedAt: Date.now() } : m)) }),
  };
});

/** Lo que el editor guardaba antes en una sola llave pasa una vez a ser un diagrama suelto. */
export function migrateLegacy() {
  try {
    const raw = localStorage.getItem(LEGACY);
    if (!raw) return;
    const doc = parseDocument(JSON.parse(raw));
    useWorkspace.getState().createDiagram({ title: doc.title || 'Mi diagrama', doc });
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
    out.push({ meta: m, where: p ? `${v?.short ?? ''} / ${m.title}` : `Suelto / ${m.title}`, count });
  }
  return out.sort((a, b) => b.count - a.count).slice(0, 6);
}
