// Geometría del diagrama: caja de cada nodo, enrutado ortogonal de conectores y límites del lienzo.
// Enrutado: cada conector sale por el lado que mira
// al otro nodo; los que comparten lado se reparten en puertos, y los que salen de un mismo nodo
// con el mismo tipo se agrupan en un tronco con un punto de unión. Si la línea así trazada pasa por encima de
// un nodo o de un título de zona, o corre sobre otra línea, se desvía por los pasillos libres (avoid.ts).
import { detour, hits, Lines, type Box, type EndOption } from './avoid';
import { connectorOf, memberDisplay, symbolOf, type Connector, type ConnectorType, type Element, type EumlDocument, type Presentation, type View } from '@euml/core';

export type Point = [number, number];
export type Side = 'l' | 'r' | 't' | 'b';
type NodePos = View['nodes'][string];

export const NODE_SIZE = 44;
const PORT_GAP = 16;
const SNAP = 24;
const OPPOSITE: Record<Side, Side> = { l: 'r', r: 'l', t: 'b', b: 't' };

/**
 * La vista lista para dibujar: cada nodo con su presentación resuelta (la suya o la del diagrama) y,
 * en una secuencia, todos los participantes en la misma fila (y = 0).
 */
const resolved = new WeakMap<View, View>();
export function resolveView(view: View): View {
  const seq = view.kind === 'sequence';
  if (!seq && (!view.presentation || view.presentation === 'icon')) return view;
  let out = resolved.get(view);
  if (!out) {
    out = {
      ...view,
      nodes: Object.fromEntries(Object.entries(view.nodes).map(([id, p]) => [id, {
        ...p, ...(seq ? { y: 0 } : {}), presentation: p.presentation ?? (view.presentation === 'icon' ? undefined : view.presentation),
      }])),
    };
    resolved.set(view, out);
  }
  return out;
}

/** Renglones de texto bajo el ícono con su ancho aproximado por carácter (Plex a ese tamaño). */
export function textLines(el: Element, mode: Presentation = 'icon'): { cls: string; text: string; char: number }[] {
  const lines = [{ cls: 'nm', text: el.name, char: 7.2 }];
  // Sin marca, el actor de UML va solo con su nombre. Los elementos UML muestran su palabra clave: «class», «interface».
  if (mode !== 'none') lines.push({ cls: 'st', text: `«${symbolOf(el.stereotype)?.keyword ?? el.stereotype}»`, char: 6.1 });
  if (el.host) lines.push({ cls: 'mt', text: el.host, char: 6.4 });
  for (const n of el.notes ?? []) lines.push({ cls: 'sb', text: n, char: 5.7 });
  return lines;
}

// Cajas UML: renglones de 16, 6 de margen arriba y abajo de cada compartimento y 10 a los lados,
// las proporciones del catálogo UML. El ancho sale del texto más largo.
const BOX = { line: 16, pad: 6, side: 10, minW: 120, empty: 10, base: 12, glyph: 24, minH: 52 };
const CHAR = { cnm: 7.4, ckw: 6.1, cmb: 6.3, cht: 6.4 };
/** Profundidad de la caja 3D de un nodo y alto de la pestaña de un paquete. */
export const DEPTH = 10;
export const TAB = 12;

/** ref: compartimento e índice del miembro (attributes:0), para editarlo desde el lienzo. */
export interface BoxRow { cls: string; text: string; y: number; ref?: string }
export interface BoxLayout {
  w: number;
  h: number;
  /** Renglones centrados del encabezado y renglones de cada compartimento, medidos desde arriba. */
  head: BoxRow[];
  rows: BoxRow[];
  /** Altura de cada línea divisoria. */
  dividers: number[];
  /** Forma del contorno: caja, caja 3D de nodo, carpeta de paquete, óvalo de caso de uso, nota o nodo de control. */
  frame: 'rect' | 'node' | 'package' | 'ellipse' | 'note' | 'pseudo';
  /** Radio de las esquinas de la caja. */
  radius?: number;
  /** Nodo de control (inicio, fin, decisión, fork, historial): se dibuja igual en todas las presentaciones. */
  pseudo?: string;
  /** Lo que va arriba a la derecha: el glifo de la metaclase o el ícono del perfil en pequeño. */
  glyph?: 'component' | 'artifact' | 'icon';
}

const boxCache = new WeakMap<Element, Map<Presentation, BoxLayout | null>>();

/** Parte un texto en renglones de hasta `max` caracteres, sin cortar palabras; respeta los saltos que ya trae. */
export function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (line && line.length + 1 + word.length > max) { out.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out.length ? out : [''];
}

/** Óvalo de caso de uso: el nombre en renglones de 20 y el óvalo justo para que quepan en su rectángulo interior. */
function useCaseBox(el: Element, mode: Exclude<Presentation, 'icon'>): BoxLayout {
  const lines = wrap(el.name || ' ', 20).map((text) => ({ cls: 'cnm', text }));
  if (mode === 'label' || mode === 'decoration') lines.unshift({ cls: 'ckw', text: '«usecase»' });
  const widest = Math.max(...lines.map((l) => l.text.length * CHAR[l.cls as 'cnm' | 'ckw']));
  const w = Math.ceil(Math.max(BOX.minW, widest * 1.42 + 24) / 4) * 4;
  const h = Math.ceil(Math.max(BOX.minH, lines.length * BOX.line * 1.42 + 18) / 4) * 4;
  const top = (h - lines.length * BOX.line) / 2;
  return { w, h, rows: [], dividers: [], frame: 'ellipse', head: lines.map((l, k) => ({ ...l, y: top + BOX.base + k * BOX.line })) };
}

