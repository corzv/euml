// Idioma del catálogo mientras se arma. El contenido está escrito en español; la versión en inglés sale del diccionario de
// ./en (clave: el texto en español). Los globos se vuelven a cortar en renglones con el ancho real de las letras, así cada
// idioma tiene su propio globo y no un texto encogido dentro del otro.
import { translateHtml, keyOf } from '../i18n/html';

let lang = 'es', words = {}, codes = {};
/** Lo que no tiene traducción, por tipo (lo lista scripts/library-missing.mjs). */
export const missing = { text: new Set(), balloon: new Map(), code: new Map() };
const done = new Set();
export function setLang(l, dict = {}, code = {}) { lang = l; words = dict; codes = code; }
/** Traduce con las palabras propias de una ficha por encima de las generales. */
export function within(own, fn) { if (lang === 'es' || !own) return fn(); const all = words; words = Object.create(all); for (const [k, v] of Object.entries(own)) { words[k] = v; words[`<b>${k}</b>`] = `<b>${v}</b>`; } try { return fn(); } finally { words = all; } }
export const isEn = () => lang === 'en';
/** Texto de la interfaz, escrito aquí mismo en los dos idiomas. */
export const L = (es, en) => (lang === 'en' ? en : es);

const letters = (s) => /[A-Za-zÁÉÍÓÚáéíóúñÑ]{2}/.test(s);
/** Rangos sin palabras ("1 a 3 s", "401 o 403"): no llegan al diccionario, así que su enlace se cambia aquí. */
const nums = (s) => (letters(s) ? s : s.replace(/(\d\S*) ([ayo]) (?=\d)/g, (_, n, c) => `${n} ${{ a: 'to', y: 'and', o: 'or' }[c]} `));
/** Un texto suelto. */
export function t(es) {
  if (lang === 'es' || typeof es !== 'string') return es;
  const k = keyOf(es);
  if (words[k] !== undefined) { done.add(words[k]); return words[k]; }
  if (!letters(k)) return nums(es);
  if (!done.has(k)) missing.text.add(k);
  return es;
}
/** Un trozo de HTML o SVG: traduce cada tramo de texto y los atributos que se leen. */
export function th(html) {
  if (lang === 'es' || typeof html !== 'string') return html;
  if (!letters(html)) return nums(html);
  if (!html.includes('<')) return t(html);
  const m = new Set(), o = translateHtml(`<div>${html}</div>`, words, m).slice(5, -6); // el contenedor cubre los textos sueltos del primer nivel
  for (const k of m) if (!done.has(k)) missing.text.add(k);
  // Las preguntas guardan su respuesta y su explicación en atributos: también se leen, y la respuesta se compara con el botón.
  return o.replace(/>([^<>]*\d[^<>]*)</g, (_, x) => `>${nums(x)}<`).replace(/ data-(qz|si)="([^"]*)"/g, (_, a, v) => ` data-${a}="${t(v.replace(/&lt;/g, '<').replace(/&gt;/g, '>')).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`);
}
/** Todas las cadenas de un objeto, en copia. */
export const deep = (v) => (typeof v === 'string' ? th(v) : Array.isArray(v) ? v.map(deep) : v && v.constructor === Object ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
/** Código completo por su id. Cada versión tiene los mismos renglones, porque las notas apuntan a renglones. */
export function tcode(id, es) {
  if (lang === 'es') return es;
  if (codes[id] === undefined) { missing.code.set(id, es); return es; }
  if (codes[id].split('\n').length !== es.split('\n').length) throw new Error(`El código ${id} no tiene los mismos renglones en inglés`);
  return codes[id];
}
/** Renglones de un globo o una cartela. "|" en la traducción marca un corte a mano; sin él se busca el corte más parejo. */
export function lines(es, width) {
  if (lang === 'es') return es;
  const k = es.join(' '), v = words[k];
  if (v === undefined) { if (letters(k)) missing.balloon.set(k, es.length); return es; }
  let best = v.split('|');
  if (best.length === 1 && es.length > 1) {
    const ws = v.split(' '), goal = Math.max(...es.map(width));
    const cut = (n) => { let r = null; const go = (i, l, acc) => { if (l === 1) { const c = [...acc, ws.slice(i).join(' ')], m = Math.max(...c.map(width)); if (!r || m < r[0]) r = [m, c]; return; } for (let j = i + 1; j <= ws.length - l + 1; j++) go(j, l - 1, [...acc, ws.slice(i, j).join(' ')]); }; if (ws.length >= n) go(0, n, []); return r; };
    const same = cut(es.length) ?? [width(v), [v]], more = same[0] > goal * 1.15 ? cut(es.length + 1) : null;
    best = (more ?? same)[1];
  }
  best.forEach((x) => done.add(x));
  return best;
}
