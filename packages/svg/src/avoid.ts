// Desvío de conectores: cuando la Z de siempre pasa por encima de un nodo o corre sobre otra línea, se busca otro
// camino ortogonal (A*) por una rejilla de carriles que pasan entre los nodos. Cuesta el largo, cada doblez, ir encima
// de otra línea y cruzarla; atravesar un nodo no se permite. Cada extremo puede salir por cualquier lado del nodo, con
// un costo extra si no es el lado que mira al otro extremo.
import type { Point, Side } from './geometry';

export interface Box { l: number; t: number; r: number; b: number }
/** Una forma de salir o entrar a un nodo: el puerto, el lado, la caja propia y lo que cuesta usarla. */
export interface EndOption { port: Point; side: Side; box: Box; cost: number }

/** Separación entre el borde de un nodo y el carril que lo rodea. */
const MARGIN = 18;
const BEND = 40;
/** Costo por px de ir encima de otra línea, y por cada cruce. */
const OVERLAP = 4;
const CROSS = 45;
const RAIL = 2;
/** Costo extra por px de un carril pegado a un nodo, frente a uno a media calle. */
const HUG = 0.25;
/** Separación entre subcarriles, y la mínima para que dos paralelas se lean como dos líneas. */
const LANE = 14;
const APART = 10;

// Direcciones: 0 → +x, 1 → -x, 2 → +y, 3 → -y.
const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];
const SIDE_DIR: Record<Side, number> = { r: 0, l: 1, b: 2, t: 3 };
const REVERSE = [1, 0, 3, 2];

const inside = (x: number, y: number, b: Box) => x > b.l && x < b.r && y > b.t && y < b.b;

/** El punto donde el conector ya salió de su propio nodo, sobre el eje del lado. */
function stub(o: EndOption): Point {
  const [x, y] = o.port;
  if (o.side === 'r') return [Math.max(x, o.box.r) + MARGIN, y];
  if (o.side === 'l') return [Math.min(x, o.box.l) - MARGIN, y];
  if (o.side === 'b') return [x, Math.max(y, o.box.b) + MARGIN];
  return [x, Math.min(y, o.box.t) - MARGIN];
}

/** ¿El tramo recto a-b atraviesa la caja? */
export function hits(a: Point, b: Point, box: Box): boolean {
  if (a[1] === b[1]) return a[1] > box.t && a[1] < box.b && Math.max(a[0], b[0]) > box.l && Math.min(a[0], b[0]) < box.r;
  return a[0] > box.l && a[0] < box.r && Math.max(a[1], b[1]) > box.t && Math.min(a[1], b[1]) < box.b;
}

type Kind = 0 | 1 | 2; // 0 puerto, 1 media calle, 2 pegado a un nodo

/** Coordenadas de los carriles en un eje: bordes de nodo más el margen, medias calles y los puertos. */
function lanes(edges: [number, number][], ports: number[], lo: number, hi: number): { v: number[]; kind: Kind[] } {
  const raw: [number, Kind][] = ports.map((p) => [p, 0]);
  const cuts = new Set<number>();
  for (const [a, b] of edges) {
    raw.push([a - MARGIN, 2], [b + MARGIN, 2]);
    cuts.add(a); cuts.add(b);
  }
  // Media calle: a la mitad de cada hueco libre entre nodos.
  const sorted = [...cuts].sort((p, q) => p - q);
  for (let k = 1; k < sorted.length; k++) {
    const a = sorted[k - 1]!, b = sorted[k]!;
    const mid = (a + b) / 2;
    if (b - a <= 2 * MARGIN || edges.some(([l, r]) => l < mid && r > mid)) continue;
    // Subcarriles a los dos lados de la media calle, para que varias líneas por el mismo pasillo no se encimen.
    raw.push([mid, 1]);
    for (let k = 1; k <= 3 && mid + k * LANE <= b - MARGIN; k++) raw.push([mid + k * LANE, 1], [mid - k * LANE, 1]);
  }
  raw.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const v: number[] = [], kind: Kind[] = [];
  for (const [x, k] of raw) {
    if (x < lo || x > hi) continue;
    const last = v.length - 1;
    if (last >= 0 && x === v[last]) continue;
    if (last >= 0 && x - v[last]! < APART && (k !== 0 || kind[last] !== 0)) {
      // Dos carriles a menos de APART se leen como uno: se juntan; gana el puerto, luego la media calle. Los puertos nunca se pierden.
      if (k < kind[last]!) { v[last] = x; kind[last] = k; }
      continue;
    }
    v.push(x); kind.push(k);
  }
  return { v, kind };
}

