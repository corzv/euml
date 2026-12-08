// Piezas de los correos de eUML (el diseño aprobado en la vista previa): tablas y estilos en línea para que se vean igual
// en Gmail, Outlook y Apple Mail. Las láminas son PNG en euml.dev/email (scripts/email-assets.mjs las genera desde
// heroes.ts); cada una tiene su versión de teléfono, que la media query cambia por la ancha, y su versión oscura.
// Modo oscuro: los estilos van en línea con los colores claros y DARK_CSS los cambia por sus pares oscuros con
// selectores de atributo (Apple Mail, Outlook de Mac e iOS). Gmail no lee esa media query: invierte el correo a su modo.
// Lo usan las plantillas de la plataforma (platform.ts, enviadas con Resend) y las de Supabase Auth (auth.ts).

export const C = { paper: '#f4f4f2', sheet: '#ffffff', ink: '#262624', ink2: '#5e5e5a', ink3: '#8c8c87', f1: '#efefec', f2: '#dcdcd8', line: '#d4d4cf', plate: '#f7f7f5' };
/** Pares oscuros (los tokens de tema oscuro del sitio; ink3 un poco más claro para la letra chica). */
const D = { paper: '#151514', sheet: '#1d1d1c', ink: '#ecebe6', ink2: '#a8a7a1', ink3: '#8a8983', f1: '#2a2a28', f2: '#2e2e2c', line: '#393936', plate: '#191918', note: '#191918' };
const NOTE_BG = '#fafaf9';

// Cada color claro escrito en línea, con su reemplazo oscuro. El texto blanco siempre va sobre tinta (botón, puntos,
// iniciales): en oscuro la tinta se aclara y ese texto se oscurece.
const DARK_CSS = [
  [`background:${C.paper}`, `background:${D.paper}`], ['background:#fff', `background:${D.sheet}`], [`background:${C.ink}`, `background:${D.ink}`],
  [`background:${C.plate}`, `background:${D.plate}`], [`background:${NOTE_BG}`, `background:${D.note}`],
  [`color:${C.ink}`, `color:${D.ink}`], [`color:${C.ink2}`, `color:${D.ink2}`], [`color:${C.ink3}`, `color:${D.ink3}`], ['color:#fff', `color:${D.paper}`],
  [`solid ${C.ink}`, `border-color:${D.ink}`], [`solid ${C.line}`, `border-color:${D.line}`], [`solid ${C.f1}`, `border-color:${D.f1}`],
  [`solid ${C.ink3}`, `border-color:${D.ink3}`], [`dashed ${C.ink3}`, `border-color:${D.ink3}`], [`0 ${C.f2}`, `box-shadow:3px 3px 0 ${D.f2}`],
].map(([light, dark]) => `[style*="${light}"]{${dark}!important}`).join('');
const SANS = "'IBM Plex Sans',Arial,Helvetica,sans-serif";
const COND = "'IBM Plex Sans Condensed','Arial Narrow',Arial,sans-serif";
const MONO = "'IBM Plex Mono',Consolas,'Courier New',monospace";

/** Donde viven las imágenes de los correos (apps/web/public/email). */
export const ASSETS = 'https://euml.dev/email';
/** Sube al cambiar las láminas (heroes.ts): los clientes de correo guardan las imágenes por URL. */
const HERO_V = 'es1';

