// Convierte el árbol de @euml/svg en elementos de React. Los nodos con llave propia (nodos, zonas,
// conectores) se guardan por identidad: si `paint` devuelve el mismo objeto, React recibe el mismo
// elemento y se salta ese subárbol sin compararlo.
import { createElement, type ReactNode } from 'react';
import { attrEntries, type Child, type SvgNode } from '@euml/svg';

const cache = new WeakMap<SvgNode, ReactNode>();

const camel = (s: string) => s.trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/** "stroke-dasharray:4 3;cursor:move" → { strokeDasharray: '4 3', cursor: 'move' } */
function styleObject(style: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const decl of style.split(';')) {
    const i = decl.indexOf(':');
    if (i > 0) out[camel(decl.slice(0, i))] = decl.slice(i + 1).trim();
  }
  return out;
}

/** Atributos SVG del nodo como props de React (class y style traducidos). */
export function reactProps(node: SvgNode): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [k, v] of attrEntries(node.attrs)) {
    if (k === 'class') props.className = v;
    else if (k === 'style') props.style = styleObject(String(v));
    else props[k] = v;
  }
  return props;
}

export function toReact(node: Child, index?: number): ReactNode {
  if (typeof node === 'string') return node;
  if (node.key !== undefined) {
    const hit = cache.get(node);
    if (hit) return hit;
  }

  const props = { key: node.key ?? index, ...reactProps(node) };
  const kids = node.children ?? [];
  const el = node.tag === 'style'
    ? createElement('style', props, kids.join(''))
    : createElement(node.tag, props, ...kids.map((c, i) => toReact(c, i)));
  if (node.key !== undefined) cache.set(node, el);
  return el;
}
