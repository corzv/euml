// Estado del editor. Cada cambio al documento pasa por `change`, que lo apila en el historial
// (salvo los pasos intermedios de un arrastre, que se registran una sola vez con `checkpoint`).
import { create } from 'zustand';
import { produce, type Draft } from 'immer';
import {
  layerOrder, emptyDocument, symbolOf, ZONE_INFO,
  type ConnectorType, type EumlDocument, type Presentation, type View, type ZoneKind,
} from '@euml/core';
import type { Origin } from './load';
import { isCompact } from './compact';
import { t } from './i18n';

export type Tool = 'select' | 'hand' | 'connect' | 'zone';
export type Selection = { kind: 'node' | 'edge' | 'zone'; id: string } | null;
/** Varias piezas a la vez, elegidas con el recuadro de selección. */
export type Group = { nodes: string[]; zones: string[]; edges: string[] } | null;
/** Pieza fija de la biblioteca (doble clic): cada clic en el lienzo pone una más, hasta Esc u otro clic en la biblioteca. */
export type LayerOp = 'front' | 'forward' | 'backward' | 'back';
export type Stamp = { kind: 'node' | 'zone' | 'edge'; value: string; name: string } | null;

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
  group: Group;
  stamp: Stamp;
  tool: Tool;
  /** Con el dedo, un conector se crea tocando dos nodos: aquí queda el primero. */
  linkFrom: string | null;
  lockTool: boolean;
  connectorType: ConnectorType;
  zoneKind: ZoneKind;
  camera: Camera;
  panels: { library: boolean; properties: boolean; legend: boolean };
  /** Paneles ocultos con su botón (Ctrl \): elegir una pieza ya no abre las propiedades hasta volver a mostrarlos. */
  panelsHidden: boolean;
  motion: Motion;
  past: EumlDocument[];
  future: EumlDocument[];
  toast: string;
  /** Solo lectura (un link de ver): nada cambia el documento, pero se puede mover la cámara y elegir piezas. */
  readOnly: boolean;

  load: (doc: EumlDocument, origin: Origin) => void;
  change: (fn: (doc: Draft<EumlDocument>, view: Draft<View>) => void, record?: boolean) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
  select: (s: Selection) => void;
  /** Elige varias piezas; con una sola queda como selección simple. */
  selectGroup: (g: Group) => void;
  setTool: (tool: Tool) => void;
  set: (patch: Partial<Pick<EditorState, 'lockTool' | 'connectorType' | 'zoneKind' | 'camera' | 'panels' | 'panelsHidden' | 'stamp' | 'readOnly' | 'linkFrom'>>) => void;
  setMotion: (patch: Partial<Motion>) => void;
  notify: (msg: string) => void;
  addNode: (stereotype: string, x: number, y: number) => void;
  addZone: (kind: ZoneKind, r: { x: number; y: number; w: number; h: number }) => void;
  addConnector: (from: string, to: string) => void;
  removeSelected: () => void;
  /** Mueve lo elegido en el orden de capas de su grupo: un paso o hasta el extremo. */
  reorder: (op: LayerOp) => void;
  /** Quita el orden manual y vuelve al automático. */
  resetOrder: () => void;
  /** Trazo de un conector: auto (horizontal y vertical, con su ruta) o direct (recto hacia el elemento). */
  setRoute: (id: string, route: 'auto' | 'direct') => void;
  /** Lo mismo para varios conectores a la vez, en un solo paso de historial. */
  setRouteMany: (ids: string[], route: 'auto' | 'direct') => void;
  /** Presentación de varios nodos a la vez; sin valor, siguen al diagrama. Las notas no cambian. */
  setPresentationMany: (ids: string[], p: Presentation | undefined) => void;
  /** Quita los dobleces y la posición fija de la etiqueta de un conector. */
  clearBends: (id: string) => void;
  duplicate: () => void;
  /** Termina una acción de herramienta: vuelve a seleccionar, salvo que la herramienta esté fija. */
  toolDone: () => void;
}

// En pantallas chicas elegir algo no abre las propiedades, que taparían el lienzo: aparece la barra de acciones (App.tsx).
const withProps = (p: EditorState['panels']): EditorState['panels'] => (p.properties || isCompact() ? p : { ...p, properties: true });