/** Escapa texto del usuario antes de meterlo en el HTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const p = (s: string, extra = '') => `<p style="margin:0 0 16px;font:400 15px/1.65 ${SANS};color:${C.ink2};${extra}">${s}</p>`;
export const small = (s: string) => p(s, `font-size:13px;color:${C.ink3}`);
export const b = (s: string) => `<b style="color:${C.ink};font-weight:600">${s}</b>`;
export const kicker = (s: string) => `<div style="margin:0 0 8px;font:500 10.5px ${MONO};letter-spacing:1.2px;text-transform:uppercase;color:${C.ink3}">${s}</div>`;
export const h1 = (s: string) => `<h1 style="margin:0 0 12px;font:700 30px/1.08 ${COND};letter-spacing:-.3px;color:${C.ink}">${s}</h1>`;

export const btn = (label: string, href: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" class="full" style="margin:6px 0 20px"><tr><td align="center" style="border-radius:6px;background:${C.ink};border:1.5px solid ${C.ink};box-shadow:3px 3px 0 ${C.f2}">
    <a href="${href}" style="display:block;padding:13px 24px;font:600 14.5px ${SANS};color:#ffffff;text-decoration:none;border-radius:6px">${label}&nbsp;&nbsp;&rarr;</a></td></tr></table>`;

export const fallback = (url: string, lang: 'en' | 'es' = 'en') =>
  `<p style="margin:0 0 4px;font:400 12.5px ${SANS};color:${C.ink3}">${lang === 'es' ? '¿El botón no funciona? Pega este enlace en tu navegador:' : 'Button not working? Paste this link into your browser:'}</p>
   <p style="margin:0 0 6px;font:400 11.5px/1.55 ${MONO};color:${C.ink2};word-break:break-all">${url}</p>`;

/** Separador con rótulo al centro. */
export const divider = (label: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 16px"><tr>
  <td style="border-bottom:1px solid ${C.f1}" width="45%">&nbsp;</td><td align="center" style="padding:0 10px;font:500 10px ${MONO};letter-spacing:1.2px;text-transform:uppercase;color:${C.ink3};white-space:nowrap">${label}</td><td style="border-bottom:1px solid ${C.f1}" width="45%">&nbsp;</td></tr></table>`;

/** Código de un solo uso en una casilla grande (el largo lo decide Supabase). */
export const code = (value: string, hint: string) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 10px"><tr>
  <td style="padding:12px 22px;border:1.5px solid ${C.ink};border-radius:8px;background:${C.sheet};box-shadow:3px 3px 0 ${C.f2};font:600 28px ${MONO};letter-spacing:8px;color:${C.ink};text-align:center">${value}</td></tr></table>
  <p style="margin:0 0 22px;text-align:center;font:400 12px ${SANS};color:${C.ink3}">${hint}</p>`;

/** Filas de detalle (como .srow de Configuración). */
export const rows = (items: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 20px;border-top:1px solid ${C.f1}">${items.map(([k, v]) =>
    `<tr><td style="padding:11px 12px 11px 0;border-bottom:1px solid ${C.f1};font:400 13px ${SANS};color:${C.ink3};white-space:nowrap" valign="top">${k}</td><td align="right" style="padding:11px 0;border-bottom:1px solid ${C.f1};font:600 13.5px ${SANS};color:${C.ink}">${v}</td></tr>`).join('')}</table>`;

/** Marcador de cifras (TitleBlock del gestor). */
export const tally = (items: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px;border-top:1.5px solid ${C.ink};border-bottom:1px solid ${C.f1}"><tr>${items.map(([v, k], i) =>
  `<td valign="top" style="padding:14px ${i < items.length - 1 ? 10 : 0}px 12px ${i ? 12 : 0}px;${i ? `border-left:1px solid ${C.f1};` : ''}">
    <div style="font:700 28px/1 ${COND};color:${C.ink};white-space:nowrap">${v}</div>
    <div style="margin-top:6px;font:500 9.5px ${MONO};letter-spacing:1px;text-transform:uppercase;color:${C.ink3}">${k}</div></td>`).join('')}</tr></table>`;

/** Aviso punteado (los fantasmas del sitio). */
export const callout = (title: string, text: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 20px"><tr><td style="padding:14px 16px;border:1.5px dashed ${C.ink3};border-radius:6px">
    <div style="margin-bottom:5px;font:500 10px ${MONO};letter-spacing:1.2px;text-transform:uppercase;color:${C.ink2}">${title}</div>
    <div style="font:400 13.5px/1.6 ${SANS};color:${C.ink2}">${text}</div></td></tr></table>`;

/** Línea de tiempo vertical: hecho, fallido o pendiente. */
export const timeline = (steps: ['done' | 'fail' | 'todo', string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 20px">${steps.map(([state, title, sub], i) => {
  const dot = state === 'done' ? `background:${C.ink};border:2px solid ${C.ink};color:#fff` : state === 'fail' ? `background:#fff;border:2px solid ${C.ink};color:${C.ink}` : `background:#fff;border:2px dashed ${C.ink3};color:${C.ink3}`;
  const glyph = state === 'done' ? '&#10003;' : state === 'fail' ? '&#10005;' : '';
  const next = steps[i + 1];
  return `<tr><td valign="top" width="26" style="padding:0">
      <div style="width:14px;height:14px;border-radius:50%;${dot};text-align:center;font:700 9px/14px ${SANS}">${glyph}</div>
      ${next ? `<div style="width:0;height:34px;margin-left:8px;border-left:1.5px ${state === 'todo' || next[0] === 'todo' ? 'dashed' : 'solid'} ${C.ink3}"></div>` : ''}</td>
    <td valign="top" style="padding:0 0 0 8px"><div style="font:600 14px/1.3 ${SANS};color:${state === 'todo' ? C.ink2 : C.ink}">${title}</div><div style="font:400 12px/1.5 ${MONO};color:${C.ink3}">${sub}</div></td></tr>`;
}).join('')}</table>`;

/** Lista con marcas (lo que incluye un plan). */
export const checks = (items: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:2px 0 22px">${items.map(([title, sub]) =>
  `<tr><td valign="top" width="28" style="padding:3px 0 12px"><div style="width:20px;height:20px;border-radius:5px;background:${C.ink};text-align:center;font:700 11px/20px ${SANS};color:#fff">&#10003;</div></td>
   <td valign="top" style="padding:0 0 12px 6px"><div style="font:600 14px/1.4 ${SANS};color:${C.ink}">${title}</div><div style="font:400 13px/1.5 ${SANS};color:${C.ink3}">${sub}</div></td></tr>`).join('')}</table>`;

