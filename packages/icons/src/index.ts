import { ICON_NODES } from './nodes.generated';
import type { IconElement, IconNode, IconOptions } from './types';

export type { IconElement, IconNode, IconOptions } from './types';
export { ICON_NODES };

export type IconName = keyof typeof ICON_NODES;
export const ICON_NAMES = Object.keys(ICON_NODES) as IconName[];

const convert = (n: IconNode, filled: boolean): IconElement => {
  const { class: role, ...rest } = n[1];
  const attrs: Record<string, string> = { ...rest };
  if (role === 'dot') Object.assign(attrs, { fill: 'currentColor', stroke: 'none' });
  if (role === 'solid' && filled) attrs.fill = 'currentColor';
  return { tag: n[0], attrs, children: (n[2] ?? []).map((c) => convert(c, filled)) };
};

/**
 * Arma el árbol SVG de un ícono. Con `filled`, los detalles marcados como "cut" se recortan del relleno
 * con una máscara; `maskId` debe ser único en la página.
 */
export function iconTree(name: IconName, opts: IconOptions = {}, maskId = 'euml-icon-cut'): IconElement {
  const { size = 24, strokeWidth = 1.75, color = 'currentColor', filled = false } = opts;
  const nodes: readonly IconNode[] = ICON_NODES[name];
  const cuts = filled ? nodes.filter((n) => n[1].class === 'cut') : [];
  const drawn = nodes.filter((n) => !cuts.includes(n)).map((n) => convert(n, filled));
  let children = drawn;
  if (cuts.length) {
    const mask: IconElement = {
      tag: 'mask', attrs: { id: maskId, maskUnits: 'userSpaceOnUse', x: '0', y: '0', width: '24', height: '24' },
      children: [
        { tag: 'rect', attrs: { width: '24', height: '24', fill: '#fff', stroke: 'none' }, children: [] },
        ...cuts.map((n) => ({ ...convert(n, false), attrs: { ...convert(n, false).attrs, stroke: '#000' } })),
      ],
    };
    children = [mask, { tag: 'g', attrs: { mask: `url(#${maskId})` }, children: drawn }];
  }
  return {
    tag: 'svg',
    attrs: {
      xmlns: 'http://www.w3.org/2000/svg', width: String(size), height: String(size), viewBox: '0 0 24 24',
      fill: 'none', stroke: color, 'stroke-width': String(strokeWidth), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    },
    children,
  };
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const stringify = (e: IconElement): string => {
  const attrs = Object.entries(e.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
  return e.children.length ? `<${e.tag}${attrs}>${e.children.map(stringify).join('')}</${e.tag}>` : `<${e.tag}${attrs}/>`;
};

let masks = 0;

/** El ícono como texto SVG, para HTML estático, Astro o cualquier entorno sin React. */
export function iconSvg(name: IconName, opts: IconOptions & { class?: string; label?: string } = {}): string {
  const tree = iconTree(name, opts, `euml-icon-cut-${++masks}`);
  if (opts.class) tree.attrs.class = opts.class;
  if (opts.label) Object.assign(tree.attrs, { role: 'img', 'aria-label': opts.label });
  else tree.attrs['aria-hidden'] = 'true';
  return stringify(tree);
}
