// Datos de las fichas de la especificación: una página por símbolo y por conector, generadas desde @euml/core.
import { CONNECTORS, DIAGRAM_NAMES, KIND_NAMES, ORIGIN_NAMES, parseDocument, SYMBOLS, toNotation, type ConnectorDef, type EumlDocument, type SymbolDef } from '@euml/core';

export { KIND_NAMES, ORIGIN_NAMES };

/** `ai:agent` -> `ai-agent`; es la parte final de la URL de cada símbolo. */
export const symbolSlug = (s: Pick<SymbolDef, 'stereotype'>) => s.stereotype.replace(/:/g, '-');
export const symbolHref = (s: Pick<SymbolDef, 'stereotype'>) => `/specification/symbols/${symbolSlug(s)}`;
export const connectorHref = (c: Pick<ConnectorDef, 'type'>) => `/specification/connectors/${c.type}`;

export const diagramNames = (s: SymbolDef) => s.diagrams.map((d) => DIAGRAM_NAMES[d]);

/** Nombre de ejemplo para el nodo: el nombre del símbolo en minúsculas y con guiones. */
const exampleName = (s: SymbolDef) => s.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Un documento con un solo nodo del símbolo, en la presentación pedida. */
export function symbolDoc(s: SymbolDef, presentation: 'icon' | 'decoration' | 'label' | 'none' = 'icon'): EumlDocument {
  const id = exampleName(s) || 'nodo';
  return parseDocument({
    euml: '0.3',
    title: s.name,
    model: { elements: { [id]: { stereotype: s.stereotype, name: id } } },
    views: { main: { name: 'Principal', nodes: { [id]: { x: 0, y: 0, size: 64, presentation } } } },
  });
}

/** Un conector entre dos componentes, con su etiqueta de ejemplo. */
export function connectorDoc(c: ConnectorDef): EumlDocument {
  return parseDocument({
    euml: '0.3',
    title: c.name,
    model: {
      elements: { origen: { stereotype: 'component', name: 'origen' }, destino: { stereotype: 'component', name: 'destino' } },
      connectors: { c: { type: c.type, from: 'origen', to: 'destino', label: c.keyword ? undefined : c.sample.toLowerCase() } },
    },
    views: { main: { name: 'Principal', nodes: { origen: { x: 0, y: 0, size: 48 }, destino: { x: 260, y: 0, size: 48 } } } },
  });
}

export const symbolNotation = (s: SymbolDef) => toNotation(symbolDoc(s));
export const connectorNotation = (c: ConnectorDef) => toNotation(connectorDoc(c));

/** Símbolos del mismo grupo (para "Relacionados"), sin el propio. */
export const relatedSymbols = (s: SymbolDef, n = 6) => SYMBOLS.filter((x) => x.kind === s.kind && x.stereotype !== s.stereotype).slice(0, n);
export const relatedConnectors = (c: ConnectorDef, n = 6) => CONNECTORS.filter((x) => !!x.uml === !!c.uml && x.ai === c.ai && x.type !== c.type).slice(0, n);
