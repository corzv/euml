// Diagramas y símbolos de eUML dentro del panel, dibujados con el mismo motor del editor.
import { useMemo } from 'react';
import { mainView, parseDocument, symbolOf } from '@euml/core';
import { Diagram, Icon as Glyph } from '@euml/react';
import { Icon } from './icons';

export function Preview({ doc }: { doc: unknown }) {
  const parsed = useMemo(() => { try { const d = parseDocument(doc); return Object.keys(mainView(d).nodes ?? {}).length ? d : null; } catch { return null; } }, [doc]);
  return parsed ? <Diagram doc={parsed} legend={false} /> : <span className="i"><Icon name="diagram" /></span>;
}
/** Un símbolo suelto, como en la biblioteca del editor. */
export const Symbol = ({ of }: { of: string }) => <span className="symb"><Glyph id={symbolOf(of)?.icon ?? 'component'} /></span>;
