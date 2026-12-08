// Panel de super admin (admin.euml.dev). La API es la del editor: en producción vercel.json reenvía /api a
// app.euml.dev (mismo origen, sin CORS); en desarrollo, Vite la reenvía al dev server del editor.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Variables en la raíz del monorepo (.env y .env.local), las mismas del editor.
  envDir: '../..',
  plugins: [react()],
  server: { proxy: { '/api': process.env.ADMIN_API_URL ?? 'http://localhost:5173' } },
});