export const useEditor = create<EditorState>()((set, get) => ({
  doc: emptyDocument(),
  origin: 'example',
  viewId: 'main',
  selection: null,
  group: null,
  stamp: null,
  tool: 'select',
  linkFrom: null,
  lockTool: false,
  connectorType: 'tool',
  zoneKind: 'provider',
  camera: { x: 0, y: 0, zoom: 1 },
  panels: { library: true, properties: true, legend: true },
  panelsHidden: false,
  motion: readMotion(),
  past: [],
  future: [],
  toast: '',
  readOnly: false,

  load: (doc, origin) =>
    set({ doc, origin, viewId: Object.keys(doc.views)[0] ?? 'main', selection: null, group: null, past: [], future: [] }),

  change: (fn, record = true) => {
    const { doc, past, future, viewId, readOnly } = get();
    if (readOnly) return;
    set({
      doc: produce(doc, (d) => fn(d, d.views[viewId]!)),
      past: record ? [...past, doc].slice(-HISTORY_LIMIT) : past,
      future: record ? [] : future,
      // En cuanto se edita, el ejemplo o el patrón pasan a ser un diagrama propio: se guarda y borrarlo pide confirmación.
      origin: 'own',
    });
  },

  checkpoint: () => {
    const { doc, past, readOnly } = get();
    if (readOnly) return;
    set({ past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
  },

  undo: () => {
    const { past, doc, future } = get();
    const prev = past[past.length - 1];
    if (prev) set({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], selection: null, group: null });
  },

  redo: () => {
    const { past, doc, future } = get();
    const [next, ...rest] = future;
    if (next) set({ doc: next, past: [...past, doc], future: rest, selection: null, group: null });
  },

  // Elegir algo abre el panel de propiedades si estaba cerrado (salvo en pantallas chicas).
  select: (selection) => set({ selection, group: null, ...(selection && !get().panelsHidden ? { panels: withProps(get().panels) } : {}) }),
  selectGroup: (g) => {
    if (g && g.nodes.length + g.zones.length + g.edges.length && !get().panelsHidden) set({ panels: withProps(get().panels) });
    const n = g ? g.nodes.length + g.zones.length + g.edges.length : 0;
    if (!g || !n) return set({ selection: null, group: null });
    if (n === 1) {
      const [kind, id] = g.nodes[0] ? ['node', g.nodes[0]] as const : g.zones[0] ? ['zone', g.zones[0]] as const : ['edge', g.edges[0]!] as const;
      return set({ selection: { kind, id }, group: null });
    }
    set({ selection: null, group: g });
  },
  setTool: (tool) => set({ tool, stamp: null, linkFrom: null }),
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
    const name = def?.shape === 'note' ? t('Escribe aquí la nota') : def?.shape === 'classifier' || def?.shape === 'usecase' ? def.name : (def?.name ?? t('nodo')).toLowerCase();
    const id = newId(name, used(get().doc));
    get().change((d, v) => {
      d.model.elements[id] = { stereotype, name };
      v.nodes[id] = { x: snap(x), y: snap(y) };
      syncZones(d, v);
    });
    set({ selection: { kind: 'node', id }, group: null });
  },

  addZone: (kind, r) => {
    const info = ZONE_INFO[kind];
    const id = newId(info.title, used(get().doc));
    get().change((d, v) => {
      d.model.zones[id] = { kind, title: info.title, subtitle: info.subtitle, contains: [] };
      v.zones[id] = { x: snap(r.x), y: snap(r.y), w: snap(r.w), h: snap(r.h) };
      syncZones(d, v);
    });
    set({ selection: { kind: 'zone', id }, group: null });
  },

  addConnector: (from, to) => {
    const type = get().connectorType;
    let k = Object.keys(get().doc.model.connectors).length + 1;
    while (`c${k}` in get().doc.model.connectors) k++;
    const id = `c${k}`;
    // Las líneas nuevas son directas; en el menú del conector se pueden pasar a automáticas.
    get().change((d, v) => {
      d.model.connectors[id] = { type, from, to };
      v.edges[id] = { route: 'direct' };
    });
    set({ selection: { kind: 'edge', id }, group: null });
  },

  removeSelected: () => {
    const { selection: s, group: g } = get();
    const items: NonNullable<Selection>[] = g
      ? [...g.nodes.map((id) => ({ kind: 'node' as const, id })), ...g.zones.map((id) => ({ kind: 'zone' as const, id })), ...g.edges.map((id) => ({ kind: 'edge' as const, id }))]
      : s ? [s] : [];
    if (!items.length) return;
    get().change((d, v) => {
      for (const it of items) {
        if (it.kind === 'node') {
          delete d.model.elements[it.id];
          for (const view of Object.values(d.views)) delete view.nodes[it.id];
          for (const [cid, c] of Object.entries(d.model.connectors)) {
            if (c.from === it.id || c.to === it.id) {
              delete d.model.connectors[cid];
              for (const view of Object.values(d.views)) delete view.edges[cid];
            }
          }
        } else if (it.kind === 'edge') {
          delete d.model.connectors[it.id];
          for (const view of Object.values(d.views)) delete view.edges[it.id];
        } else {
          delete d.model.zones[it.id];
          for (const view of Object.values(d.views)) delete view.zones[it.id];
        }
      }
      syncZones(d, v);
    });
    set({ selection: null, group: null });
  },

  reorder: (op) => {
    const { selection: s, group: g } = get();
    const picked = {
      nodes: g?.nodes ?? (s?.kind === 'node' ? [s.id] : []),
      zones: g?.zones ?? (s?.kind === 'zone' ? [s.id] : []),
      edges: g?.edges ?? (s?.kind === 'edge' ? [s.id] : []),
    };
    if (!picked.nodes.length && !picked.zones.length && !picked.edges.length) return;
    get().change((d, v) => {
      for (const k of ['nodes', 'zones', 'edges'] as const) {
        if (!picked[k].length) continue;
        const sel = new Set(picked[k]);
        let list = layerOrder(k === 'edges' ? Object.keys(d.model.connectors) : Object.keys(v[k]), v.order?.[k]);
        if (op === 'front') list = [...list.filter((x) => !sel.has(x)), ...list.filter((x) => sel.has(x))];
        else if (op === 'back') list = [...list.filter((x) => sel.has(x)), ...list.filter((x) => !sel.has(x))];
        else if (op === 'forward') { for (let i = list.length - 2; i >= 0; i--) if (sel.has(list[i]!) && !sel.has(list[i + 1]!)) [list[i], list[i + 1]] = [list[i + 1]!, list[i]!]; }
        else { for (let i = 1; i < list.length; i++) if (sel.has(list[i]!) && !sel.has(list[i - 1]!)) [list[i], list[i - 1]] = [list[i - 1]!, list[i]!]; }
        v.order = { ...v.order, [k]: list };
      }
    });
  },

  resetOrder: () => get().change((_, v) => { delete v.order; }),

  setRoute: (id, route) => get().setRouteMany([id], route),

  setRouteMany: (ids, route) => get().change((_, v) => {
    for (const id of ids) {
      const e = v.edges[id] ?? (v.edges[id] = {});
      if (route === 'direct') e.route = 'direct'; else delete e.route;
      if (!e.route && !e.waypoints && !e.label) delete v.edges[id];
    }
  }),

  setPresentationMany: (ids, p) => get().change((d, v) => {
    for (const id of ids) {
      const n = v.nodes[id];
      if (n && d.model.elements[id]?.stereotype !== 'note') n.presentation = p;
    }
  }),

  clearBends: (id) => get().change((_, v) => {
    const e = v.edges[id];
    if (!e) return;
    delete e.waypoints;
    delete e.label;
    if (!e.route) delete v.edges[id];
  }),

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
    set({ selection: { kind: 'node', id }, group: null });
  },

  // Un conector fijo desde la biblioteca deja la herramienta de conector activa, como el candado.
  toolDone: () => { if (!get().lockTool && get().stamp?.kind !== 'edge') set({ tool: 'select' }); },
}));
