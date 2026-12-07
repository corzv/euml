// Pintar: convierte un documento eUML en un árbol SVG (datos puros). Es el único lugar donde
// se decide cómo se ve un diagrama; texto, DOM y React solo traducen este árbol.
import { connectorOf, layerOrder, mainView, symbolOf, TERMS, ZONES, type ConnectorType, type Element, type EumlDocument, type View, type Zone } from '@euml/core';
import { ICONS } from './icons.generated';
import { UML_ICONS } from './icons.uml';
import { DIAGRAM_CSS } from './styles';
import {
  bounds, boxLayout, contentBounds, legendHeight, legendItems, nodeBox, resolveView, routes, sequenceLayout, textLines, DEPTH, TAB,
  LEGEND_ROW, LEGEND_WIDTH, NODE_SIZE, type Point, type Route,
} from './geometry';
import { frag, h, hk, type Child, type SvgNode } from './tree';

// Puntas: las de eUML (llena, doble y chevrón) y las de UML (triángulo vacío y rombo vacío o lleno).
type Head = 'arrow' | 'darrow' | 'chev' | 'tri' | 'dia' | 'diaf';
const EDGE_STYLE: Record<ConnectorType, { cls?: string; head?: Head; dot?: boolean; double?: boolean; ball?: boolean }> = {
  sync: { head: 'arrow' },
  webhook: { cls: 'e-webhook', head: 'arrow' },
  data: { cls: 'e-data' },
  event: { cls: 'e-event', head: 'arrow' },
  external: { cls: 'e-external', head: 'arrow' },
  publish: { cls: 'e-publish', head: 'arrow' },
  tool: { cls: 'e-tool', head: 'chev', dot: true },
  retrieve: { head: 'arrow', double: true },
  stream: { cls: 'e-stream', head: 'arrow' },
  delegate: { cls: 'e-delegate', head: 'darrow' },
  association: {},
  navigation: { head: 'chev' },
  aggregation: { head: 'dia' },
  composition: { head: 'diaf' },
  generalization: { head: 'tri' },
  realization: { cls: 'e-dash', head: 'tri' },
  dependency: { cls: 'e-dash', head: 'chev' },
  assembly: { ball: true },
  include: { cls: 'e-dash', head: 'chev' },
  extend: { cls: 'e-dash', head: 'chev' },
  anchor: { cls: 'e-anchor' },
  async: { head: 'chev' },
  reply: { cls: 'e-dash', head: 'chev' },
  create: { cls: 'e-dash', head: 'chev' },
  flow: { head: 'chev' },
  transition: { head: 'chev' },
};
const HEAD_LENGTH: Record<Head, number> = { arrow: 7, darrow: 14, chev: 1, tri: 11, dia: 16, diaf: 16 };

export type LegendItem = ConnectorType | 'junction' | 'zone';

export const pathD = (p: Point[]) => 'M' + p.map(([x, y]) => `${x} ${y}`).join(' L ');

function shorten(p: Point[], d: number): Point[] {
  const out = p.map(([x, y]): Point => [x, y]);
  const b = out[out.length - 1]!;
  const a = out[out.length - 2]!;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len > d) {
    b[0] -= ((b[0] - a[0]) / len) * d;
    b[1] -= ((b[1] - a[1]) / len) * d;
  }
  return out;
}

function arrowHead(kind: Head, p: Point[]): SvgNode {
  const b = p[p.length - 1]!;
  const a = p[p.length - 2]!;
  const transform = `translate(${b[0]} ${b[1]}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`;
  if (kind === 'chev') return h('path', { class: 'hdo', transform, d: 'M-8 -4.8L0 0L-8 4.8' });
  if (kind === 'tri') return h('path', { class: 'hdt', transform, d: 'M0 0L-11 -6.2L-11 6.2Z' });
  if (kind === 'dia' || kind === 'diaf') return h('path', { class: kind === 'dia' ? 'hdt' : 'hdf', transform, d: 'M0 0L-8 -4.8L-16 0L-8 4.8Z' });
  if (kind === 'darrow') return h('path', { class: 'hd', transform, d: 'M0 0L-8 -4.2L-8 4.2ZM-8 0L-16 -4.2L-16 4.2Z' });
  return h('path', { class: 'hd', transform, d: 'M0 0L-9 -4.2L-9 4.2Z' });
}

