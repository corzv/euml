// Mapa del sitio para buscadores: /sitemap.xml. Las páginas fijas van aquí y las de patrones salen de @euml/patterns y las del catálogo de src/library/meta.mjs,
// así que cada página nueva generada por datos (símbolos, conectores, herramientas) se agrega en un solo lugar.
// El editor (app.euml.dev) no entra: vive en otro dominio y no se indexa.
import type { APIRoute } from 'astro';
import { PATTERNS } from '@euml/patterns';
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { connectorHref, symbolHref } from '../lib/spec';
import { TOOLS, toolHref } from '../lib/tools';
import { LIBRARY_PATHS, UPDATED } from '../library/meta.mjs';
import { LANGS, pathIn } from '../i18n';

const STATIC = ['/', '/specification', '/specification/symbols', '/specification/connectors', '/tools', '/pricing', '/privacy', '/terms'];

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? 'https://euml.dev/').replace(/\/$/, '');
  const urls = [...STATIC, ...LIBRARY_PATHS, ...PATTERNS.map((p) => `/patterns/${p.id}`), ...SYMBOLS.map(symbolHref), ...CONNECTORS.map(connectorHref), ...TOOLS.map(toolHref)];
  // Cada página en sus dos idiomas (inglés en la raíz, español en /es), y cada una anuncia a la otra con hreflang.
  const alt = (u: string) =>
    `<xhtml:link rel="alternate" hreflang="en" href="${base}${pathIn('en', u)}"/>` +
    `<xhtml:link rel="alternate" hreflang="es" href="${base}${pathIn('es', u)}"/>` +
    `<xhtml:link rel="alternate" hreflang="x-default" href="${base}${pathIn('en', u)}"/>`;
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.flatMap((u) => LANGS.map((l) => `  <url><loc>${base}${pathIn(l, u)}</loc>${u.startsWith('/library') ? `<lastmod>${UPDATED}</lastmod>` : ''}${alt(u)}</url>`)).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
