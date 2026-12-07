// Tema del editor: claro, oscuro o según la hora (ideas.docx). Un clic en el botón pasa al siguiente.
import { themeWipe } from './themeWipe';
import { t } from './i18n';

export type ThemeChoice = 'light' | 'dark' | 'hour';

export const THEMES: [ThemeChoice, string][] = [
  ['light', t('claro')],
  ['dark', t('oscuro')],
  ['hour', t('según la hora')],
];

/** El que sigue al hacer clic. */
export const nextTheme = (t: ThemeChoice): ThemeChoice => THEMES[(THEMES.findIndex(([v]) => v === t) + 1) % THEMES.length]![0];

const KEY = 'euml.editor.theme';
const DAY_START = 7;
const NIGHT_START = 19;

export function readTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(KEY);
    if (t === 'light' || t === 'dark' || t === 'hour') return t;
  } catch { /* sin almacenamiento */ }
  // Primera vez: claro, aunque el sistema esté en oscuro; después cada quien lo cambia.
  return 'light';
}

// De dónde salió el clic que cambió el tema: el hexágono se abre desde ahí. Sin clic (al cargar, o la hora), el cambio es directo.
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

/** Aplica el tema; con "según la hora" lo revisa cada minuto y devuelve cómo dejar de hacerlo. */
export function applyTheme(choice: ThemeChoice): (() => void) | void {
  try { localStorage.setItem(KEY, choice); } catch { /* sin almacenamiento */ }
  const set = () => {
    const h = new Date().getHours();
    wipe(choice === 'hour' ? (h >= DAY_START && h < NIGHT_START ? 'light' : 'dark') : choice);
  };
  set();
  if (choice !== 'hour') return;
  const t = setInterval(set, 60_000);
  return () => clearInterval(t);
}