/** Los 64 × 64 de un símbolo, sin el `<svg>` que los contiene. */
const ALL_ICONS: Record<string, readonly SvgNode[]> = { ...ICONS, ...UML_ICONS };
export const icon = (id: string): readonly SvgNode[] => ALL_ICONS[id] ?? ICONS.component!;
export const ICON_IDS = Object.keys(ALL_ICONS);

/** Un símbolo como `<svg>` propio, para listas, tarjetas o botones fuera del diagrama. */
export const iconSvg = (id: string, attrs: Record<string, string | number> = {}): SvgNode =>
  h('svg', { class: 'euml', viewBox: '0 0 64 64', 'aria-hidden': 'true', ...attrs }, h('svg', { class: 'ic', viewBox: '0 0 64 64' }, icon(id)));

const BALL = 5, SOCKET = 8.5, PORT = 7;

/** Ensamble UML: el origen requiere (enchufe) y el destino ofrece (bola); se encuentran a medio camino, con un puerto en cada extremo. */
function assemblyPath(points: Point[]): Child[] {
  let k = 1, len = -1;
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
    if (l > len) { len = l; k = i; }
  }
  const a = points[k - 1]!, b = points[k]!;
  const d: Point = [(b[0] - a[0]) / (len || 1), (b[1] - a[1]) / (len || 1)];
  const m: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const at = (t: number, n = 0): Point => [m[0] + d[0] * t - d[1] * n, m[1] + d[1] * t + d[0] * n];
  const first = [...points.slice(0, k), at(-SOCKET)], last = [at(BALL), ...points.slice(k)];
  const s0 = at(0, SOCKET), s1 = at(-SOCKET), s2 = at(0, -SOCKET);
  const port = (p: Point) => h('rect', { class: 'port', x: p[0] - PORT / 2, y: p[1] - PORT / 2, width: PORT, height: PORT, rx: 1 });
  return [
    h('path', { class: 'e', d: pathD(first) }),
    h('path', { class: 'e', d: pathD(last) }),
    h('path', { class: 'e', d: `M${s0[0]} ${s0[1]}A${SOCKET} ${SOCKET} 0 0 1 ${s1[0]} ${s1[1]}A${SOCKET} ${SOCKET} 0 0 1 ${s2[0]} ${s2[1]}` }),
    h('circle', { class: 'ball', cx: m[0], cy: m[1], r: BALL }),
    port(points[0]!),
    port(points[points.length - 1]!),
  ];
}

/** El trazo de un conector, con su punta y su punto de origen. */
export function edgePath(type: ConnectorType, points: Point[]): Child[] {
  const s = EDGE_STYLE[type];
  if (s.ball) return assemblyPath(points);
  const line = s.head ? shorten(points, HEAD_LENGTH[s.head]) : points;
  return frag(
    s.double
      ? [h('path', { class: 'e e-dbl-out', d: pathD(line) }), h('path', { class: 'e e-dbl-in', d: pathD(shorten(line, 3)) })]
      : h('path', { class: s.cls ? `e ${s.cls}` : 'e', d: pathD(line) }),
    s.head && arrowHead(s.head, points),
    s.dot && h('circle', { class: 'hd', cx: points[0]![0], cy: points[0]![1], r: 3 }),
  );
}

/** Etiqueta sin fondo: encima en tramos horizontales, a la derecha en verticales. */
function edgeLabel(text: string, route: Route, gap = 8): SvgNode {
  const p = route.points;
  let x: number, y: number, vertical: boolean;
  if (route.labelAt) {
    [x, y] = route.labelAt;
    vertical = p.some((b, k) => k > 0 && p[k - 1]![0] === b[0] && Math.abs(b[0] - x) < 1 &&
      y >= Math.min(p[k - 1]![1], b[1]) && y <= Math.max(p[k - 1]![1], b[1]));
  } else {
    const a = p[route.labelSegment - 1]!, b = p[route.labelSegment]!;
    x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; vertical = a[0] === b[0];
  }
  return vertical
    ? h('text', { class: 'lt', x: x + gap, y: y + 4, style: 'text-anchor:start' }, text)
    : h('text', { class: 'lt', x, y: y - gap }, text);
}

