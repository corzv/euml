// Estado del editor. Cada cambio al documento pasa por `change`, que lo apila en el historial
// (salvo los pasos intermedios de un arrastre, que se registran una sola vez con `checkpoint`).
import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import {
  emptyDocument, symbolOf, ZONE_INFO,
  type ConnectorType, type EumlDocument, type View, type ZoneKind,
} from '@euml/core';
import type { Origin } from './load';

export type Tool = 'select' | 'hand' | 'connect' | 'zone';
export type Selection = { kind: 'node' | 'edge' | 'zone'; id: string } | null;

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Motion {
  on: boolean;
  gestures: boolean;
  packets: boolean;
}

const HISTORY_LIMIT = 100;
export const GRID = 10;
export const snap = (v: number) => Math.round(v / GRID) * GRID;

const readMotion = (): Motion => {
  try {
    return { on: false, gestures: true, packets: true, ...JSON.parse(localStorage.getItem('euml.motion') ?? '{}') };
  } catch {
    return { on: false, gestures: true, packets: true };
  }
};

/** Id legible a partir del nombre (aparece en la notación textual): "Base de datos" pasa a "base-de-datos". */
function newId(base: string, taken: (id: string) => boolean) {
  const slug = base.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w]+/g, '-').replace(/^-+|-+$/g, '') || 'n';
  if (!taken(slug)) return slug;
  for (let k = 2; ; k++) if (!taken(`${slug}-${k}`)) return `${slug}-${k}`;
}

const used = (d: EumlDocument) => (id: string) =>
  id in d.model.elements || id in d.model.connectors || id in d.model.zones;

/**
 * Las zonas contienen lo que queda dentro de su rectángulo (nodos por su centro, zonas completas),
 * solo un nivel: lo que está dentro de una zona anidada pertenece a esa zona.
 */
export function syncZones(d: Draft<EumlDocument>, view: Draft<View>) {
  const zones = Object.entries(view.zones);
  const inside = (r: View['zones'][string], x: number, y: number) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  const within = (a: View['zones'][string], b: View['zones'][string]) =>
    a !== b && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  for (const [zid, r] of zones) {
    const zone = d.model.zones[zid];
    if (!zone) continue;
    const children = zones.filter(([, q]) => within(q, r));
    const direct = children.filter(([, q]) => !children.some(([, p]) => within(q, p)));
    const nodes = Object.entries(view.nodes).filter(([, n]) => inside(r, n.x, n.y) && !direct.some(([, q]) => inside(q, n.x, n.y)));
    zone.contains = [...direct.map(([id]) => id), ...nodes.map(([id]) => id)];
  }
}

interface EditorState {
  doc: EumlDocument;
  origin: Origin;
  viewId: string;
  selection: Selection;
  tool: Tool;
  lockTool: boolean;
  connectorType: ConnectorType;
  zoneKind: ZoneKind;
  camera: Camera;
  panels: { library: boolean; properties: boolean; legend: boolean };
  motion: Motion;
  past: EumlDocument[];
  future: EumlDocument[];
  toast: string;

  load: (doc: EumlDocument, origin: Origin) => void;
  change: (fn: (doc: Draft<EumlDocument>, view: Draft<View>) => void, record?: boolean) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  select: (s: Selection) => void;
  setTool: (tool: Tool) => void;
  set: (patch: Partial<Pick<EditorState, 'lockTool' | 'connectorType' | 'zoneKind' | 'camera' | 'panels'>>) => void;
  setMotion: (patch: Partial<Motion>) => void;
  notify: (msg: string) => void;
  addNode: (stereotype: string, x: number, y: number) => void;
  addZone: (kind: ZoneKind, r: { x: number; y: number; w: number; h: number }) => void;
  addConnector: (from: string, to: string) => void;
  removeSelected: () => void;
  duplicate: () => void;
  /** Termina una acción de herramienta: vuelve a seleccionar, salvo que la herramienta esté fija. */
  toolDone: () => void;
}

