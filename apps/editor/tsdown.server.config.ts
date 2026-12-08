// La API (/api, /mcp) empaquetada en un solo archivo para la función de Vercel: el servidor usa @euml/core y @euml/svg,
// que exportan su código TypeScript (con imports sin extensión que Node como ESM no resuelve). Aquí entran dentro del
// paquete; las dependencias de npm del editor quedan fuera y Vercel las instala como siempre. El dev server de Vite no
// usa este archivo: carga server/router.ts directo.
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: { router: 'server/router.ts' },
  outDir: 'api/_server',
  format: 'esm',
  platform: 'node',
  target: 'node22',
  fixedExtension: false,
  dts: false,
  clean: true,
  deps: { alwaysBundle: [/^@euml\//], onlyBundle: false },
});