/** Multiplicidad o rol junto a un extremo: a un lado de la línea, sin tocar la punta. */
function endLabel(text: string, end: Point, next: Point): SvgNode {
  const dx = Math.sign(next[0] - end[0]), dy = Math.sign(next[1] - end[1]);
  return dy === 0
    ? h('text', { class: 'el', x: end[0] + dx * 14, y: end[1] - 7, style: dx < 0 ? 'text-anchor:end' : undefined }, text)
    : h('text', { class: 'el', x: end[0] + 7, y: end[1] + dy * 18 + (dy > 0 ? 0 : 8) }, text);
}

/** Nodos de control: su forma UML, en gris con contorno en lugar de negro sólido. */
function pseudoShape(b: NonNullable<ReturnType<typeof boxLayout>>): Child[] {
  const r = b.w / 2;
  switch (b.pseudo) {
    case 'initial': return [h('circle', { class: 'pfill', r })];
    case 'final': return [h('circle', { class: 'cbox', r }), h('circle', { class: 'pfill', r: r - 5 })];
    case 'flowfinal': return [h('circle', { class: 'cbox', r }), h('path', { class: 'cdiv', d: `M${-r * 0.7} ${-r * 0.7}L${r * 0.7} ${r * 0.7}M${r * 0.7} ${-r * 0.7}L${-r * 0.7} ${r * 0.7}` })];
    case 'decision': return [h('path', { class: 'pdia', d: `M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z` })];
    case 'fork': return [h('rect', { class: 'pfill', x: -r, y: -b.h / 2, width: b.w, height: b.h, rx: 1.5 })];
    default: return [h('circle', { class: 'pdia', r }), h('text', { class: 'cnm', y: 4.5 }, 'H')];
  }
}

/** Líneas de vida, activaciones y la X de destrucción de una secuencia. */
function sequenceDecor(doc: EumlDocument, view: View): Child[] {
  const seq = sequenceLayout(doc, view);
  return [
    seq.lifelines.map((l) => hk(`ll:${l.id}`, 'path', { class: 'life', d: `M${l.x} ${l.top}V${l.bottom}` })),
    seq.activations.map((a, k) => hk(`act:${k}`, 'rect', { class: 'act', x: a.x - 5, y: a.y1, width: 10, height: a.y2 - a.y1, rx: 1 })),
    seq.lifelines.filter((l) => l.destroy).map((l) => hk(`x:${l.id}`, 'path', { class: 'destroy', d: `M${l.x - 7} ${l.bottom - 7}l14 14M${l.x + 7} ${l.bottom - 7}l-14 14` })),
  ].flat();
}

/** Glifo de la metaclase o ícono del perfil, arriba a la derecha de la caja (esquina en x, y). */
function boxGlyph(kind: 'component' | 'artifact' | 'icon', el: Element, x: number, y: number): Child[] {
  if (kind === 'icon') return [h('svg', { class: 'ic', x: x - 4, y: y - 3, width: 19, height: 19, viewBox: '0 0 64 64' }, icon(symbolOf(el.stereotype)?.icon ?? 'component'))];
  if (kind === 'artifact') return [
    h('path', { class: 'cgl', d: `M${x + 3.5} ${y}H${x + 9}L${x + 13} ${y + 4}V${y + 13.5}a1.5 1.5 0 0 1-1.5 1.5H${x + 3.5}a1.5 1.5 0 0 1-1.5-1.5V${y + 1.5}a1.5 1.5 0 0 1 1.5-1.5Z` }),
    h('path', { class: 'cgl-l', d: `M${x + 9} ${y}V${y + 3}a1 1 0 0 0 1 1H${x + 13}` }),
  ];
  return [
    h('rect', { class: 'cgl', x: x + 3, y, width: 11, height: 14, rx: 1.5 }),
    h('rect', { class: 'cgl', x, y: y + 2.5, width: 6, height: 3, rx: 0.8 }),
    h('rect', { class: 'cgl', x, y: y + 8.5, width: 6, height: 3, rx: 0.8 }),
  ];
}

