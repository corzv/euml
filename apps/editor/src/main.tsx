// Sentry va primero, para capturar también lo que falle al cargar; después el idioma, que fija el de la app y el del
// catálogo antes de que cualquier módulo calcule textos.
import { Sentry } from './sentry';
import './i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@euml/tokens/fonts.css';
import '@euml/tokens/tokens.css';
import './editor.css';
import { App } from './App';
import { Hub } from './hub/Hub';
import { hasPendingSync, migrateLegacy } from './hub/workspace';
import { useSession } from './cloud/session';
import { guestTouched, isGuest, leaving, opensEditor } from './load';
import { cloudEnabled } from './cloud/client';
import { SignInGate } from './cloud/CloudUI';
import { isConsentPage, OAuthConsent } from './cloud/OAuthConsent';
import { t } from './i18n';
import { installTooltips } from './tooltip';
import { installSlides } from './slide';
import { sharedPending } from './share';
import { startTracking } from './track';

installTooltips();
installSlides();

// El menú del navegador no aparece en el editor (el lienzo tiene el suyo); se deja en los campos de texto para copiar y pegar.
addEventListener('contextmenu', (e) => { if (!(e.target as HTMLElement).closest?.('input, textarea')) e.preventDefault(); });

// Lo que el editor guardaba antes (un solo diagrama) pasa a ser un diagrama suelto del hub.
migrateLegacy();

// Si quedan cambios por subir a la nube (también los de un link de editar), o se dibujó sin cuenta, el navegador pregunta antes de cerrar la pestaña.
addEventListener('beforeunload', (e) => { if (hasPendingSync() || sharedPending() || (isGuest() && guestTouched() && !leaving())) e.preventDefault(); });

/**
 * Sin cuenta, el gestor de proyectos pide entrar (y cerrar sesión regresa aquí); el editor sí se abre para probarlo.
 * Con cuenta: con un diagrama en la URL (?d=, un patrón, la demo o un link compartido) se abre el editor; si no, el
 * gestor (también con ?invite=, para aceptar una invitación).
 */
function Root() {
  const user = useSession((s) => s.user);
  const q = new URLSearchParams(location.search);
  // Aprobar el acceso de Claude u otro cliente MCP (OAuth): primero entrar, después la página de aprobar.
  if (cloudEnabled && isConsentPage()) return user ? <OAuthConsent /> : <SignInGate note={t('Entra con tu cuenta de eUML para conectarla con Claude.')} />;
  if (cloudEnabled && !user) return q.has('s') || q.has('p') ? <SignInGate /> : q.has('invite') ? <Hub /> : <App />;
  return opensEditor() && !q.has('invite') ? <App /> : <Hub />;
}

// Primero se sabe si hay sesión (y se abre su espacio de la nube); sin red o sin nube, a los 4 s sigue con lo local.
// Los errores de React (los que rompen la app y los que atrapa un límite de errores) van a Sentry.
const start = () => createRoot(document.getElementById('root')!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(<StrictMode><Root /></StrictMode>);
// La analítica (track.ts) arranca después, para no contar como "entrar" la sesión que ya estaba abierta.
void Promise.race([useSession.getState().init(), new Promise((ok) => setTimeout(ok, 4000))]).finally(() => { start(); startTracking(); });