/** Nota: el texto en renglones de 28 alineados a la izquierda, con la esquina doblada. */
function noteBox(el: Element): BoxLayout {
  const lines = wrap(el.name || ' ', 28);
  const w = Math.ceil(Math.max(110, Math.max(...lines.map((t) => t.length * CHAR.cmb)) + BOX.side * 2 + 8) / 4) * 4;
  const h = BOX.pad * 2 + lines.length * BOX.line + 4;
  return { w, h, head: [], dividers: [], frame: 'note', rows: lines.map((text, k) => ({ cls: 'cmb', text, y: BOX.pad + 2 + BOX.base + k * BOX.line })) };
}

/** Medidas de los nodos de control: su forma UML es su único dibujo, sin nombre. */
const PSEUDO: Record<string, [number, number]> = { initial: [20, 20], final: [24, 24], flowfinal: [24, 24], decision: [36, 36], fork: [96, 8], history: [26, 26] };
function pseudoBox(el: Element): BoxLayout {
  const [w, h] = PSEUDO[el.stereotype] ?? [24, 24];
  return { w, h, head: [], rows: [], dividers: [], frame: 'pseudo', pseudo: el.stereotype };
}

/** Caja de la metaclase para un símbolo del perfil que no se muestra como ícono. */
function presentationBox(el: Element, mode: Exclude<Presentation, 'icon'>): BoxLayout {
  const def = symbolOf(el.stereotype)!;
  const keyword = mode === 'none' ? (def.extends === 'Interface' ? 'interface' : null) : el.stereotype;
  const text = [
    ...(keyword ? [{ cls: 'ckw', text: `«${keyword}»` }] : []),
    { cls: 'cnm', text: el.name || ' ' },
    ...(el.host ? [{ cls: 'cht', text: el.host }] : []),
  ];
  const glyph = mode === 'decoration' ? 'icon' : def.extends === 'Component' ? 'component' : def.extends === 'Artifact' ? 'artifact' : undefined;
  const widest = Math.max(...text.map((l) => l.text.length * CHAR[l.cls as keyof typeof CHAR]));
  // El texto va centrado, así que el glifo reserva su espacio a los dos lados.
  const w = Math.ceil(Math.max(BOX.minW + 12, widest + BOX.side * 2 + (glyph ? BOX.glyph * 2 : 0)) / 4) * 4;
  const h = Math.max(BOX.minH, BOX.pad * 2 + text.length * BOX.line);
  const top = (h - text.length * BOX.line) / 2;
  return {
    w, h, rows: [], dividers: [], glyph,
    head: text.map((l, k) => ({ ...l, y: top + BOX.base + k * BOX.line })),
    frame: def.extends === 'Node' ? 'node' : def.extends === 'Package' ? 'package' : 'rect',
  };
}

/** Medidas de un elemento que se dibuja como caja UML; null si se dibuja como ícono (o como actor). */
export function boxLayout(el: Element, mode: Presentation = 'icon'): BoxLayout | null {
  let byMode = boxCache.get(el);
  if (byMode?.has(mode)) return byMode.get(mode)!;
  const def = symbolOf(el.stereotype);
  let out: BoxLayout | null = null;
  // La nota es igual en todas las presentaciones; lo demás es ícono en la presentación de ícono.
  if (def?.shape === 'pseudo') out = pseudoBox(el);
  else if (def?.shape === 'note') out = noteBox(el);
  else if (!def || mode === 'icon') out = null;
  else if (def.shape === 'usecase') out = useCaseBox(el, mode);
  else if (def.shape === 'icon' && def.extends !== 'Actor') out = presentationBox(el, mode);
  else if (def.shape === 'classifier') {
    const headText = [...(def.keyword ? [{ cls: 'ckw', text: `«${def.keyword}»` }] : []), { cls: 'cnm', text: el.name || ' ' }];
    // Los modificadores {static} y {abstract} no se escriben: se dibujan subrayado y en cursiva.
    const parts = (def.compartments ?? []).map((k) => (el[k] ?? []).map((line) => memberDisplay(line)));
    const widest = Math.max(
      ...headText.map((l) => l.text.length * CHAR[l.cls as 'cnm' | 'ckw']),
      ...parts.flat().map((t) => t.text.length * CHAR.cmb),
    );
    const w = Math.ceil(Math.max(BOX.minW, widest + BOX.side * 2) / 4) * 4;
    const head = headText.map((l, k) => ({ ...l, y: BOX.pad + BOX.base + k * BOX.line }));
    let top = BOX.pad * 2 + headText.length * BOX.line;
    const rows: BoxRow[] = [], dividers: number[] = [];
    const keys = def.compartments ?? [];
    for (const [p, part] of parts.entries()) {
      dividers.push(top);
      part.forEach((m, k) => rows.push({ ref: `${keys[p]}:${k}`, cls: ['cmb', m.isStatic && 'und', m.isAbstract && 'abs'].filter(Boolean).join(' '), text: m.text, y: top + BOX.pad + BOX.base + k * BOX.line }));
      top += part.length ? BOX.pad * 2 + part.length * BOX.line : BOX.empty;
    }
    // Una acción sin compartimentos tiene un alto mínimo y el nombre centrado, como una caja redonda.
    if (!parts.length && def.rounded && top < 40) {
      const shift = (40 - top) / 2;
      head.forEach((r) => { r.y += shift; });
      top = 40;
    }
    out = { w, h: top, head, rows, dividers, frame: 'rect', radius: def.rounded };
  }
  if (!byMode) boxCache.set(el, (byMode = new Map()));
  byMode.set(mode, out);
  return out;
}

