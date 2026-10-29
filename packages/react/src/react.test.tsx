import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { iconSvg, paint, stringify } from '@euml/svg';
import { EXAMPLES, PATTERNS } from '../../patterns/src/index';
import { Diagram, Icon } from './index';

// React escribe los elementos vacíos como <path></path>; stringify como <path/>. Son equivalentes.
const html = (node: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(node).replace(/<(\w+)((?:\s[^<>]*)?)><\/\1>/g, '<$1$2/>');

const docs = [...PATTERNS.map((p) => [p.id, p.doc] as const), ['soporte', EXAMPLES.soporte] as const];

describe('React y texto dan el mismo SVG', () => {
  it.each(docs)('%s', (_, doc) => {
    expect(html(<Diagram doc={doc} legend />)).toBe(stringify(paint(doc, { legend: true })));
  });

  it('con selección, resaltado y opciones del editor', () => {
    const doc = EXAMPLES.soporte;
    const opts = { selected: new Set(['agente', 'c4', 'runtime']), highlight: ['agente', 'router'], hideLabels: true, gestures: true, embedStyles: false };
    expect(html(<Diagram doc={doc} {...opts} onNodePointerDown={() => {}} />)).toBe(stringify(paint(doc, { ...opts, interactive: true })));
  });

  it('íconos sueltos', () => {
    expect(html(<Icon id="agent" />)).toBe(stringify(iconSvg('agent')));
  });
});
