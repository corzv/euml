// Objetos isométricos de los temas. Cada uno es una lista corta de piezas en coordenadas de mundo:
// x baja a la derecha, y baja a la izquierda, z sube. Se dibujan de atrás hacia adelante.
//   b x y z w d h      caja (x, y al centro)       c x y z r h        cilindro
//   p x y z r h n      prisma de n lados           l x y z x y z ...  línea; ld punteada; lf con flujo
//   a x1 y1 x2 y2 z    flecha plana                t x y z tam texto  letra sobre una cara de arriba
//   g x y z w n        renglones impresos          r x0 x1 z0 z1 y    hueco en la cara izquierda
//   o x y z r          disco en la cara izquierda  h x y z r n        hueco en la cara de arriba
//   cuatro x y z h     un 4 acostado               cero x y z h       un 0 acostado de lado (ceroh es su hueco punteado)
//   arc x1 y1 x2 y2 h  arco en el aire             n x y z            punto
// Al final: k en oscuro, d fantasma punteado, ! se dibuja después de lo demás.
import * as k from "./iso-kit.mjs";
import { mk } from "./pieces.mjs";

const N = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join(";");
const f = (v) => (+v).toFixed(1);

// Hueco en una cara izquierda: fondo oscuro y dos paredes visibles
const nicho = (P, x0, x1, z0, z1, y, dep = 3) => { const q = (...l) => "M" + l.map((p) => k.iso(p, P).map(f).join(",")).join("L") + "Z", a = [x0, y, z1], b = [x1, y, z1], c = [x1, y, z0], d = [x0, y, z0];
  return `<path class="rc-floor" d="${q(a, b, c, d)}"/><path class="rc-wall" d="${q(a, b, [x1, y - dep, z1], [x0, y - dep, z1])}"/><path class="rc-wall2" d="${q(a, [x0, y - dep, z1], [x0, y - dep, z0], d)}"/><path class="iso-line" data-tone="mid" d="${q(a, b, c, d)}"/>`; };
const jenga = (m, P, X, Y, roto) => { let o = ""; const des = roto ? [0, 0, 0, 9, -8, 14, -5] : [0, 0, 0, 0, 0, 0, 0];
  for (let n = 0; n < 7; n++) for (let j = 0; j < 3; j++) { const u = -33 + j * 22, q = des[n]; if (roto && n === 2 && j === 2) continue;
    o += m.S(k.slabOf(n % 2 ? { x: X + u + q, y: Y - 33, w: 21, d: 66, r: 1.5 } : { x: X - 33 + q, y: Y + u, w: 66, d: 21, r: 1.5 }, n * 17, 16, P, 2, 0.4), { tone: "hi", lit: true }); }
  return o + (roto ? `<g class="dk">${m.S(k.slabOf({ x: X - 26, y: Y + 44, w: 66, d: 21, r: 1.5 }, 34, 16, P, 2, 0.4), { tone: "hi" })}</g>` : ""); };
export const conector = (m, P, x, y, z, r, h, lados, st) => m.S(lados === 4 ? k.slabOf({ x: x - r * 0.85, y: y - r * 0.85, w: r * 1.7, d: r * 1.7, r: 1 }, z, h, P, 2, 0.4) : k.cylinder(x, y, r, z, h, P, lados, 0.4), st);
// Torre de proveedor: el conector de arriba tiene otra forma en cada uno (triángulo, cuadro, círculo)
export const torre = (m, P, x, y, lados, h = 62, activa = false) => {
  const plan = { x: x - 20, y: y - 20, w: 40, d: 40, r: 3 };
  let o = m.halo(plan, 0, 2, 5) + m.S(k.slabOf(plan, 0, h, P, 3, 0.8), { tone: "mid" });
  for (let i = 0; i < 3; i++) o += m.S(k.slabOf({ x: x - 15, y: y + 20, w: 30, d: 2, r: 0.5 }, 8 + i * 15, 9, P, 2), { tone: "mid", crease: "none" });
  const cab = conector(m, P, x, y, h, 13, 9, lados, { tone: "hi", lit: !activa });
  return o + (activa ? `<g class="dk">${cab}</g>` : cab);
};
export const hueco = (P, x, y, z, r, lados) => `<path class="rc-floor" d="${k.onTop(k.circleRing(x, y, r, lados), z, P, true)}"/><path class="iso-line" data-tone="hi" d="${k.onTop(k.circleRing(x, y, r, lados), z, P, true)}"/>`;
export const buzon = (m, P, x, y, on) => { const B = { x: x - 18, y: y - 18, w: 36, d: 36, r: 4 }; return m.halo(B, 0, 2, 4) + `<g class="${on ? "dk" : ""}">${m.S(k.slabOf(B, 0, 58, P, 4, 1), { tone: "hi" })}</g>` + m.S(k.slabOf({ x: x - 22, y: y - 22, w: 44, d: 44, r: 4 }, 58, 8, P, 4, 1), { tone: "hi", lit: true }) + nicho(P, x - 12, x + 12, 38, 44, y + 18) + m.S(k.slabOf({ x: x - 12, y: y + 18, w: 24, d: 2, r: 0.5 }, 14, 14, P, 2), { tone: "hi" }); };

// Números acostados de la 404: el 4 es una sola silueta; el 0, una losa con las dos paredes que se ven por el hueco
const QUATRO = [[0, 0], [36, 0], [36, 68], [74, 68], [74, 0], [110, 0], [110, 160], [74, 160], [74, 104], [0, 104]];
const cuatro = (m, P, x, y, z = 0, h = 30) => { const an = QUATRO.map(([a, b]) => [x - 55 + a, y - 80 + b]); return m.halo({ x: x - 55, y: y - 80, w: 110, d: 160, r: 4 }, 0, 2, 4) + m.S(k.extrude(an, z, h, P, { convex: false }), { tone: "hi", lit: true }); };
const cero = (m, P, x, y, z = 0, h = 30) => { const T = z + h, [a, b, c, d] = [x - 44, y - 19, x + 44, y + 19], q = (...l) => "M" + l.map((p) => k.iso(p, P).map(f).join(",")).join("L") + "Z";
  return `<g class="dk">${m.S(k.slabOf({ x: x - 80, y: y - 55, w: 160, d: 110, r: 22 }, z, h, P, 8, 0.8), { tone: "hi" })}</g><path class="cero-f" d="${q([a, b, T], [c, b, T], [c, d, T], [a, d, T])}"/><path class="rc-wall" d="${q([a, b, T], [c, b, T], [c, b, z], [a, b, z])}"/><path class="rc-wall2" d="${q([a, b, T], [a, d, T], [a, d, z], [a, b, z])}"/>` + `<path class="iso-line" data-tone="hi" d="${q([a, b, T], [c, b, T], [c, d, T], [a, d, T])}"/>`; };