/** Distancia del centro del ícono al final del texto, donde entran los conectores por abajo. */
export const textBottom = (el: Element, pos: NodePos) => {
  const b = boxLayout(el, pos.presentation);
  return b ? b.h / 2 : (pos.size ?? NODE_SIZE) / 2 + 20 + (textLines(el, pos.presentation).length - 1) * 12.5 + 6;
};

/** Caja que ocupa un nodo: ícono centrado en (x, y) y el texto debajo, o la caja UML centrada en (x, y). */
export function nodeBox(el: Element, pos: NodePos) {
  const b = boxLayout(el, pos.presentation);
  if (b) {
    const up = b.frame === 'node' ? DEPTH : b.frame === 'package' ? TAB : 0;
    return { left: pos.x - b.w / 2 - 6, right: pos.x + b.w / 2 + 6 + (b.frame === 'node' ? DEPTH : 0), top: pos.y - b.h / 2 - 6 - up, bottom: pos.y + b.h / 2 + 6 };
  }
  const h = (pos.size ?? NODE_SIZE) / 2;
  const w = Math.max(h * 2 + 8, ...textLines(el, pos.presentation).map((l) => l.text.length * l.char));
  return { left: pos.x - w / 2 - 8, right: pos.x + w / 2 + 8, top: pos.y - h - 8, bottom: pos.y + textBottom(el, pos) + 2 };
}

function sideOf(a: NodePos, b: NodePos): Side {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx) >= Math.abs(dy) * 1.2 ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'b' : 't';
}

function port(el: Element, pos: NodePos, side: Side, offset: number): Point {
  const b = boxLayout(el, pos.presentation);
  if (b) {
    // Las cajas reciben el conector en el borde mismo, para que la punta lo toque.
    if (side === 'r') return [pos.x + b.w / 2, pos.y + offset];
    if (side === 'l') return [pos.x - b.w / 2, pos.y + offset];
    if (side === 't') return [pos.x + offset, pos.y - b.h / 2];
    return [pos.x + offset, pos.y + b.h / 2];
  }
  const h = (pos.size ?? NODE_SIZE) / 2 + 4;
  if (side === 'r') return [pos.x + h, pos.y + offset];
  if (side === 'l') return [pos.x - h, pos.y + offset];
  if (side === 't') return [pos.x + offset, pos.y - h];
  return [pos.x + offset, pos.y + textBottom(el, pos)];
}

export interface Route {
  id: string;
  connector: Connector;
  points: Point[];
  /** Punto de unión cuando el conector comparte tronco con otros. */
  junction?: Point;
  /** Tramo donde va la etiqueta: el último si comparte tronco, si no el más largo. */
  labelSegment: number;
  /** Posición fija de la etiqueta, si la vista la define. */
  labelAt?: Point;
}

interface End {
  id: string;
  end: 'a' | 'b';
  node: string;
  side: Side;
  other: NodePos;
  /** Llave de agrupación: los conectores del mismo tipo que salen juntos comparten puerto. */
  slot: string;
  offset: number;
}

/** Los trazos ya calculados por vista: el editor pide las rutas en cada cuadro y el desvío no es gratis. */
const routeCache = new WeakMap<View, { model: EumlDocument['model']; out: Route[] }>();

export function routes(doc: EumlDocument, view: View): Route[] {
  const hit = routeCache.get(view);
  if (hit && hit.model === doc.model) return hit.out.slice();
  const out = computeRoutes(doc, view);
  routeCache.set(view, { model: doc.model, out });
  return out.slice();
}

