// Formato compacto con que Claude lee y escribe un diagrama por MCP: listas de elementos, conectores y zonas, cada uno
// con su id, y las posiciones opcionales. De aquí sale el documento .euml completo: lo que no trae posición se acomoda
// solo (columnas por el sentido de los conectores) y cada zona se ajusta a lo que contiene si no trae su rectángulo.
import {
  CONNECTOR_TYPES, EUML_VERSION, PRESENTATIONS, ZONE_KINDS, parseDocument, symbolOf,
  type ConnectorType, type Element, type EumlDocument, type Presentation, type View, type ZoneKind,
} from '@euml/core';
import { nodeBox } from '@euml/svg';

export interface SpecElement extends Partial<Omit<Element, 'stereotype' | 'name'>> {
  id: string; stereotype: string; name: string; x?: number; y?: number; presentation?: Presentation;
}
type XY = [number, number];
export interface SpecConnector {
  id?: string; type: ConnectorType; from: string; to: string; label?: string; order?: number; fromEnd?: string; toEnd?: string;
  /** Trazo: auto (tramos horizontales y verticales) o direct (recto). Sin valor, se conserva el anterior. */
  route?: 'auto' | 'direct';
  /** Dobleces por donde pasa la línea, en orden desde el origen; [] los quita. Sin valor, se conservan los anteriores. */
  waypoints?: XY[];
  /** Posición fija de la etiqueta; null la quita. */
  labelAt?: XY | null;
}
export interface SpecZone { id: string; kind: ZoneKind; title: string; subtitle?: string; contains?: string[]; x?: number; y?: number; w?: number; h?: number }
export interface Spec {
  title: string;
  canvas?: 'free' | 'sequence';
  presentation?: Presentation;
  elements: SpecElement[];
  connectors?: SpecConnector[];
  zones?: SpecZone[];
}

/** Error de lo que mandó el cliente: el mensaje vuelve tal cual a Claude para que corrija. */
export class SpecError extends Error {}

const ID = /^[\w-]+$/;
const COL = 230, ROW = 150, SEQ_GAP = 200;
const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const strs = (v: unknown, max = 60) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, max).map((s) => s.slice(0, 300)) : undefined);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : undefined);
const clean = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false && !(Array.isArray(v) && !v.length))) as T;

