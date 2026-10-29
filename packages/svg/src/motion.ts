// Movimiento opcional (doc/decisiones.md, sección 9): paquetes que recorren los conectores.
// Cada tipo de conector tiene su paquete; sale del trazo, sin color ni brillos.
import { mainView, type ConnectorType, type EumlDocument, type View } from '@euml/core';
import { routes, type Point } from './geometry';
import { h, hk, type SvgNode } from './tree';

const length = (p: Point[]) => p.slice(1).reduce((s, b, k) => s + Math.hypot(b[0] - p[k]![0], b[1] - p[k]![1]), 0);

function at(p: Point[], d: number): [number, number, number] {
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1]!, b = p[k]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || k === p.length - 1) {
      const t = l ? Math.min(1, Math.max(0, d / l)) : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI];
    }
    d -= l;
  }
  return [p[0]![0], p[0]![1], 0];
}

function packet(type: ConnectorType, x: number, y: number, a: number): SvgNode {
  const transform = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})`;
  const t0 = `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
  switch (type) {
    case 'webhook': return h('rect', { class: 'pko', transform, x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 });
    case 'external': return h('path', { class: 'pk', transform, d: 'M0 -6L6 0L0 6L-6 0Z' });
    case 'publish': return h('g', { transform: t0 }, h('rect', { class: 'pkw', x: -6, y: -5, width: 12, height: 10 }), h('path', { class: 'pkl', d: 'M-6 -1.5H6M0 -5V-1.5' }));
    case 'tool': return h('path', { class: 'pkc', transform, d: 'M-4 -5.5L2 0L-4 5.5' });
    case 'delegate': return h('path', { class: 'pkc', transform, d: 'M-8 -5.5L-2 0L-8 5.5M-1 -5.5L5 0L-1 5.5' });
    case 'retrieve': return h('g', { transform: t0 }, h('rect', { class: 'pkw', x: -6, y: -7.5, width: 12, height: 15, rx: 1 }), h('path', { class: 'pkl', d: 'M-3.5 -3H3.5M-3.5 0H3.5M-3.5 3H1.5' }));
    case 'event': return h('circle', { class: 'pko', transform: t0, r: 3.4 });
    case 'data': return h('rect', { class: 'pk', transform, x: -8, y: -3, width: 16, height: 6, rx: 1 });
    case 'stream': return h('rect', { class: 'pk', transform, x: -3.5, y: -2.5, width: 7, height: 5, rx: 1 });
    default: return h('rect', { class: 'pk', transform, x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 });
  }
}

/** Los paquetes de un conector en la fracción `u` (0 a 1) de su recorrido. */
export function packets(type: ConnectorType, points: Point[], u: number, reverse = false): SvgNode[] {
  const L = length(points);
  const ds: number[] = [];
  if (type === 'event') ds.push(...[0, 12, 24].map((s) => u * (L + 24) - s));
  else if (type === 'stream') for (let j = 0; j < 6; j++) ds.push(u * (L + 90) - j * 15);
  else if (type === 'data') ds.push((1 - Math.abs(1 - 2 * ((u * 2) % 1))) * L);
  else ds.push(u * L);
  return ds.filter((d) => d >= 0 && d <= L).map((d) => {
    const [x, y, a] = at(points, reverse ? L - d : d);
    return packet(type, x, y, a + (reverse ? 180 : 0));
  });
}

/**
 * Modo "todo a la vez": cada conector lleva su paquete en ciclo, desfasados entre sí, en el
 * instante `now` (milisegundos). Con `only` se limita a los conectores entre esos nodos.
 */
export function ambientPackets(doc: EumlDocument, now: number, opts: { view?: View; only?: readonly string[] | null } = {}): SvgNode {
  const view = opts.view ?? mainView(doc);
  const keep = opts.only ? new Set(opts.only) : null;
  return hk('packets', 'g', { class: 'packets', style: 'pointer-events:none' },
    routes(doc, view).map((r, k) => {
      if (keep && !(keep.has(r.connector.from) && keep.has(r.connector.to))) return null;
      const per = r.connector.type === 'stream' ? 2400 : 2000;
      const u = (now / per + k * 0.17) % 1;
      return packets(r.connector.type, r.points, r.connector.type === 'data' ? u : Math.min(1, u * 1.12));
    }),
  );
}
