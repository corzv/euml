// Sentry de la API (proyecto euml-api): errores, tracing y logs de /api y /mcp. Se inicia al cargar el enrutador, en
// la función de Vercel o en el dev server de Vite. Sin SENTRY_DSN_API no se inicia.
import * as Sentry from '@sentry/node';
import { waitUntil } from '@vercel/functions';

const dsn = process.env.SENTRY_DSN_API;
// En Vercel, VERCEL_ENV es production o preview; en local queda development.
const environment = process.env.VERCEL_ENV ?? 'development';

// El dev server de Vite puede volver a cargar este módulo: se inicia una sola vez.
if (dsn && !Sentry.isInitialized()) {
  Sentry.init({
    dsn,
    environment,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    integrations: [Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] })],
    tracesSampleRate: environment === 'production' ? 0.1 : 1.0,
  });
}

/**
 * Atiende una petición dentro de su propio contexto de Sentry: sigue el trace que manda el editor (sentry-trace,
 * baggage) y la mide como una transacción con su método y ruta. Al terminar, deja que Vercel espere el envío.
 */
export function withSentry(req: Request, path: string, run: () => Promise<Response>): Promise<Response> {
  if (!dsn) return run();
  return Sentry.withIsolationScope((scope) => {
    scope.setTag('route', path);
    return Sentry.continueTrace(
      { sentryTrace: req.headers.get('sentry-trace') ?? undefined, baggage: req.headers.get('baggage') ?? undefined },
      () => Sentry.startSpan(
        { name: `${req.method} ${path}`, op: 'http.server', forceTransaction: true, attributes: { 'http.request.method': req.method } },
        async (span) => {
          try {
            const res = await run();
            Sentry.setHttpStatus(span, res.status);
            return res;
          } finally {
            // La función se congela al responder: los eventos se mandan antes.
            try { waitUntil(Sentry.flush(2000)); } catch { /* fuera de Vercel se mandan solos */ }
          }
        },
      ),
    );
  });
}

export { Sentry };
