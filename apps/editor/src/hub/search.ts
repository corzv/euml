// Búsqueda del hub: sin acentos ni mayúsculas, por palabras en cualquier orden (cada una puede caer en un campo distinto),
// por inicio de palabra, con letras en orden ("flujtrab") y con un error de dedo ("postgress", "agnete").
// Cada campo pesa distinto (el título más que una pieza) y el resultado se ordena por puntaje.

const MARKS = /\p{M}/gu;

/** Texto comparable: sin acentos, en minúsculas, con cualquier signo como espacio y las palabras unidas separadas. */
export const norm = (s: string) => s
  .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2') // calcularPrecio cuenta como "calcular precio"
  .normalize('NFD').replace(MARKS, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export interface Field { text: string; weight: number; label?: string }
export interface Hit { score: number; field?: Field }

/** Distancia de edición con trasposición (Damerau, versión corta), cortada en max para no gastar. */
function edits(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    let low = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
      low = Math.min(low, v);
    }
    if (low > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

/** Qué tan bien cae una palabra buscada en un texto ya normalizado (0 = no cae). */
function tokenScore(tok: string, text: string): number {
  if (!text) return 0;
  if (text === tok) return 100;
  const words = text.split(' ');
  if (words.some((w) => w === tok)) return 90;
  if (words.some((w) => w.startsWith(tok))) return 80;
  if (text.includes(tok)) return 60;
  // Un error de dedo: contra palabras de largo parecido o contra el inicio de una palabra más larga.
  if (tok.length >= 4) {
    const max = tok.length >= 8 ? 2 : 1;
    if (words.some((w) => edits(tok, w, max) <= max || (w.length > tok.length && edits(tok, w.slice(0, tok.length), max) <= max))) return 45;
  }
  // Letras en orden dentro de una palabra o a lo largo del texto ("flujtrab", "cnfg").
  if (tok.length >= 3) {
    let i = 0, gaps = 0, last = -1;
    for (let k = 0; k < text.length && i < tok.length; k++) if (text[k] === tok[i]) { if (last >= 0 && k - last > 1) gaps++; last = k; i++; }
    if (i === tok.length && gaps <= Math.max(2, tok.length / 2)) return 25 - Math.min(15, gaps * 3);
  }
  return 0;
}

/** Puntaje de una consulta contra los campos de algo: todas las palabras deben caer en algún campo. */
export function match(query: string, fields: Field[]): Hit | null {
  const toks = norm(query).split(' ').filter(Boolean);
  if (!toks.length) return { score: 0 };
  const normed = fields.map((f) => ({ f, t: norm(f.text) }));
  let total = 0, best: { s: number; f?: Field } = { s: 0 };
  for (const tok of toks) {
    let top = 0, at: Field | undefined;
    for (const { f, t } of normed) { const s = tokenScore(tok, t) * f.weight; if (s > top) { top = s; at = f; } }
    if (!top) return null;
    total += top;
    if (top > best.s) best = { s: top, f: at };
  }
  // La frase entera dentro de un campo vale extra (el orden importa cuando coincide).
  const phrase = norm(query);
  if (toks.length > 1 && normed.some(({ t }) => t.includes(phrase))) total += 40;
  return { score: total, field: best.f };
}

/** Partes de un texto para resaltar lo que coincide con la consulta (sin acentos, por palabra). */
export function highlight(text: string, query: string): { t: string; on: boolean }[] {
  const toks = norm(query).split(' ').filter((t) => t.length >= 2);
  if (!toks.length) return [{ t: text, on: false }];
  // Texto normalizado letra por letra, con el índice original de cada letra.
  let flat = '';
  const map: number[] = [];
  [...text].forEach((ch, i) => {
    const n = ch.normalize('NFD').replace(MARKS, '').toLowerCase();
    for (const c of n) { flat += /[\p{L}\p{N}]/u.test(c) ? c : ' '; map.push(i); }
  });
  const chars = [...text];
  const on = new Array<boolean>(chars.length).fill(false);
  for (const tok of toks) {
    let from = 0, k: number;
    while ((k = flat.indexOf(tok, from)) >= 0) { for (let j = k; j < k + tok.length; j++) on[map[j]!] = true; from = k + tok.length; }
  }
  const out: { t: string; on: boolean }[] = [];
  chars.forEach((c, i) => { const last = out[out.length - 1]; if (last && last.on === on[i]) last.t += c; else out.push({ t: c, on: on[i]! }); });
  return out;
}