/** Lee y valida lo que mandó Claude. Los errores dicen exactamente qué corregir. */
export function readSpec(input: unknown): Spec {
  const o = (input ?? {}) as Record<string, unknown>;
  const title = str(o.title, 200)?.trim();
  if (!title) throw new SpecError('Falta "title".');
  if (!Array.isArray(o.elements)) throw new SpecError('"elements" tiene que ser una lista.');
  if (o.elements.length > 400) throw new SpecError('Máximo 400 elementos por diagrama.');
  const ids = new Set<string>();
  const take = (id: unknown, what: string) => {
    if (typeof id !== 'string' || !ID.test(id)) throw new SpecError(`${what}: el id "${String(id)}" solo puede llevar letras, números, - y _.`);
    if (ids.has(id)) throw new SpecError(`${what}: el id "${id}" está repetido (elementos, conectores y zonas comparten ids).`);
    ids.add(id);
    return id;
  };
  const elements = o.elements.map((raw, i): SpecElement => {
    const e = (raw ?? {}) as Record<string, unknown>;
    const id = take(e.id, `elements[${i}]`);
    const stereotype = str(e.stereotype, 60) ?? '';
    if (!symbolOf(stereotype)) throw new SpecError(`elements[${i}] (${id}): estereotipo desconocido "${stereotype}". Consulta get_notation para ver los válidos.`);
    const presentation = e.presentation === undefined ? undefined : PRESENTATIONS.includes(e.presentation as Presentation) ? (e.presentation as Presentation) : undefined;
    return clean({
      id, stereotype, name: str(e.name, 200) ?? id, host: str(e.host, 120), notes: strs(e.notes, 2), loop: e.loop === true || undefined,
      attributes: strs(e.attributes), operations: strs(e.operations), literals: strs(e.literals), abstract: e.abstract === true || undefined,
      activities: strs(e.activities), destroy: e.destroy === true || undefined, x: num(e.x), y: num(e.y), presentation,
    });
  });
  const known = new Set(elements.map((e) => e.id));
  const zonesIn = Array.isArray(o.zones) ? o.zones : [];
  const zoneIds = new Set(zonesIn.map((z) => (z as SpecZone)?.id));
  const connectors = (Array.isArray(o.connectors) ? o.connectors : []).map((raw, i): SpecConnector => {
    const c = (raw ?? {}) as Record<string, unknown>;
    const type = c.type as ConnectorType;
    if (!CONNECTOR_TYPES.includes(type)) throw new SpecError(`connectors[${i}]: tipo desconocido "${String(c.type)}". Válidos: ${CONNECTOR_TYPES.join(', ')}.`);
    for (const end of ['from', 'to'] as const) if (!known.has(c[end] as string)) throw new SpecError(`connectors[${i}]: "${end}" apunta a "${String(c[end])}", que no es un elemento.`);
    const point = (v: unknown, what: string): XY => {
      if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => typeof n === 'number' && Number.isFinite(n))) throw new SpecError(`connectors[${i}]: ${what} tiene que ser [x, y].`);
      return [Math.round(v[0]), Math.round(v[1])];
    };
    if (c.route !== undefined && c.route !== 'auto' && c.route !== 'direct') throw new SpecError(`connectors[${i}]: "route" es auto o direct.`);
    if (c.waypoints !== undefined && (!Array.isArray(c.waypoints) || c.waypoints.length > 20)) throw new SpecError(`connectors[${i}]: "waypoints" es una lista de hasta 20 puntos [x, y].`);
    const out: SpecConnector = clean({ id: c.id === undefined ? undefined : String(c.id), type, from: c.from as string, to: c.to as string, label: str(c.label, 200), order: num(c.order), fromEnd: str(c.fromEnd, 40), toEnd: str(c.toEnd, 40), route: c.route as SpecConnector['route'] });
    // Los dobleces vacíos y la etiqueta en null significan "quitar": no pasan por clean().
    if (Array.isArray(c.waypoints)) out.waypoints = c.waypoints.map((w, k) => point(w, `waypoints[${k}]`));
    if (c.labelAt === null) out.labelAt = null; else if (c.labelAt !== undefined) out.labelAt = point(c.labelAt, 'labelAt');
    return out;
  });
  // Los ids de conectores que faltan se ponen después, para no chocar con los que sí vienen.
  for (const [i, c] of connectors.entries()) if (c.id !== undefined) take(c.id, `connectors[${i}]`);
  for (const c of connectors) if (c.id === undefined) { let k = 1; while (ids.has(`${c.from}-${c.to}${k > 1 ? `-${k}` : ''}`)) k++; c.id = `${c.from}-${c.to}${k > 1 ? `-${k}` : ''}`; ids.add(c.id); }
  const zones = zonesIn.map((raw, i): SpecZone => {
    const z = (raw ?? {}) as Record<string, unknown>;
    const id = take(z.id, `zones[${i}]`);
    if (!ZONE_KINDS.includes(z.kind as ZoneKind)) throw new SpecError(`zones[${i}] (${id}): tipo desconocido "${String(z.kind)}". Válidos: ${ZONE_KINDS.join(', ')}.`);
    const contains = strs(z.contains, 400) ?? [];
    for (const c of contains) if (!known.has(c) && !zoneIds.has(c)) throw new SpecError(`zones[${i}] (${id}): "contains" incluye "${c}", que no es un elemento ni una zona.`);
    if (contains.includes(id)) throw new SpecError(`zones[${i}] (${id}): una zona no puede contenerse a sí misma.`);
    return clean({ id, kind: z.kind as ZoneKind, title: str(z.title, 120) ?? id, subtitle: str(z.subtitle, 160), contains, x: num(z.x), y: num(z.y), w: num(z.w), h: num(z.h) });
  });
  const canvas = o.canvas === 'sequence' ? 'sequence' : 'free';
  const presentation = PRESENTATIONS.includes(o.presentation as Presentation) ? (o.presentation as Presentation) : undefined;
  return { title, canvas, presentation, elements, connectors, zones };
}

