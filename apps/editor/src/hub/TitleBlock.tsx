// Datos de una cabecera (proyectos, diagramas, plan…) como marcador: números grandes en la condensada, sin cajas, con
// el rótulo chico en mono al lado y diagonales finas entre uno y otro. Lo usan las cabeceras del hub y la de Configuración.
import type { ReactNode } from 'react';

export function TitleBlock({ items, label }: { items: [string, ReactNode][]; label?: string }) {
  return (
    <dl className="tb-tally" aria-label={label}>
      {items.map(([k, val]) => <div key={k}><dd>{val}</dd><dt>{k}</dt></div>)}
    </dl>
  );
}
