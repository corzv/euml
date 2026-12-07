// Traduce al inglés el HTML ya renderizado de una página (las plantillas están escritas en español). Recorre el documento
// con ultrahtml y, sin volver a serializarlo, cambia por su traducción cada tramo de texto "en línea" (texto con <b>,
// <a>, <code>… adentro) y los atributos que se leen (title, aria-label, alt, placeholder y las meta de SEO). La clave es
// el tramo con los espacios normalizados y sin los atributos data-astro-cid-* (que cambian con cada build).
// También lista lo que quedó sin traducir, para scripts/i18n-missing.mjs.
import { parse, ELEMENT_NODE, TEXT_NODE, type Node } from 'ultrahtml';
import { EN } from './en';
import { RULES } from './rules';

const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr', 'tspan']);
// Las islas de React se traducen solas (src/islands/tr.ts): si el middleware tocara su HTML, la hidratación no coincidiría.
// Los <template> sí se traducen: la portada clona sus diagramas al dibujarse.
const SKIP = new Set(['script', 'style', 'pre', 'textarea', 'noscript', 'astro-island']);
const ATTRS = ['title', 'aria-label', 'alt', 'placeholder'];
const META = /^(description|og:title|og:description|og:image:alt|twitter:title|twitter:description)$/;
const CID = /\s?data-astro-cid-[a-z0-9]+(="")?/g;

/** Clave de un tramo: sin atributos de alcance de Astro y con los espacios juntos. */
export const keyOf = (html: string) => html.replace(CID, '').replace(/\s+/g, ' ').trim();
const hasWords = (s: string) => /[A-Za-zÁÉÍÓÚáéíóúñÑ]{2}/.test(s.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, ''));

type Edit = { start: number; end: number; text: string };

/** Lo traducido conserva el alcance de estilos: cada etiqueta recibe el data-astro-cid que traían las del original. */
function withCid(original: string, translated: string) {
  const cid = original.match(/data-astro-cid-[a-z0-9]+/)?.[0];
  if (!cid) return translated;
  return translated.replace(/<([a-z][a-z0-9]*)(\s[^>]*)?>/gi, (m, tag: string, rest = '') => (rest.includes('data-astro-cid-') ? m : `<${tag} ${cid}${rest}>`));
}

/** Busca un texto en el diccionario y, si no está, en las reglas de textos con plantilla. */
export function lookup(key: string, dict: Record<string, string> = EN): string | undefined {
  if (dict[key] !== undefined) return dict[key];
  for (const [re, fn] of RULES) {
    const m = key.match(re);
    if (m) return fn(m, (s) => lookup(s, dict));
  }
  return undefined;
}

/** Un texto suelto en inglés (Markdown, llms.txt): su traducción, o el mismo si no la hay. */
export const tx = (es: string) => lookup(keyOf(es)) ?? es;

