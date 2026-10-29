// Exportación limpia a un archivo SVG: sin cuadrícula ni selección, con su leyenda y los estilos
// adentro, en tema claro, para que se vea igual fuera de la página (como la exportación de StarUML).
import type { EumlDocument } from '@euml/core';
import { paint, type PaintOptions } from './paint';
import { stringify } from './tree';

export function exportSvg(doc: EumlDocument, opts: Pick<PaintOptions, 'view' | 'theme' | 'legend'> = {}): string {
  const svg = paint(doc, { legend: true, theme: 'light', ...opts, embedStyles: true });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + stringify(svg);
}
