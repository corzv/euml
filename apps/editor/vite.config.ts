// Editor: SPA estática, sin servidor. Se despliega aparte de la web (app.euml.dev).
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.');
  return {
    plugins: [react()],
    // En desarrollo los patrones se piden por el mismo origen y Vite los reenvía al dev server de la web;
    // en producción se piden directo a euml.dev, que responde con CORS (apps/web/vercel.json).
    server: {
      proxy: { '/patrones': env.VITE_SITE_URL ?? 'http://localhost:4321' },
    },
  };
});