/** Caja UML centrada en el origen: encabezado centrado y compartimentos alineados a la izquierda. */
function boxBody(el: Element, b: NonNullable<ReturnType<typeof boxLayout>>): Child[] {
  const x0 = -b.w / 2, y0 = -b.h / 2;
  const nameCls = ['cnm', el.abstract && 'abs', symbolOf(el.stereotype)?.underline && 'und'].filter(Boolean).join(' ');
  return frag(
    b.frame !== 'pseudo' && h('ellipse', { class: 'sh-e', cx: b.frame === 'node' ? DEPTH / 2 : 0, cy: b.h / 2 + 3, rx: b.w * 0.44, ry: 4 }),
    b.frame === 'node' && [
      h('path', { class: 'nft', d: `M${x0} ${y0}l${DEPTH} -${DEPTH}h${b.w}l-${DEPTH} ${DEPTH}Z` }),
      h('path', { class: 'nfs', d: `M${-x0} ${y0}l${DEPTH} -${DEPTH}v${b.h}l-${DEPTH} ${DEPTH}Z` }),
    ],
    b.frame === 'pseudo' && pseudoShape(b),
    b.frame === 'note' && [
      h('path', { class: 'cnote', d: `M${x0 + 2} ${y0}H${-x0 - 10}L${-x0} ${y0 + 10}V${-y0 - 2}a2 2 0 0 1-2 2H${x0 + 2}a2 2 0 0 1-2-2V${y0 + 2}a2 2 0 0 1 2-2Z` }),
      h('path', { class: 'cnote-f', d: `M${-x0 - 10} ${y0}V${y0 + 8}a2 2 0 0 0 2 2H${-x0}` }),
    ],
    b.frame === 'ellipse' && h('ellipse', { class: 'cbox', cx: 0, cy: 0, rx: b.w / 2, ry: b.h / 2 }),
    b.frame === 'package' && h('path', { class: 'nft', d: `M${x0} ${y0}V${y0 - TAB + 2}a2 2 0 0 1 2 -2H${x0 + 42}a2 2 0 0 1 2 2V${y0}Z` }),
    (b.frame === 'rect' || b.frame === 'node' || b.frame === 'package') &&
      h('rect', { class: 'cbox', x: x0, y: y0, width: b.w, height: b.h, rx: b.radius ?? (b.frame === 'rect' ? 3 : b.frame === 'node' ? 1 : 2) }),
    b.glyph && boxGlyph(b.glyph, el, -x0 - 24, y0 + 8),
    b.dividers.map((y) => h('path', { class: 'cdiv', d: `M${x0} ${y0 + y}H${-x0}` })),
    b.head.map((r) => h('text', { class: r.cls === 'cnm' ? nameCls : r.cls, y: y0 + r.y }, r.text)),
    // La visibilidad (+ - # ~) va en su propio tramo para poder cambiarla con un clic en el lienzo.
    b.rows.map((r) => {
      const vis = r.ref && r.text && '+-#~'.includes(r.text[0]!) ? r.text[0]! : null;
      return h('text', { class: r.cls, x: x0 + 10, y: y0 + r.y, 'data-member': r.ref },
        vis ? [h('tspan', { class: 'cvis', 'data-vis': r.ref }, vis), r.text.slice(1)] : r.text);
    }),
  );
}