/** Columnas por el sentido de los conectores: cada nodo va una columna a la derecha de quien lo llama. */
function columns(spec: Spec): Map<string, number> {
  const next = new Map<string, string[]>();
  for (const e of spec.elements) next.set(e.id, []);
  // Las respuestas y los enlaces de nota no empujan columnas.
  for (const c of spec.connectors ?? []) if (c.from !== c.to && c.type !== 'reply' && c.type !== 'anchor') next.get(c.from)!.push(c.to);
  // Los ciclos se cortan: se quita la arista que vuelve a un nodo que todavía se está recorriendo.
  const state = new Map<string, 1 | 2>(), dag = new Map<string, string[]>();
  const walk = (id: string) => {
    state.set(id, 1);
    dag.set(id, []);
    for (const n of next.get(id)!) {
      if (state.get(n) === 1) continue;
      dag.get(id)!.push(n);
      if (!state.has(n)) walk(n);
    }
    state.set(id, 2);
  };
  for (const e of spec.elements) if (!state.has(e.id)) walk(e.id);
  // Camino más largo en orden topológico.
  const indeg = new Map(spec.elements.map((e) => [e.id, 0]));
  for (const ns of dag.values()) for (const n of ns) indeg.set(n, indeg.get(n)! + 1);
  const col = new Map(spec.elements.map((e) => [e.id, 0]));
  const queue = spec.elements.filter((e) => indeg.get(e.id) === 0).map((e) => e.id);
  while (queue.length) {
    const id = queue.shift()!;
    for (const n of dag.get(id)!) {
      col.set(n, Math.max(col.get(n)!, col.get(id)! + 1));
      indeg.set(n, indeg.get(n)! - 1);
      if (indeg.get(n) === 0) queue.push(n);
    }
  }
  return col;
}

/** La zona directa de cada elemento y de cada zona anidada. */
function parents(spec: Spec): Map<string, string> {
  const parent = new Map<string, string>();
  for (const z of spec.zones ?? []) for (const c of z.contains ?? []) if (!parent.has(c)) parent.set(c, z.id);
  return parent;
}

/**
 * Acomodo de un diagrama sin posiciones: columnas por el sentido de los conectores (de izquierda a derecha) y una franja
 * horizontal por zona, con las anidadas dentro de la suya; así las zonas nunca se enciman. Lo suelto va en la primera franja.
 */
function bandLayout(spec: Spec, items: SpecElement[], nodes: View['nodes']) {
  const col = columns(spec), parent = parents(spec);
  const want = new Set(items.map((e) => e.id));
  const zones = spec.zones ?? [];
  const head = (id: string | null) => { const z = zones.find((x) => x.id === id); return !z ? 0 : z.kind === 'platform' ? 86 : z.subtitle ? 66 : 52; };
  const place = (zoneId: string | null, y: number, depth: number): number => {
    const own = items.filter((e) => (parent.get(e.id) ?? null) === zoneId && want.has(e.id));
    const subs = zones.filter((z) => (parent.get(z.id) ?? null) === zoneId && z.id !== zoneId);
    let bottom = y;
    if (own.length) {
      const stack = new Map<number, number>();
      for (const e of own) {
        const c = col.get(e.id) ?? 0, k = stack.get(c) ?? 0;
        nodes[e.id] = clean({ x: c * COL, y: y + k * ROW, presentation: e.presentation });
        stack.set(c, k + 1);
      }
      bottom = y + (Math.max(...stack.values()) - 1) * ROW + ROW;
    }
    if (depth > 12) return bottom;
    for (const z of subs) {
      const top = bottom + (bottom > y ? 30 : 0) + head(z.id);
      bottom = place(z.id, top, depth + 1) + 40;
    }
    return bottom;
  };
  place(null, 0, 0);
}

