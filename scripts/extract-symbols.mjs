// Copia el sprite de símbolos del kit (showcase/index.html) a packages/svg como árboles SVG.
// El kit sigue siendo la referencia visual; correr `pnpm symbols` cuando cambie un ícono.
// Se guardan como datos (no como HTML) para que ningún destino tenga que insertar markup crudo.
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync(new URL('../showcase/index.html', import.meta.url), 'utf8');
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Lector mínimo de XML: alcanza para los íconos del kit (elementos, atributos y texto). */
function parse(src) {
  const root = { children: [] };
  const stack = [root];
  const re = /<\/(\w+)>|<(\w+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;
  for (const m of src.matchAll(re)) {
    const [, close, tag, rawAttrs, selfClose, text] = m;
    const parent = stack[stack.length - 1];
    if (close) { stack.pop(); continue; }
    if (text !== undefined) {
      if (text.trim()) parent.children.push(decode(text));
      continue;
    }
    const attrs = {};
    for (const [, k, v] of rawAttrs.matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[k] = /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : decode(v);
    const node = { tag, attrs };
    parent.children.push(node);
    if (!selfClose) { node.children = []; stack.push(node); }
  }
  return root.children;
}

const icons = {};
for (const m of html.matchAll(/<symbol id="i-([\w-]+)" viewBox="0 0 64 64">([\s\S]*?)<\/symbol>/g)) icons[m[1]] = parse(m[2]);

const out = `// Generado por scripts/extract-symbols.mjs desde showcase/index.html. No editar a mano.
import type { SvgNode } from './tree';

export const ICONS: Record<string, readonly SvgNode[]> = ${JSON.stringify(icons)};
`;
writeFileSync(new URL('../packages/svg/src/icons.generated.ts', import.meta.url), out);
console.log(`${Object.keys(icons).length} símbolos exportados`);
