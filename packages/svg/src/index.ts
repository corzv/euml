// @euml/svg: dibuja diagramas eUML sin depender de ningún framework.
// documento → escena (geometry) → árbol SVG (paint) → texto (stringify) o DOM (toDom).
export { h, hk, frag, stringify, toDom, attrEntries, type SvgNode, type Child, type Attrs } from './tree';
export { paint, edgePath, legendSample, legendLabel, icon, iconSvg, pathD, ICON_IDS, type PaintOptions, type LegendItem } from './paint';
export { packets, ambientPackets } from './motion';
export { exportSvg } from './export';
export {
  bounds, boxLayout, contentBounds, legendItems, nodeBox, routes, textLines, NODE_SIZE,
  type Point, type Route, type Side,
} from './geometry';
export { DIAGRAM_CSS } from './styles';