/** Lo que se agrega a un diagrama que ya tiene lugares: junto a algo con que se conecta, en un hueco libre. */
function nearLayout(spec: Spec, items: SpecElement[], nodes: View['nodes']) {
  const free = (x: number, y: number) => !Object.values(nodes).some((n) => Math.abs(n.x - x) < COL * 0.6 && Math.abs(n.y - y) < ROW * 0.6);
  for (const e of items) {
    let x: number, y: number;
    const link = (spec.connectors ?? []).find((c) => (c.from === e.id && nodes[c.to]) || (c.to === e.id && nodes[c.from]));
    if (link) {
      const other = nodes[link.from === e.id ? link.to : link.from]!;
      x = other.x + (link.from === e.id ? -COL : COL); y = other.y;
    } else {
      const all = Object.values(nodes);
      x = Math.min(...all.map((n) => n.x)); y = Math.max(...all.map((n) => n.y)) + ROW;
    }
    let guard = 0;
    while (!free(x, y) && guard++ < 50) y += ROW;
    nodes[e.id] = clean({ x, y, presentation: e.presentation });
  }
}

/** El documento .euml de un formato compacto. `previous` conserva las posiciones de lo que ya existía. */
export function toDocument(spec: Spec, previous?: EumlDocument): EumlDocument {
  const prevView = previous ? (previous.views.main ?? Object.values(previous.views)[0]) : undefined;
  const seq = spec.canvas === 'sequence';
  const nodes: View['nodes'] = {};
  const missing: SpecElement[] = [];
  for (const e of spec.elements) {
    const old = prevView?.nodes[e.id];
    const x = e.x ?? old?.x, y = seq ? 0 : (e.y ?? old?.y);
    if (x === undefined || y === undefined) { missing.push(e); continue; }
    nodes[e.id] = clean({ x, y, size: old?.size, presentation: e.presentation ?? old?.presentation });
  }
  if (missing.length) {
    if (seq) {
      let x = Math.max(-SEQ_GAP, ...Object.values(nodes).map((n) => n.x));
      for (const e of missing) nodes[e.id] = clean({ x: (x += SEQ_GAP), y: 0, presentation: e.presentation });
    } else {
      if (Object.keys(nodes).length) nearLayout(spec, missing, nodes);
      else bandLayout(spec, missing, nodes);
    }
  }

  const elements: EumlDocument['model']['elements'] = {};
  for (const { id, x: _x, y: _y, presentation: _p, ...el } of spec.elements) elements[id] = el;
  const connectors: EumlDocument['model']['connectors'] = {};
  for (const { id, route: _r, waypoints: _w, labelAt: _l, ...c } of spec.connectors ?? []) connectors[id!] = c;
  // Las zonas van de afuera hacia adentro: se dibujan en ese orden y una de afuera taparía a las que contiene.
  const parent = parents(spec);
  const depth = (id: string) => { let d = 0, p = parent.get(id); while (p && d < 20) { d++; p = parent.get(p); } return d; };
  spec = { ...spec, zones: [...(spec.zones ?? [])].sort((a, b) => depth(a.id) - depth(b.id)) };
  const zones: EumlDocument['model']['zones'] = {};
  for (const z of spec.zones ?? []) zones[z.id] = clean({ kind: z.kind, title: z.title, subtitle: z.subtitle, contains: z.contains ?? [] }) as EumlDocument['model']['zones'][string];

  // Rectángulos de las zonas: el que trae, o el que abarca lo que contiene (primero las de adentro).
  const rects: View['zones'] = {};
  const byId = new Map((spec.zones ?? []).map((z) => [z.id, z]));
  const fit = (id: string, depth = 0): View['zones'][string] | undefined => {
    if (rects[id]) return rects[id];
    const z = byId.get(id);
    if (!z || depth > 20) return undefined;
    if (z.x !== undefined && z.y !== undefined && z.w && z.h) return (rects[id] = { x: z.x, y: z.y, w: z.w, h: z.h });
    const big = z.kind === 'platform';
    const top = big ? 70 : z.subtitle ? 50 : 36;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const c of z.contains ?? []) {
      const el = elements[c], pos = nodes[c];
      const box = el && pos ? nodeBox(el, pos) : undefined;
      const inner = box ? { x: box.left, y: box.top, w: box.right - box.left, h: box.bottom - box.top } : fit(c, depth + 1);
      if (!inner) continue;
      l = Math.min(l, inner.x); t = Math.min(t, inner.y); r = Math.max(r, inner.x + inner.w); b = Math.max(b, inner.y + inner.h);
    }
    const old = prevView?.zones[id];
    if (l === Infinity) return (rects[id] = old ?? { x: 0, y: 0, w: 240, h: 160 });
    const pad = 22;
    return (rects[id] = { x: Math.round(l - pad), y: Math.round(t - top), w: Math.round(r - l + pad * 2), h: Math.round(b - t + top + pad) });
  };
  for (const z of spec.zones ?? []) fit(z.id);

  const view: View = {
    name: prevView?.name ?? 'Principal',
    ...(seq ? { kind: 'sequence' as const } : {}),
    ...(spec.presentation ? { presentation: spec.presentation } : prevView?.presentation ? { presentation: prevView.presentation } : {}),
    nodes,
    // Los dobleces de los conectores que siguen igual se conservan.
    edges: edgesOf(spec, prevView),
    // En el mismo orden que el modelo (de afuera hacia adentro), no en el que se calcularon.
    zones: Object.fromEntries((spec.zones ?? []).filter((z) => rects[z.id]).map((z) => [z.id, rects[z.id]!])),
  };
  return parseDocument({ euml: previous?.euml ?? EUML_VERSION, title: spec.title, model: { elements, connectors, zones }, views: { main: view } });
}

