// Exporta el SVG del diagrama a un PDF vectorial de una página: líneas nítidas a cualquier tamaño y texto que se
// puede seleccionar y buscar. Pesa por las librerías y las fuentes, así que App lo carga solo al exportar.
import { jsPDF } from 'jspdf';
import { svg2pdf } from 'svg2pdf.js';
import sans400 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff?url';
import sans400i from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff?url';
import sans600 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff?url';
import sans600i from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-italic.woff?url';
import cond700 from '@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-700-normal.woff?url';
import mono400 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?url';
import mono500 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff?url';

type Face = { id: string; family: string; style: 'normal' | 'italic'; url: string };
const FACES: Face[] = [
  { id: 'sans-400', family: 'PlexSans', style: 'normal', url: sans400 },
  { id: 'sans-400i', family: 'PlexSans', style: 'italic', url: sans400i },
  { id: 'sans-600', family: 'PlexSansSemi', style: 'normal', url: sans600 },
  { id: 'sans-600i', family: 'PlexSansSemi', style: 'italic', url: sans600i },
  { id: 'cond-700', family: 'PlexCond', style: 'normal', url: cond700 },
  { id: 'mono-400', family: 'PlexMono', style: 'normal', url: mono400 },
  { id: 'mono-500', family: 'PlexMonoMed', style: 'normal', url: mono500 },
];

/** Cada peso es una familia propia: jsPDF solo distingue normal y negrita. */
function faceOf(family: string, weight: number, italic: boolean): Face {
  const first = family.split(',')[0]!.toLowerCase();
  const id = first.includes('mono') ? (weight >= 500 ? 'mono-500' : 'mono-400')
    : first.includes('cond') ? 'cond-700'
      : `sans-${weight >= 550 ? 600 : 400}${italic ? 'i' : ''}`;
  return FACES.find((f) => f.id === id)!;
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const out = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** WOFF es un TTF con cada tabla comprimida; jsPDF pide el TTF. */
export async function woffToTtf(woff: ArrayBuffer): Promise<Uint8Array> {
  const src = new DataView(woff);
  if (src.getUint32(0) !== 0x774f4646) throw new Error('No es un archivo WOFF');
  const count = src.getUint16(12);
  const tables = await Promise.all(Array.from({ length: count }, async (_, i) => {
    const at = 44 + i * 20;
    const [tag, offset, packed, size, sum] = [0, 4, 8, 12, 16].map((d) => src.getUint32(at + d)) as [number, number, number, number, number];
    const raw = new Uint8Array(woff, offset, packed);
    return { tag, size, sum, data: packed < size ? await inflate(raw) : raw };
  }));
  const pad = (n: number) => (n + 3) & ~3;
  const head = 12 + count * 16;
  const out = new Uint8Array(tables.reduce((n, t) => n + pad(t.size), head));
  const dst = new DataView(out.buffer);
  const log = Math.floor(Math.log2(count));
  dst.setUint32(0, src.getUint32(4));
  dst.setUint16(4, count);
  dst.setUint16(6, 2 ** log * 16);
  dst.setUint16(8, log);
  dst.setUint16(10, count * 16 - 2 ** log * 16);
  let at = head;
  tables.forEach((t, i) => {
    [t.tag, t.sum, at, t.size].forEach((v, k) => dst.setUint32(12 + i * 16 + k * 4, v));
    out.set(t.data, at);
    at += pad(t.size);
  });
  return out;
}

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const PROPS = ['stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'fill-rule'];

/** El color con su transparencia aparte: el PDF no entiende rgba(). */
function paintOf(value: string, opacity: string): [string, string] {
  const m = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!m) return [value, opacity];
  const [r, g, b, a = 1] = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number) as [number, number, number, number?];
  return a === 0 ? ['none', '1'] : [`rgb(${r},${g},${b})`, String(a * Number(opacity))];
}