const ceroh = (m, P, x, y) => m.L(k.planOutline({ x: x - 55, y: y - 80, w: 110, d: 160, r: 22 }, 0.3, P, 8), { tone: "mid", dashed: true });

// Piezas con nombre: [función, medio ancho, medio fondo, alto]
const PIEZAS = {
  cuatro: [(m, P, x, y, z = 0, h = 30) => cuatro(m, P, x, y, +z, +h), 55, 80, 30], cero: [(m, P, x, y, z = 0, h = 30) => cero(m, P, x, y, +z, +h), 80, 55, 30], ceroh: [ceroh, 55, 80, 1],
  robot: [(m, P, x, y, s = 1) => m.robot(x, y, { s: +s }), 30, 30, 134], jenga: [(m, P, x, y, r) => jenga(m, P, x, y, +r), 38, 60, 122],
  doc: [(m, P, x, y, mood = "ok", s = 1.2) => m.critter(x, y, { kind: "doc", mood, s: +s }), 18, 8, 56], msg: [(m, P, x, y, mood = "ok", s = 1.2) => m.critter(x, y, { kind: "msg", mood, s: +s }), 20, 8, 42], box: [(m, P, x, y, mood = "ok", s = 1.2) => m.critter(x, y, { kind: "box", mood, s: +s }), 16, 14, 40],
  db: [(m, P, x, y, r = 24) => m.db(x, y, +r), 26, 26, 58], server: [(m, P, x, y, h = 90) => m.server(x - 20, y - 18, +h), 22, 20, 92], chip: [(m, P, x, y, w = 40) => m.chip(x - w / 2, y - w / 2, +w), 24, 24, 9],
  cabinet: [(m, P, x, y, o = 0) => m.cabinet(x - 38, y - 29, +o), 42, 54, 126], gate: [(m, P, x, y) => m.gate(x - 48, y - 8), 50, 10, 48], console: [(m, P, x, y) => m.console_(x, y), 21, 18, 62], booth: [(m, P, x, y) => m.booth(x - 22, y - 22), 28, 30, 74], bin: [(m, P, x, y) => m.bin(x - 31, y - 22), 32, 24, 34],
  tree: [(m, P, x, y, s = 1) => m.tree(x, y, +s), 26, 26, 74], tools: [(m, P, x, y) => m.toolboard(x - 55, y - 8), 58, 14, 108], torre: [(m, P, x, y, n, h = 62, on = 0) => torre(m, P, x, y, +n, +h, !!+on), 22, 24, 76], buzon: [(m, P, x, y, on = 0) => buzon(m, P, x, y, !!+on), 24, 24, 68],
};
const cinta = [(m, P, x, y, L = 170) => m.conveyor(x - L / 2, y - 17, +L), 85, 18, 40];

function leer(txt) {
  return txt.split(";").map((t) => t.trim()).filter(Boolean).map((t) => { const p = t.split(/\s+/), fl = []; if (p[0] !== "t") while (["k", "d", "!"].includes(p.at(-1))) fl.push(p.pop()); const [id, ...a] = p; return { id, a, k: fl.includes("k"), d: fl.includes("d"), ult: fl.includes("!") }; });
}
const cajaDe = ({ id, a }) => { const v = a.map(Number);
  if (id === "b") return [[v[0] - v[3] / 2, v[1] - v[4] / 2, v[2]], [v[0] + v[3] / 2, v[1] + v[4] / 2, v[2] + v[5]]];
  if (id === "c" || id === "p") return [[v[0] - v[3], v[1] - v[3], v[2]], [v[0] + v[3], v[1] + v[3], v[2] + v[4]]];
  if (id === "a") return [[Math.min(v[0], v[2]), Math.min(v[1], v[3]), v[4]], [Math.max(v[0], v[2]), Math.max(v[1], v[3]), v[4]]];
  if (id === "arc") return [[Math.min(v[0], v[2]), Math.min(v[1], v[3]), 0], [Math.max(v[0], v[2]), Math.max(v[1], v[3]), v[4] * 0.75]];
  if (id[0] === "l" && id.length < 3) return [[Math.min(...v.filter((_, i) => i % 3 === 0)), Math.min(...v.filter((_, i) => i % 3 === 1)), Math.min(...v.filter((_, i) => i % 3 === 2))], [Math.max(...v.filter((_, i) => i % 3 === 0)), Math.max(...v.filter((_, i) => i % 3 === 1)), Math.max(...v.filter((_, i) => i % 3 === 2))]];
  const z = id === "cinta" ? cinta : PIEZAS[id]; if (!z) return null; const w = id === "cinta" && a[2] ? v[2] / 2 : z[1], q = id === "robot" && a[2] ? v[2] : 1;
  if (id === "cero") return [[v[0] - 80, v[1] - 55, v[2]], [v[0] + 80, v[1] + 55, v[2] + v[3]]];
  return [[v[0] - w * q, v[1] - z[2] * q, 0], [v[0] + w * q, v[1] + z[2] * q, z[3] * q]]; };
export const limites = (txt, dx = 0, dy = 0) => leer(txt).flatMap((q) => { const c = cajaDe(q); if (!c) return []; const [[a, b, z0], [e, g, z1]] = c; return [[a, b, z0], [a, g, z0], [e, b, z0], [e, g, z0], [a, b, z1], [a, g, z1], [e, b, z1], [e, g, z1]].map(([x, y, z]) => [x + dx, y + dy, z]); });