/** Persona: iniciales en círculo de tinta, nombre y detalle. */
export const person = (name: string, sub: string) => {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr>
    <td width="40"><div style="width:36px;height:36px;border-radius:50%;background:${C.ink};text-align:center;font:600 12px/36px ${MONO};color:#fff">${esc(ini)}</div></td>
    <td style="padding-left:10px"><div style="font:600 14px ${SANS};color:${C.ink}">${esc(name)}</div><div style="font:400 12.5px ${SANS};color:${C.ink3}">${sub}</div></td></tr></table>`;
};

/** El logo de tinta; en oscuro, su versión clara (logo-dark.png). El gris sirve en los dos temas. */
const LOGO = (size: number, gray = false) => {
  const img = (file: string, cls: string, hidden = false) =>
    `<img class="${cls}" src="${ASSETS}/${file}.png?v=${HERO_V}" width="${size}" height="${size}" alt="eUML" style="display:${hidden ? 'none' : 'block'};border:0">`;
  return gray ? img('logo-gray', 'logo') : img('logo', 'lt') + img('logo-dark', 'dk', true);
};

/** Lámina de la cabecera en cuatro versiones (ancha y de teléfono, clara y oscura); las media queries muestran una. */
const hero = (name: string, alt: string) => {
  const hidden = 'display:none;max-height:0;overflow:hidden;mso-hide:all';
  const img = (file: string, w: number, max = '') => `<img src="${ASSETS}/${file}.png?v=${HERO_V}" width="${w}" alt="${esc(alt)}" style="display:block;width:100%;${max}height:auto;border:0">`;
  return `<div class="hero-lg lt">${img(name, 560, 'max-width:560px;')}</div>` +
    `<div class="hero-sm lt" style="${hidden}">${img(`${name}-sm`, 360)}</div>` +
    `<div class="hero-lg dk" style="${hidden}">${img(`${name}-dark`, 560, 'max-width:560px;')}</div>` +
    `<div class="hero-sm dk" style="${hidden}">${img(`${name}-sm-dark`, 360)}</div>`;
};
const SHOW = 'display:block!important;max-height:none!important;overflow:visible!important';

export interface Layout {
  /** Texto que se ve junto al asunto en la bandeja. */
  preheader: string;
  /** Sello arriba a la derecha (ACCOUNT, SECURITY, BILLING…). */
  stamp: string;
  /** Referencia corta bajo el sello (fecha, número de factura). */
  ref?: string;
  /** Nombre de la lámina en heroes.ts y su texto alternativo. */
  hero: [string, string];
  body: string;
  note?: string;
  /** Destinatario y por qué le llega, para el pie. */
  to: string;
  reason: string;
  /** Mostrar el enlace a los ajustes de correo (avisos que no son de cuenta ni de cobro). */
  prefs?: boolean;
  /** Idioma del correo (el de la persona que lo recibe); inglés por defecto. */
  lang?: 'en' | 'es';
}

/** El correo completo: preencabezado oculto, marca, tarjeta con lámina, cuerpo y nota, y pie. */
export function layout(o: Layout) {
  const link = (href: string, label: string) => `<a href="${href}" style="color:${C.ink2}">${label}</a>`;
  const es = o.lang === 'es';
  const site = es ? 'https://euml.dev/es' : 'https://euml.dev';
  return `<!doctype html><html lang="${es ? 'es' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@600;700&family=IBM+Plex+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>body{margin:0;padding:0;-webkit-text-size-adjust:100%}a{color:${C.ink}}
@media (max-width:600px){.out{padding:16px 10px 28px!important}.pad{padding:24px 20px 6px!important}.note{padding:12px 20px!important}.full{width:100%!important}h1{font-size:26px!important}.hide-sm{display:none!important}.hero-lg{display:none!important}.hero-sm.lt{${SHOW}}}
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){${DARK_CSS}a{color:${D.ink}}.hero-lg.lt,.hero-sm.lt,img.lt{display:none!important}.hero-lg.dk,img.dk{${SHOW}}}
@media (prefers-color-scheme:dark) and (max-width:600px){.hero-lg.dk{display:none!important}.hero-sm.dk{${SHOW}}}</style></head>
<body style="margin:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${o.preheader}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}"><tr><td align="center" class="out" style="padding:36px 16px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
  <tr><td style="padding:0 2px 14px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td><table role="presentation" cellpadding="0" cellspacing="0"><tr><td>${LOGO(28)}</td><td style="padding-left:9px;font:700 19px ${COND};color:${C.ink}"><span style="color:${C.ink3};font-weight:600">e</span>UML</td></tr></table></td>
      <td align="right" style="font:400 10.5px/1.5 ${MONO};color:${C.ink3}"><span style="display:inline-block;border:1px dashed ${C.ink3};border-radius:3px;padding:2px 8px;font-weight:500;letter-spacing:1px;text-transform:uppercase;color:${C.ink2}">${o.stamp}</span>${o.ref ? `<br><span class="hide-sm">${o.ref}</span>` : ''}</td>
    </tr></table></td></tr>
  <tr><td style="background:${C.sheet};border:1px solid ${C.line};border-radius:10px;overflow:hidden">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td style="border-bottom:1px solid ${C.line};border-radius:10px 10px 0 0;overflow:hidden;line-height:0;background:${C.plate}">${hero(...o.hero)}</td></tr>
      <tr><td class="pad" style="padding:30px 34px 8px">${o.body}</td></tr>
      ${o.note ? `<tr><td class="note" style="padding:13px 34px;border-top:1px solid ${C.f1};background:${NOTE_BG};border-radius:0 0 10px 10px;font:400 12px/1.6 ${SANS};color:${C.ink3}">${o.note}</td></tr>` : ''}
    </table></td></tr>
  <tr><td style="padding:26px 4px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td valign="top" width="30">${LOGO(22, true)}</td>
      <td style="padding-left:10px;font:400 11.5px/1.7 ${MONO};color:${C.ink3}">
        <span style="color:${C.ink2}">eUML</span>, ${es ? 'notación visual para sistemas por capas e IA' : 'visual notation for layered systems and AI'}<br>
        ${link(site, 'euml.dev')}&nbsp;&nbsp;&nbsp;${link(`${site}/privacy`, es ? 'Privacidad' : 'Privacy')}&nbsp;&nbsp;&nbsp;${link(`${site}/terms`, es ? 'Términos' : 'Terms')}&nbsp;&nbsp;&nbsp;${link('mailto:support@euml.dev', es ? 'Ayuda' : 'Help')}${o.prefs ? `&nbsp;&nbsp;&nbsp;${link('https://app.euml.dev/?s=settings', es ? 'Ajustes de correo' : 'Email settings')}` : ''}<br>
        ${es ? `Te llegó a ${o.to} porque ${o.reason}.` : `Sent to ${o.to} because ${o.reason}.`}</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
}

/** Versión en texto plano: quita etiquetas y deja los enlaces visibles. */
export function plain(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, '').replace(/<head[\s\S]*?<\/head>/g, '')
    .replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, href: string, label: string) => `${label.replace(/<[^>]+>/g, '').replace(/&nbsp;|&rarr;/g, ' ').trim()} (${href})`)
    .replace(/<br\s*\/?>|<\/(p|div|h1|tr)>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&rarr;/g, '->').replace(/&#10003;/g, '').replace(/&#10005;/g, 'x').replace(/&amp;/g, '&').replace(/&#[0-9]+;/g, '')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
}
