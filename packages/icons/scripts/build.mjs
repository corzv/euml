// Convierte cada svg/<nombre>.svg en datos para src/nodes.generated.ts y un componente por ícono en src/components.generated.ts.
// Los SVG son la fuente: para ajustar un ícono se edita su archivo y se corre `pnpm icons`.
// Clases con significado: "solid" se rellena con filled, "cut" se recorta del relleno, "dot" siempre va lleno.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../svg/', import.meta.url);
const ROOT = ['xmlns', 'width', 'height', 'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'];

/** Lector mínimo de XML: alcanza para estos íconos (elementos y atributos, sin texto). */
function parse(src) {
  const root = { children: [] };
  const stack = [root];
  for (const [, close, tag, rawAttrs, selfClose] of src.matchAll(/<\/(\w+)>|<(\w+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (close) { stack.pop(); continue; }
    const attrs = {};
    for (const [, k, v] of rawAttrs.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[k] = v;
    const node = [tag, attrs];
    stack[stack.length - 1].children.push(node);
    if (!selfClose) { node.children = []; stack.push(node); }
  }
  return root.children;
}

// El relleno de "dot" lo pone el render; en el archivo solo está para que el SVG se vea bien por sí solo.
const clean = (nodes) => nodes.map((n) => {
  const attrs = { ...n[1] };
  if (attrs.class === 'dot') { delete attrs.fill; delete attrs.stroke; }
  return n.children ? [n[0], attrs, clean(n.children)] : [n[0], attrs];
});

const icons = {};
for (const file of readdirSync(dir).filter((f) => f.endsWith('.svg')).sort()) {
  const [svg] = parse(readFileSync(new URL(file, dir), 'utf8'));
  const extra = Object.keys(svg[1]).filter((k) => !ROOT.includes(k));
  if (svg[0] !== 'svg' || svg[1].viewBox !== '0 0 24 24' || extra.length) throw new Error(`${file}: la raíz debe ser <svg viewBox="0 0 24 24"> sin atributos extra`);
  icons[file.slice(0, -4)] = clean(svg.children);
}

const pascal = (name) => name.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
const head = '// Generado por scripts/build.mjs a partir de svg/. No editar a mano.\n';
writeFileSync(new URL('../src/nodes.generated.ts', import.meta.url),
  `${head}import type { IconNode } from './types';\n\nexport const ICON_NODES = ${JSON.stringify(icons)} as const satisfies Record<string, readonly IconNode[]>;\n`);
writeFileSync(new URL('../src/components.generated.ts', import.meta.url),
  `${head}import { named } from './Icon';\n\n${Object.keys(icons).map((n) => `export const ${pascal(n)} = named('${n}');`).join('\n')}\n`);
console.log(`${Object.keys(icons).length} íconos`);
