// Escenas isométricas del hub, con el kit y el trazo de la landing: la plataforma de un proyecto con una pieza por
// vista (más alta mientras más diagramas tiene; punteada si está vacía) y las escenas de los estados vacíos.
import { useLayoutEffect, useRef } from 'react';
import { KIT } from './iso';

/** Dibujo del kit dentro de un svg; el encuadre se ajusta a lo dibujado. */
export function IsoArt({ svg, label, pad = 12, className }: { svg: string; label: string; pad?: number; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const el = ref.current, g = el?.querySelector('g.scene') as SVGGElement | null;
    if (!el || !g) return;
    const b = g.getBBox();
    el.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`);
  }, [svg, pad]);
  return (
    <span className={`isox ${className ?? ''}`}>
      <svg ref={ref} viewBox="0 0 10 10" role="img" aria-label={label}><g className="scene" dangerouslySetInnerHTML={{ __html: svg }} /></svg>
    </span>
  );
}

/** La plataforma del proyecto: una pieza por vista; la altura dice cuántos diagramas tiene, la vacía queda punteada. */
export function projectScene(views: { short: string; count: number }[], pinned = false) {
  const { Iso, rprism, sk } = KIT;
  const I = Iso(0, 0);
  const cols = views.length > 4 ? 3 : 2, rows = Math.ceil(views.length / cols);
  const T = 30, G = 14, W = cols * T + (cols - 1) * G + 40, D = rows * T + (rows - 1) * G + 40;
  let s = rprism(I, 0, 0, 0, W, D, 8, 14, 'w', 'l', 'm');
  const x0 = -W / 2 + 20, y0 = -D / 2 + 20;
  // Las piezas se dibujan de atrás hacia adelante para que se tapen bien.
  const order = views.map((v, k) => ({ v, k, c: k % cols, r: Math.floor(k / cols) })).sort((a, b) => a.c + a.r - (b.c + b.r));
  for (const { v, c, r } of order) {
    const x = x0 + c * (T + G), y = y0 + r * (T + G);
    if (!v.count) { s += I.faceT(x, y, 8, `<rect class="dash" x="0" y="0" width="${T}" height="${T}" rx="6"/>`); continue; }
    const h = 8 + Math.min(v.count, 6) * 6;
    s += I.shadow(x, y, T, T, 2) + I.box(x, y, 8, T, T, h, 'w', 'l', 'm');
    s += I.faceT(x, y, 8 + h, `<text class="lbl" x="${T / 2}" y="${T / 2}">${v.short}</text>`);
  }
  if (pinned) {
    const [px, py] = I.P(x0 - 10, y0 - 10, 8);
    s += `<path class="t" d="M${px},${py} v-26" style="stroke-width:2.4"/><path class="o d" d="M${px},${py - 26} l16,6 l-16,6 z" style="stroke-width:2"/>`;
  }
  return sk(s);
}

/** Sin proyectos: la plataforma con huecos punteados, una pieza ya puesta y alguien acomodando otra. */
export function emptyProjectsScene() {
  const { Iso, sh, g, person, rprism, tube, sk } = KIT;
  const I = Iso(0, 0), P = I.P;
  const tile = (x: number, y: number, z = 10) => (z === 10 ? I.shadow(x, y, 34, 34, 2) : '') + I.box(x, y, z, 34, 34, 11, 'w', 'l', 'm');
  const slot = (x: number, y: number) => I.faceT(x, y, 10, '<rect class="dash" x="0" y="0" width="34" height="34" rx="6"/>');
  let s = rprism(I, 120, 90, 0, 300, 240, 10, 20, 'w', 'l', 'm');
  [[0, 0], [126, 0], [126, 122], [0, 122], [210, 0]].forEach(([x, y]) => { s += slot(x! + 20, y! + 15); });
  s += tile(20, 15) + I.extT(28, 23, 21, '<rect x="0" y="0" width="18" height="18" rx="5"/>', 4, 'w', 'm');
  s += `<g class="bob">${tile(146, 15, 56)}${I.cyl(163, 32, 67, 8, 8, 'l', 'w')}</g>`;
  const [px, py] = P(296, 150);
  const pencil = (F: number[]) => `<g transform="translate(${F[0]!.toFixed(1)},${F[1]!.toFixed(1)}) rotate(-40)">${tube('M0,0 V-34', 7, 'l')}<path class="o d" d="M-3.5,0 L0,9 L3.5,0Z" style="stroke-width:2"/></g>`;
  s += sh(px, py + 2, 18, 6) + g(px, py, person({ armF: [130, 30], armB: [-10, 10], held: pencil }), 1.15, true);
  return sk(s);
}

/** Una vista o una lista vacía: un hueco punteado y la pieza que está por bajar a él. */
export function emptySlotScene() {
  const { Iso, rprism, sk } = KIT;
  const I = Iso(0, 0);
  let s = rprism(I, 0, 0, 0, 120, 100, 8, 14, 'w', 'l', 'm');
  s += I.faceT(-20, -20, 8, '<rect class="dash" x="0" y="0" width="40" height="40" rx="7"/>');
  s += `<g class="bob">${I.box(-20, -20, 46, 40, 40, 12, 'w', 'l', 'm')}</g>`;
  return sk(s);
}

/** Papelera vacía: el bote sin nada adentro. */
export function trashScene() {
  const { Iso, sk } = KIT;
  const I = Iso(0, 0);
  return sk(I.shadow(0, 0, 62, 44, 4) + I.box(0, 0, 0, 62, 44, 32, 'm', 'l', 'd') + I.recT(0, 0, 32, 4, 4, 54, 36, 6, 'x', 'd'));
}

/** Diagrama sin piezas: la hoja con su marco punteado, dos huecos unidos por una línea punteada y la primera clase por bajar. */
export function emptyDiagramScene() {
  const { Iso, rprism, sk } = KIT;
  const I = Iso(0, 0);
  let s = rprism(I, 0, 0, 0, 170, 120, 6, 10, 'w', 'l', 'm');
  s += I.faceT(-72, -48, 6, '<rect class="dash" x="0" y="0" width="144" height="96" rx="8"/>');
  s += I.faceT(-56, -30, 6, '<rect class="dash" x="0" y="0" width="34" height="34" rx="6"/><rect class="dash" x="78" y="26" width="34" height="34" rx="6"/><path class="dash" d="M34,17 H61 V43 H78" fill="none"/>');
  s += I.shadow(-56, -30, 34, 34, 6) + `<g class="bob">${I.box(-56, -30, 34, 34, 34, 12, 'w', 'l', 'm')}${I.faceT(-56, -30, 46, '<path class="t" d="M4,12 H30 M4,22 H30"/>')}</g>`;
  return sk(s);
}
