import { describe, expect, it } from 'vitest';
import { decodeDocument, emptyDocument, encodeDocument, parseDocument, toNotation } from './index';

const doc = parseDocument({
  euml: '0.3',
  title: 'Agente con tools',
  model: {
    elements: {
      usuario: { stereotype: 'actor', name: 'usuario' },
      agente: { stereotype: 'ai:agent', name: 'agente' },
    },
    connectors: { c1: { type: 'sync', from: 'usuario', to: 'agente', label: 'pide' } },
  },
  views: { main: { name: 'Principal', nodes: { usuario: { x: 0, y: 0 }, agente: { x: 200, y: 0 } } } },
});

describe('documento eUML', () => {
  it('completa valores por defecto', () => {
    expect(doc.model.zones).toEqual({});
    expect(emptyDocument().views.main?.nodes).toEqual({});
  });

  it('rechaza conectores desconocidos', () => {
    const bad = { ...doc, model: { ...doc.model, connectors: { c: { type: 'x', from: 'a', to: 'b' } } } };
    expect(() => parseDocument(bad)).toThrow();
  });

  it('sobrevive el viaje por URL', async () => {
    expect(await decodeDocument(await encodeDocument(doc))).toEqual(doc);
  });

  it('genera la notación textual', () => {
    expect(toNotation(doc)).toContain('usuario -> agente : "pide"');
  });
});