export function translateHtml(html: string, dict: Record<string, string> = EN, missing?: Set<string>): string {
  const edits: Edit[] = [];
  const look = (key: string) => lookup(key, dict);
  const tr = (start: number, end: number) => {
    const raw = html.slice(start, end);
    if (!hasWords(raw)) return true;
    const key = keyOf(raw);
    const hit = look(key);
    if (hit === undefined) return false;
    const lead = raw.match(/^\s*/)![0], trail = raw.match(/\s*$/)![0];
    edits.push({ start, end, text: lead + withCid(raw, hit) + trail });
    return true;
  };
  const attrs = (n: Node) => {
    const open = html.slice(n.loc[0].start, n.loc[0].end);
    const names = [...ATTRS];
    if (n.name === 'meta' && META.test(String(n.attributes.name ?? n.attributes.property ?? ''))) names.push('content');
    for (const a of names) {
      // El valor se lee del original: el que da el parser puede venir cortado (ver `scan` abajo).
      const m = new RegExp(`(\\s${a}=")([^"]*)(")`).exec(open);
      const v = m?.[2];
      if (!m || !v || !hasWords(v)) continue;
      const hit = look(keyOf(v));
      if (hit === undefined) { missing?.add(keyOf(v)); continue; }
      edits.push({ start: n.loc[0].start + m.index + m[1]!.length, end: n.loc[0].start + m.index + m[1]!.length + m[2]!.length, text: hit.replace(/"/g, '&quot;') });
    }
  };
  // Inicio y fin en el código fuente de cada hijo (los textos no traen posición: se toman de sus vecinos).
  const spans = (parent: Node, innerStart: number, innerEnd: number) => {
    const kids = parent.children ?? [];
    return kids.map((k: Node, i: number) => {
      if (k.type === ELEMENT_NODE) return { k, start: k.loc[0].start, end: (k.loc[1] ?? k.loc[0]).end };
      const prev = kids[i - 1], next = kids[i + 1];
      const start = prev ? (prev.type === ELEMENT_NODE ? (prev.loc[1] ?? prev.loc[0]).end : -1) : innerStart;
      const end = next ? (next.type === ELEMENT_NODE ? next.loc[0].start : -1) : innerEnd;
      return { k, start, end };
    });
  };
  const visit = (n: Node) => {
    if (n.type !== ELEMENT_NODE) return;
    if (SKIP.has(n.name)) return;
    attrs(n);
    if (!n.loc[1]) return; // vacía o autocerrada
    const innerStart = n.loc[0].end, innerEnd = n.loc[1].start;
    const parts = spans(n, innerStart, innerEnd);
    // Tramos: hijos seguidos que son texto o etiquetas en línea, entre bloques.
    let run: typeof parts = [];
    const flush = () => {
      if (!run.length) return;
      const start = run[0]!.start, end = run[run.length - 1]!.end;
      if (start < 0 || end < 0 || !tr(start, end)) {
        if (start >= 0 && end >= 0 && hasWords(html.slice(start, end))) missing?.add(keyOf(html.slice(start, end)));
        // Sin traducción del tramo entero: se intenta dentro de cada etiqueta en línea.
        for (const p of run) if (p.k.type === ELEMENT_NODE) visit(p.k);
      } else {
        // El tramo se tradujo entero; sus atributos (title de un <a>, por ejemplo) también.
        for (const p of run) if (p.k.type === ELEMENT_NODE) attrs(p.k);
      }
      run = [];
    };
    for (const p of parts) {
      const inline = p.k.type === TEXT_NODE || (p.k.type === ELEMENT_NODE && INLINE.has(p.k.name) && !(p.k.children ?? []).some((c: Node) => c.type === ELEMENT_NODE && !INLINE.has(c.name)));
      if (inline) run.push(p);
      else { flush(); visit(p.k); }
    }
    flush();
  };
  // El parser corta un atributo que trae < o > (una descripción con el operador --> de un conector): para recorrer el
  // documento se tapan con un carácter del mismo largo, así las posiciones siguen sirviendo para el original.
  const scan = html.replace(/="[^"]*"/g, (v) => v.replace(/[<>]/g, '\u0001'));
  for (const c of parse(scan).children) visit(c);
  if (!edits.length) return html;
  edits.sort((a, b) => a.start - b.start);
  let out = '', at = 0;
  for (const e of edits) {
    if (e.start < at) continue; // se encima con otro cambio: gana el primero
    out += html.slice(at, e.start) + e.text;
    at = e.end;
  }
  return out + html.slice(at);
}

const ASSET = /^\/(_astro|landing|og|email|fonts|favicon|patterns\/index\.json)|\.(json|md|txt|xml|png|svg|jpe?g|webp|ico|pdf|css|js|woff2?)(\?|#|$)/;
/** En las páginas en español, los enlaces internos llevan /es (los archivos y endpoints no). Los que declaran su idioma
 *  con hreflang (el selector y las alternativas del <head>) ya apuntan a donde deben. */
export function prefixLinks(html: string) {
  return html.replace(/(\shref=")(\/[^"]*)"([^>]*)/g, (m, pre: string, path: string, rest: string, at: number) => {
    const open = html.slice(html.lastIndexOf('<', at), at);
    if (/\shreflang=/.test(rest) || /\shreflang=/.test(open)) return m;
    if (path.startsWith('//') || path === '/es' || path.startsWith('/es/') || path.startsWith('/es?') || ASSET.test(path)) return m;
    return `${pre}${path === '/' ? '/es' : `/es${path}`}"${rest}`;
  });
}
