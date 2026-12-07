// Arma src/i18n/en.ts a partir de los archivos src/i18n/*.pairs.txt (pares español/inglés separados por una línea en
// blanco; las líneas que empiezan con # son comentarios). Uso: node scripts/i18n-dict.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../src/i18n/', import.meta.url);
const dict = {};
const landing = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.pairs.txt')).sort()) {
  const blocks = readFileSync(new URL(f, dir), 'utf8').replace(/\r/g, '').split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    if (!lines.length) continue;
    if (lines.length !== 2) throw new Error(`${f}: par inválido:\n${b}`);
    const [es, en] = lines.map((l) => l.trim());
    if (dict[es] !== undefined && dict[es] !== en) throw new Error(`${f}: clave repetida con otra traducción: ${es}`);
    dict[es] = en;
    if (f.startsWith('landing')) landing[es] = en;
  }
}
const body = `// Generado por scripts/i18n-dict.mjs a partir de src/i18n/*.pairs.txt: edita esos archivos, no este.\nexport const EN: Record<string, string> = ${JSON.stringify(dict, null, 1)};\n` +
  `\n// Lo que dibuja public/landing/landing.js en el navegador: la portada en inglés lo traduce ahí mismo.\nexport const LANDING_EN: Record<string, string> = ${JSON.stringify(landing, null, 1)};\n`;
writeFileSync(new URL('en.ts', dir), body);
console.log(`${Object.keys(dict).length} traducciones`);
