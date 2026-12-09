// Sentry de la landing (proyecto euml-web): errores y tracing de lo poco que corre en el navegador. La integración de
// astro.config.mjs mete este archivo en cada página. Sin PUBLIC_SENTRY_DSN_WEB no se inicia.
import * as Sentry from '@sentry/astro';

const dsn = import.meta.env.PUBLIC_SENTRY_DSN_WEB as string | undefined;
// Vercel pasa PUBLIC_VERCEL_ENV (production o preview) y el commit al build; en local queda development.
const environment = (import.meta.env.PUBLIC_VERCEL_ENV as string | undefined) ?? (import.meta.env.PROD ? 'production' : 'development');

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: import.meta.env.PUBLIC_VERCEL_GIT_COMMIT_SHA as string | undefined,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: environment === 'production' ? 0.1 : 1.0,
  });
}