export function objeto(txt, m, P, dx = 0, dy = 0) {
  const seg = (v) => { let d = ""; for (let i = 3; i < v.length; i += 3) d += k.segment([v[i - 3] + dx, v[i - 2] + dy, v[i - 1]], [v[i] + dx, v[i + 1] + dy, v[i + 2]], P); return d; };
  const uno = ({ id, a, k: osc, d: fan }) => { const v = a.map(Number), X = v[0] + dx, Y = v[1] + dy; let o;
    if (id === "b" || id === "c" || id === "p") {
      const [, , z, w, e, h] = v, plan = id === "b" ? { x: X - w / 2, y: Y - e / 2, w, d: e, r: Math.min(3, w / 6, e / 6) } : null, H = id === "b" ? h : e;
      if (fan) { const an = (q) => plan ? k.planOutline(plan, q, P, 2) : k.ring(X, Y, w, q, P, id === "p" ? h : 32), es = plan ? k.corners(plan, 0) : []; return m.L(an(z) + an(z + H) + es.map(([x, y]) => k.rise([x, y], z, z + H, P)).join(""), { tone: "mid", dashed: true }); }
      o = m.S(plan ? k.slabOf(plan, z, H, P, 3, Math.min(0.8, H / 8)) : k.cylinder(X, Y, w, z, e, P, id === "p" ? h : 40, Math.min(0.6, e / 8)), { tone: "hi", lit: !osc });
      if (z < 1 && H > 5) o = m.halo(plan || { x: X - w, y: Y - w, w: 2 * w, d: 2 * w, r: w }, 0, 2, 4) + o;
    } else if (id === "l") o = `<path class="cl" d="${seg(v)}"/>`; else if (id === "ld") o = m.L(seg(v), { tone: "mid", dashed: true }); else if (id === "lf") o = m.L(seg(v), { tone: "hi", flow: true });
    else if (id === "a") { const A = [X, Y], B = [v[2] + dx, v[3] + dy], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]], q = (s, w) => m.at([A[0] + u[0] * s + n[0] * w, A[1] + u[1] * s + n[1] * w, v[4]]); return `<path class="fle${osc ? " os" : ""}" d="M${[q(0, 3.5), q(L - 13, 3.5), q(L - 13, 9), q(L, 0), q(L - 13, -9), q(L - 13, -3.5), q(0, -3.5)].map((p) => f(p[0]) + "," + f(p[1])).join("L")}Z"/>`; }
    else if (id === "t") return `<g transform="${k.topMatrix([X, Y], v[2], P)}"><text class="it" font-size="${v[3]}" text-anchor="middle" dominant-baseline="central">${a.slice(4).join(" ")}</text></g>`;
    else if (id === "g") { let d = ""; for (let i = 0; i < v[4]; i++) d += k.lineOnTop([X - v[3] / 2, Y + (i - (v[4] - 1) / 2) * 8], [X + v[3] / 2 * (i === v[4] - 1 ? 0.2 : 1), Y + (i - (v[4] - 1) / 2) * 8], v[2], P); o = m.L(d, { tone: "mid" }); }
    else if (id === "r") return nicho(P, v[0] + dx, v[1] + dx, v[2], v[3], v[4] + dy);
    else if (id === "o") { const d = k.sideRing([X, Y, v[2]], v[3], "y", P, 28); return `<path d="${d}" class="ojo${osc ? " os" : ""}"/>`; }
    else if (id === "h") return hueco(P, X, Y, v[2], v[3], v[4] || 32);
    else if (id === "n") return m.D([m.at([X, Y, v[2]])], { size: 2, tone: "hi" });
    else if (id === "arc") { const A = m.at([X, Y, v[5] || 0]), B = m.at([v[2] + dx, v[3] + dy, v[5] || 0]), M = m.at([(v[0] + v[2]) / 2 + dx, (v[1] + v[3]) / 2 + dy, v[4] * 1.5]); return `<path class="cl${osc ? " grueso" : ""}" d="M${f(A[0])},${f(A[1])}Q${f(M[0])},${f(M[1])} ${f(B[0])},${f(B[1])}"/>`; }
    else { const z = id === "cinta" ? cinta : PIEZAS[id]; if (!z) throw new Error("Pieza desconocida: " + id); o = z[0](m, P, X, Y, ...a.slice(2)); }
    return osc ? `<g class="dk">${o}</g>` : o; };
  // Los textos, huecos y discos van pegados a la pieza que los precede
  const grupos = [], base = []; for (const q of leer(txt)) { const c = cajaDe(q); if (c) grupos.push({ c: q.id === "arc" || q.ult ? null : c, g: [q] }); else (grupos.at(-1)?.g || base).push(q); }
  return base.map(uno).join("") + ordenar(grupos).map((x) => x.g.map(uno).join("")).join("");
}
// Orden de pintor exacto entre cajas: A va antes si queda debajo, a la izquierda o atrás de B
function ordenar(G) {
  const e = 0.6, antes = (a, b) => { for (const ax of [2, 0, 1]) { if (a[1][ax] <= b[0][ax] + e && !(b[1][ax] <= a[0][ax] + e)) return true; if (b[1][ax] <= a[0][ax] + e) return false; } return a[0][0] + a[0][1] + a[1][0] + a[1][1] < b[0][0] + b[0][1] + b[1][0] + b[1][1]; };
  const fijos = G.filter((x) => x.c), out = [], visto = new Set();
  const visita = (x) => { if (visto.has(x)) return; visto.add(x); for (const y of fijos) if (y !== x && antes(y.c, x.c)) visita(y); out.push(x); };
  fijos.sort((a, b) => a.c[0][0] + a.c[0][1] + a.c[1][0] + a.c[1][1] - b.c[0][0] - b.c[0][1] - b.c[1][0] - b.c[1][1]).forEach(visita);
  return [...out, ...G.filter((x) => !x.c)];
}
export function escena(txt, W = 240, H = 180, { pad = 8, label = "" } = {}) {
  const P = k.fitProjection(limites(txt), W, H, { pad });
  return k.figureSvg({ width: W, height: H, label, body: [objeto(txt, mk(P), P)] }).replace('role="img" aria-label=""', 'aria-hidden="true"');
}

const llave = (x, y, z, q, osc = "") => `c ${x - 34} ${y} ${z} 17 7 ${osc};h ${x - 34} ${y} ${z + 7} 8;b ${x + 14} ${y} ${z} 62 8 7 ${osc};` + q.map((u) => `b ${x + u} ${y + 9} ${z} 6 11 7 ${osc}`).join(";");
const ARBOL = "l -50 -50 .3 -30 30 .3;l -50 -50 .3 30 -30 .3;l -30 30 .3 -22 82 .3;l -30 30 .3 14 46 .3;l 30 -30 .3 46 14 .3;l 30 -30 .3 82 -22 .3";
const HOJAS = [[-22, 82], [14, 46], [46, 14], [82, -22]];
const estante = "b 0 -14 0 130 6 100;b 0 0 0 130 34 6;b 0 0 46 130 34 5;b 0 0 94 130 34 6";

