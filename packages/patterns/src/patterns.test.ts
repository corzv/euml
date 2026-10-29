import { describe, expect, it } from 'vitest';
import { PATTERNS } from './index';

describe('patrones', () => {
  it.each(PATTERNS.map((p) => [p.id, p] as const))('%s es coherente', (_, p) => {
    const { elements, connectors } = p.doc.model;
    for (const c of Object.values(connectors)) {
      expect(elements, `conector hacia ${c.to}`).toHaveProperty([c.to]);
      expect(elements, `conector desde ${c.from}`).toHaveProperty([c.from]);
    }
    for (const view of Object.values(p.doc.views)) {
      for (const id of Object.keys(view.nodes)) expect(elements).toHaveProperty([id]);
    }
  });

  it('no repite códigos', () => {
    expect(new Set(PATTERNS.map((p) => p.id)).size).toBe(PATTERNS.length);
  });
});