export const useEditor = create<EditorState>()((set, get) => ({
  doc: emptyDocument(),
  origin: 'example',
  viewId: 'main',
  selection: null,
  tool: 'select',
  lockTool: false,
  connectorType: 'tool',
  zoneKind: 'provider',
  camera: { x: 0, y: 0, zoom: 1 },
  panels: { library: true, properties: true, legend: true },
  motion: readMotion(),
  past: [],
  future: [],
  toast: '',

  load: (doc, origin) =>
    set({ doc, origin, viewId: Object.keys(doc.views)[0] ?? 'main', selection: null, past: [], future: [] }),

  change: (fn, record = true) => {
    const { doc, past, future, viewId } = get();
    set({
      doc: produce(doc, (d) => fn(d, d.views[viewId]!)),
      past: record ? [...past, doc].slice(-HISTORY_LIMIT) : past,
      future: record ? [] : future,
      // En cuanto se edita, el ejemplo o el patrón pasan a ser un diagrama propio: se guarda y borrarlo pide confirmación.
      origin: 'own',
    });
  },

  checkpoint: () => {
    const { doc, past } = get();
    set({ past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
  },

  undo: () => {
    const { past, doc, future } = get();
    const prev = past[past.length - 1];
    if (prev) set({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], selection: null });
  },

  redo: () => {
    const { past, doc, future } = get();
    const [next, ...rest] = future;
    if (next) set({ doc: next, past: [...past, doc], future: rest, selection: null });
  },

  select: (selection) => set({ selection }),
  setTool: (tool) => set({ tool }),
  set: (patch) => set(patch),

  setMotion: (patch) => {
    const motion = { ...get().motion, ...patch };
    try { localStorage.setItem('euml.motion', JSON.stringify(motion)); } catch { /* sin almacenamiento */ }
    set({ motion });
  },

  notify: (toast) => {
    set({ toast });
    setTimeout(() => { if (get().toast === toast) set({ toast: '' }); }, 2600);
  },

  addNode: (stereotype, x, y) => {
    const def = symbolOf(stereotype);
    // Las cajas UML se nombran como clases (Pedido); los íconos del perfil, en minúsculas.
    const name = def?.shape === 'note' ? 'Escribe aquí la nota' : def?.shape === 'classifier' || def?.shape === 'usecase' ? def.name : (def?.name ?? 'nodo').toLowerCase();
    const id = newId(name, used(get().doc));
    get().change((d, v) => {
      d.model.elements[id] = { stereotype, name };
      v.nodes[id] = { x: snap(x), y: snap(y) };
      syncZones(d, v);
    });
    set({ selection: { kind: 'node', id } });
  },

  addZone: (kind, r) => {
    const info = ZONE_INFO[kind];
    const id = newId(info.title, used(get().doc));
    get().change((d, v) => {
      d.model.zones[id] = { kind, title: info.title, subtitle: info.subtitle, contains: [] };
      v.zones[id] = { x: snap(r.x), y: snap(r.y), w: snap(r.w), h: snap(r.h) };
      syncZones(d, v);
    });
    set({ selection: { kind: 'zone', id } });
  },

  addConnector: (from, to) => {
    const type = get().connectorType;
    let k = Object.keys(get().doc.model.connectors).length + 1;
    while (`c${k}` in get().doc.model.connectors) k++;
    const id = `c${k}`;
    get().change((d) => { d.model.connectors[id] = { type, from, to }; });
    set({ selection: { kind: 'edge', id } });
  },

  removeSelected: () => {
    const s = get().selection;
    if (!s) return;
    get().change((d, v) => {
      if (s.kind === 'node') {
        delete d.model.elements[s.id];
        for (const view of Object.values(d.views)) delete view.nodes[s.id];
        for (const [cid, c] of Object.entries(d.model.connectors)) {
          if (c.from === s.id || c.to === s.id) {
            delete d.model.connectors[cid];
            for (const view of Object.values(d.views)) delete view.edges[cid];
          }
        }
      } else if (s.kind === 'edge') {
        delete d.model.connectors[s.id];
        for (const view of Object.values(d.views)) delete view.edges[s.id];
      } else {
        delete d.model.zones[s.id];
        for (const view of Object.values(d.views)) delete view.zones[s.id];
      }
      syncZones(d, v);
    });
    set({ selection: null });
  },

  duplicate: () => {
    const s = get().selection;
    const { doc, viewId } = get();
    if (s?.kind !== 'node') return;
    const el = doc.model.elements[s.id], pos = doc.views[viewId]?.nodes[s.id];
    if (!el || !pos) return;
    const id = newId(el.name, used(doc));
    get().change((d, v) => {
      d.model.elements[id] = structuredClone(el);
      v.nodes[id] = { ...pos, x: pos.x + 40, y: pos.y + 40 };
      syncZones(d, v);
    });
    set({ selection: { kind: 'node', id } });
  },

  toolDone: () => { if (!get().lockTool) set({ tool: 'select' }); },
}));
