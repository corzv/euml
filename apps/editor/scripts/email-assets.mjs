// Genera las imágenes de los correos en apps/web/public/email (se publican en https://euml.dev/email):
// cada lámina de server/emails/heroes.ts a PNG en 2x (ancha y de teléfono) y el logo. Volver a correrlo al cambiar heroes.ts.
//
//   node scripts/email-assets.mjs                      # usa Chrome instalado (channel "chrome")
//   CHROME_PATH="C:/…/chrome.exe" node scripts/email-assets.mjs
//
// Usa playwright-core (sin descargar navegadores) y carga heroes.ts con Vite, igual que el dev server.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const OUT = fileURLToPath(new URL('../../web/public/email/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
// En Windows con GPU dedicada se usa aceleración por hardware (igual que apps/web/scripts/og.mjs).
const gpu = process.platform === 'win32' ? { args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] } : {};
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, ...gpu } : { channel: 'chrome', ...gpu });
try {
  const { HEROES, HEROES_DARK } = await vite.ssrLoadModule('/server/emails/heroes.ts');
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  // IBM Plex desde Google Fonts, para que el PNG lleve la tipografía del sistema.
  const shot = async (svg, file, transparent = false) => {
    const w = Number(/width="(\d+)"/.exec(svg)[1]), h = Number(/height="(\d+)"/.exec(svg)[1]);
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@600;700&family=IBM+Plex+Sans:wght@400;600&display=block" rel="stylesheet">
      <style>html,body{margin:0;padding:0}svg{display:block}</style></head><body>${svg}</body></html>`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: OUT + file, clip: { x: 0, y: 0, width: w, height: h }, omitBackground: transparent });
  };
  // ONLY=a,b genera solo esas láminas (sin volver a tocar los PNG que ya están publicados).
  const only = process.env.ONLY?.split(',');
  for (const [name, { lg, sm }] of Object.entries(HEROES)) {
    if (only && !only.includes(name)) continue;
    await shot(lg, `${name}.png`);
    await shot(sm, `${name}-sm.png`);
    // Versión oscura (kit.ts la muestra cuando el cliente de correo está en modo oscuro).
    await shot(HEROES_DARK[name].lg, `${name}-dark.png`);
    await shot(HEROES_DARK[name].sm, `${name}-sm-dark.png`);
    console.log('ok', name);
  }
  const logo = (bg, fg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><rect width="48" height="48" rx="12" fill="${bg}"/><g fill="none" stroke="${fg}" stroke-width="2.4" stroke-linejoin="round"><rect x="10" y="10" width="12" height="12" rx="3.4"/><rect x="26" y="10" width="12" height="12" rx="3.4"/><rect x="10" y="26" width="12" height="12" rx="3.4"/></g><circle cx="32" cy="32" r="6.4" fill="${fg}"/></svg>`;
  if (!only) {
    await shot(logo('#262624', '#ffffff'), 'logo.png', true);
    await shot(logo('#ecebe6', '#151514'), 'logo-dark.png', true);
    await shot(logo('#8c8c87', '#f4f4f2'), 'logo-gray.png', true);
  }
  console.log('listo:', OUT);
} finally {
  await browser.close();
  await vite.close();
}
