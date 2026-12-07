// Cambio de tema: desde el botón se abre un hexágono con el tema nuevo que gira un poco al crecer, con un borde fino de
// tinta y asas cuadradas en los vértices, como las de una pieza elegida en el editor. El hexágono es un clip-path sobre
// la captura nueva de la transición de vista; el borde es un SVG con su propio nombre de transición, encima de las dos
// capturas (estilos en editor.css / global.css: .theme-wipe). No tapa nada ni recibe clics.
// El mismo archivo está en apps/web/src/lib/themeWipe.ts y apps/editor/src/themeWipe.ts: si cambias uno, cambia el otro.

const SIDES = 6;
const DURATION = 700; // ms
const TURN = Math.PI / SIDES; // gira medio lado mientras crece
const NS = 'http://www.w3.org/2000/svg';
type VT = { ready: Promise<void>; finished: Promise<void> };

/** Cambia el tema con el hexágono si se puede (y si no hay movimiento reducido); si no, de golpe. */
export function themeWipe(apply: () => void, from: { x: number; y: number } | null) {
  const root = document.documentElement;
  const start = (document as Document & { startViewTransition?: (cb: () => void) => VT }).startViewTransition;
  if (!from || !start || matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
  const { x, y } = from, w = innerWidth, h = innerHeight;
  // Radio del círculo circunscrito para que los lados (el inscrito) alcancen la esquina más lejana.
  const R = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([a, b]) => Math.hypot(a! - x, b! - y))) / Math.cos(Math.PI / SIDES) + 4;
  const verts = (r: number, rot: number) => Array.from({ length: SIDES }, (_, k) => {
    const q = -Math.PI / 2 + rot + (k * 2 * Math.PI) / SIDES; // un vértice arriba
    return [x + r * Math.cos(q), y + r * Math.sin(q)] as [number, number];
  });
  // Cuadros de la animación: radio y giro avanzan juntos; la curva de tiempo la pone la animación misma.
  const N = 40;
  const frames: Keyframe[] = Array.from({ length: N + 1 }, (_, k) => ({
    clipPath: `polygon(${verts((R * k) / N, (TURN * k) / N).map(([a, b]) => `${a.toFixed(1)}px ${b.toFixed(1)}px`).join(',')})`,
  }));

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'theme-poly');
  svg.setAttribute('aria-hidden', 'true');
  const edge = document.createElementNS(NS, 'polygon');
  edge.setAttribute('fill', 'none');
  edge.setAttribute('stroke-width', '1.25');
  svg.appendChild(edge);
  const handles = Array.from({ length: SIDES }, () => {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('width', '7'); r.setAttribute('height', '7'); r.setAttribute('stroke-width', '1.25');
    svg.appendChild(r);
    return r;
  });
  const draw = (p: number) => {
    // El borde va 5 px por dentro, sobre el tema nuevo, para que se lea.
    const v = verts(Math.max(0, R * p - 5 / Math.cos(Math.PI / SIDES)), TURN * p);
    edge.setAttribute('points', v.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' '));
    v.forEach(([a, b], k) => { handles[k]!.setAttribute('x', (a - 3.5).toFixed(1)); handles[k]!.setAttribute('y', (b - 3.5).toFixed(1)); });
    // Se desvanece antes del final: en el último tramo ya no hay borde que pueda asomarse al cerrar la transición.
    svg.style.opacity = String(p < 0.6 ? 1 : Math.max(0, (0.88 - p) / 0.28));
  };

  root.classList.add('theme-wipe');
  const vt = start.call(document, () => {
    apply();
    // El borde toma la tinta y el fondo del tema nuevo.
    const cs = getComputedStyle(document.body);
    svg.style.setProperty('--tw-ink', cs.color);
    svg.style.setProperty('--tw-bg', cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(root).backgroundColor : cs.backgroundColor);
    draw(0);
    document.body.appendChild(svg);
  });
  vt.ready.then(() => {
    const anim = root.animate(frames, { duration: DURATION, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)', fill: 'both' });
    // El borde sigue el avance de la animación (con su curva): van juntos aunque el navegador pierda un cuadro.
    const tick = () => { if (!svg.isConnected) return; draw(Number(anim.effect?.getComputedTiming().progress ?? 1)); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    // El borde se quita en cuanto termina el hexágono, todavía dentro de la transición: si se quitara después, la página
    // real lo pintaría un instante al cerrar la transición.
    anim.finished.then(() => svg.remove()).catch(() => svg.remove());
  }).catch(() => {});
  vt.finished.finally(() => { svg.remove(); root.classList.remove('theme-wipe'); });
}