function computeRoutes(doc: EumlDocument, view: View): Route[] {
  view = resolveView(view);
  if (view.kind === 'sequence') return sequenceLayout(doc, view).routes;
  const { elements, connectors } = doc.model;
  const all = Object.entries(connectors).filter(
    ([, c]) => view.nodes[c.from] && view.nodes[c.to] && elements[c.from] && elements[c.to],
  );
  // Los conectores de trazo directo no ocupan puertos: van en línea recta del centro de un elemento al otro.
  const isDirect = (id: string) => view.edges[id]?.route === 'direct';
  const live = all.filter(([id]) => !isDirect(id));

  // Conectores que salen del mismo nodo, por el mismo lado y del mismo tipo forman un tronco.
  const fanKey = (c: Connector, side: Side) => `${c.from}|${side}|${c.type}`;
  const fanSize = new Map<string, number>();
  for (const [, c] of live) {
    const k = fanKey(c, sideOf(view.nodes[c.from]!, view.nodes[c.to]!));
    fanSize.set(k, (fanSize.get(k) ?? 0) + 1);
  }

  const ends: End[] = [];
  for (const [id, c] of live) {
    const a = view.nodes[c.from]!, b = view.nodes[c.to]!;
    const via = view.edges[id]?.waypoints;
    if (via?.length) {
      // Con puntos de paso, cada extremo sale hacia el punto de paso más cercano.
      const first = { x: via[0]![0], y: via[0]![1] }, last = { x: via[via.length - 1]![0], y: via[via.length - 1]![1] };
      ends.push({ id, end: 'a', node: c.from, side: sideOf(a, first), other: first, slot: `${id}:a`, offset: 0 });
      ends.push({ id, end: 'b', node: c.to, side: sideOf(b, last), other: last, slot: `${id}:b`, offset: 0 });
      continue;
    }
    // Un fork o join reparte y junta caminos: siempre se conecta por arriba o por abajo.
    const bar = elements[c.from]?.stereotype === 'fork' || elements[c.to]?.stereotype === 'fork';
    const side: Side = bar ? (b.y >= a.y ? 'b' : 't') : sideOf(a, b);
    const k = fanKey(c, side);
    const shared = (fanSize.get(k) ?? 0) > 1;
    ends.push({ id, end: 'a', node: c.from, side, other: b, slot: shared ? k : `${id}:a`, offset: 0 });
    ends.push({ id, end: 'b', node: c.to, side: OPPOSITE[side], other: a, slot: `${id}:b`, offset: 0 });
  }

  // Reparte los puertos de cada lado, ordenados por la posición del otro extremo para no cruzarse.
  const bySide = new Map<string, End[]>();
  for (const e of ends) {
    const k = `${e.node}|${e.side}`;
    bySide.set(k, [...(bySide.get(k) ?? []), e]);
  }
  for (const group of bySide.values()) {
    const horizontal = group[0]!.side === 'l' || group[0]!.side === 'r';
    const slots = new Map<string, number[]>();
    for (const e of group) slots.set(e.slot, [...(slots.get(e.slot) ?? []), horizontal ? e.other.y : e.other.x]);
    const order = [...slots.entries()]
      .map(([slot, xs]) => ({ slot, at: xs.reduce((s, v) => s + v, 0) / xs.length }))
      .sort((p, q) => p.at - q.at);
    order.forEach(({ slot }, k) => {
      const offset = (k - (order.length - 1) / 2) * PORT_GAP;
      for (const e of group) if (e.slot === slot) e.offset = offset;
    });
  }

  const endOf = new Map(ends.map((e) => [`${e.id}|${e.end}`, e]));
  const alone = (e: End) => bySide.get(`${e.node}|${e.side}`)!.length === 1;
  const raw = live.map(([id, c]) => {
    const ea = endOf.get(`${id}|a`)!, eb = endOf.get(`${id}|b`)!;
    const p1 = port(elements[c.from]!, view.nodes[c.from]!, ea.side, ea.offset);
    const p2 = port(elements[c.to]!, view.nodes[c.to]!, eb.side, eb.offset);
    const fan = ea.slot === `${id}:a` ? null : ea.slot;
    // Si los puertos casi se alinean, el extremo que está solo en su lado se corre para evitar un escalón.
    if (!fan && !view.edges[id]?.waypoints?.length) {
      const cross = isHorizontal(ea.side) ? 1 : 0;
      if (p1[cross] !== p2[cross] && Math.abs(p1[cross] - p2[cross]) <= SNAP) {
        if (alone(eb)) p2[cross] = p1[cross];
        else if (alone(ea)) p1[cross] = p2[cross];
      }
    }
    return { id, c, side: ea.side, p1, p2, fan };
  });

  // En un tronco, todos se separan a medio camino del destino más cercano.
  const split = new Map<string, number>();
  for (const r of raw) {
    if (!r.fan) continue;
    const axis = r.side === 'l' || r.side === 'r' ? 0 : 1;
    const half = (r.p2[axis] - r.p1[axis]) / 2;
    const prev = split.get(r.fan);
    if (prev === undefined || Math.abs(half) < Math.abs(prev)) split.set(r.fan, half);
  }

  const auto = new Map<string, Route>(raw.map(({ id, c, side, p1, p2, fan }): [string, Route] => [id, (() => {
    const waypoints = view.edges[id]?.waypoints;
    if (waypoints?.length) {
      const eb = endOf.get(`${id}|b`)!;
      const points = orthogonal([p1, ...waypoints, p2], side, eb.side);
      return { id, connector: c, points, labelSegment: longest(points), labelAt: view.edges[id]?.label };
    }
    const horizontal = side === 'l' || side === 'r';
    const axis = horizontal ? 0 : 1;
    const m = Math.round(p1[axis] + (fan ? split.get(fan)! : (p2[axis] - p1[axis]) / 2));
    const points: Point[] = horizontal
      ? p1[1] === p2[1] && !fan ? [p1, p2] : [p1, [m, p1[1]], [m, p2[1]], p2]
      : p1[0] === p2[0] && !fan ? [p1, p2] : [p1, [p1[0], m], [p2[0], m], p2];
    const junction: Point | undefined = fan ? (horizontal ? [m, p1[1]] : [p1[0], m]) : undefined;
    return { id, connector: c, points, junction, labelSegment: fan ? points.length - 1 : longest(points), labelAt: view.edges[id]?.label };
  })()]));

  avoid(doc, view, auto, endOf, bySide);

  const out = all.map(([id, c]) => {
    if (!isDirect(id)) return auto.get(id)!;
    const a = view.nodes[c.from]!, b = view.nodes[c.to]!;
    const via = view.edges[id]?.waypoints ?? [];
    const first: Point = via[0] ?? [b.x, b.y], last: Point = via[via.length - 1] ?? [a.x, a.y];
    const points: Point[] = [clip(elements[c.from]!, a, first), ...via.map((p): Point => [p[0], p[1]]), clip(elements[c.to]!, b, last)];
    return { id, connector: c, points, labelSegment: longest(points), labelAt: view.edges[id]?.label };
  });
  placeLabels(doc, view, out);
  return out;
}

