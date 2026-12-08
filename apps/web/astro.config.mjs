// Sitio público: landing, documentación del perfil y galería de patrones.
// Todo se genera estático; los diagramas salen como SVG en el HTML, sin JS.
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://euml.dev',
  output: 'static',
  integrations: [react(), mdx()],
  // Variables en la raíz del monorepo (.env y .env.local), las mismas del editor.
  vite: { envDir: '../..' },
});
