// Scripts de página que sobreviven al cambio de idioma sin recargar: el router de Astro cambia el <body> pero no vuelve a
// correr los módulos, así que cada script se registra aquí y corre en cada astro:page-load (también en la primera carga).
// Las escuchas de la ventana y del documento usan `signal`: se quitan antes de cambiar de página, para no duplicarse.
type Listen = (type: string, fn: (e: any) => void, opts?: AddEventListenerOptions) => void;
export interface Page {
  signal: AbortSignal;
  /** addEventListener de la ventana, atado a esta página. */
  on: Listen;
  /** addEventListener del documento, atado a esta página. */
  onDoc: Listen;
  /** El idioma de la página. */
  es: boolean;
}

export function onPage(run: (page: Page) => void) {
  let ctl: AbortController | null = null;
  document.addEventListener('astro:page-load', () => {
    ctl?.abort();
    const c = (ctl = new AbortController());
    const signal = c.signal;
    run({
      signal,
      on: (type, fn, opts) => window.addEventListener(type, fn, { ...opts, signal }),
      onDoc: (type, fn, opts) => document.addEventListener(type, fn, { ...opts, signal }),
      es: document.documentElement.lang === 'es',
    });
  });
  document.addEventListener('astro:before-swap', () => ctl?.abort());
}
