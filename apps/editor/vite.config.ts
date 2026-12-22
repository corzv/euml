// Editor: SPA estática (app.euml.dev) más la API en /api (una función de Vercel, server/router.ts).
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import type { IncomingMessage } from 'node:http';

/** En desarrollo, /api lo atiende el mismo enrutador que en Vercel, con las variables de los .env de la raíz. */
function devApi(): Plugin {
  const body = (req: IncomingMessage) => new Promise<Buffer>((ok, fail) => {
    const parts: Buffer[] = [];
    req.on('data', (c: Buffer) => parts.push(c)).on('end', () => ok(Buffer.concat(parts))).on('error', fail);
  });
  return {
    name: 'euml-dev-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        // Las rutas públicas del MCP llegan reescritas como en vercel.json.
        if (req.url === '/mcp' || req.url?.startsWith('/mcp?')) req.url = '/api/mcp';
        else if (req.url?.startsWith('/.well-known/oauth-protected-resource')) req.url = '/api/well-known/oauth-protected-resource';
        if (!req.url?.startsWith('/api/')) return next();
        try {
          const { handle } = (await server.ssrLoadModule('/server/router.ts')) as { handle: (r: Request) => Promise<Response> };
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
          const out = await handle(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: hasBody ? new Uint8Array(await body(req)) : undefined }));
          res.statusCode = out.status;
          out.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await out.arrayBuffer()));
        } catch (e) {
          next(e);
        }
      });
    },
  };
}

// Las variables viven en la raíz del monorepo: .env (las de producción) y .env.local (lo que cambia en local).
const ENV_DIR = '../..';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ENV_DIR);
  // Las variables del servidor (sin VITE_) quedan en process.env solo para la API de desarrollo; no llegan al navegador.
  Object.assign(process.env, loadEnv(mode, ENV_DIR, ''));
  // Con SENTRY_AUTH_TOKEN (en Vercel) el build sube los source maps a euml-editor y los borra de dist: no se publican.
  const sentryToken = process.env.SENTRY_AUTH_TOKEN;
  return {
    envDir: ENV_DIR,
    build: { sourcemap: sentryToken ? 'hidden' : false },
    plugins: [
      react(),
      devApi(),
      sentryToken ? sentryVitePlugin({
        org: 'euml',
        project: 'euml-editor',
        authToken: sentryToken,
        release: { name: process.env.VERCEL_GIT_COMMIT_SHA },
        sourcemaps: { filesToDeleteAfterUpload: ['./dist/**/*.map'] },
        telemetry: false,
      }) : null,
    ],
    // En desarrollo los patrones se piden por el mismo origen y Vite los reenvía al dev server de la web;
    // en producción se piden directo a euml.dev, que responde con CORS (apps/web/vercel.json).
    server: {
      proxy: Object.fromEntries(['/patterns', '/library', '/es/library'].map((p) => [p, env.VITE_SITE_URL ?? 'http://localhost:4321'])),
    },
  };
});
