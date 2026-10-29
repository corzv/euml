import { describe, expect, it } from 'vitest';
import { EXAMPLES, PATTERNS } from '../../patterns/src/index';
import { legendItems, routes } from './geometry';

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
});
