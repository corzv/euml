// Tema del editor y del gestor: claro u oscuro. Un clic en el botón pasa al otro.
import { themeWipe } from './themeWipe';
import { t } from './i18n';

export type ThemeChoice = 'light' | 'dark';

export const THEMES: [ThemeChoice, string][] = [
  ['light', t('claro')],
  ['dark', t('oscuro')],
];

/** El que sigue al hacer clic. */
export const nextTheme = (t: ThemeChoice): ThemeChoice => THEMES[(THEMES.findIndex(([v]) => v === t) + 1) % THEMES.length]![0];

const KEY = 'euml.editor.theme';

export function readTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(KEY);
    if (t === 'light' || t === 'dark') return t;
  } catch { /* sin almacenamiento */ }
  // Primera vez: claro, aunque el sistema esté en oscuro; después cada quien lo cambia.
  return 'light';
}

// De dónde salió el clic que cambió el tema: el hexágono se abre desde ahí. Sin clic (al cargar), el cambio es directo.
let origin: { x: number; y: number } | null = null;
/** Se llama en el clic del botón de tema, antes de cambiarlo: la animación nace en el centro del botón (también con teclado). */
export const themeFrom = (e: { currentTarget: Element }) => {
  const r = e.currentTarget.getBoundingClientRect();
  origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Cambia el tema; si viene de un clic, con el hexágono desde ese punto (themeWipe.ts). */
function wipe(next: 'light' | 'dark') {
  const root = document.documentElement, from = origin;
  origin = null;
  if (root.dataset.theme === next) return;
  themeWipe(() => { root.dataset.theme = next; }, from);
}

/** Aplica el tema y lo recuerda. Quien tenía "según la hora" guardado pasa a claro (readTheme). */
export function applyTheme(choice: ThemeChoice) {
  try { localStorage.setItem(KEY, choice); } catch { /* sin almacenamiento */ }
  wipe(choice);
}
