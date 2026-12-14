import { describe, expect, it } from 'vitest';
import { EXAMPLES, PATTERNS } from '../../patterns/src/index';
import { parseDocument, type EumlDocument } from '@euml/core';
import { legendItems, nodeBox, routes, type Point } from './geometry';

const docs = [...PATTERNS.map((p) => [p.id, p.doc] as const), ['hero', EXAMPLES.hero] as const, ['soporte', EXAMPLES.soporte] as const];

describe('enrutado', () => {
  it.each(docs)('%s: todos los tramos son horizontales o verticales', (_, doc) => {
    for (const r of routes(doc, doc.views.main!)) {
      for (let k = 1; k < r.points.length; k++) {
        const [a, b] = [r.points[k - 1]!, r.points[k]!];
        expect(a[0] === b[0] || a[1] === b[1], `${r.id} tramo ${k}: ${a} a ${b}`).toBe(true);
      }
    }
  });

  it('los conectores del mismo tipo que salen juntos comparten tronco con punto de unión', () => {
    const p01 = PATTERNS.find((p) => p.id === 'p-01')!.doc;
    const tools = routes(p01, p01.views.main!).filter((r) => r.connector.type === 'tool');
    expect(tools).toHaveLength(2);
    expect(tools[0]!.junction).toEqual(tools[1]!.junction);
    expect(legendItems(p01, p01.views.main!)).toContain('junction');
  });

  it('un conector con puntos de paso pasa por ellos', () => {
    const doc = EXAMPLES.soporte;
    const r = routes(doc, doc.views.main!).find((x) => x.connector.type === 'stream')!;
    expect(r.points).toContainEqual([1115, 92]);
    expect(r.points).toContainEqual([660, 92]);
  });

  it.each(docs)('%s: ninguna línea automática pasa por encima de un nodo', (_, doc) => {
    expect(throughNodes(doc)).toEqual([]);
  });

  it('una línea que tendría que atravesar un nodo lo rodea, y la que ya iba libre no cambia', () => {
    const doc = row([['a', 0, 0], ['b', 240, 0], ['c', 480, 0], ['d', 240, 200]], [['a', 'c'], ['a', 'd']]);
    const rs = routes(doc, doc.views.main!);
    expect(throughNodes(doc)).toEqual([]);
    const ac = rs.find((r) => r.id === 'a-c')!;
    expect(ac.points.length).toBeGreaterThan(2);
    // a-d no choca con nada: conserva su Z de siempre, con el doblez a medio camino.
    expect(rs.find((r) => r.id === 'a-d')!.points.map((p) => p[0])).toContain(120);
  });

  it('dos líneas automáticas no van una encima de la otra', () => {
    const doc = row([['a', 0, 0], ['b', 0, 160], ['c', 480, 0], ['d', 480, 160], ['x', 240, 80]], [['a', 'd'], ['b', 'c']]);
    const [r1, r2] = routes(doc, doc.views.main!);
    const segs = (ps: Point[]) => ps.slice(1).map((b, k) => [ps[k]!, b] as const);
    for (const [a, b] of segs(r1!.points)) for (const [c, d] of segs(r2!.points)) {
      const vertical = a[0] === b[0] && c[0] === d[0] && Math.abs(a[0] - c[0]) < 4;
      const horizontal = a[1] === b[1] && c[1] === d[1] && Math.abs(a[1] - c[1]) < 4;
      const lo = vertical ? Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) : Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0]));
      const hi = vertical ? Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) : Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0]));
      expect((vertical || horizontal) && hi - lo > 10, `${a}-${b} sobre ${c}-${d}`).toBe(false);
    }
  });
});

/** Un diagrama mínimo de componentes con conectores síncronos. */
function row(nodes: [string, number, number][], edges: [string, string][]): EumlDocument {
  return parseDocument({
    euml: '0.3',
    title: 't',
    model: {
      elements: Object.fromEntries(nodes.map(([id]) => [id, { stereotype: 'component', name: id }])),
      connectors: Object.fromEntries(edges.map(([from, to]) => [`${from}-${to}`, { type: 'sync', from, to }])),
    },
    views: { main: { name: 'main', nodes: Object.fromEntries(nodes.map(([id, x, y]) => [id, { x, y }])) } },
  });
}

/** Las líneas automáticas (sin puntos de paso) que atraviesan un nodo que no es su origen ni su destino. */
function throughNodes(doc: EumlDocument): string[] {
  const view = doc.views.main!;
  const out: string[] = [];
  for (const r of routes(doc, view)) {
    if (view.edges[r.id]?.waypoints?.length || view.edges[r.id]?.route === 'direct') continue;
    for (const [id, pos] of Object.entries(view.nodes)) {
      if (id === r.connector.from || id === r.connector.to || !doc.model.elements[id]) continue;
      const b = nodeBox(doc.model.elements[id]!, pos);
      const [l, t, rr, bb] = [b.left + 4, b.top + 4, b.right - 4, b.bottom - 4];
      for (let k = 1; k < r.points.length; k++) {
        const [p, q] = [r.points[k - 1]!, r.points[k]!];
        const hit = p[1] === q[1]
          ? p[1] > t && p[1] < bb && Math.max(p[0], q[0]) > l && Math.min(p[0], q[0]) < rr
          : p[0] > l && p[0] < rr && Math.max(p[1], q[1]) > t && Math.min(p[1], q[1]) < bb;
        if (hit) { out.push(`${r.id} sobre ${id}`); break; }
      }
    }
  }
  return out;
}