/** Bucle de razonamiento: arco que sale y vuelve al ícono por arriba a la izquierda. */
function loopArc(x: number, y: number, half: number): Child[] {
  const k = half / 22;
  const d = `M${x - 12 * k} ${y - 22 * k}C${x - 20 * k} ${y - 62 * k} ${x - 62 * k} ${y - 34 * k} ${x - 25 * k} ${y - 9 * k}`;
  return [h('path', { class: 'e e-tool', d }), arrowHead('arrow', [[x - 40 * k, y - 20 * k], [x - 25 * k, y - 9 * k]])];
}

/** Muestra de cada fila de la leyenda, en un recuadro de 48 × 16. */
export function legendSample(item: LegendItem): Child[] {
  if (item === 'zone') return [h('rect', { class: 'z z-provider', x: 4, y: 2, width: 40, height: 12, rx: 2 })];
  if (item === 'junction') return [h('path', { class: 'e', d: 'M4 8H24M24 8V2M24 8V14M24 8H44' }), h('circle', { class: 'hd', cx: 24, cy: 8, r: 3.2 })];
  return edgePath(item, [[4, 8], [44, 8]]);
}

export const legendLabel = (item: LegendItem) =>
  item === 'zone' ? TERMS.zone : item === 'junction' ? TERMS.junction : (connectorOf(item)?.name ?? item).toLowerCase();

function legendBox(x: number, y: number, items: LegendItem[]): SvgNode {
  return hk('legend', 'g', { 'data-legend': 'true', transform: `translate(${x} ${y})` },
    h('rect', { class: 'key-box', width: LEGEND_WIDTH, height: legendHeight(items.length), rx: 4 }),
    h('text', { class: 'key-title', x: 14, y: 22 }, 'Key'),
    items.map((item, k) => hk(item, 'g', { transform: `translate(12 ${32 + k * LEGEND_ROW})` },
      legendSample(item),
      h('text', { class: 'key-row', x: 58, y: 12 }, legendLabel(item)),
    )),
  );
}

function zoneShape(id: string, z: Zone, r: View['zones'][string], selected: boolean): SvgNode {
  const big = z.kind === 'platform';
  return hk(`z:${id}`, 'g', { 'data-zone': id },
    h('title', null, ZONES[z.kind]),
    h('rect', { class: `z z-${z.kind}`, x: r.x, y: r.y, width: r.w, height: r.h, rx: z.kind === 'loop' || z.kind === 'composite' ? 14 : z.kind === 'partition' || z.kind === 'fragment' ? 3 : 4 }),
    z.kind === 'partition' && h('path', { class: 'zdiv', d: `M${r.x} ${r.y + 32}H${r.x + r.w}` }),
    z.kind === 'fragment' && h('path', { class: 'ztag', d: `M${r.x} ${r.y + 22}V${r.y + 3}a3 3 0 0 1 3 -3H${r.x + 40 + z.title.length * 6}V${r.y + 16}l-6 6Z` }),
    z.kind === 'repo' && h('rect', { class: 'z z-repo2', x: r.x + 5, y: r.y + 5, width: Math.max(0, r.w - 10), height: Math.max(0, r.h - 10), rx: 2 }),
    z.kind === 'private' && h('g', { transform: `translate(${r.x + r.w - 26} ${r.y + 8}) scale(0.28)` },
      h('svg', { class: 'ic', width: 64, height: 64, viewBox: '0 0 64 64' }, icon('lock'))),
    z.kind === 'fragment'
      ? [h('text', { class: 'zt ztt', x: r.x + 10, y: r.y + 15 }, z.title), z.subtitle && h('text', { class: 'zs', x: r.x + 52 + z.title.length * 6, y: r.y + 15 }, z.subtitle)]
      : [
          h('text', { class: big ? 'zt-xl' : 'zt', x: z.kind === 'partition' ? r.x + r.w / 2 : r.x + (big ? 16 : 12), y: r.y + (big ? 36 : 21), style: z.kind === 'partition' ? 'text-anchor:middle' : undefined }, z.title),
          z.subtitle && h('text', { class: big ? 'zs-m' : 'zs', x: r.x + (big ? 16 : 12), y: r.y + (big ? 56 : 35) }, z.subtitle),
        ],
    selected && [
      h('rect', { class: 'sel2', x: r.x - 4, y: r.y - 4, width: r.w + 8, height: r.h + 8, rx: 6, style: 'stroke-dasharray:4 3' }),
      h('rect', { class: 'hdl', 'data-resize': id, x: r.x + r.w - 5, y: r.y + r.h - 5, width: 10, height: 10, rx: 2, style: 'cursor:nwse-resize' }),
    ],
  );
}

