// Panel de super admin (admin.euml.dev). La API es la del editor: en producción vercel.json reenvía /api a
// app.euml.dev (mismo origen, sin CORS); en desarrollo, Vite la reenvía al dev server del editor.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { sentryVitePlugin } from '@sentry/vite-plugin';

// Con SENTRY_AUTH_TOKEN (en Vercel) el build sube los source maps a euml-admin y los borra de dist: no se publican.
const sentryToken = process.env.SENTRY_AUTH_TOKEN;

export default defineConfig({
  // Variables en la raíz del monorepo (.env y .env.local), las mismas del editor.
  envDir: '../..',
  build: { sourcemap: sentryToken ? 'hidden' : false },
  plugins: [
    react(),
    sentryToken ? sentryVitePlugin({
      org: 'euml',
      project: 'euml-admin',
      authToken: sentryToken,
      release: { name: process.env.VERCEL_GIT_COMMIT_SHA },
      sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] },
      telemetry: false,
    }) : null,
  ],
  server: { proxy: { '/api': process.env.ADMIN_API_URL ?? 'http://localhost:5173' } },
});
