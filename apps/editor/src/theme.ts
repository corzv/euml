// Tema del editor: claro, oscuro o según la hora (ideas.docx). Un clic en el botón pasa al siguiente.
export type ThemeChoice = 'light' | 'dark' | 'hour';

export const THEMES: [ThemeChoice, string][] = [
  ['light', 'claro'],
  ['dark', 'oscuro'],
  ['hour', 'según la hora'],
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
  // Primera vez: el del sistema.
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Aplica el tema; con "según la hora" lo revisa cada minuto y devuelve cómo dejar de hacerlo. */
export function applyTheme(choice: ThemeChoice): (() => void) | void {
  try { localStorage.setItem(KEY, choice); } catch { /* sin almacenamiento */ }
  const root = document.documentElement;
  const set = () => {
    if (choice === 'hour') {
      const h = new Date().getHours();
      root.dataset.theme = h >= DAY_START && h < NIGHT_START ? 'light' : 'dark';
    } else root.dataset.theme = choice;
  };
  set();
  if (choice !== 'hour') return;
  const t = setInterval(set, 60_000);
  return () => clearInterval(t);
}
