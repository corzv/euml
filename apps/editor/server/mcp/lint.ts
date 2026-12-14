// Revisión del acomodo con la misma geometría que dibuja el editor (@euml/svg): nodos encimados, líneas que pasan por
// encima de un nodo, tramos de dos conectores sobre la misma línea, cruces, etiquetas sobre nodos o sobre otras
// etiquetas y zonas mal anidadas. Cada aviso trae los ids y cómo arreglarlo, porque lo lee Claude y corrige con
// update_diagram.
import { connectorOf, type EumlDocument, type View } from '@euml/core';
import { nodeBox, routes, type Point, type Route } from '@euml/svg';

export interface Issue { kind: string; ids: string[]; message: string }
export interface Report { issues: Issue[]; crossings: number }

interface Box { l: number; t: number; r: number; b: number }
const LABEL_CHAR = 6, LABEL_H = 13;

const inter = (a: Box, b: Box) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const shrink = (b: Box, d: number): Box => ({ l: b.l + d, t: b.t + d, r: b.r - d, b: b.b - d });

/** ¿El segmento a-b toca el interior de la caja? (Liang-Barsky) */
function segHitsBox(a: Point, b: Point, box: Box): boolean {
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - box.l], [dx, box.r - a[0]], [-dy, a[1] - box.t], [dy, box.b - a[1]]] as const) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return t1 - t0 > 1e-6;
}

/** Cruce propio de dos segmentos (sin contar los extremos). */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const o = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  const o1 = o(a, b, c), o2 = o(a, b, d), o3 = o(c, d, a), o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** Largo en que dos tramos rectos van uno sobre otro (misma línea, a menos de 4 px). */
function overlapLen(a: Point, b: Point, c: Point, d: Point): number {
  const vert = (p: Point, q: Point) => Math.abs(p[0] - q[0]) < 0.5;
  const horz = (p: Point, q: Point) => Math.abs(p[1] - q[1]) < 0.5;
  if (vert(a, b) && vert(c, d) && Math.abs(a[0] - c[0]) < 4) {
    return Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) - Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1]));
  }
  if (horz(a, b) && horz(c, d) && Math.abs(a[1] - c[1]) < 4) {
    return Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) - Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0]));
  }
  return 0;
}

/** Dónde queda el texto de un conector, como lo pone el editor (paint.ts, edgeLabel). */
function labelBox(route: Route, text: string): Box {
  const p = route.points, w = text.length * LABEL_CHAR + 6;
  let x: number, y: number, vertical: boolean;
  if (route.labelAt) {
    [x, y] = route.labelAt;
    vertical = p.some((b, k) => k > 0 && p[k - 1]![0] === b[0] && Math.abs(b[0] - x) < 1 && y >= Math.min(p[k - 1]![1], b[1]) && y <= Math.max(p[k - 1]![1], b[1]));
  } else {
    const a = p[route.labelSegment - 1]!, b = p[route.labelSegment]!;
    x = (a[0] + b[0]) / 2; y = (a[1] + b[1]) / 2; vertical = a[0] === b[0];
  }
  return vertical ? { l: x + 8, r: x + 8 + w, t: y - 7, b: y + 6 } : { l: x - w / 2, r: x + w / 2, t: y - 8 - LABEL_H + 2, b: y - 8 + 3 };
}

const segments = (r: Route) => r.points.slice(1).map((b, k) => [r.points[k]!, b] as [Point, Point]);
const fmt = (p: Point) => `(${Math.round(p[0])}, ${Math.round(p[1])})`;