const LABEL_CHAR = 6, LABEL_H = 13;

/** Dónde queda el texto de un conector, como lo pone paint.ts (edgeLabel). */
export function labelBox(route: Route, text: string, segment = route.labelSegment): Box {
  const p = route.points, w = text.length * LABEL_CHAR + 6;
  let x: number, y: number, vertical: boolean;
  if (route.labelAt) {
    [x, y] = route.labelAt;
    vertical = p.some((b, k) => k > 0 && p[k - 1]![0] === b[0] && Math.abs(b[0] - x) < 1 && y >= Math.min(p[k - 1]![1], b[1]) && y <= Math.max(p[k - 1]![1], b[1]));
  } else {
    const a = p[segment - 1]!, b = p[segment]!;
    x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; vertical = a[0] === b[0];
  }
  return vertical ? { l: x + 8, r: x + 8 + w, t: y - 7, b: y + 6 } : { l: x - w / 2, r: x + w / 2, t: y - 8 - LABEL_H + 2, b: y - 8 + 3 };
}

/**
 * Si la etiqueta cae sobre un nodo, un título de zona u otra etiqueta, se pasa al tramo libre más largo de su línea.
 * Las que no chocan se quedan donde estaban; las fijadas con labelAt no se mueven.
 */
function placeLabels(doc: EumlDocument, view: View, rs: Route[]) {
  const boxes: Box[] = [];
  for (const [id, pos] of Object.entries(view.nodes)) {
    const el = doc.model.elements[id];
    if (!el) continue;
    const b = nodeBox(el, pos);
    // nodeBox trae 6 a 8 px de aire alrededor; rozar ese aire no tapa nada.
    boxes.push({ l: b.left + 6, t: b.top + 6, r: b.right - 6, b: b.bottom - 6 });
  }
  for (const [id, r] of Object.entries(view.zones)) {
    const z = doc.model.zones[id];
    if (z) boxes.push(zoneTitleBox(z, r));
  }
  const meet = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  const text = (r: Route) => r.connector.label ?? connectorOf(r.connector.type)?.keyword ?? '';
  const taken: Box[] = [];
  for (const r of rs) if (r.labelAt && text(r)) taken.push(labelBox(r, text(r)));
  for (const r of rs) {
    const t = text(r);
    if (!t || r.labelAt) continue;
    const free = (k: number) => { const b = labelBox(r, t, k); return !boxes.some((o) => meet(o, b)) && !taken.some((o) => meet(o, b)); };
    if (!free(r.labelSegment)) {
      const len = (k: number) => Math.abs(r.points[k]![0] - r.points[k - 1]![0]) + Math.abs(r.points[k]![1] - r.points[k - 1]![1]);
      const options = r.points.slice(1).map((_, k) => k + 1).filter((k) => len(k) >= 24).sort((a, b) => len(b) - len(a));
      const better = options.find(free);
      if (better !== undefined) r.labelSegment = better;
    }
    taken.push(labelBox(r, t));
  }
}

/**
 * Desvía las líneas automáticas que pasan por encima de un nodo o corren sobre otra línea. Las que tienen puntos de
 * paso se respetan tal cual (son edición manual) y cuentan como ya trazadas; las demás se revisan de la más corta a la
 * más larga, y solo se desvían las que chocan, así que lo que ya se veía bien no cambia.
 */