export const OBJETOS = {
  principios: ["jenga 0 0 1",
    "b 0 0 -10 200 80 10;b -62 0 0 44 44 26;b 0 0 0 44 44 26 k;b 62 0 0 44 44 26;c -62 0 26 12 22;p 0 0 26 14 26 3;b 62 0 26 20 20 20",
    "b 0 0 0 170 46 16;h -56 0 16 13;h 0 0 16 13;h 56 0 16 13;c -56 0 16 12 26;c 0 0 16 12 26 k;c 56 0 44 12 26 d",
    "b -40 0 0 60 60 18;h -40 0 18 15 4;b -40 0 44 21 21 24;b 40 0 0 60 60 18;h 40 0 18 15 4;c 40 0 44 13 24 k",
    "b 0 0 0 70 130 12;" + N(15, (i) => `c ${-20 + (i % 3) * 20} ${-46 + Math.floor(i / 3) * 23} 12 7 4 ${[0, 1, 2].includes(i) ? "k" : ""}`),
    "b 0 0 -10 250 90 10;b 0 0 0 54 54 30 k;h 0 0 30 15 3;b -92 0 0 44 44 46;b -92 0 46 24 24 14;b 92 0 0 44 44 30;c 92 0 30 5 24;c 92 0 54 16 18;a -66 0 -30 0 .5;a 66 0 30 0 .5",
    "b -23 0 0 44 44 28;b 23 0 0 44 44 28 k;b -23 0 28 44 44 28 k;b 23 0 40 44 44 28 d",
    "l -50 0 .3 -16 0 .3;ld 16 0 .3 50 0 .3;b -66 0 0 34 34 26;b 0 0 0 34 34 26 k;b 66 0 0 34 34 26 d",
    llave(0, -34, 0, [22, 36]) + ";" + llave(0, 34, 0, [10, 36], "k"),
    "b -70 0 0 16 60 44;b 70 0 0 16 60 44;b 0 0 44 210 84 9;ld -100 0 53.200 100 0 53.200;b 0 22 53 16 12 14 k !"],
  basicos: ["b 0 0 -10 210 110 10;b 0 0 0 130 60 26;p -36 0 26 17 14 3;c 36 0 26 17 14 k;c 36 0 66 17 34;c 36 0 100 7 14;l -36 30 .3 -36 54 .3",
    "b 10 0 -10 230 170 10;l -80 0 .3 -36 0 .3 -36 -52 .3 60 -52 .3;l -36 0 .3 60 0 .3;ld -36 0 .3 -36 52 .3 60 52 .3;c -80 0 0 15 20 k;p 80 -52 0 19 26 3;b 80 0 0 32 32 26 k;c 80 52 0 18 26",
    "buzon 0 -56 1;arc -4 -40 -58 14 90 60;arc 0 -40 0 34 80 60;arc 6 -40 56 50 90 60;doc -62 12 feliz;doc -2 36 feliz;doc 56 50 feliz",
    "cinta 0 0 200;b -46 0 40 46 44 50;p 14 0 40 12 16 3;c 62 0 40 12 16 k",
    "c 0 0 0 40 14;c 0 0 15 43 6 k;c 0 0 22 39 10;c 0 0 33 43 5;c 0 0 39 40 6 k;c 0 0 62 40 18 d",
    "b 0 0 0 120 120 12;b 0 0 12 90 90 14;b 0 0 26 60 60 16;b 0 0 42 28 28 18 k",
    "b -46 -56 0 34 34 40;b 0 -60 0 34 34 64 k;b 46 -56 0 34 34 30;b 0 0 0 150 18 52;r -16 16 0 36 9;b 0 34 0 70 18 18",
    "l -56 0 .3 -26 0 .3;l 26 0 .3 56 0 .3;doc -72 6 ok;booth 0 0;b 78 0 0 42 42 44 d",
    "b -8 -8 0 60 84 5;b 0 0 8 60 84 5;b 8 8 16 60 84 5;g 8 4 21.200 40 6",
    "b 0 0 0 44 34 8;c 0 0 8 6 24;b 0 0 32 44 26 92;o 0 13 106 10 k;o 0 13 78 10;o 0 13 50 10",
    estante + ";" + N(4, (i) => `b ${-54 + i * 13} 2 6 11 22 ${[32, 36, 28, 34][i]}`) + ";b 16 14 6 11 26 34 k;" + N(3, (i) => `b ${34 + i * 13} 2 6 11 22 ${[30, 34, 26][i]}`) + ";" + N(5, (i) => `b ${-54 + i * 13} 2 51 11 22 ${[30, 36, 34, 28, 32][i]}`),
    "b -50 -28 0 8 8 40;b 50 -28 0 8 8 40;b -50 28 0 8 8 40;b 50 28 0 8 8 40;b 0 0 40 124 76 7;b -30 0 47 24 24 16;ld 24 0 47 24 0 84 !;c 24 0 84 12 26 k !",
    "a -44 34 -26 34 .5;a 26 34 44 34 .5;" + N(3, (i) => `b ${-70 + i * 70} 0 0 46 40 60 ${i === 2 ? "k" : ""};r ${-84 + i * 70} ${-56 + i * 70} 26 48 20`)],
  estructuras: [N(5, (i) => `b ${-68 + i * 34} -40 0 33 33 22 ${i === 2 ? "k" : ""}`) + ";l -60 36 .3 60 36 .3;" + N(4, (i) => `b ${-66 + i * 44} 36 0 24 24 16 ${i === 1 ? "k" : ""}`),
    "b 0 20 -10 230 160 10;" + N(5, (i) => `b ${-84 + i * 42} -34 0 40 40 28 ${[0, 2, 3].includes(i) ? "k" : ""};t ${-84 + i * 42} -34 28 18 ${i}`) + ";l -84 -12 .3 -84 20 .3;l 0 -12 .3 0 70 .3;l 42 -12 .3 42 20 .3;b -84 26 0 38 34 14;t -84 26 14 13 ana;b 0 26 0 38 34 14;t 0 26 14 13 iker;b 0 74 0 38 34 14;t 0 74 14 13 hugo;b 42 26 0 38 34 14;t 42 26 14 13 eva",
    N(6, (i) => `c -56 0 ${i * 9} 30 7 ${i === 5 ? "k" : ""}`) + ";" + N(4, (i) => `b ${10 + i * 28} 0 0 22 40 34 ${i === 0 ? "k" : ""}`),
    ARBOL + ";c -50 -50 0 16 18 k;c -30 30 0 14 16;c 30 -30 0 14 16;" + HOJAS.map(([x, y]) => `c ${x} ${y} 0 11 12`).join(";"),
    "b 0 0 -10 250 110 10;" + N(3, (i) => `ld ${-26 + i * 26} 0 74 ${-84 + i * 84} 0 24`) + ";" + N(3, (j) => N(3, (i) => `b ${-84 + j * 84 + (i - 1) * 24} 0 0 23 44 24 ${j === 1 && i === 2 ? "k" : ""}`)) + ";" + N(3, (i) => `b ${-26 + i * 26} 0 74 25 46 22 ${i === 1 ? "k" : ""} !`),
    ARBOL + ";c -50 -50 0 18 62 k;c -30 30 0 15 38;c 30 -30 0 15 34;" + HOJAS.map(([x, y], i) => `c ${x} ${y} 0 12 ${[20, 14, 18, 10][i]}`).join(";"),
    "l -70 0 .3 0 0 .3;l 0 0 .3 0 -44 .3 66 -44 .3;l 0 0 .3 0 44 .3 66 44 .3;b -70 0 0 36 36 14 k;t -70 0 14 22 s;b 0 0 0 36 36 14;t 0 0 14 22 o;b 66 -44 0 36 36 14;t 66 -44 14 22 l;b 66 44 0 36 36 14;t 66 44 14 22 y",
    "l -70 -20 .3 -10 -50 .3 60 -30 .3 40 40 .3 -40 50 .3 -70 -20 .3;l -10 -50 .3 40 40 .3;l -70 -20 .3 40 40 .3;c -70 -20 0 15 14;c -10 -50 0 15 14;c 60 -30 0 15 14;c 40 40 0 17 24 k;c -40 50 0 15 14",
    N(8, (i) => `b ${-91 + i * 26} 20 0 24 34 14 ${[1, 4, 6].includes(i) ? "k" : ""}`) + ";" + [1, 4, 6].map((i) => `ld 0 -20 60 ${-91 + i * 26} 20 14`).join(";") + ";b 0 -20 60 38 30 26 !",
    "b 0 0 -10 230 90 10;b -10 0 0 160 60 12;" + N(4, (i) => `b ${-68 + i * 38} 0 12 8 44 ${48} ${i === 0 ? "k" : ""}`) + ";b 88 0 0 8 44 48 d;a -50 38 50 38 .5",
    "b 0 0 0 150 110 18;ld 0 0 18 0 0 90;b 0 0 40 104 72 12;b 0 0 74 60 40 8 k",
    "b 0 0 0 170 130 5;b 0 0 60 124 94 5;b 0 0 120 78 60 5;c -20 0 125 7 8 k;ld -20 0 125 -20 0 65 !;c -20 0 65 7 8 !;c 30 10 65 7 8 k !;c 10 -24 65 7 8;ld 30 10 65 30 10 5 !;c 60 30 5 7 8 k;c -50 40 5 7 8;c 20 44 5 7 8;c 66 -34 5 7 8"],
  algoritmos: ["b 0 0 -10 250 80 10;" + N(7, (i) => i < 3 ? `b ${-99 + i * 33} 0 0 31 36 24 d` : `b ${-99 + i * 33} 0 ${i === 3 ? 22 : 0} 31 36 24 ${i === 3 ? "k" : ""};t ${-99 + i * 33} 0 ${i === 3 ? 46 : 24} 15 ${[3, 12, 19, 31, 58, 70, 95][i]}`),
    N(4, (i) => `b ${-66 + i * 22} -54 0 20 24 ${12 + i * 10}`) + ";" + N(4, (i) => `b ${20 + i * 22} -54 0 20 24 ${16 + i * 10} k`) + ";" + N(8, (i) => `b ${-66 + i * 22} 34 0 20 24 ${12 + i * 5} ${i % 2 ? "k" : ""}`),
    [14, 22, 30, 44, 56, 66, 78].map((h, i) => `b ${-78 + i * 26} 0 0 23 30 ${h} ${i === 3 ? "k" : ""}`).join(";"),
    "c 0 0 0 100 5;c 0 0 5 70 7;c 0 0 12 42 9;c 0 0 21 16 14 k;l 0 0 35.200 24 10 21.200 40 34 12.200 20 74 5.200 70 60 5.200 !",
    "l -70 0 .3 0 -50 .3 70 0 .3;ld -70 0 .3 0 50 .3 70 0 .3;ld 0 -50 .3 0 50 .3;c -70 0 0 17 14 k;c 0 -50 0 15 14;c 0 50 0 15 14 d;c 70 0 0 17 26 k;t 0 -50 14 14 2",
    "l -60 -36 .3 0 -36 .3 0 0 .3;l -60 36 .3 0 36 .3 0 0 .3;l 0 0 .3 70 0 .3;b -64 -36 0 34 28 18;b -64 36 0 34 28 18;b 0 0 0 36 36 26;b 70 0 0 36 36 36 k",
    N(20, (i) => { const x = i % 5, y = Math.floor(i / 5); return `b ${-56 + x * 28} ${-42 + y * 28} 0 26 26 ${8 + (x + y) * 5} ${i > 17 ? "d" : i === 17 ? "k" : ""}`; }),
    "b 0 0 0 190 40 14;" + N(6, (i) => `b ${-78 + i * 31} 0 14 29 34 10 ${i > 1 && i < 5 ? "k" : ""}`) + ";p -16 40 0 12 26 3;p 46 40 0 12 26 3",
    "b 0 0 -8 150 150 8;b -72 0 0 6 150 26;b 0 -72 0 150 6 26;l -50 60 .3 -50 -48 .3 -10 -48 .3 -10 20 .3 40 20 .3 40 60 .3;ld -10 -48 .3 50 -48 .3;b -30 6 0 6 84 26;b 16 -14 0 6 60 26;b 44 -4 0 44 6 26;b 56 -48 0 14 14 14 k",
    "c 0 0 -8 100 8;ld 0 0 .3 86 0 .3;ld 0 0 .3 0 86 .3;ld 0 0 .3 -86 0 .3;server -86 0 60;server 0 -86 60;b 86 0 0 36 32 56 d;b 0 86 0 36 32 50 k;c -60 60 0 7 7;c 60 60 0 7 7;c 74 -40 0 7 7;c -40 -74 0 7 7 k",
    "c 0 0 0 40 60;h 0 0 60 34;c 0 0 40 1 1;c -8 4 60 12 5 k;c 10 -6 62 12 5;c 0 0 100 12 5 k;ld 0 0 100 0 0 70 !;c 70 20 0 12 5"],
  arquitecturas: [N(4, (i) => `b 0 0 ${i * 32} 130 96 18 ${i === 0 ? "k" : ""}`),
    "b 0 0 0 190 160 10;b -48 -40 10 76 60 50;r -60 -40 10 34 -10;b 44 -40 10 80 60 34 k;b -48 40 10 76 56 26;b 44 40 10 80 56 60;r 30 54 10 40 68;ld 0 -72 10.200 0 72 10.200;l -4 -40 10.300 4 -40 10.300",
    "p 0 0 -8 120 8 6;p 0 0 0 62 26 6;p 0 0 26 40 40 6 k;db -84 0 18;chip 0 -86 40;msg 84 10 ok 1.1;console 6 84;l -62 0 .3 -52 0 .3;l 0 -64 .3 0 -54 .3;l 54 0 .3 70 4 .3;l 0 54 .3 4 70 .3",
    "c 0 0 0 100 10;c 0 0 10 74 12;c 0 0 22 48 14;c 0 0 36 22 20 k",
    [[-60, -50], [30, -56], [-60, 40], [40, 30]].map(([x, y], i) => `b ${x} ${y} 0 40 40 ${[34, 44, 28, 38][i]} ${i === 1 ? "k" : ""};c ${x + 36} ${y + 10} 0 11 16`).join(";"),
    "b 0 -30 -10 250 170 10;b -60 -50 0 8 8 30;b 60 -50 0 8 8 30;b 0 -50 24 170 8 80;b -52 -45 60 34 2 32;b 0 -45 44 38 2 40 k;b 52 -45 64 34 2 28;msg -66 14 feliz;msg 0 26 feliz;msg 62 14 ok;arc 0 -40 -66 14 60 60;arc 0 -40 62 14 60 60",
    "a -46 78 -46 34 .5;a 46 34 46 78 .5;booth -46 0;b 46 0 0 46 46 60 k;r 32 60 26 48 23",
    N(7, (i) => `b 0 0 ${i * 9} 100 74 8 ${i === 6 ? "k" : ""}`) + ";g 0 0 62.200 70 5",
    "l -70 46 .3 -70 -30 .3;l 0 46 .3 0 -30 .3;l 70 46 .3 70 -30 .3;b -70 -34 0 34 30 40;b 0 -34 0 34 30 40 k;b 70 -34 0 34 30 40;b -70 50 0 18 5 34;b 0 50 0 48 5 32;b 0 60 0 48 18 3;b 70 50 0 56 5 40",
    "b 0 0 0 100 70 130;" + N(12, (i) => `r ${-40 + (i % 3) * 28} ${-22 + (i % 3) * 28} ${12 + Math.floor(i / 3) * 30} ${30 + Math.floor(i / 3) * 30} 35`) + ";b 0 0 130 40 30 10 k",
    "b 0 0 0 60 60 90 d;b -36 0 0 12 84 40 k;b 0 -36 0 60 12 56 k;b 36 0 0 12 84 30 k;b 0 36 0 60 12 22 k;b 0 0 92 40 40 14 k"],
  distribuidos: ["b 0 14 -10 270 130 10;a -66 -6 -34 -6 .5;a 24 -6 56 -6 .5;b -92 -6 0 46 46 34;t -92 -6 34 15 pago;b 0 -6 0 46 46 34 k;t 0 -6 34 13 piezas;b 92 -6 0 46 46 34 d;l 92 24 .3 92 54 .3 0 54 .3;a 0 54 -92 54 .5;l -92 54 .3 -92 24 .3",
    "b 0 0 -10 210 100 10;b 0 0 0 160 60 14;b -46 0 14 20 30 22;b -46 0 36 12 12 60 k;b 46 0 14 24 30 24;h 46 0 38 9;ld -46 0 96 0 0 84 32 0 56 !;l -80 0 7 -104 0 7;l 80 0 7 104 0 7",
    "b 86 0 0 60 10 100;r 66 106 0 78 5;c 40 30 0 9 8 k;c 14 30 0 9 8;c -26 30 0 9 8;c -86 30 0 9 8 d",
    "b 0 0 -10 130 130 10;b 0 0 0 90 90 18;c 0 0 18 32 8;c 0 0 26 26 14 k;c 0 0 52 26 6 d;c 0 0 70 26 6 d;c 0 0 88 26 6 d",
    "b 0 0 0 110 70 40;r -42 42 10 30 35;b 0 46 10 78 32 3;b -16 46 14 34 24 4;g -16 46 18.200 22 2;b 22 46 14 30 24 4 k",
    "a -10 -30 -40 24 .5;a 10 -30 34 40 .5;db 0 -56 26;db -54 40 18;db 40 56 18",
    "server -60 0 96;server 0 0 96;server 60 0 96;t -60 0 96 14 A-H;t 0 0 96 14 I-P;t 60 0 96 14 Q-Z",
    "b -66 0 0 46 40 72;r -82 -50 34 56 20;b 66 0 0 46 40 72;r 50 82 34 56 20;db 0 -10 16;ld -42 0 .3 -18 0 .3;l 18 0 .3 42 0 .3;l 26 -8 .3 36 8 .3;l 36 -8 .3 26 8 .3",
    "ld 0 -60 .3 58 -14 .3 36 52 .3 -36 52 .3 -58 -14 .3 0 -60 .3;c 0 -60 0 18 40 k;c 58 -14 0 15 18;c 36 52 0 15 18;c -36 52 0 15 18;c -58 -14 0 15 18 d",
    "b -40 -10 0 60 14 66;o -40 -3 34 22;l -40 -2.500 34 -40 -2.500 50;l -40 -2.500 34 -28 -2.500 34;b 46 20 0 60 14 66 k;o 46 27 34 22;l 46 27.500 34 46 27.500 50;l 46 27.500 34 34 27.500 26",
    "cinta -30 0 160;" + N(4, (i) => `b ${-92 + i * 28} 0 40 22 24 20 ${i === 3 ? "k" : ""}`) + ";bin 90 0;b 80 0 30 20 20 20;b 102 4 30 20 20 14",
    estante + ";b -40 4 6 34 24 26;b 4 4 6 30 24 20;b 42 6 6 28 26 32 k;b -36 4 51 40 24 24;b 20 4 51 34 24 30 k"],
  modelos: ["b 0 0 -10 260 90 10;b -86 0 0 44 50 22;t -86 0 22 16 des;b -28 0 0 60 50 22 k;t -28 0 22 16 compo;b 40 0 0 44 50 22;t 40 0 22 16 ner;b 72 0 8 4 74 62;b 100 0 0 30 50 22 d",
    "b 0 0 -8 210 170 8;" + [[-60, -40, 40], [-40, -56, 32], [-36, -28, 46], [50, 10, 30], [66, 30, 38], [40, 40, 28], [-50, 50, 24]].map(([x, y, h], i) => `c ${x} ${y} 0 2.500 ${h};c ${x} ${y} ${h} 9 9 ${i < 3 ? "k" : ""}`).join(";") + ";ld -78 -20 .3 -78 -72 .3 -16 -72 .3 -16 -10 .3 -78 -20 .3",
    "c 0 0 -8 110 8;ld -96 0 .3 96 0 .3;ld 0 -96 .3 0 96 .3;a 0 0 88 -20 .6;a 0 0 58 -62 .6 k;c 0 0 0 9 9",
    "b 0 0 -10 260 80 10;arc 84 0 -84 0 130 16;arc 84 0 -28 0 80 16 k;arc 84 0 28 0 40 16;" + ["el", "gato", "no", "cayó"].map((w, i) => `b ${-84 + i * 56} 0 0 50 40 16 ${i === 1 ? "k" : ""};t ${-84 + i * 56} 0 16 14 ${w}`).join(";"),
    "b 0 0 0 150 80 10;" + N(4, (i) => `b ${-54 + i * 32} 0 10 26 50 6 ${i === 3 ? "k" : ""}`) + ";b -96 0 0 26 50 6 d;b -96 0 -14 26 50 6 d",
    "b 0 0 0 66 66 66;" + [[-18, -18], [18, -18], [0, 0], [-18, 18], [18, 18]].map(([x, y]) => `h ${x} ${y} 66 7`).join(";") + ";o -16 33 48 7 k;o 16 33 18 7 k;b 70 30 0 36 36 36 k;h 70 30 36 6",
    N(4, (i) => `b ${-60 + i * 36} -24 0 34 40 24 ${i === 3 ? "k" : ""};t ${-60 + i * 36} -24 24 16 K`) + ";" + N(4, (i) => `b ${-60 + i * 36} 24 0 34 40 24 ${i === 3 ? "k" : ""};t ${-60 + i * 36} 24 24 16 V`),
    N(8, (i) => `b ${-54 + (i % 4) * 36} ${-20 + Math.floor(i / 4) * 40} 0 32 34 ${[2, 5].includes(i) ? 48 : 16} ${[2, 5].includes(i) ? "k" : ""}`),
    "b 0 0 0 130 90 10;b 0 0 10 122 84 30;b 0 0 40 130 90 6;b 0 50 14 70 6 22 k;b 30 0 46 30 40 3 k",
    N(8, (i) => `b ${-86 + i * 11} 0 0 10 34 ${12 + i * 7}`) + ";" + N(3, (i) => `b ${26 + i * 28} 0 0 26 34 ${[18, 38, 60][i]} ${i === 1 ? "k" : ""}`),
    "a -20 30 30 30 .5;robot -50 0 1;robot 60 20 .5"],
  recuperacion: ["cabinet -40 -10 30;doc 50 10 feliz;doc 60 50 ok",
    "b 0 0 -10 260 100 10;b -84 0 0 60 64 44;b -36 0 0 26 64 44 k;b 2 0 0 40 64 44;b 44 0 0 30 64 44 k;b 88 0 0 46 64 44;b -52 0 20 3 84 70;b 24 0 20 3 84 70",
    "b 0 10 -10 260 190 10;cabinet -70 -40 20;b 60 -40 0 76 58 90 k;r 34 86 14 36 -11;r 34 86 48 70 -11;l -70 36 .3 -70 70 .3 -30 70 .3;l 60 -8 .3 60 70 .3 30 70 .3;b 0 70 0 56 40 8;b 0 70 8 40 28 4;b 2 72 12 40 28 4",
    "b 0 10 -10 270 120 10;" + N(9, (i) => `b ${-92 + (i % 3) * 3} ${10 + (i % 2) * 4} ${i * 7} 46 56 6`) + ";booth 0 0;" + N(3, (i) => `b 90 10 ${i * 7} 46 56 6 ${i === 2 ? "k" : ""}`) + ";a -62 34 -34 34 .5;a 32 34 62 34 .5",
    "a -46 24 -28 24 .5;a 28 24 46 24 .5;doc -66 0 worry;booth 0 0;doc 70 0 feliz",
    "l -60 -40 5 30 -50 5 60 30 5 -30 50 5 -60 -40 5;l -30 50 5 30 -50 5;b -60 -40 0 40 30 5;g -60 -40 5.200 26 3;b 30 -50 0 40 30 5;g 30 -50 5.200 26 3;b 60 30 0 40 30 5 k;b -30 50 0 40 30 5;g -30 50 5.200 26 3",
    "a 20 60 -30 60 .5;a -20 78 30 78 .5;cabinet -50 0 0;robot 50 20 .9",
    "b 0 0 0 80 100 5;g 0 -14 5.200 54 5;c 16 30 5 15 5 k;c 16 30 44 15 8;c 16 30 52 7 22",
    "b 0 0 0 160 60 14;" + N(5, (i) => i === 2 ? "b -4 0 44 6 46 40 d" : `b ${-60 + i * 28} 0 14 6 46 40`) + ";b 66 0 60 6 46 40 k",
    N(3, (i) => `b ${-56 + i * 56} 0 0 50 50 90 ${i === 1 ? "k" : ""};r ${-74 + i * 56} ${-38 + i * 56} 50 74 25;o ${-56 + i * 56} 25 28 7 ${i === 1 ? "" : "k"}`)],
  agentes: ["b 0 0 -10 290 210 10;tools -20 -84;cabinet 90 -60 0;ld -62 -40 .3 62 -40 .3 62 60 .3 -62 60 .3 -62 -40 .3;robot 0 10;console -104 30;gate 96 74",
    "c 0 0 -8 104 8;lf 78 0 .3 55 55 .3 0 78 .3 -55 55 .3 -78 0 .3 -55 -55 .3 0 -78 .3 55 -55 .3 78 0 .3;c 78 0 0 13 14;c 0 78 0 13 14 k;c -78 0 0 13 14;c 0 -78 0 13 14;robot 0 0 .8",
    "tools 0 0", "b 0 0 -10 230 210 10;l -40 0 .3 -80 0 .3;l 0 -40 .3 0 -76 .3;l 40 0 .3 80 0 .3;l 0 40 .3 0 80 .3;b 0 0 0 68 68 26 k;h 0 0 26 18 6;server -84 0 60;db 0 -80 18;chip 86 0 40;msg 0 86 feliz",
    "l -90 0 3 -20 0 3;l -20 0 3 10 -44 3 80 -44 3;ld -20 0 3 80 0 3;ld -20 0 3 10 44 3 80 44 3;box -70 6 ok;b 84 -44 0 30 30 30 k;b 84 0 0 30 30 18;b 84 44 0 30 30 18",
    "l 0 -20 .3 0 30 .3;l -70 30 .3 70 30 .3;robot 0 -40 1;robot -70 40 .45;robot 0 54 .45;robot 70 40 .45",
    "a 10 50 -34 50 .5;cabinet 40 -10 20;robot -60 0 .6;b -60 70 0 40 30 4 k",
    "b 0 10 -10 260 170 10;b -20 -20 34 130 84 6;b -76 -54 0 8 8 34;b 36 -54 0 8 8 34;b -76 14 0 8 8 34;b 36 14 0 8 8 34;b -50 -20 40 34 46 4 !;g -50 -20 44.200 22 4 !;b -6 -20 40 34 46 4 k !;bin 84 60;b 74 58 32 20 16 14;arc 20 0 84 50 90 40",
    N(10, (i) => `b -50 0 ${i * 7} 60 70 6`) + ";a -8 40 24 40 .5;b 62 0 0 60 70 7 k;g 62 0 7.200 40 4",
    "b 0 0 60 150 96 8;b -66 -40 0 8 8 60;b 66 -40 0 8 8 60;b -66 40 0 8 8 60;b 66 40 0 8 8 60;b -30 0 0 44 50 30;b 24 0 0 44 50 40 k;b -20 0 68 40 30 4 !;c 36 0 68 9 14 !",
    "gate 20 0;box -60 10 worry",
    "cinta 0 0 200;b -46 0 40 10 50 50 k;b 50 0 40 10 50 50 k;b 0 0 40 24 24 20",
    "b 0 0 -10 140 140 10;b -62 0 0 16 140 70;b 0 -62 0 140 16 70;robot 6 6 .6;b 62 8 0 16 124 18;b 0 62 0 108 16 18",
    N(4, (i) => `b ${-60 + i * 40} 0 0 38 50 ${12 + i * 14} ${i === 2 ? "k" : ""}`) + ";c 60 0 54 3 52;b 78 0 84 36 4 22 k"],
  plataforma: ["b 0 0 -10 220 130 10;b 0 0 0 150 72 34;p -48 0 34 20 14 3;b 0 0 34 32 32 14 k;c 48 0 34 18 14;c 48 0 74 18 30;c 48 0 104 7 12;r -62 -44 8 24 36;r -30 -12 8 24 36;r 2 20 8 24 36;r 34 52 8 24 36",
    "b 10 0 -10 280 210 10;l -40 0 .3 50 0 .3;l 50 -72 .3 50 72 .3;l 50 -72 .3 80 -72 .3;l 50 0 .3 80 0 .3;l 50 72 .3 80 72 .3;booth -50 0;torre 100 -72 3;torre 100 0 4 62 1;torre 100 72 40;box -108 20 feliz",
    "b 0 10 -10 230 200 10;" + [-60, 0, 60].map((y, i) => llave(-20, y + 10, 0, [[10, 24], [16, 36], [24, 36]][i], i === 1 ? "k" : "")).join(";") + ";b 84 -50 0 36 36 30;b 84 10 0 36 36 50 k;b 84 70 0 36 36 22",
    "torre -50 0 3 62;b 50 0 0 44 44 40 k;c 50 0 40 12 12;l -28 0 .3 28 0 .3",
    "b 0 0 -10 230 170 10;l -96 -46 .3 40 -46 .3;l -96 36 .3 20 36 .3;b 54 -46 0 24 24 16;b 54 36 0 70 60 44 k;c -96 -46 0 6 6;c -96 36 0 6 6",
    "b 0 0 30 150 90 7;b -60 -34 0 8 8 30;b 60 -34 0 8 8 30;b -60 34 0 8 8 30;b 60 34 0 8 8 30;c -36 0 37 22 4 !;c -36 0 41 13 3 k !;c 36 0 37 22 4 !;c 36 0 41 13 3 d !",
    "msg -60 -10 ok;msg -40 50 ok;l -36 -8 .3 40 -8 .3;l -20 50 .3 40 50 .3 40 -8 .3;b 60 -4 0 44 44 30 k",
    "b -30 0 0 90 90 34;h -30 0 34 28 6;p -30 0 60 26 20 6 k !;p 60 -20 0 26 20 6;p 66 44 0 26 20 6",
    "b 0 -30 60 16 60 14;c 0 6 48 8 26 k;c 0 -30 74 12 8;ld 0 6 46 0 6 20;c 0 6 30 4 5 !;c 0 6 0 24 18 !;h 0 6 18 20 !",
    "b 0 0 0 80 24 100;o 0 12 66 28;l 0 12.500 66 16 12.500 80;r -22 22 12 28 12;b 66 6 0 20 20 40 k",
    N(3, (i) => `b ${20 - i * 20} ${20 - i * 20} ${i * 16} 80 96 7 ${i === 2 ? "k" : ""}`) + ";t -20 -20 39 26 v3"],
  evaluacion: ["b 0 0 -10 250 170 10;b 0 -60 0 210 18 14;b -80 -30 0 40 18 14;b -40 0 0 34 18 14 k;b 20 30 0 90 18 14;b 84 60 0 40 18 14 k;ld -104 -76 .3 -104 76 .3",
    "b 0 0 -10 210 180 10;" + N(9, (i) => `b ${-64 + (i % 3) * 64} ${-52 + Math.floor(i / 3) * 52} 0 52 42 6 ${i === 4 ? "k" : ""};g ${-64 + (i % 3) * 64} ${-52 + Math.floor(i / 3) * 52} 6.200 34 3`),
    "robot -36 0 1;doc 40 20 ok;doc 60 60 worry",
    "b 0 0 -10 240 110 10;" + [40, 56, 34].map((h, i) => `b ${-90 + i * 26} 0 0 24 40 ${h}`).join(";") + ";" + [48, 62, 16].map((h, i) => `b ${30 + i * 26} 0 0 24 40 ${h} ${i === 2 ? "k" : ""}`).join(";") + ";b 82 0 16 24 40 18 d;ld -8 -46 .3 -8 46 .3",
    "b 0 0 0 48 48 56 k;t 0 0 56 24 1;b -50 0 0 48 48 38;t -50 0 38 24 2;b 50 0 0 48 48 22;t 50 0 22 24 3",
    "l -80 40 .3 -40 40 .3 -40 -20 .3 20 -20 .3 20 30 .3 80 30 .3;c -80 40 0 11 10;c -40 -20 0 11 10;c 20 30 0 11 10;c 80 30 0 13 20 k;c -40 40 0 7 6;c 20 -20 0 7 6",
    "cinta 0 0 200;b -20 0 40 46 46 50 k;b 40 0 40 26 24 5;b 80 0 40 26 24 5;b -78 0 40 26 24 5 d",
    N(5, (i) => `b -36 -16 ${i * 7} 80 60 6`) + ";" + N(5, (i) => `b 44 30 ${i * 7} 80 60 6 ${i === 4 ? "k" : ""}`),
    "b -44 0 0 74 90 16;t -44 0 16 46 A;b 44 0 0 74 90 16 k;t 44 0 16 46 B", "arc 60 30 0 0 90 60;buzon 0 0 1;msg 66 36 feliz"],
};
export const obj = (cat, i, W, H, o) => { const t = OBJETOS[cat][i]; if (!t) throw new Error(`Falta el objeto ${i} de ${cat}`); return escena(t, W, H, o); };
