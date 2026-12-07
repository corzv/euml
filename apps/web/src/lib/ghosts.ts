// Fantasmas: la última fila de cada rejilla marcada con data-fill se completa con tarjetas punteadas (los huesos de
// una tarjeta real), así el vacío se lee como "aquí cabe otra pieza" y las filas quedan cerradas.
// Cuentan solo las tarjetas visibles, así que también sirven después de filtrar. Los estilos están en global.css.

const BONES: Record<string, string> = {
  card: '<i class="g-ico"></i><i class="g-bar" style="width:52%"></i><i class="g-bar thin" style="width:34%"></i><i class="g-bar thin" style="width:78%"></i><i class="g-rule"></i>',
  plate: '<i class="g-box"></i><i class="g-bar" style="width:44%"></i><i class="g-bar thin" style="width:80%"></i><i class="g-bar thin" style="width:58%"></i>',
  row: '<i class="g-line"></i><span><i class="g-bar" style="width:46%"></i><i class="g-bar thin" style="width:82%"></i></span>',
};

/** Vuelve a calcular los fantasmas de cada rejilla [data-fill] dentro de root. */
export function fillGhosts(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-fill]').forEach((grid) => {
    grid.querySelectorAll(':scope > .ghost').forEach((g) => g.remove());
    const shown = [...grid.children].filter((c) => !(c as HTMLElement).hidden).length;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    const missing = shown && cols > 1 ? (cols - (shown % cols)) % cols : 0;
    for (let k = 0; k < missing; k++) {
      const g = document.createElement('div');
      g.className = `ghost gv-${grid.dataset.fill}`;
      g.setAttribute('aria-hidden', 'true');
      g.innerHTML = BONES[grid.dataset.fill!] ?? '';
      grid.append(g);
    }
  });
}

/** Llena ahora y cada vez que cambia el ancho de la ventana. */
export function watchGhosts() {
  let timer = 0;
  window.addEventListener('resize', () => { clearTimeout(timer); timer = window.setTimeout(() => fillGhosts(), 120); }, { passive: true });
  fillGhosts();
}
