// Resume lo que quedó en español en las páginas en inglés. Uso:
//   I18N_REPORT=1 pnpm build && node scripts/i18n-missing.mjs [--json salida.json]
// Cada clave es un tramo tal como lo busca el diccionario (src/i18n/en.ts).
import { readFileSync, writeFileSync, rmSync } from 'node:fs';

const SPANISH = /[áéíóúñ¿¡]|\b(de|la|el|los|las|del|que|en|con|para|por|un|una|se|tu|tus|su|sus|sin|al|no|ya|es|está|más|y|o|lo|le|te|aquí|este|esta|cada|todo|todos|hay|sí|cómo|qué|dónde)\b/i;
const rows = readFileSync('i18n-missing.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const count = new Map();
for (const r of rows) for (const k of r.keys) if (SPANISH.test(k.replace(/<[^>]*>/g, ' '))) count.set(k, (count.get(k) ?? []).concat(r.path));
const list = [...count.entries()].sort((a, b) => b[1].length - a[1].length);
const out = process.argv.indexOf('--json');
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify(list.map(([k, p]) => ({ k, n: p.length, p: p[0] })), null, 1));
else for (const [k, p] of list) console.log(`${p.length}\t${p[0]}\t${k}`);
console.error(`${list.length} tramos en español en ${rows.length} páginas`);
rmSync('i18n-missing.jsonl');
