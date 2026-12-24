// Sitio público: landing, documentación del perfil y galería de patrones.
// Todo se genera estático; los diagramas salen como SVG en el HTML, sin JS.
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sentry from '@sentry/astro';
import { PATTERN_TOPIC, patternPath } from './src/library/meta.mjs';

export default defineConfig({
  site: 'https://euml.dev',
  output: 'static',
  // Los patrones ahora son parte del catálogo. En producción lo resuelve vercel.json (308); esto es para verlo en local.
  redirects: Object.fromEntries([['/patterns', '/library/ai-patterns'], ...Object.keys(PATTERN_TOPIC).map((id) => [`/patterns/${id}`, patternPath(id)])].flatMap(([a, b]) => [[a, b], [`/es${a}`, `/es${b}`]])),
  // Sentry solo en el navegador (sentry.client.config.ts): el sitio es estático.
  // Con SENTRY_AUTH_TOKEN en el build, sube los source maps al proyecto euml-web.
  integrations: [react(), mdx(), sentry({ org: 'euml', project: 'euml-web', authToken: process.env.SENTRY_AUTH_TOKEN, telemetry: false, enabled: { client: true, server: false } })],
  // Variables en la raíz del monorepo (.env y .env.local), las mismas del editor.
  vite: { envDir: '../..' },
});