function avoid(doc: EumlDocument, view: View, auto: Map<string, Route>, endOf: Map<string, End>, bySide: Map<string, End[]>) {
  const { elements } = doc.model;
  const boxes = new Map<string, Box>();
  for (const [id, pos] of Object.entries(view.nodes)) {
    const el = elements[id];
    if (!el) continue;
    const b = nodeBox(el, pos);
    boxes.set(id, { l: b.left, t: b.top, r: b.right, b: b.bottom });
  }
  // Los títulos de las zonas también estorban: una línea encima de un título no se lee.
  const titles = Object.entries(view.zones).flatMap(([id, r]) => {
    const z = doc.model.zones[id];
    return z ? [zoneTitleBox(z, r)] : [];
  });
  const obstacles = [...boxes.values(), ...titles];
  const segs = (p: Point[]) => p.slice(1).map((b, k) => [p[k]!, b] as [Point, Point]);
  const shrink = (b: Box, d: number): Box => ({ l: b.l + d, t: b.t + d, r: b.r - d, b: b.b - d });
  const placed: { id: string; route: Route; seg: [Point, Point] }[] = [];
  const place = (r: Route) => { for (const seg of segs(r.points)) placed.push({ id: r.id, route: r, seg }); };
  // Las del mismo origen y tipo pueden ir juntas: se leen como un tronco.
  const sameTrunk = (a: Route, b: Route) => a.connector.from === b.connector.from && a.connector.type === b.connector.type;

  // Bordes de zona: no estorban, pero correr encima de ellos sí cuesta.
  const rails: [Point, Point][] = Object.values(view.zones).flatMap((z) => {
    const a: Point = [z.x, z.y], b: Point = [z.x + z.w, z.y], c: Point = [z.x + z.w, z.y + z.h], d: Point = [z.x, z.y + z.h];
    return [[a, b], [b, c], [d, c], [a, d]] as [Point, Point][];
  });
  // Puertos ocupados por lado: los repartidos al principio y los que toman los desvíos.
  const taken = new Map<string, number[]>();
  for (const [k, group] of bySide) taken.set(k, group.map((e) => e.offset));
  /** Los puertos que cada desvío tomó en un lado que no era el suyo; se liberan cuando se vuelve a trazar. */
  const claims = new Map<string, { key: string; offset: number }[]>();
  const freeOffset = (node: string, side: Side, self: string) => {
    const key = `${node}|${side}`;
    const used = [...(taken.get(key) ?? []), ...[...claims].flatMap(([id, cs]) => id === self ? [] : cs.filter((c) => c.key === key).map((c) => c.offset))];
    for (let k = 0; ; k++) for (const o of k ? [k * PORT_GAP, -k * PORT_GAP] : [0]) if (!used.some((u) => Math.abs(u - o) < PORT_GAP / 2)) return o;
  };

  const pending: Route[] = [];
  for (const r of auto.values()) {
    if (view.edges[r.id]?.waypoints?.length) place(r);
    else pending.push(r);
  }
  const length = (r: Route) => segs(r.points).reduce((s, [a, b]) => s + Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), 0);
  pending.sort((a, b) => length(a) - length(b));

  const detoured = new Map<string, number>();
  const conflict = (r: Route, others: { id: string; route: Route; seg: [Point, Point] }[]) =>
    new Lines(others.filter((q) => q.id !== r.id && !sameTrunk(r, q.route)).map((q) => q.seg)).conflict(r.points);
  const reroute = (r: Route, others: { id: string; route: Route; seg: [Point, Point] }[]): Route | null => {
    const { from, to } = r.connector;
    const options = (node: string, end: End, at: Point): EndOption[] => {
      const el = elements[node]!, pos = view.nodes[node]!, box = boxes.get(node)!;
      // Un fork o join siempre se conecta por arriba o por abajo.
      const sides: Side[] = el.stereotype === 'fork' ? [end.side] : ['r', 'l', 'b', 't'];
      return sides.map((s) => s === end.side
        ? { port: at, side: s, box, cost: 0 }
        : { port: port(el, pos, s, freeOffset(node, s, r.id)), side: s, box, cost: (s === OPPOSITE[end.side] ? 70 : 25) + (bySide.has(`${node}|${s}`) ? 30 : 0) });
    };
    const ea = endOf.get(`${r.id}|a`)!, eb = endOf.get(`${r.id}|b`)!;
    const p = defaults.get(r.id)!.points;
    const fromOpts = options(from, ea, p[0]!), toOpts = options(to, eb, p[p.length - 1]!);
    const path = detour(fromOpts, toOpts, obstacles, others.filter((q) => q.id !== r.id && !sameTrunk(r, q.route)).map((q) => q.seg), rails);
    if (!path) return null;
    // El puerto que tomó en un lado nuevo queda ocupado para los que siguen.
    const mine: { key: string; offset: number }[] = [];
    for (const [opts, end, node, at] of [[fromOpts, ea, from, path[0]!], [toOpts, eb, to, path[path.length - 1]!]] as const) {
      const o = opts.find((q) => q.port[0] === at[0] && q.port[1] === at[1]);
      if (o && o.side !== end.side) mine.push({ key: `${node}|${o.side}`, offset: isHorizontal(o.side) ? at[1] - view.nodes[node]!.y : at[0] - view.nodes[node]!.x });
    }
    claims.set(r.id, mine);
    return { id: r.id, connector: r.connector, points: path, labelSegment: longest(path), labelAt: r.labelAt };
  };
  const defaults = new Map(pending.map((r) => [r.id, r]));

  for (const r of pending) {
    const { from, to } = r.connector;
    const crossesNode = segs(r.points).some(([a, b]) =>
      [...boxes].some(([id, box]) => id !== from && id !== to && hits(a, b, shrink(box, 4))) || titles.some((t) => hits(a, b, t)));
    let over = 0;
    for (const [a, b] of segs(r.points)) for (const p of placed) if (!sameTrunk(r, p.route)) over += overlap(a, b, p.seg[0], p.seg[1]);
    if (!crossesNode && over <= 10) { place(r); continue; }
    const routed = reroute(r, placed);
    if (routed) {
      auto.set(r.id, routed);
      detoured.set(r.id, conflict(routed, placed));
      place(routed);
    } else place(r);
  }

  // Los primeros desvíos se trazaron sin saber qué venía después: se rehacen, cada uno viendo ya a todos los demás,
  // pero solo los que alguno de los que vinieron después les encimó o cruzó.
  for (let pass = 0; pass < 2; pass++) {
    for (const [id, before] of detoured) {
      const others = placed.filter((q) => q.id !== id);
      const now = conflict(auto.get(id)!, others);
      if (now <= before) continue;
      const routed = reroute(auto.get(id)!, others);
      if (!routed) continue;
      auto.set(id, routed);
      detoured.set(id, conflict(routed, others));
      placed.length = 0;
      placed.push(...others);
      place(routed);
    }
  }
}