/** El actor de UML, dibujado en la retícula de 64 de los íconos. */
const STICK: SvgNode[] = [
  h('circle', { class: 'a', cx: 32, cy: 13, r: 8 }),
  h('path', { d: 'M32 21V41M18 28H46M32 41L22 58M32 41L42 58' }),
];

// Un nodo sin cambios devuelve el mismo subárbol: React lo reconoce y no lo vuelve a comparar.
// Los elementos del editor son inmutables (Immer), así que el objeto sirve de llave.
const nodeCache = new WeakMap<Element, { sig: string; node: SvgNode }>();

function nodeShape(id: string, el: Element, pos: View['nodes'][string], selected: boolean, on: boolean): SvgNode {
  const sig = `${id}|${pos.x}|${pos.y}|${pos.size ?? ''}|${pos.presentation ?? ''}|${selected}|${on}`;
  const hit = nodeCache.get(el);
  if (hit?.sig === sig) return hit.node;

  const mode = pos.presentation ?? 'icon';
  const box = boxLayout(el, mode);
  // En UML el actor siempre es un monito; el ícono del perfil solo va en la presentación de ícono.
  const umlActor = mode !== 'icon' && !box && symbolOf(el.stereotype)?.extends === 'Actor';
  const s = pos.size ?? NODE_SIZE;
  const half = s / 2;
  const iconId = symbolOf(el.stereotype)?.icon ?? 'component';
  let y = half + (s < 40 ? 17 : 20);
  const b = selected ? nodeBox(el, { ...pos, x: 0, y: 0 }) : null;

  const node = hk(`n:${id}`, 'g', { 'data-node': id, 'data-icon': iconId, class: on ? 'on' : undefined, transform: `translate(${pos.x} ${pos.y})` },
    b && [
      h('rect', { class: 'sel2', x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top, rx: 4 }),
      ([[b.left, b.top], [b.right, b.top], [b.left, b.bottom], [b.right, b.bottom]] as Point[])
        .map(([cx, cy]) => h('rect', { class: 'hdl', x: cx - 3.5, y: cy - 3.5, width: 7, height: 7, rx: 1.5 })),
    ],
    box
      ? boxBody(el, box)
      : [
          h('rect', { class: 'hit-box', x: -half - 6, y: -half - 6, width: s + 12, height: s + 12 }),
          h('ellipse', { class: 'sh-e', cx: 0, cy: half - 1, rx: half * 0.92, ry: s * 0.1 }),
          h('svg', { class: 'ic mi', x: -half, y: -half, width: s, height: s, viewBox: '0 0 64 64' }, umlActor ? STICK : icon(iconId)),
          textLines(el, mode).map(({ cls, text }) => {
            const ty = y;
            y += cls === 'nm' ? 13 : 12;
            return h('text', { class: cls, y: ty }, text);
          }),
        ],
  );
  nodeCache.set(el, { sig, node });
  return node;
}

export interface PaintOptions {
  view?: View;
  /** Encuadre fijo (zoom y desplazamiento del editor); si falta, se ajusta al contenido. */
  viewBox?: { x: number; y: number; w: number; h: number };
  /** Recuadro «Key» abajo a la derecha del contenido. */
  legend?: boolean;
  /** Coloca la leyenda en este punto (esquina superior izquierda) en lugar de debajo del contenido; útil para llenar un hueco del diagrama. */
  legendAt?: { x: number; y: number };
  /** Ids de nodos, conectores o zonas seleccionados. */
  selected?: ReadonlySet<string>;
  /** Nodos resaltados (pasos del flujo); el resto se atenúa. */
  highlight?: readonly string[] | null;
  hideLabels?: boolean;
  hideStereotypes?: boolean;
  /** Gestos de los símbolos (movimiento opcional). */
  gestures?: boolean;
  /** Agrega zonas de clic anchas en los conectores (editor). */
  interactive?: boolean;
  /** Incluye los estilos dentro del SVG. Si la página ya los tiene (DIAGRAM_CSS), conviene apagarlo. */
  embedStyles?: boolean;
  /** Fija el tema; sin él, sigue al sistema o a un `data-theme` de la página. */
  theme?: 'light' | 'dark';
  className?: string;
  title?: string;
  /** Capas extra por encima del diagrama (conector en borrador, paquetes). */
  overlay?: readonly Child[];
}

