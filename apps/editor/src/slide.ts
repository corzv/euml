// Selectores segmentados con movimiento: en cada grupo, una ficha se desliza en horizontal hasta la opción elegida
// (cuadrícula o lista, Propiedades o Elementos, las pestañas de la biblioteca). La ficha toma el fondo que antes
// llevaba el botón elegido; el botón queda transparente encima de ella.
const GROUPS = '.lib-view, .segc, .lib-tabs';

export function installSlides(root: HTMLElement = document.body) {
  const ro = new ResizeObserver((entries) => entries.forEach((e) => place(e.target as HTMLElement)));
  const known = new WeakSet<HTMLElement>();

  function place(group: HTMLElement) {
    const ind = group.querySelector<HTMLElement>(':scope > .slide-ind');
    const on = group.querySelector<HTMLElement>(':scope > [aria-pressed="true"]');
    if (!ind) return;
    if (!on) { ind.style.opacity = '0'; return; }
    ind.style.opacity = '1';
    ind.style.width = `${on.offsetWidth}px`;
    ind.style.height = `${on.offsetHeight}px`;
    ind.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
  }

  function adopt(group: HTMLElement) {
    if (known.has(group)) { place(group); return; }
    known.add(group);
    const ind = document.createElement('span');
    ind.className = 'slide-ind';
    ind.setAttribute('aria-hidden', 'true');
    group.prepend(ind);
    group.classList.add('slides');
    place(group);
    // La primera vez se coloca sin animar; desde ahí, cada cambio se desliza.
    requestAnimationFrame(() => requestAnimationFrame(() => group.classList.add('slides-on')));
    ro.observe(group);
  }

  const scan = (el: ParentNode) => el.querySelectorAll<HTMLElement>(GROUPS).forEach(adopt);
  scan(root);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') {
        const g = (m.target as HTMLElement).parentElement;
        if (g?.matches(GROUPS)) adopt(g);
      } else {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement) || n.classList.contains('slide-ind')) return;
          if (n.matches(GROUPS)) adopt(n);
          scan(n);
          if (n.parentElement?.matches(GROUPS)) adopt(n.parentElement);
        });
      }
    }
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
}