/** Pasa a atributos el estilo ya resuelto por el navegador: svg2pdf no lee variables de CSS. */
function flatten(svg: SVGSVGElement): Set<Face> {
  const used = new Set<Face>();
  const all = [...svg.querySelectorAll<SVGElement>('*')].filter((el) => !el.closest('style, defs, title, desc, metadata'));
  const styles = all.map((el) => {
    const c = getComputedStyle(el);
    return {
      el, hidden: c.display === 'none' || c.visibility === 'hidden',
      props: PROPS.map((p) => [p, c.getPropertyValue(p)] as const),
      fill: paintOf(c.fill, c.fillOpacity), stroke: paintOf(c.stroke, c.strokeOpacity),
      family: c.fontFamily, weight: Number(c.fontWeight), italic: c.fontStyle !== 'normal', size: c.fontSize, anchor: c.textAnchor,
      underline: c.textDecorationLine.includes('underline'), strokeFirst: c.paintOrder.startsWith('stroke'),
    };
  });
  const lines: [SVGElement, SVGLineElement][] = [];
  for (const s of styles) {
    const { el } = s;
    if (s.hidden) continue;
    for (const [p, v] of s.props) if (v) el.setAttribute(p, v.replace(/px/g, ''));
    el.setAttribute('fill', s.fill[0]); el.setAttribute('fill-opacity', s.fill[1]);
    el.setAttribute('stroke', s.stroke[0]); el.setAttribute('stroke-opacity', s.stroke[1]);
    if (el instanceof SVGTextContentElement) {
      const face = faceOf(s.family, s.weight, s.italic);
      used.add(face);
      el.setAttribute('font-family', face.family);
      el.setAttribute('font-weight', 'normal');
      el.setAttribute('font-style', face.style);
      el.setAttribute('font-size', s.size.replace('px', ''));
      el.setAttribute('text-anchor', s.anchor);
      if (s.underline && el.tagName === 'text' && el.textContent) {
        const b = (el as SVGTextElement).getBBox(), y = Number(el.getAttribute('y') ?? 0) + 1.8;
        const line = document.createElementNS(SVG_NS, 'line');
        for (const [k, v] of Object.entries({ x1: b.x, x2: b.x + b.width, y1: y, y2: y, stroke: s.fill[0], 'stroke-width': 0.8, transform: el.getAttribute('transform') ?? '' })) if (v !== '') line.setAttribute(k, String(v));
        lines.push([el, line]);
      }
    }
  }
  for (const [el, line] of lines) el.after(line);
  // El halo de un texto va detrás de sus letras: primero una copia con el trazo y encima el relleno.
  for (const s of styles) {
    if (s.hidden || !s.strokeFirst || s.el.tagName !== 'text' || s.stroke[0] === 'none') continue;
    const halo = s.el.cloneNode(true) as SVGElement;
    halo.setAttribute('fill', 'none');
    s.el.before(halo);
    s.el.setAttribute('stroke', 'none');
  }
  for (const s of styles) { if (s.hidden) s.el.remove(); s.el.removeAttribute('style'); s.el.removeAttribute('class'); }
  svg.querySelectorAll('style').forEach((s) => s.remove());
  return used;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const num = (el: Element, a: string) => Number(el.getAttribute(a) ?? 0);

/** Un texto con caracteres que Plex no trae (flechas, cirílico, chino, emojis) va como imagen, con la fuente del sistema. */
function textImage(el: SVGElement, face: Face, text: string): SVGImageElement {
  const size = num(el, 'font-size'), k = 6;
  const css = face.id.startsWith('mono') ? '"IBM Plex Mono", monospace' : face.id.startsWith('cond') ? '"IBM Plex Sans Condensed", sans-serif' : '"IBM Plex Sans", system-ui, sans-serif';
  const font = `${face.style} ${/\d+/.exec(face.id)![0]} ${size * k}px ${css}`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const w = ctx.measureText(text).width, up = size * 1.2, h = size * 1.6;
  canvas.width = Math.ceil(w) + 2 * k; canvas.height = Math.ceil(h * k);
  ctx.font = font; // cambiar el tamaño del lienzo borra la fuente
  ctx.fillStyle = el.getAttribute('fill')!;
  ctx.fillText(text, k, up * k);
  const anchor = el.getAttribute('text-anchor'), shift = anchor === 'middle' ? w / k / 2 : anchor === 'end' ? w / k : 0;
  const img = document.createElementNS(SVG_NS, 'image');
  const at = { x: num(el, 'x') - shift - 1, y: num(el, 'y') - up, width: canvas.width / k, height: canvas.height / k, href: canvas.toDataURL('image/png') };
  for (const [a, v] of Object.entries(at)) img.setAttribute(a, String(v));
  const tr = el.getAttribute('transform');
  if (tr) img.setAttribute('transform', tr);
  return img;
}

/** Coloca cada texto con las medidas de la fuente que va en el PDF: svg2pdf lo centra midiendo con otra. */
function placeTexts(svg: SVGSVGElement, pdf: jsPDF) {
  for (const el of svg.querySelectorAll<SVGElement>('text')) {
    const text = el.textContent ?? '';
    const face = FACES.find((f) => f.family === el.getAttribute('font-family') && f.style === el.getAttribute('font-style'));
    if (!text.trim() || !face) continue;
    pdf.setFont(face.family, face.style);
    const { metadata } = pdf.getFont() as unknown as { metadata: { characterToGlyph(code: number): number } };
    if ([...text].some((c) => !metadata.characterToGlyph(c.codePointAt(0)!))) {
      if (el.getAttribute('fill') === 'none') el.remove(); // la copia del halo
      else el.replaceWith(textImage(el, face, text));
      continue;
    }
    if (el.firstElementChild) el.textContent = text; // la visibilidad va en un tramo aparte; junto, conserva su espacio
    const w = pdf.getStringUnitWidth(text) * num(el, 'font-size'), anchor = el.getAttribute('text-anchor');
    el.setAttribute('x', String(num(el, 'x') - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0)));
    el.setAttribute('text-anchor', 'start');
  }
}

/** Puntos de PDF por pixel: así una página impresa al 100 % mide lo mismo que en pantalla. */
const PT = 0.75;

export async function svgToPdf(source: string, title: string): Promise<Blob> {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0;pointer-events:none';
  host.innerHTML = source.replace(/^<\?xml[^>]*>\s*/, '');
  document.body.append(host);
  try {
    await document.fonts.ready;
    const svg = host.querySelector('svg')!;
    const { width: w, height: h } = svg.viewBox.baseVal;
    const faces = flatten(svg);
    const pdf = new jsPDF({ unit: 'pt', format: [w * PT, h * PT], orientation: w > h ? 'landscape' : 'portrait', compress: true });
    pdf.setProperties({ title, creator: 'eUML' });
    await Promise.all([...faces].map(async (f) => {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(`Fuente ${f.id}: ${res.status}`);
      pdf.addFileToVFS(`${f.id}.ttf`, base64(await woffToTtf(await res.arrayBuffer())));
      pdf.addFont(`${f.id}.ttf`, f.family, f.style);
    }));
    placeTexts(svg, pdf);
    await svg2pdf(svg, pdf, { x: 0, y: 0, width: w * PT, height: h * PT });
    return pdf.output('blob');
  } finally {
    host.remove();
  }
}
