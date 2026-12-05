import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@euml/tokens/fonts.css';
import '@euml/tokens/tokens.css';
import './editor.css';
import { App } from './App';
import { Hub } from './hub/Hub';
import { hasPendingSync, migrateLegacy } from './hub/workspace';
import { useSession } from './cloud/session';
import { opensEditor } from './load';
import { installTooltips } from './tooltip';
import { installSlides } from './slide';

installTooltips();
installSlides();

// El menú del navegador no aparece en el editor (el lienzo tiene el suyo); se deja en los campos de texto para copiar y pegar.
addEventListener('contextmenu', (e) => { if (!(e.target as HTMLElement).closest?.('input, textarea')) e.preventDefault(); });

// Lo que el editor guardaba antes (un solo diagrama) pasa a ser un diagrama suelto del hub.
migrateLegacy();

// Si quedan cambios por subir a la nube, el navegador pregunta antes de cerrar la pestaña.
addEventListener('beforeunload', (e) => { if (hasPendingSync()) e.preventDefault(); });

// Primero se sabe si hay sesión (y se abre su espacio de la nube); sin red o sin nube, a los 4 s sigue con lo local.
// Con un diagrama en la URL (?d=, un patrón, la demo o un link compartido) se abre el editor; si no, el hub
// (también con ?invite=, para aceptar una invitación).
const start = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {opensEditor() && !new URLSearchParams(location.search).has('invite') ? <App /> : <Hub />}
  </StrictMode>,
);
void Promise.race([useSession.getState().init(), new Promise((ok) => setTimeout(ok, 4000))]).finally(start);
