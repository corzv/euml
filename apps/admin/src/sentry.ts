// Sentry del panel (proyecto euml-admin): errores, tracing y logs. Va antes que cualquier otro import de main.tsx.
// Sin VITE_SENTRY_DSN_ADMIN no se inicia.
import * as Sentry from '@sentry/react';

const dsn = import.meta.env.VITE_SENTRY_DSN_ADMIN as string | undefined;
// Vercel pasa VITE_VERCEL_ENV (production o preview) y el commit al build; en local queda development.
const environment = (import.meta.env.VITE_VERCEL_ENV as string | undefined) ?? (import.meta.env.PROD ? 'production' : 'development');

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA as string | undefined,
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
    ],
    // El panel lo usa poca gente: se guarda todo el tracing también en producción.
    tracesSampleRate: 1.0,
  });
}

export { Sentry };
