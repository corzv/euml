// Captura la imagen para compartir (1200 x 630) de cada página a public/og/<ruta>.png.
// Usa el servidor del sitio corriendo (pnpm dev o pnpm preview) y playwright-core con Chromium:
//   npm i -g playwright-core && npx playwright-core install chromium
//   NODE_PATH="$(npm root -g)" node scripts/og.mjs [http://localhost:4321]
// Con un segundo argumento solo hace las que empiezan así: node scripts/og.mjs http://localhost:4321 /library
// Vuelve a correrlo al agregar símbolos, conectores, patrones, herramientas o fichas del catálogo.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { console.error('Falta playwright-core. Ver las instrucciones al inicio de scripts/og.mjs.'); process.exit(1); }

const base = (process.argv[2] ?? 'http://localhost:4321').replace(/\/$/, '');
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'og');
const cards = await (await fetch(`${base}/og-cards.json`)).json().then((l) => l.filter((c) => !process.argv[3] || c.page.replace(/^\/og(\/es)?/, '').startsWith(process.argv[3])));
// En Windows con GPU dedicada se usa aceleración por hardware.
const browser = await chromium.launch(process.platform === 'win32' ? { args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const c of cards) {
    await page.goto(base + c.page, { waitUntil: 'load', timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(out, c.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, type: 'png' });
  }
  console.log(`${cards.length} imágenes en public/og`);
} finally {
  await browser.close();
}