export function lintLayout(doc: EumlDocument): Report {
  const view: View | undefined = doc.views.main ?? Object.values(doc.views)[0];
  if (!view) return { issues: [], crossings: 0 };
  const issues: Issue[] = [];
  const add = (kind: string, ids: string[], message: string) => { if (issues.length < 40) issues.push({ kind, ids, message }); };
  const seq = view.kind === 'sequence';

  const boxes = new Map<string, Box>();
  for (const [id, pos] of Object.entries(view.nodes)) {
    const el = doc.model.elements[id];
    if (!el) continue;
    const b = nodeBox(el, pos);
    boxes.set(id, { l: b.left, t: b.top, r: b.right, b: b.bottom });
  }
  const ids = [...boxes.keys()];

  // 1. Nodos encimados.
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    if (inter(shrink(boxes.get(ids[i]!)!, 2), shrink(boxes.get(ids[j]!)!, 2))) {
      add('node_overlap', [ids[i]!, ids[j]!], `Nodes "${ids[i]}" and "${ids[j]}" overlap (with their text). Move one of them at least 200 px apart horizontally or 140 px vertically.`);
    }
  }
  if (seq) return { issues, crossings: 0 };

  const all = routes(doc, view);
  // Un tronco compartido (mismo origen, mismo tipo) va junto a propósito.
  const sameTrunk = (a: Route, b: Route) => a.connector.from === b.connector.from && a.connector.type === b.connector.type;

  // 2. Líneas que pasan por encima de un nodo que no es su origen ni su destino.
  for (const r of all) {
    const hit = new Set<string>();
    for (const [a, b] of segments(r)) for (const [id, box] of boxes) {
      if (id === r.connector.from || id === r.connector.to || hit.has(id)) continue;
      if (segHitsBox(a, b, shrink(box, 4))) hit.add(id);
    }
    for (const id of hit) {
      add('edge_through_node', [r.id, id], `Connector "${r.id}" (${r.connector.from} -> ${r.connector.to}) passes over node "${id}". Move "${id}" off the line, align ${r.connector.from} and ${r.connector.to} on the same row or column, or add waypoints that go around it.`);
    }
  }

  // 3. Tramos de conectores distintos sobre la misma línea, y 4. cruces. Cruzarse no es error; lo es cruzar a muchos.
  let crossings = 0;
  const crossCount = new Map<string, number>();
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const A = all[i]!, B = all[j]!;
    let over = 0, cross = 0, at: Point | null = null;
    for (const [a, b] of segments(A)) for (const [c, d] of segments(B)) {
      const len = overlapLen(a, b, c, d);
      if (len > over) { over = len; at = a[0] === b[0] ? [a[0], Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1]))] : [Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])), a[1]]; }
      if (crosses(a, b, c, d)) cross++;
    }
    if (over > 10 && !sameTrunk(A, B)) {
      add('edges_overlap', [A.id, B.id], `Connectors "${A.id}" and "${B.id}" run on top of each other for ${Math.round(over)} px near ${fmt(at!)}, so they read as one line. If either has waypoints, remove them (waypoints: []) so it routes itself; otherwise move one pair to its own row.`);
    }
    if (cross) {
      crossings += cross;
      crossCount.set(A.id, (crossCount.get(A.id) ?? 0) + 1);
      crossCount.set(B.id, (crossCount.get(B.id) ?? 0) + 1);
    }
  }
  for (const r of all) {
    const n = crossCount.get(r.id) ?? 0;
    if (n >= 3) add('many_crossings', [r.id], `Connector "${r.id}" (${r.connector.from} -> ${r.connector.to}) crosses ${n} other lines. Its ends are far apart: move ${r.connector.from} or ${r.connector.to} next to the other (same row or adjacent column).`);
    // Un rodeo: el camino mide mucho más que la distancia entre sus puntas.
    const p = r.points, ends = Math.abs(p[p.length - 1]![0] - p[0]![0]) + Math.abs(p[p.length - 1]![1] - p[0]![1]);
    const len = segments(r).reduce((s, [a, b]) => s + Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), 0);
    if (len > ends * 1.8 + 200) add('long_detour', [r.id], `Connector "${r.id}" (${r.connector.from} -> ${r.connector.to}) takes a ${Math.round(len)} px detour to avoid the nodes between its ends. Move the nodes so the path between ${r.connector.from} and ${r.connector.to} is clear.`);
  }

  // 5. Etiquetas sobre nodos o sobre otras etiquetas.
  const labels: { id: string; box: Box }[] = [];
  for (const r of all) {
    const text = r.connector.label || connectorOf(r.connector.type)?.keyword || '';
    if (text) labels.push({ id: r.id, box: labelBox(r, text) });
  }
  for (const l of labels) for (const [id, box] of boxes) {
    if (inter(l.box, shrink(box, 2))) add('label_over_node', [l.id, id], `The label of "${l.id}" sits on node "${id}". Shorten the label, move the node, or set labelAt on the connector to a free spot next to its line.`);
  }
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    if (inter(labels[i]!.box, labels[j]!.box)) add('labels_overlap', [labels[i]!.id, labels[j]!.id], `The labels of "${labels[i]!.id}" and "${labels[j]!.id}" overlap. Set labelAt on one of them, or separate their lines.`);
  }

  // 6. Zonas: las que se enciman sin estar una dentro de otra, y nodos que caen dentro de una zona que no los contiene.
  const zr = Object.entries(view.zones);
  const within = (a: View['zones'][string], b: View['zones'][string]) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  for (let i = 0; i < zr.length; i++) for (let j = i + 1; j < zr.length; j++) {
    const [ia, a] = zr[i]!, [ib, b] = zr[j]!;
    const box = (z: typeof a): Box => ({ l: z.x, t: z.y, r: z.x + z.w, b: z.y + z.h });
    if (inter(box(a), box(b)) && !within(a, b) && !within(b, a)) {
      add('zones_overlap', [ia, ib], `Zones "${ia}" and "${ib}" partly overlap. Separate them, or nest one fully inside the other (list it in "contains").`);
    }
  }
  const members = (zid: string, seen = new Set<string>()): Set<string> => {
    const out = new Set<string>();
    if (seen.has(zid)) return out;
    seen.add(zid);
    for (const c of doc.model.zones[zid]?.contains ?? []) { out.add(c); for (const d of members(c, seen)) out.add(d); }
    return out;
  };
  for (const [zid, r] of zr) {
    const inside = members(zid);
    for (const [id, pos] of Object.entries(view.nodes)) {
      if (pos.x > r.x && pos.x < r.x + r.w && pos.y > r.y && pos.y < r.y + r.h && !inside.has(id)) {
        add('node_in_wrong_zone', [id, zid], `Node "${id}" is drawn inside zone "${zid}" but is not in its "contains". Move it out, or add it to the zone (the editor will treat it as inside).`);
      }
    }
  }
  return { issues, crossings };
}

/** El reporte en texto para Claude. */
export function reportText(r: Report): string {
  if (!r.issues.length) return `Layout check: clean (no overlaps, no lines over nodes${r.crossings ? `, ${r.crossings} clean crossing(s)` : ', no crossings'}).`;
  return [`Layout check: ${r.issues.length} issue(s). Fix them with update_diagram and check again:`, ...r.issues.map((i) => `- [${i.kind}] ${i.message}`)].join('\n');
}
