import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@euml/tokens/fonts.css';
import '@euml/tokens/tokens.css';
import './editor.css';
import { App } from './App';
import { Hub } from './hub/Hub';
import { migrateLegacy } from './hub/workspace';
import { opensEditor } from './load';
import { installTooltips } from './tooltip';
import { installSlides } from './slide';

installTooltips();
installSlides();

// El menú del navegador no aparece en el editor (el lienzo tiene el suyo); se deja en los campos de texto para copiar y pegar.
addEventListener('contextmenu', (e) => { if (!(e.target as HTMLElement).closest?.('input, textarea')) e.preventDefault(); });

// Lo que el editor guardaba antes (un solo diagrama) pasa a ser un diagrama suelto del hub.
migrateLegacy();

// Con un diagrama en la URL (?d=, un patrón, la demo o un link compartido) se abre el editor; si no, el hub.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {opensEditor() ? <App /> : <Hub />}
  </StrictMode>,
);