/** El trazo de cada conector: lo que trae Claude manda; lo que no trae se conserva del documento anterior. */
function edgesOf(spec: Spec, prevView: View | undefined): View['edges'] {
  const out: View['edges'] = {};
  for (const c of spec.connectors ?? []) {
    const e: View['edges'][string] = { ...(prevView?.edges[c.id!] ?? {}) };
    if (c.route === 'direct') e.route = 'direct'; else if (c.route === 'auto') delete e.route;
    if (c.waypoints) { if (c.waypoints.length) e.waypoints = c.waypoints; else delete e.waypoints; }
    if (c.labelAt === null) delete e.label; else if (c.labelAt) e.label = c.labelAt;
    if (Object.keys(e).length) out[c.id!] = e;
  }
  return out;
}

/** El formato compacto de un documento guardado, con sus posiciones. */
export function fromDocument(doc: EumlDocument): Spec {
  const view = doc.views.main ?? Object.values(doc.views)[0];
  return {
    title: doc.title,
    canvas: view?.kind === 'sequence' ? 'sequence' : 'free',
    ...(view?.presentation ? { presentation: view.presentation } : {}),
    elements: Object.entries(doc.model.elements).map(([id, el]) => ({ id, ...el, ...(view?.nodes[id] ? { x: view.nodes[id]!.x, y: view.nodes[id]!.y } : {}), ...(view?.nodes[id]?.presentation ? { presentation: view.nodes[id]!.presentation } : {}) })),
    connectors: Object.entries(doc.model.connectors).map(([id, c]) => {
      const e = view?.edges[id];
      return { id, ...c, ...(e?.route ? { route: e.route } : {}), ...(e?.waypoints?.length ? { waypoints: e.waypoints } : {}), ...(e?.label ? { labelAt: e.label } : {}) };
    }),
    zones: Object.entries(doc.model.zones).map(([id, z]) => ({ id, ...z, ...(view?.zones[id] ?? {}) })),
  };
}

export const statsOf = (doc: EumlDocument) => ({ nodes: Object.keys(doc.model.elements).length, edges: Object.keys(doc.model.connectors).length, zones: Object.keys(doc.model.zones).length });
