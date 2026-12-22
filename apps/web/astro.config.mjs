// Sitio público: landing, documentación del perfil y galería de patrones.
// Todo se genera estático; los diagramas salen como SVG en el HTML, sin JS.
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sentry from '@sentry/astro';

export default defineConfig({
  site: 'https://euml.dev',
  output: 'static',
  // El hub de patrones ahora es parte del catálogo. En producción lo resuelve vercel.json (301); esto es para verlo en local.
  redirects: { '/patterns': '/library/ai-patterns', '/es/patterns': '/es/library/ai-patterns' },
  // Sentry solo en el navegador (sentry.client.config.ts): el sitio es estático.
  // Con SENTRY_AUTH_TOKEN en el build, sube los source maps al proyecto euml-web.
  integrations: [react(), mdx(), sentry({ org: 'euml', project: 'euml-web', authToken: process.env.SENTRY_AUTH_TOKEN, telemetry: false, enabled: { client: true, server: false } })],
  // Variables en la raíz del monorepo (.env y .env.local), las mismas del editor.
  vite: { envDir: '../..' },
});
