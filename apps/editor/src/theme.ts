// Tema del editor: sigue al sistema, se fija en claro u oscuro, o cambia según la hora (ideas.docx).
export type ThemeChoice = 'system' | 'light' | 'dark' | 'hour';

export const THEMES: [ThemeChoice, string][] = [
  ['system', 'del sistema'],
  ['light', 'claro'],
  ['dark', 'oscuro'],
  ['hour', 'según la hora'],
];

const KEY = 'euml.editor.theme';
const DAY_START = 7;
const NIGHT_START = 19;

export function readTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' || t === 'hour' ? t : 'system';
  } catch {
    return 'system';
  }
}

/** Aplica el tema; con "según la hora" lo revisa cada minuto y devuelve cómo dejar de hacerlo. */
export function applyTheme(choice: ThemeChoice): (() => void) | void {
  try { localStorage.setItem(KEY, choice); } catch { /* sin almacenamiento */ }
  const root = document.documentElement;
  const set = () => {
    if (choice === 'system') delete root.dataset.theme;
    else if (choice === 'hour') {
      const h = new Date().getHours();
      root.dataset.theme = h >= DAY_START && h < NIGHT_START ? 'light' : 'dark';
    } else root.dataset.theme = choice;
  };
  set();
  if (choice !== 'hour') return;
  const t = setInterval(set, 60_000);
  return () => clearInterval(t);
}
