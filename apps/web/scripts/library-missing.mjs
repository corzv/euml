// Lista lo que le falta a la versión en inglés del catálogo (src/library/en). Uso: pnpm exec tsx scripts/library-missing.mjs [salida]
// Con una carpeta de salida deja tres archivos: text.txt y balloon.txt (un renglón por texto) y code.txt (bloques "=== id").
import { mkdirSync, writeFileSync } from 'node:fs';
import { library } from '../src/library/engine.mjs';
import { missing } from '../src/library/i18n.mjs';

library('en');
const text = [...missing.text], balloon = [...missing.balloon.keys()], code = [...missing.code];
console.log(`Falta traducir: ${text.length} textos (${text.join('').length} letras), ${balloon.length} globos, ${code.length} códigos (${code.map((c) => c[1]).join('').length} letras)`);
const out = process.argv[2];
if (out) { mkdirSync(out, { recursive: true }); writeFileSync(`${out}/text.txt`, text.join('\n')); writeFileSync(`${out}/balloon.txt`, balloon.join('\n')); writeFileSync(`${out}/code.txt`, code.map(([id, c]) => `=== ${id}\n${c}`).join('\n')); }
else for (const x of [...text, ...balloon, ...code.map((c) => c[0])]) console.log(x);
process.exitCode = text.length + balloon.length + code.length ? 1 : 0;