export type { Kind };

/** Un montón binario mínimo de pares [costo, estado]. */
class Heap {
  private c: number[] = [];
  private s: number[] = [];
  get size() { return this.c.length; }
  push(cost: number, state: number) {
    const c = this.c, s = this.s;
    let i = c.length;
    c.push(cost); s.push(state);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (c[p]! <= cost) break;
      c[i] = c[p]!; s[i] = s[p]!; i = p;
    }
    c[i] = cost; s[i] = state;
  }
  pop(): [number, number] {
    const c = this.c, s = this.s;
    const top: [number, number] = [c[0]!, s[0]!];
    const lc = c.pop()!, ls = s.pop()!;
    if (c.length) {
      let i = 0;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= c.length) break;
        if (m + 1 < c.length && c[m + 1]! < c[m]!) m++;
        if (c[m]! >= lc) break;
        c[i] = c[m]!; s[i] = s[m]!; i = m;
      }
      c[i] = lc; s[i] = ls;
    }
    return top;
  }
}

/** Los tramos ya trazados, ordenados para preguntar rápido cuáles van encima de un tramo nuevo o lo cruzan. */
export class Lines {
  // Horizontales por y: [y, x1, x2]; verticales por x: [x, y1, y2], con x1 <= x2 y y1 <= y2.
  private h: [number, number, number][] = [];
  private v: [number, number, number][] = [];
  constructor(segs: [Point, Point][]) {
    for (const [a, b] of segs) {
      if (a[1] === b[1]) this.h.push([a[1], Math.min(a[0], b[0]), Math.max(a[0], b[0])]);
      else if (a[0] === b[0]) this.v.push([a[0], Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
    }
    this.h.sort((p, q) => p[0] - q[0]);
    this.v.sort((p, q) => p[0] - q[0]);
  }
  private static from(list: [number, number, number][], k: number) {
    let lo = 0, hi = list.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (list[m]![0] < k) lo = m + 1; else hi = m; }
    return lo;
  }
  /** Largo en que el tramo a-b va encima (a menos de APART) de los trazados, y cuántos cruza. */
  against(a: Point, b: Point): { over: number; cross: number } {
    const horizontal = a[1] === b[1];
    const [at, lo, hi] = horizontal ? [a[1], Math.min(a[0], b[0]), Math.max(a[0], b[0])] : [a[0], Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    const same = horizontal ? this.h : this.v, other = horizontal ? this.v : this.h;
    let over = 0, cross = 0;
    for (let k = Lines.from(same, at - APART + 1e-9); k < same.length && same[k]![0] < at + APART; k++) {
      over += Math.max(0, Math.min(hi, same[k]![2]) - Math.max(lo, same[k]![1]));
    }
    for (let k = Lines.from(other, lo + 1e-9); k < other.length && other[k]![0] < hi; k++) {
      if (at > other[k]![1] && at < other[k]![2]) cross++;
    }
    return { over, cross };
  }
  /** Cuánto estorba un camino entero: lo encimado pesa más que cada cruce. */
  conflict(path: Point[]): number {
    let total = 0;
    for (let k = 1; k < path.length; k++) { const { over, cross } = this.against(path[k - 1]!, path[k]!); total += over * OVERLAP + cross * CROSS; }
    return total;
  }
}

/**
 * El mejor camino ortogonal de alguna salida a alguna llegada sin atravesar `obstacles` (que incluyen las cajas de los
 * dos extremos), o null si no hay. `placed` son los tramos ya trazados de otros conectores.
 */
export function detour(from: EndOption[], to: EndOption[], obstacles: Box[], placed: [Point, Point][], rails: [Point, Point][] = []): Point[] | null {
  // El tramo corto que sale del nodo puede cruzar su propio texto, pero no otro nodo.
  const free = (o: EndOption, s: Point) => !obstacles.some((b) => b !== o.box && (hits(o.port, s, b) || inside(s[0], s[1], b)));
  const starts = from.map((o) => ({ o, s: stub(o) })).filter(({ o, s }) => free(o, s));
  const ends = to.map((o) => ({ o, s: stub(o) })).filter(({ o, s }) => free(o, s));
  if (!starts.length || !ends.length) return null;
  const all = [...starts, ...ends].map((e) => e.s);
  const xs0 = Math.min(...all.map((p) => p[0])), xs1 = Math.max(...all.map((p) => p[0]));
  const ys0 = Math.min(...all.map((p) => p[1])), ys1 = Math.max(...all.map((p) => p[1]));
  const lines = new Lines(placed), rail = new Lines(rails);
  // Primero se busca cerca; si no hay camino, en todo el lienzo.
  for (const pad of [260, Infinity]) {
    const near = obstacles.filter((o) => o.r > xs0 - pad - MARGIN && o.l < xs1 + pad + MARGIN && o.b > ys0 - pad - MARGIN && o.t < ys1 + pad + MARGIN);
    const X = lanes(near.map((o) => [o.l, o.r]), all.map((p) => p[0]), xs0 - pad, xs1 + pad);
    const Y = lanes(near.map((o) => [o.t, o.b]), all.map((p) => p[1]), ys0 - pad, ys1 + pad);
    const path = search(X, Y, starts, ends, near, lines, rail);
    if (path) return path;
  }
  return null;
}

function search(
  X: { v: number[]; kind: Kind[] }, Y: { v: number[]; kind: Kind[] },
  starts: { o: EndOption; s: Point }[], ends: { o: EndOption; s: Point }[], obstacles: Box[], lines: Lines, rails: Lines,
): Point[] | null {
  const nx = X.v.length, ny = Y.v.length, N = nx * ny;
  const xi = new Map(X.v.map((v, i) => [v, i])), yi = new Map(Y.v.map((v, j) => [v, j]));
  const at = (p: Point) => {
    const i = xi.get(p[0]), j = yi.get(p[1]);
    return i === undefined || j === undefined ? -1 : j * nx + i;
  };
  // Celdas dentro de un nodo, marcadas por rangos de la rejilla (búsqueda binaria) en lugar de probar cada celda.
  const first = (v: number[], x: number) => { let lo = 0, hi = v.length; while (lo < hi) { const m = (lo + hi) >> 1; if (v[m]! <= x) lo = m + 1; else hi = m; } return lo; };
  const blocked = new Uint8Array(N);
  for (const o of obstacles) {
    const i0 = first(X.v, o.l), i1 = first(X.v, o.r - 1e-9), j0 = first(Y.v, o.t), j1 = first(Y.v, o.b - 1e-9);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (X.v[i]! < o.r && Y.v[j]! < o.b) blocked[j * nx + i] = 1;
  }
  // Lo que cuesta cada tramo de la rejilla, calculado una vez: NaN sin calcular, -1 si atraviesa un nodo.
  const hEdge = new Float64Array(N).fill(NaN), vEdge = new Float64Array(N).fill(NaN);
  const edgeCost = (i: number, j: number, horizontal: boolean): number => {
    const arr = horizontal ? hEdge : vEdge, e = j * nx + i;
    const known = arr[e]!;
    if (!Number.isNaN(known)) return known;
    const a: Point = [X.v[i]!, Y.v[j]!], b: Point = horizontal ? [X.v[i + 1]!, Y.v[j]!] : [X.v[i]!, Y.v[j + 1]!];
    let cost = -1;
    if (!obstacles.some((o) => hits(a, b, o))) {
      const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      const hug = horizontal ? (Y.kind[j] === 2 ? HUG : 0) : X.kind[i] === 2 ? HUG : 0;
      const { over, cross } = lines.against(a, b);
      // Correr sobre un borde de zona confunde la línea con el borde; cruzarlo no cuesta nada.
      cost = len * (1 + hug) + over * OVERLAP + cross * CROSS + rails.against(a, b).over * RAIL;
    }
    arr[e] = cost;
    return cost;
  };
  // Llegadas: por celda, la dirección con que hay que entrar al puerto y lo que cuesta.
  const goals = new Map<number, { dir: number; cost: number; k: number }[]>();
  ends.forEach(({ o, s }, k) => {
    const c = at(s);
    if (c < 0) return;
    const dir = REVERSE[SIDE_DIR[o.side]]!;
    goals.set(c, [...(goals.get(c) ?? []), { dir, cost: o.cost + Math.abs(s[0] - o.port[0]) + Math.abs(s[1] - o.port[1]), k }]);
  });
  if (!goals.size) return null;
  const gx = ends.map((e) => e.s[0]), gy = ends.map((e) => e.s[1]);
  const h = (c: number) => {
    const x = X.v[c % nx]!, y = Y.v[(c / nx) | 0]!;
    let best = Infinity;
    for (let k = 0; k < gx.length; k++) best = Math.min(best, Math.abs(x - gx[k]!) + Math.abs(y - gy[k]!));
    return best;
  };

  // Estados: celda * 4 + dirección; los de N * 4 en adelante son llegadas terminadas (uno por opción de llegada).
  const g = new Float64Array(N * 4).fill(Infinity);
  const prev = new Int32Array(N * 4).fill(-1);
  const done = new Float64Array(ends.length).fill(Infinity);
  const doneFrom = new Int32Array(ends.length).fill(-1);
  const startOf = new Map<number, number>();
  const heap = new Heap();
  starts.forEach(({ o, s }, k) => {
    const c = at(s);
    if (c < 0 || blocked[c]) return;
    const st = c * 4 + SIDE_DIR[o.side];
    const cost = o.cost + Math.abs(s[0] - o.port[0]) + Math.abs(s[1] - o.port[1]);
    if (cost < g[st]!) { g[st] = cost; startOf.set(st, k); heap.push(cost + h(c), st); }
  });

  while (heap.size) {
    const [f, st] = heap.pop();
    if (st >= N * 4) {
      const k = st - N * 4;
      if (f > done[k]!) continue;
      return build(st, k);
    }
    const cost = g[st]!;
    if (f > cost + h((st / 4) | 0) + 1e-9) continue;
    const c = (st / 4) | 0, d = st % 4, i = c % nx, j = (c / nx) | 0;
    for (const goal of goals.get(c) ?? []) {
      if (goal.dir === REVERSE[d]) continue;
      const total = cost + goal.cost + (goal.dir === d ? 0 : BEND);
      if (total < done[goal.k]!) { done[goal.k] = total; doneFrom[goal.k] = st; heap.push(total, N * 4 + goal.k); }
    }
    for (let nd = 0; nd < 4; nd++) {
      if (nd === REVERSE[d]) continue;
      const ni = i + DX[nd]!, nj = j + DY[nd]!;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
      const n = nj * nx + ni;
      if (blocked[n]) continue;
      const edge = edgeCost(Math.min(i, ni), Math.min(j, nj), nd < 2);
      if (edge < 0) continue;
      const step = edge + (nd === d ? 0 : BEND);
      const ns = n * 4 + nd;
      if (cost + step < g[ns]!) { g[ns] = cost + step; prev[ns] = st; heap.push(cost + step + h(n), ns); }
    }
  }
  return null;

  function build(_: number, k: number): Point[] {
    const cells: number[] = [];
    let st = doneFrom[k]!;
    while (st >= 0) { cells.push(st); if (startOf.has(st)) break; st = prev[st]!; }
    cells.reverse();
    const s = starts[startOf.get(cells[0]!)!]!, e = ends[k]!;
    const pts: Point[] = [s.o.port, ...cells.map((x): Point => { const c = (x / 4) | 0; return [X.v[c % nx]!, Y.v[(c / nx) | 0]!]; }), e.o.port];
    return simplify(pts);
  }
}

/** Quita los puntos repetidos y los que están en medio de un tramo recto. */
export function simplify(p: Point[]): Point[] {
  const out: Point[] = [];
  for (const q of p) {
    const last = out[out.length - 1];
    if (last && last[0] === q[0] && last[1] === q[1]) continue;
    const prev = out[out.length - 2];
    if (prev && last && ((prev[0] === last[0] && last[0] === q[0]) || (prev[1] === last[1] && last[1] === q[1]))) out[out.length - 1] = q;
    else out.push(q);
  }
  return out;
}
