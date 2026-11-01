// Tooltips propios para todo el editor: toman el atributo title de cualquier elemento y lo muestran con los colores
// del botón sólido (oscuro en claro, claro en oscuro) en lugar del cuadro del navegador.
const DELAY = 450;
const GAP = 8;

export function installTooltips(root: HTMLElement = document.body) {
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);

  let target: HTMLElement | null = null;
  let timer = 0;

  // El title se pasa a data-tip para que el navegador no muestre el suyo. Si el elemento no tiene nombre
  // accesible propio (ni aria-label ni texto), el title se conserva como aria-label.
  const adopt = (el: Element) => {
    const t = el.getAttribute('title');
    if (t === null) return;
    el.removeAttribute('title');
    if (!t) { el.removeAttribute('data-tip'); return; }
    el.setAttribute('data-tip', t);
    if (!el.hasAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', t);
    if (el === target) tip.textContent = t;
  };

  const place = () => {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const below = r.bottom + GAP + h <= innerHeight;
    const x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 6));
    tip.style.left = `${x}px`;
    tip.style.top = `${below ? r.bottom + GAP : r.top - GAP - h}px`;
  };

  const hide = () => {
    clearTimeout(timer);
    target = null;
    tip.hidden = true;
  };

  const show = (el: HTMLElement) => {
    const text = el.dataset.tip;
    if (!text) return;
    target = el;
    tip.textContent = text;
    tip.hidden = false;
    place();
  };

  root.addEventListener('pointerover', (e) => {
    const t = e.target as Element;
    t.closest('[title]') && adopt(t.closest('[title]')!);
    const el = t.closest<HTMLElement>('[data-tip]');
    if (el === target) return;
    hide();
    if (!el || e.pointerType === 'touch') return;
    target = el;
    timer = window.setTimeout(() => show(el), DELAY);
  });
  root.addEventListener('pointerout', (e) => {
    if (target && !target.contains(e.relatedTarget as Node)) hide();
  });
  root.addEventListener('focusin', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-tip]');
    if (el && (e.target as HTMLElement).matches(':focus-visible')) show(el);
  });
  root.addEventListener('focusout', hide);
  addEventListener('pointerdown', hide, true);
  addEventListener('keydown', hide, true);
  addEventListener('wheel', hide, { passive: true, capture: true });
  addEventListener('resize', hide);

  // React vuelve a poner title cuando cambia (por ejemplo el tema actual): se adopta al momento.
  root.querySelectorAll('[title]').forEach(adopt);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') adopt(m.target as Element);
      else m.addedNodes.forEach((n) => {
        if (n instanceof Element) { if (n.hasAttribute('title')) adopt(n); n.querySelectorAll('[title]').forEach(adopt); }
      });
    }
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
}
