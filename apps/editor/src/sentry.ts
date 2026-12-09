// Sentry del editor (proyecto euml-editor): errores, tracing, logs y Session Replay solo de las sesiones con error.
// Va antes que cualquier otro import de main.tsx para capturar también lo que falle al cargar los módulos.
// Sin VITE_SENTRY_DSN_EDITOR no se inicia (por ejemplo, en un clon sin .env).
import * as Sentry from '@sentry/react';

const dsn = import.meta.env.VITE_SENTRY_DSN_EDITOR as string | undefined;
// Vercel pasa VITE_VERCEL_ENV (production o preview) y el commit al build; en local queda development.
const environment = (import.meta.env.VITE_VERCEL_ENV as string | undefined) ?? (import.meta.env.PROD ? 'production' : 'development');

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: import.meta.env.VITE_VERCEL_GIT_COMMIT_SHA as string | undefined,
    integrations: [
      Sentry.browserTracingIntegration(),
      // Textos, campos y medios van enmascarados por defecto.
      Sentry.replayIntegration(),
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
    ],
    // Las llamadas a /api (mismo origen) llevan el trace, así se ve el viaje del editor a la API.
    tracesSampleRate: environment === 'production' ? 0.1 : 1.0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1.0,
  });
}

export { Sentry };
