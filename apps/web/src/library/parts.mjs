// Piezas que comparten el catálogo (engine.mjs) y las páginas de referencia (src/reference/render.mjs).
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/* ---------- código con resaltado de editor, sin color: peso, cursiva y tono ---------- */
const RE = /((?<!:)\/\/.*)|("(?:[^"\\]|\\.)*"|'[^'\n]*')(\s*:)?|\b(const|let|new|function|throw|try|catch|while|static|implements|begin|commit|update|select|where|and|class|return|for|of|in|if|else|await|async|interface|type|import|export|from|this|POST|GET)\b|\b(boolean|string|number|unknown)\b|\b([A-Z][A-Za-z]+)\b|([A-Za-z_$#][\w$#-]*)(?=\s*\()|([A-Za-z_$#][\w$#-]*)(?=\??\s*:)|\b(\d[\d.]*)\b|(=>|[{}()[\];,.:=<>|?])/g;
export const pinta = (t) => { let o = "", u = 0; for (const m of t.matchAll(RE)) { o += esc(t.slice(u, m.index)); u = m.index + m[0].length; const [x, co, st, dp, kw, ba, ty, fn, pr, nu] = m;
  o += co ? `<i class="h-c">${esc(co)}</i>` : st ? (dp ? `<i class="h-p">${esc(st)}</i><i class="h-u">${dp}</i>` : `<i class="h-s">${esc(st)}</i>`) : `<i class="${kw ? "h-k" : ba ? "h-b" : ty ? "h-t" : fn ? "h-f" : pr ? "h-p" : nu ? "h-n" : "h-u"}">${esc(x)}</i>`; } return o + esc(t.slice(u)); };
export const FLECHA = '<svg class="fl" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h15M11 1l5 5-5 5"/></svg>';
export const LOGO = '<svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true"><rect width="48" height="48" rx="12" fill="var(--ink)"/><g fill="none" stroke="var(--sheet)" stroke-width="2.4"><rect x="10" y="10" width="12" height="12" rx="3.4"/><rect x="26" y="10" width="12" height="12" rx="3.4"/><rect x="10" y="26" width="12" height="12" rx="3.4"/></g><circle cx="32" cy="32" r="6.4" fill="var(--sheet)"/></svg>';
// Nav flotante, la de la Especificación: números cerrada, nombres al abrir
export const riel = (nombre, chico, ir, grupos, sel) => { let k = 0; const act = grupos.flat().findIndex(([h]) => h === sel); return `<nav class="drail${act < 0 ? "" : " has-active"}" aria-label="${nombre}"><a class="dr-head" href="${ir}"><span class="dr-ico">${LOGO}</span><span class="dr-lab"><small>${chico}</small><b>${nombre}</b></span></a><ol class="dr-list">${grupos.map((g, j) => g.map(([h, x], i) => { const n = k++; return `<li style="--i:${n}"${j && !i && grupos.flat().length >= grupos.length * 2 ? ' class="sep"' : ""}><a href="${h}"${h === sel ? ' aria-current="page"' : ""}><small>${String(n + 1).padStart(2, "0")}</small><span class="dr-lab">${x}</span></a></li>`; }).join("")).join("")}<li class="dr-mark" aria-hidden="true"></li></ol><button class="dr-pill" type="button" aria-expanded="false"><span class="dr-ico">${LOGO}</span><small>${act < 0 ? "" : String(act + 1).padStart(2, "0")}</small><b>${act < 0 ? nombre : grupos.flat()[act][1]}</b><i aria-hidden="true"></i></button></nav>`; };
/** Los textos del sitio no usan punto medio, raya larga ni signo de sección. */
export const limpio = (h, donde) => { const m = h.match(new RegExp(".{0,40}[" + String.fromCharCode(0xb7, 0x2014, 0xa7) + "].{0,20}")); if (m) throw new Error(`Signo prohibido en ${donde}: ${m[0]}`); return h; };

/** Trazos de los dibujos con coordenadas relativas: el mismo dibujo con cerca de la mitad de letras. Cuenta en décimas,
 *  que es la precisión con la que se dibujan, para no acumular redondeos. */
const corto = (n) => { const v = String(n / 10).replace(/^(-?)0\./, '$1.'); return v; };
export const ligero = (html) => html.replace(/ d="(M[-\d. MLZ]+)"/g, (todo, d) => {
  let x = 0, y = 0, o = '', previa = '', ok = true;
  for (const [, c, a, b] of d.matchAll(/([MLZ])\s*(?:(-?[\d.]+)\s+(-?[\d.]+))?/g)) {
    if (c === 'Z') { o += 'Z'; previa = c; continue; }
    const X = Math.round(a * 10), Y = Math.round(b * 10);
    if (Math.abs(X - a * 10) > 1e-6 || Math.abs(Y - b * 10) > 1e-6) { ok = false; break; }
    const abs = c === 'M', u = corto(abs ? X : X - x), v = corto(abs ? Y : Y - y);
    o += (abs ? 'M' : previa === 'L' ? (u[0] === '-' ? '' : ' ') : 'l') + u + (v[0] === '-' ? '' : ' ') + v;
    x = X; y = Y; previa = c;
  }
  return ok && o.length < d.length ? ` d="${o}"` : todo;
});
