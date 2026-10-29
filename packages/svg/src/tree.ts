// Árbol SVG como datos: lo que produce `paint` y lo que cada destino convierte
// (texto, DOM o React). No depende de ningún framework.

export type AttrValue = string | number | null | undefined | false;
export type Attrs = Record<string, AttrValue>;

export interface SvgNode {
  tag: string;
  attrs?: Attrs;
  children?: readonly Child[];
  /** Llave estable entre repintados (React la usa para comparar listas); no se escribe en el SVG. */
  key?: string;
}

export type Child = SvgNode | string;
type ChildInput = Child | null | undefined | false | readonly ChildInput[];

const flatten = (input: readonly ChildInput[], out: Child[] = []): Child[] => {
  for (const c of input) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) flatten(c, out);
    else out.push(c as Child);
  }
  return out;
};

/** Crea un nodo; los hijos vacíos se ignoran y los arreglos se aplanan. */
export function h(tag: string, attrs?: Attrs | null, ...children: ChildInput[]): SvgNode {
  const kids = flatten(children);
  return { tag, ...(attrs ? { attrs } : {}), ...(kids.length ? { children: kids } : {}) };
}

/** Igual que `h`, con llave. */
export const hk = (key: string, tag: string, attrs?: Attrs | null, ...children: ChildInput[]): SvgNode => ({
  ...h(tag, attrs, ...children),
  key,
});

/** Agrupa hijos sin agregar un elemento (como un fragmento). */
export const frag = (...children: ChildInput[]): Child[] => flatten(children);

const escText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s: string) => escText(s).replace(/"/g, '&quot;');

export const attrEntries = (attrs?: Attrs) =>
  Object.entries(attrs ?? {}).filter((e): e is [string, string | number] => e[1] !== null && e[1] !== undefined && e[1] !== false);

/** Serializa a texto SVG. El contenido de `<style>` no se escapa. */
export function stringify(node: Child): string {
  if (typeof node === 'string') return escText(node);
  const attrs = attrEntries(node.attrs).map(([k, v]) => ` ${k}="${escAttr(String(v))}"`).join('');
  if (!node.children?.length) return `<${node.tag}${attrs}/>`;
  const inner = node.tag === 'style'
    ? node.children.map((c) => (typeof c === 'string' ? c : stringify(c))).join('')
    : node.children.map(stringify).join('');
  return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Crea los elementos del DOM (para la etiqueta `<euml-diagram>` o JavaScript sin framework). */
export function toDom(node: Child, doc: Document = document): Node {
  if (typeof node === 'string') return doc.createTextNode(node);
  const el = doc.createElementNS(SVG_NS, node.tag);
  for (const [k, v] of attrEntries(node.attrs)) if (k !== 'xmlns') el.setAttribute(k, String(v));
  for (const c of node.children ?? []) el.appendChild(toDom(c, doc));
  return el;
}
