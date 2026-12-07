// Mapa del sitio para buscadores: /sitemap.xml. Las páginas fijas van aquí y las de patrones salen de @euml/patterns,
// así que cada página nueva generada por datos (símbolos, conectores, herramientas) se agrega en un solo lugar.
// El editor (app.euml.dev) no entra: vive en otro dominio y no se indexa.
import type { APIRoute } from 'astro';
import { PATTERNS } from '@euml/patterns';
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { connectorHref, symbolHref } from '../lib/spec';
import { TOOLS, toolHref } from '../lib/tools';

const STATIC = ['/', '/specification', '/specification/symbols', '/specification/connectors', '/patterns', '/tools', '/pricing', '/privacy', '/terms'];

export const GET: APIRoute = ({ site }) => {
  const base = (site?.href ?? 'https://euml.dev/').replace(/\/$/, '');
  const urls = [...STATIC, ...PATTERNS.map((p) => `/patterns/${p.id}`), ...SYMBOLS.map(symbolHref), ...CONNECTORS.map(connectorHref), ...TOOLS.map(toolHref)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
};