/**
 * Interfaz dibujada como bola (presentación de ícono): quien la realiza llega con una línea simple, sin punta, hasta la bola;
 * quien la usa (dependencia o asociación) termina en un enchufe que la rodea. Es la notación de bola y enchufe de UML.
 * Devuelve null si el conector no llega a una interfaz con forma de bola.
 */
const PROVIDES: readonly ConnectorType[] = ['realization', 'generalization'];
const REQUIRES: readonly ConnectorType[] = ['dependency', 'navigation', 'association'];
function lollipopEdge(r: Route, doc: EumlDocument, view: View, sockets: Child[]): Child[] | null {
  const type = r.connector.type;
  const provides = PROVIDES.includes(type), requires = REQUIRES.includes(type);
  if (!provides && !requires) return null;
  const el = doc.model.elements[r.connector.to], pos = view.nodes[r.connector.to];
  if (!el || !pos || el.stereotype !== 'interface' || boxLayout(el, pos.presentation)) return null;
  const R = ((pos.size ?? NODE_SIZE) * 17) / 64, S = R + 5;
  const pts = r.points.map((p) => [...p] as Point);
  const n = pts.length, a = pts[n - 2]!, b = pts[n - 1]!;
  // El último tramo se alinea con el centro de la bola y termina en su borde (o en el enchufe), entre por donde entre.
  // Si llega por abajo cruza el nombre, que lleva un halo del color del fondo para que la línea pase por detrás.
  // En trazo automático el tramo es horizontal o vertical y se alinea con el centro; en trazo directo apunta al centro.
  const stop = requires ? S : R;
  if (a[1] === b[1]) { a[1] = pos.y; b[1] = pos.y; } else if (a[0] === b[0]) { a[0] = pos.x; b[0] = pos.x; }
  const len = Math.hypot(pos.x - a[0], pos.y - a[1]) || 1;
  const ux = (pos.x - a[0]) / len, uy = (pos.y - a[1]) / len;
  b[0] = +(pos.x - ux * stop).toFixed(2); b[1] = +(pos.y - uy * stop).toFixed(2);
  const line = h('path', { class: 'e', d: pathD(pts) });
  if (!requires) return [line];
  // Enchufe: media vuelta alrededor de la bola, abierta hacia ella y curvada hacia donde llega la línea.
  // Arco de 140 grados (no media vuelta completa) para que varios enchufes alrededor de la misma bola se distingan.
  const t = Math.atan2(-uy, -ux), k = (70 * Math.PI) / 180;
  const at = (ang: number) => `${+(pos.x + S * Math.cos(ang)).toFixed(2)} ${+(pos.y + S * Math.sin(ang)).toFixed(2)}`;
  const socket = h('path', { class: 'e', d: `M${at(t + k)}A${+S.toFixed(2)} ${+S.toFixed(2)} 0 0 0 ${at(t - k)}` });
  // El enchufe se dibuja por encima de los nodos (la sombra del ícono lo taparía si llega por abajo); la línea, por debajo.
  sockets.push(hk(`k:${r.id}`, 'g', { 'data-socket': r.id }, socket));
  return [line];
}