/** Lo que ocupa el título (y subtítulo) de una zona, como lo dibuja paint.ts. */
function zoneTitleBox(z: { kind: string; title: string; subtitle?: string }, r: { x: number; y: number; w: number }): Box {
  if (z.kind === 'fragment') return { l: r.x, t: r.y, r: r.x + 40 + z.title.length * 6 + (z.subtitle ? 12 + z.subtitle.length * 5.6 : 0), b: r.y + 22 };
  const big = z.kind === 'platform';
  const w = Math.max(z.title.length * (big ? 12.5 : 7), (z.subtitle?.length ?? 0) * (big ? 7.6 : 5.6));
  const l = z.kind === 'partition' ? r.x + r.w / 2 - w / 2 : r.x + (big ? 16 : 12);
  return { l: l - 4, t: r.y + (big ? 8 : 8), r: l + w + 4, b: r.y + (z.subtitle ? (big ? 62 : 40) : (big ? 44 : 26)) };
}

/** Largo en que dos tramos rectos van uno sobre otro (misma línea, a menos de 4 px). */
function overlap(a: Point, b: Point, c: Point, d: Point): number {
  if (a[0] === b[0] && c[0] === d[0] && Math.abs(a[0] - c[0]) < 4) {
    return Math.max(0, Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) - Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])));
  }
  if (a[1] === b[1] && c[1] === d[1] && Math.abs(a[1] - c[1]) < 4) {
    return Math.max(0, Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) - Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])));
  }
  return 0;
}

/** Donde la recta del centro del elemento hacia `toward` sale de su caja (el ícono con su texto debajo, o la caja UML). */
function clip(el: Element, pos: NodePos, toward: Point): Point {
  const b = boxLayout(el, pos.presentation);
  const h = (pos.size ?? NODE_SIZE) / 2 + 4;
  const half = b ? { x: b.w / 2, top: b.h / 2, bottom: b.h / 2 } : { x: h, top: h, bottom: textBottom(el, pos) };
  const dx = toward[0] - pos.x, dy = toward[1] - pos.y;
  if (!dx && !dy) return [pos.x, pos.y];
  const tx = dx ? half.x / Math.abs(dx) : Infinity, ty = dy ? (dy > 0 ? half.bottom : half.top) / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty, 1);
  return [Math.round((pos.x + dx * t) * 10) / 10, Math.round((pos.y + dy * t) * 10) / 10];
}

const isHorizontal = (s: Side) => s === 'l' || s === 'r';

/** Une los puntos con tramos solo horizontales y verticales, saliendo y entrando por el eje de cada lado. */
function orthogonal(p: Point[], startSide: Side, endSide: Side): Point[] {
  const out: Point[] = [p[0]!];
  let horizontal = isHorizontal(startSide);
  for (let k = 1; k < p.length; k++) {
    const a = out[out.length - 1]!, b = p[k]!;
    if (a[0] !== b[0] && a[1] !== b[1]) {
      // En el último tramo, la esquina se elige para entrar por el eje del lado de llegada.
      const lastH = k === p.length - 1 ? !isHorizontal(endSide) : horizontal;
      out.push(lastH ? [b[0], a[1]] : [a[0], b[1]]);
    }
    out.push(b);
    const c = out[out.length - 2]!;
    horizontal = c[1] !== b[1] ? true : false;
  }
  return out.filter((q, k) => k === 0 || q[0] !== out[k - 1]![0] || q[1] !== out[k - 1]![1]);
}

function longest(p: Point[]): number {
  let best = 1, len = -1;
  for (let k = 1; k < p.length; k++) {
    const l = Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]);
    if (l > len) { len = l; best = k; }
  }
  return best;
}

/** Lo que aparece en el recuadro «Key»: tipos de conector usados, uniones y zonas. */
export function legendItems(doc: EumlDocument, view: View): (ConnectorType | 'junction' | 'zone')[] {
  const rs = routes(doc, view);
  const items: (ConnectorType | 'junction' | 'zone')[] = [...new Set(rs.map((r) => r.connector.type))];
  if (rs.some((r) => r.junction)) items.push('junction');
  if (Object.keys(view.zones).length) items.push('zone');
  return items;
}

export const LEGEND_ROW = 18;
export const LEGEND_WIDTH = 190;
export const legendHeight = (n: number) => 38 + n * LEGEND_ROW;

