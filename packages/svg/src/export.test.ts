import { describe, expect, it } from 'vitest';
import { EXAMPLES, PATTERNS } from '../../patterns/src/index';
import { exportSvg, h, paint, stringify } from './index';

const docs = [...PATTERNS.map((p) => [p.id, p.doc] as const), ['hero', EXAMPLES.hero] as const, ['soporte', EXAMPLES.soporte] as const];

describe('exportación', () => {
  // Si un cambio altera cómo se ve un diagrama, esta prueba lo muestra. Si el cambio es a propósito,
  // se actualiza con `pnpm --filter @euml/svg test -u` y se revisa el diff de las instantáneas.
  it.each(docs)('%s se dibuja igual que antes', (id, doc) => {
    expect(exportSvg(doc).replace(/<style>[\s\S]*?<\/style>/, '<style/>')).toMatchSnapshot();
  });

  it('el SVG es un documento independiente en tema claro', () => {
    const svg = exportSvg(EXAMPLES.hero);
    expect(svg).toMatch(/^<\?xml/);
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('data-theme="light"');
    expect(svg).toContain('data-legend="true"');
  });
});

describe('árbol SVG', () => {
  it('escapa texto y atributos', () => {
    expect(stringify(h('text', { title: 'a "b" <c>' }, '<script>&'))).toBe('<text title="a &quot;b&quot; &lt;c&gt;">&lt;script&gt;&amp;</text>');
  });

  it('un nombre con marcado se muestra como texto', () => {
    const doc = structuredClone(EXAMPLES.hero);
    doc.model.elements.usuario!.name = '<img src=x onerror=alert(1)>';
    expect(stringify(paint(doc))).not.toContain('<img');
  });

  it('omite atributos vacíos y respeta el contenido de <style>', () => {
    expect(stringify(h('g', { a: undefined, b: false, c: null, d: 0 }))).toBe('<g d="0"/>');
    expect(stringify(h('style', null, 'a>b{c:d}'))).toBe('<style>a>b{c:d}</style>');
  });

  it('un nodo sin cambios devuelve el mismo subárbol', () => {
    const doc = EXAMPLES.hero;
    const a = paint(doc).children!, b = paint(doc).children!;
    const node = (c: typeof a) => c.find((x) => typeof x !== 'string' && x.key === 'n:agente');
    expect(node(a)).toBe(node(b));
  });
});
