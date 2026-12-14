// La revisión del acomodo y los dobleces que manda Claude.
import { describe, expect, it } from 'vitest';
import { lintLayout } from './lint';
import { readSpec, toDocument, fromDocument } from './spec';

const el = (id: string, x: number, y: number, stereotype = 'component') => ({ id, stereotype, name: id, x, y });

describe('lint', () => {
  it('a straight row is clean', () => {
    const doc = toDocument(readSpec({ title: 't', elements: [el('a', 0, 0), el('b', 240, 0), el('c', 480, 0)], connectors: [{ type: 'sync', from: 'a', to: 'b' }, { type: 'sync', from: 'b', to: 'c' }] }));
    expect(lintLayout(doc).issues).toEqual([]);
  });
  it('finds overlapping nodes', () => {
    const doc = toDocument(readSpec({ title: 't', elements: [el('a', 0, 0), el('d', 20, 10)], connectors: [] }));
    expect(lintLayout(doc).issues.map((i) => i.kind)).toContain('node_overlap');
  });
  it('automatic lines go around nodes and do not share a lane', () => {
    const doc = toDocument(readSpec({
      title: 't',
      elements: [el('a', 0, 0), el('b', 240, 0), el('c', 480, 0), el('e', 0, 160), el('f', 480, 160)],
      connectors: [{ type: 'sync', from: 'a', to: 'c' }, { type: 'sync', from: 'e', to: 'c', label: 'x' }, { type: 'event', from: 'a', to: 'f' }],
    }));
    const kinds = lintLayout(doc).issues.map((i) => i.kind);
    expect(kinds).not.toContain('edge_through_node');
    expect(kinds).not.toContain('edges_overlap');
  });
  it('waypoints set by hand are kept even when they cross a node or another line, and the check says so', () => {
    const doc = toDocument(readSpec({
      title: 't',
      elements: [el('a', 0, 0), el('b', 240, 0), el('c', 480, 0), el('e', 0, 160), el('f', 480, 160)],
      connectors: [
        { id: 'ac', type: 'sync', from: 'a', to: 'c', waypoints: [[100, 0], [380, 0]] },
        { id: 'ef', type: 'sync', from: 'e', to: 'f', waypoints: [[100, 80], [380, 80]] },
        { id: 'ef2', type: 'event', from: 'e', to: 'f', waypoints: [[100, 80], [380, 80]] },
      ],
    }));
    const kinds = lintLayout(doc).issues.map((i) => i.kind);
    expect(kinds).toContain('edge_through_node');
    expect(kinds).toContain('edges_overlap');
  });
  it('waypoints route around and are kept, cleared or replaced', () => {
    const spec = { title: 't', elements: [el('a', 0, 0), el('b', 240, 0), el('c', 480, 0)], connectors: [{ id: 'ac', type: 'sync', from: 'a', to: 'c', waypoints: [[0, -90], [480, -90]], labelAt: [240, -100] }] };
    const doc = toDocument(readSpec(spec));
    expect(lintLayout(doc).issues.filter((i) => i.kind === 'edge_through_node')).toEqual([]);
    expect(fromDocument(doc).connectors![0]).toMatchObject({ waypoints: [[0, -90], [480, -90]], labelAt: [240, -100] });
    const kept = toDocument(readSpec({ ...spec, connectors: [{ id: 'ac', type: 'sync', from: 'a', to: 'c' }] }), doc);
    expect(kept.views.main!.edges.ac!.waypoints).toEqual([[0, -90], [480, -90]]);
    const cleared = toDocument(readSpec({ ...spec, connectors: [{ id: 'ac', type: 'sync', from: 'a', to: 'c', waypoints: [], labelAt: null }] }), doc);
    expect(cleared.views.main!.edges.ac).toBeUndefined();
  });
});