export function paint(doc: EumlDocument, opts: PaintOptions = {}): SvgNode {
  const view = resolveView(opts.view ?? mainView(doc));
  const { selected, legend } = opts;
  const vb = opts.viewBox ?? bounds(doc, view, { legend, legendAt: opts.legendAt });
  const { elements, zones } = doc.model;
  // Capas: el orden manual de la vista (si hay) dentro de cada grupo; las zonas siempre atrás y los nodos al frente.
  const edgeRank = new Map(layerOrder(Object.keys(doc.model.connectors), view.order?.edges).map((id, i) => [id, i]));
  const rs = routes(doc, view).sort((a, b) => (edgeRank.get(a.id) ?? 0) - (edgeRank.get(b.id) ?? 0));
  const sockets: Child[] = [];
  const nodeOrder = layerOrder(Object.keys(view.nodes), view.order?.nodes).map((id) => [id, view.nodes[id]!] as const);
  const lit = opts.highlight ? new Set(opts.highlight) : null;
  const items = legend ? legendItems(doc, view) : [];
  const content = legend && items.length ? contentBounds(doc, view) : null;
  const edgeOn = (r: Route) => !!lit && lit.has(r.connector.from) && lit.has(r.connector.to);

  const cls = ['euml', opts.className, lit && 'dim', opts.hideLabels && 'nolbl', opts.hideStereotypes && 'nost', opts.gestures && 'gestures']
    .filter(Boolean)
    .join(' ');

  return h('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    class: cls,
    viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
    role: 'img',
    'aria-label': opts.title ?? doc.title,
    'data-theme': opts.theme,
  },
    opts.embedStyles !== false && hk('style', 'style', null, DIAGRAM_CSS),
    layerOrder(Object.keys(view.zones), view.order?.zones).map((id) => zones[id] && zoneShape(id, zones[id], view.zones[id]!, !!selected?.has(id))),
    view.kind === 'sequence' && sequenceDecor(doc, view),
    rs.map((r) => selected?.has(r.id) && hk(`s:${r.id}`, 'path', { class: 'esel', d: pathD(r.points) })),
    rs.map((r) => hk(`e:${r.id}`, 'g', { 'data-edge': r.id, 'data-type': r.connector.type, class: edgeOn(r) ? 'on' : undefined },
      lollipopEdge(r, doc, view, sockets) ?? edgePath(r.connector.type, r.points),
      r.junction && h('circle', { class: 'hd', cx: r.junction[0], cy: r.junction[1], r: 3.4 }),
      opts.interactive && h('path', { class: 'hit', d: pathD(r.points) }),
    )),
    rs.map((r) => {
      const text = r.connector.label ?? connectorOf(r.connector.type)?.keyword;
      return text && hk(`l:${r.id}`, 'g', { 'data-label': r.id, class: edgeOn(r) ? 'on' : undefined }, edgeLabel(text, r, r.connector.type === 'assembly' ? 15 : 8));
    }),
    rs.map((r) => (r.connector.fromEnd || r.connector.toEnd) && hk(`m:${r.id}`, 'g', { class: edgeOn(r) ? 'ends on' : 'ends' },
      r.connector.fromEnd && endLabel(r.connector.fromEnd, r.points[0]!, r.points[1]!),
      r.connector.toEnd && endLabel(r.connector.toEnd, r.points[r.points.length - 1]!, r.points[r.points.length - 2]!),
    )),
    nodeOrder.map(([id, pos]) => elements[id]?.loop &&
      hk(`loop:${id}`, 'g', { 'data-edge-loop': id, class: lit?.has(id) ? 'on' : undefined }, h('g', { 'data-loop': 'true' }, loopArc(pos.x, pos.y, (pos.size ?? NODE_SIZE) / 2)))),
    nodeOrder.map(([id, pos]) => elements[id] && nodeShape(id, elements[id], pos, !!selected?.has(id), !!lit?.has(id))),
    sockets,
    content && (opts.legendAt
      ? legendBox(opts.legendAt.x, opts.legendAt.y, items)
      : legendBox(content.x + Math.max(content.w, LEGEND_WIDTH) - LEGEND_WIDTH, content.y + content.h + 24, items)),
    opts.overlay,
  );
}