/** Límites del contenido de la vista (nodos, zonas y bucles), sin la leyenda. */
export function contentBounds(doc: EumlDocument, view: View) {
  view = resolveView(view);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const add = (l: number, t: number, r: number, b: number) => {
    minX = Math.min(minX, l); minY = Math.min(minY, t); maxX = Math.max(maxX, r); maxY = Math.max(maxY, b);
  };
  for (const [id, pos] of Object.entries(view.nodes)) {
    const el = doc.model.elements[id];
    if (!el) continue;
    const box = nodeBox(el, pos);
    add(box.left, el.loop ? box.top - 34 : box.top, box.right, box.bottom);
  }
  for (const z of Object.values(view.zones)) add(z.x, z.y, z.x + z.w, z.y + z.h);
  if (view.kind === 'sequence') {
    const seq = sequenceLayout(doc, view);
    for (const l of seq.lifelines) add(l.x - 20, l.top, l.x + 60, l.bottom + 10);
  }
  if (minX === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Límites de todo lo dibujado, con margen; si hay leyenda, va abajo a la derecha o en `legendAt` (esquina superior izquierda). */
export function bounds(doc: EumlDocument, view: View, opts: { legend?: boolean; legendAt?: { x: number; y: number }; pad?: number } = {}) {
  const pad = opts.pad ?? 32;
  const c = contentBounds(doc, view);
  if (!c.w && !c.h) return { x: 0, y: 0, w: 400, h: 300 };
  let { w, h } = c;
  if (opts.legend) {
    const n = legendItems(doc, view).length;
    if (n && opts.legendAt) {
      const { x, y } = opts.legendAt, x0 = Math.min(c.x, x), y0 = Math.min(c.y, y);
      const x1 = Math.max(c.x + c.w, x + LEGEND_WIDTH), y1 = Math.max(c.y + c.h, y + legendHeight(n));
      return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
    }
    if (n) { h += 24 + legendHeight(n); w = Math.max(w, LEGEND_WIDTH); }
  }
  return { x: c.x - pad, y: c.y - pad, w: w + pad * 2, h: h + pad * 2 };
}

// ---------------------------------------------------------------- Secuencia
// Los participantes van en una fila (y = 0) y cada uno baja con su línea de vida. Los conectores son mensajes:
// van de arriba hacia abajo según `order` (o según se crearon), uno por renglón. Un mensaje síncrono deja activo
// a quien lo recibe hasta que responde; las activaciones se calculan solas.

export const SEQ = { step: 46, gap: 34, act: 5, self: 40 };
const CALLS = new Set<ConnectorType>(['sync', 'tool', 'delegate', 'navigation', 'create']);

export interface Lifeline { id: string; x: number; top: number; bottom: number; destroy: boolean }
export interface Activation { id: string; x: number; y1: number; y2: number }
export interface SequenceLayout { routes: Route[]; lifelines: Lifeline[]; activations: Activation[] }

const seqCache = new WeakMap<View, { doc: EumlDocument; out: SequenceLayout }>();

export function sequenceLayout(doc: EumlDocument, view: View): SequenceLayout {
  const hit = seqCache.get(view);
  if (hit?.doc === doc) return hit.out;
  const { elements, connectors } = doc.model;
  const nodes = Object.entries(view.nodes).filter(([id]) => elements[id]);
  const at = new Map(nodes.map(([id, p]) => [id, p]));
  const start = (id: string) => at.get(id)!.y + textBottom(elements[id]!, at.get(id)!) + 6;
  const top = Math.max(0, ...nodes.map(([id]) => start(id))) + SEQ.gap;

  const msgs = Object.entries(connectors)
    .map(([id, c], k) => ({ id, c, k }))
    .filter(({ c }) => at.has(c.from) && at.has(c.to))
    .sort((a, b) => (a.c.order ?? Infinity) - (b.c.order ?? Infinity) || a.k - b.k);

  // Renglón de cada mensaje; el que va a sí mismo ocupa un poco más.
  const rows: { id: string; c: Connector; y: number }[] = [];
  let y = top;
  for (const m of msgs) {
    rows.push({ id: m.id, c: m.c, y });
    y += m.c.from === m.c.to ? SEQ.step + 18 : SEQ.step;
  }
  const end = y - SEQ.step / 2 + 16;

  // Activaciones: desde una llamada hasta la respuesta de quien la recibe; sin respuesta, un tramo corto.
  const activations: Activation[] = [];
  rows.forEach((r, k) => {
    if (!CALLS.has(r.c.type) || r.c.from === r.c.to) return;
    const back = rows.slice(k + 1).find((n) => n.c.from === r.c.to && n.c.to === r.c.from && n.c.type === 'reply');
    activations.push({ id: r.c.to, x: at.get(r.c.to)!.x, y1: r.y - 6, y2: back ? back.y + 6 : r.y + SEQ.step * 0.55 });
  });
  const active = (id: string, yy: number) => activations.some((a) => a.id === id && yy > a.y1 + 1 && yy < a.y2 - 1);

  const routes: Route[] = rows.map(({ id, c, y: yy }) => {
    const a = at.get(c.from)!.x, b = at.get(c.to)!.x;
    if (c.from === c.to) {
      const o = active(c.from, yy) ? SEQ.act : 0;
      return { id, connector: c, labelSegment: 1, points: [[a + o, yy], [a + SEQ.self, yy], [a + SEQ.self, yy + 18], [a + o, yy + 18]] as Point[] };
    }
    const dir = Math.sign(b - a) || 1;
    // Al llegar, la punta toca la barra de activación que el mensaje abre o que ya estaba.
    const oa = active(c.from, yy) ? SEQ.act : 0;
    const ob = active(c.to, yy) || activations.some((v) => v.id === c.to && Math.abs(v.y1 - (yy - 6)) < 1) ? SEQ.act : 0;
    return { id, connector: c, labelSegment: 1, points: [[a + dir * oa, yy], [b - dir * ob, yy]] as Point[] };
  });

  const lifelines: Lifeline[] = nodes.map(([id, p]) => {
    const el = elements[id]!;
    const last = Math.max(top, ...rows.filter((r) => r.c.from === id || r.c.to === id).map((r) => r.y + (r.c.from === r.c.to ? 18 : 0)));
    return { id, x: p.x, top: start(id), bottom: el.destroy ? last + 18 : Math.max(end, top + 20), destroy: !!el.destroy };
  });

  const out = { routes, lifelines, activations };
  seqCache.set(view, { doc, out });
  return out;
}
