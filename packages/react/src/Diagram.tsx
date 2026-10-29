// Componentes de React sobre @euml/svg. El dibujo vive en `paint`; aquí solo se traduce el árbol
// y se reparten los eventos: un solo listener en el <svg> lee los atributos data-* de lo tocado.
import { createElement, useMemo, type PointerEvent, type ReactNode } from 'react';
import { mainView, type ConnectorType, type EumlDocument, type View } from '@euml/core';
import {
  ambientPackets, edgePath, iconSvg, legendItems, legendLabel, legendSample, packets, paint,
  type Child, type LegendItem, type PaintOptions, type Point,
} from '@euml/svg';
import { reactProps, toReact } from './toReact';

type Handler = (id: string, e: PointerEvent<SVGElement>) => void;

export interface DiagramProps extends Omit<PaintOptions, 'overlay' | 'interactive'> {
  doc: EumlDocument;
  onNodePointerDown?: Handler;
  onEdgePointerDown?: Handler;
  onZonePointerDown?: Handler;
  onZoneResizePointerDown?: Handler;
  /** Capas extra por encima del diagrama (conector en borrador, paquetes animados). */
  children?: ReactNode;
}

export function Diagram({ doc, children, onNodePointerDown, onEdgePointerDown, onZonePointerDown, onZoneResizePointerDown, ...opts }: DiagramProps) {
  const interactive = !!(onNodePointerDown || onEdgePointerDown || onZonePointerDown || onZoneResizePointerDown);
  const tree = paint(doc, { ...opts, interactive });

  const onPointerDown = (e: PointerEvent<SVGElement>) => {
    const t = e.target as Element;
    const pick = (attr: string) => t.closest(`[${attr}]`)?.getAttribute(attr) ?? null;
    let id: string | null;
    if ((id = pick('data-resize')) && onZoneResizePointerDown) onZoneResizePointerDown(id, e);
    else if ((id = pick('data-node')) && onNodePointerDown) onNodePointerDown(id, e);
    else if ((id = pick('data-edge')) && onEdgePointerDown) onEdgePointerDown(id, e);
    else if ((id = pick('data-zone')) && onZonePointerDown) onZonePointerDown(id, e);
  };

  return createElement(
    'svg',
    { ...reactProps(tree), onPointerDown: interactive ? onPointerDown : undefined },
    ...(tree.children ?? []).map((c, i) => toReact(c, i)),
    children,
  );
}

/** Un símbolo suelto (listas, tarjetas, botones). */
export const Icon = ({ id, className }: { id: string; className?: string }) =>
  toReact(iconSvg(id, className ? { class: `euml ${className}` } : {}));

/** Trazo de un conector, para usar dentro de un <svg className="euml">. */
export const EdgePath = ({ type, points }: { type: ConnectorType; points: Point[] }) => <>{edgePath(type, points).map((c, i) => toReact(c, i))}</>;

/** Muestra de una fila de la leyenda (48 × 16), dentro de un <svg className="euml">. */
export const LegendSample = ({ item }: { item: LegendItem }) => <>{legendSample(item).map((c, i) => toReact(c, i))}</>;

/** Paquetes de un conector en la fracción `u` de su recorrido, dentro de un <svg className="euml">. */
export const Packets = ({ type, points, u, reverse }: { type: ConnectorType; points: Point[]; u: number; reverse?: boolean }) =>
  <>{packets(type, points, u, reverse).map((c: Child, i) => toReact(c, i))}</>;

/** Todos los conectores con su paquete en ciclo; va como hijo de <Diagram>. */
export const AmbientPackets = ({ doc, view, now, only }: { doc: EumlDocument; view?: View; now: number; only?: readonly string[] | null }) =>
  toReact(ambientPackets(doc, now, { view, only }));

/** Leyenda como lista HTML, para paneles fuera del lienzo (documentación, isla del editor). */
export function Legend({ doc, view, className }: { doc: EumlDocument; view?: View; className?: string }) {
  const v = view ?? mainView(doc);
  const items = useMemo(() => legendItems(doc, v), [doc, v]);
  if (!items.length) return null;
  return (
    <div className={`key euml-key ${className ?? ''}`}>
      <h4>Key</h4>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <svg className="euml key-sample" viewBox="0 0 48 16" aria-hidden="true"><LegendSample item={item} /></svg>
            {legendLabel(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
