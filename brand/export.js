// Exporta el logo en uso (ficha 159 de showcase/logo-iso.html: el nodo que piensa) como archivos autónomos.
// El dibujo se mide en un navegador (getBBox), así que necesita playwright-core y Chromium:
//   npm i -g playwright-core && npx playwright-core install chromium
//   NODE_PATH="$(npm root -g)" node brand/export.js
// Escribe brand/ (íconos, lockups y avatar de npm), el favicon y el ícono de la barra del sitio, y el favicon del editor.
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
let chromium;
try { ({ chromium } = require('playwright-core')); } catch { console.error('Falta playwright-core. Ver las instrucciones al inicio de brand/export.js.'); process.exit(1); }

const root = path.resolve(__dirname, '..');
const out = (rel, data) => { fs.writeFileSync(path.join(root, rel), data); console.log(rel, data.length); };
const font = `<style>@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Condensed:wght@600;700&amp;display=swap');</style>`;
// Lockup: ícono y nombre. Como en el pie del sitio, la "e" va en gris y "UML" en tinta.
// La palabra usa la fuente por @import; para impresión conviene convertirla a trazos.
const lockup = (icon, ink, gray) => {
  const inner = icon.replace(/ width="[\d.]+" height="[\d.]+"/, '').replace('<svg ', '<svg x="0" y="0" width="64" height="64" ').replace(/<title>[\s\S]*?<\/title>/, '').replace(/ role="img" aria-label="[^"]*"/, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 214 64" width="856" height="256" role="img" aria-label="eUML"><title>eUML</title>${font}${inner}` +
    `<text x="72" y="52" style="font:700 52px 'IBM Plex Sans Condensed','Arial Narrow',sans-serif;letter-spacing:-1px"><tspan style="fill:${gray};font-weight:600">e</tspan><tspan style="fill:${ink}">UML</tspan></text></svg>\n`;
};
const big = (svg) => svg.replace(/ width="[\d.]+" height="[\d.]+"/, ' width="256" height="256"');

(async () => {
  // En Windows con GPU dedicada se usa aceleración por hardware.
  const browser = await chromium.launch(process.platform === 'win32' ? { args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] } : {});
  try {
    const p = await browser.newPage();
    await p.goto(pathToFileURL(path.join(root, 'showcase/logo-iso.html')).href, { waitUntil: 'load' });
    await p.waitForTimeout(500);
    const exp = (px, o) => p.evaluate(([px, o]) => window.exportLogo(px, o), [px, o]);
    const icon = await exp(64, { anim: false, mode: 'favicon' });
    out('brand/euml-icono.svg', big(icon) + '\n');
    out('brand/euml-icono-animado.svg', big(await exp(64, { anim: true, mode: 'favicon' })) + '\n');
    out('brand/euml-logo.svg', lockup(await exp(64, { anim: false, mode: 'light' }), '#262624', '#8c8c87'));
    out('brand/euml-logo-oscuro.svg', lockup(await exp(64, { anim: false, mode: 'dark' }), '#ecebe6', '#8c8c87'));
    // Favicons: el mismo ícono fijo con las líneas 1.6 veces más gruesas y colores de oscuro más suaves: a 16 px se lee junto al título sin brillar.
    const fav = big(await exp(32, { anim: false, mode: 'favicon', strokeMul: 1.6 })) + '\n';
    out('apps/web/public/favicon.svg', fav);
    out('apps/editor/public/favicon.svg', fav);
    // Barra del sitio: animada y siguiendo el tema elegido en la página.
    out('apps/web/src/components/logo-bot.svg', '<!-- Logo en uso: ficha 159 de showcase/logo-iso.html, versión de barra (30 px). Se regenera con brand/export.js. -->\n' + await exp(30, { anim: true, mode: 'site' }) + '\n');
    // Avatar de npm (y GitHub): PNG de 512 px, ícono claro sobre blanco con margen.
    const light = await exp(400, { anim: false, mode: 'light' });
    await p.setContent(`<body style="margin:0;width:512px;height:512px;display:grid;place-items:center;background:#ffffff">${light}</body>`);
    await p.setViewportSize({ width: 512, height: 512 });
    await p.screenshot({ path: path.join(root, 'brand/euml-avatar.png'), omitBackground: false });
    console.log('brand/euml-avatar.png');
  } finally { await browser.close(); }
})();
