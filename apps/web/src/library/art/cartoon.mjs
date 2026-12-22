// Caricatura clásica en blanco y negro para las historietas de eUML: ojos de corte de pastel, guantes, brazos de
// manguera, estirones, polvo y golpes. Personajes propios (Alex, Vera, Beto, Nia y el Zorro). Siempre en papel claro, en unidades de la viñeta.
import { t as tr } from "../i18n.mjs";
const T = "#262624", W = "#fff", f = (v) => (+v).toFixed(1), f3 = (v) => (+v).toFixed(3);
let sem = 11; const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
const ln = (d, w = 2.6, extra = "") => `<path d="${d}" fill="none" stroke="${T}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const fg = (d, c = W, w = 2.6) => `<path d="${d}" fill="${c}" stroke="${T}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const el = (x, y, a, b = a, c = W, w = 2.6) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${a}" ry="${b}" fill="${c}" stroke="${T}" stroke-width="${w}"/>`;

// Cinco siluetas distintas: [ancho, alto] del cuerpo, ropa y calzado. Sin guantes, sin nariz de bola y sin zapatones.
const GENTE = {
  alex: { ropa: "#d4d4cf", pantalon: "#8c8c87", zapato: T, talla: [0.9, 1.05], piel: W },
  vera: { ropa: "#5a5a55", pantalon: "#ecece7", zapato: W, talla: [0.92, 0.97], piel: W },
  beto: { ropa: "#fff", pantalon: "#5a5a55", zapato: T, talla: [1.28, 0.95], piel: W },
  nia: { ropa: "#a4a49e", pantalon: "#5a5a55", zapato: W, talla: [0.86, 0.93], piel: "#dededa" },
  zorro: { ropa: "#4a4a46", pantalon: "#33332f", zapato: T, talla: [0.84, 1], piel: "#c4c4be" },
};

/* ---------- mano con guante: apunta hacia +x ---------- */
export function mano(x, y, g = 0, tipo = "abierta", piel = W) {
  const dedos = { abierta: [[-38, 17], [0, 19], [36, 17], [108, 13]], puno: [], senala: [[0, 24]], pulgar: [[-90, 17]], cruz: [[-14, 20], [14, 20]] }[tipo];
  const linea = dedos.map(([a, l]) => { const r = a * Math.PI / 180; return `M${f(Math.cos(r) * 5)},${f(Math.sin(r) * 5)}L${f(Math.cos(r) * l)},${f(Math.sin(r) * l)}`; }).join("");
  return `<g transform="translate(${f(x)},${f(y)}) rotate(${g}) scale(.84)">${fg("M-16,-5.500 h8 v11 h-8z", piel)}<path d="${linea}" stroke="${T}" stroke-width="13.5" stroke-linecap="round"/>${el(0, 0, 10.5, 9.5, piel)}<path d="${linea}" stroke="${piel}" stroke-width="8.600" stroke-linecap="round"/>${tipo === "abierta" ? "" : ln("M5,-5 q4,2 0,3.500 q4,2 0,3.500 q4,2 0,3.500", 1.8)}</g>`;
}
const zapato = (x, y, g, c) => `<g transform="translate(${f(x)},${f(y)}) rotate(${g})">${fg("M-10,0 L-10,-13 Q-2,-17 7,-13 L22,-8 Q28,-6 27,0 Z", c)}${c === T ? "" : ln("M5,-13 l3,5 M11,-11 l3,5", 1.6)}<path d="M-11,0 h39" stroke="${T}" stroke-width="4" stroke-linecap="round"/></g>`;
const manguera = ([ax, ay], [bx, by], [kx, ky], w, c) => { const d = `M${f(ax)},${f(ay)}Q${f(kx)},${f(ky)} ${f(bx)},${f(by)}`; return `<path d="${d}" fill="none" stroke="${T}" stroke-width="${w + 5}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; };

/* ---------- caras ---------- */
const espiral = (x, y, r) => { let d = `M${f(x)},${f(y)}`; for (let i = 1; i < 34; i++) { const a = i * 0.52, q = r * i / 34; d += `L${f(x + Math.cos(a) * q)},${f(y + Math.sin(a) * q)}`; } return ln(d, 1.8); };
const pupila = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${T}"/><path d="M${x},${y} L${f(x + a * 1.3)},${f(y - b * 0.95)} L${f(x + a * 1.4)},${f(y - b * 0.15)}Z" fill="#fff"/>`;
const CARAS = {
  // [alto del ojo, tamaño de pupila, cejas, boca, párpado]
  calma: [14, 1, "M-4,-31 q8,-6 16,-2 M18,-34 q7,-3 12,2", () => ln("M0,17 Q14,25 25,14 M24,11 q4,2 3,6", 2.8), 0],
  feliz: [15, 1.1, "M-5,-34 q8,-9 17,-4 M18,-39 q8,-4 13,3", () => fg("M-6,12 Q12,20 28,8 Q29,30 12,31 Q-4,30 -6,12 Z", T) + `<path d="M-3,14.500 Q12,20.500 25.500,11 L25,16 Q12,24 -1,19Z" fill="#fff"/><path d="M4,28 Q12,20 21,26 Q14,31 4,28Z" fill="#a4a49e"/>`, 0],
  plan: [13, 1, "M-5,-27 q9,1 16,4 M18,-24 q7,-8 13,-6", () => ln("M2,19 Q16,20 27,9 M26,6 q4,2 4,7", 3), 1],
  panico: [23, 0.42, "M-8,-46 q7,-9 16,-6 M20,-52 q9,-2 13,6", () => fg("M-2,13 C-3,4 25,3 26,12 C29,40 -1,42 -2,13 Z", T) + `<path d="M3,31 Q12,20 22,30 Q13,39 3,31Z" fill="#a4a49e"/><path d="M2,11 Q12,7 22,10 L21,15 Q12,12 3,16Z" fill="#fff"/>`, 0],
  furia: [12, 0.8, "M-8,-32 L12,-21 M17,-21 L33,-33", () => fg("M-4,13 Q12,8 27,11 Q28,24 25,25 Q10,24 -3,27 Q-6,20 -4,13Z") + ln("M-4,19.500 Q12,17 27,18 M3,12 l0,14 M11,10.500 l0,14 M19,10.500 l0,14", 1.8), 0],
  mareo: [14, 0, "M-6,-32 q8,-6 15,3 M18,-31 q8,4 13,-3", () => ln("M-2,20 q5,-7 9,0 t9,0 t9,-3", 2.8) + fg("M10,21 q-1,14 6,13 q7,-1 3,-15", "#c4c4be", 2.2), 0],
  uff: [11, 0.8, "M-6,-25 q7,-7 15,-7 M18,-33 q7,1 12,8", () => fg("M9,15 a5,6 0 1 0 .1,0Z", T) + ln("M-2,3 q6,4 12,0", 1.6), 1],
};
const PELO = {
  alex: ["", fg("M-26,2 C-39,-20 -31,-49 -8,-50 C-14,-60 0,-70 14,-63 C7,-60 9,-55 13,-52 C22,-60 34,-54 33,-47 C28,-49 26,-46 27,-43 C33,-38 33,-30 31,-24 C22,-36 8,-35 -2,-38 C-6,-28 -17,-27 -18,-14 C-19,-6 -20,2 -26,2 Z", T)],
  vera: [fg("M-34,-52 a16,15 0 1 1 26,6 z", "#a4a49e") + ln("M-31,-60 q8,-6 16,0", 1.8), fg("M-27,10 C-42,-14 -32,-48 -4,-49 C18,-52 35,-38 32,-20 C24,-26 12,-34 6,-40 C0,-28 -14,-26 -18,-16 C-18,-4 -19,6 -27,10 Z", "#a4a49e")],
  beto: ["", fg("M-28,4 C-36,-12 -30,-26 -22,-27 C-20,-16 -20,-4 -23,6 Z", "#8c8c87")],
  nia: [[[-30, -14, 17], [-31, -36, 17], [-14, -52, 18], [8, -56, 18], [28, -44, 15], [-28, 8, 13]].map(([x, y, q]) => el(x, y, q, q, T, 0)).join(""), fg("M-26,-6 C-30,-34 -8,-44 8,-42 C24,-42 33,-32 31,-22 C20,-34 4,-34 -8,-30 C-16,-26 -18,-14 -26,-6 Z", T)],
};
const NARIZ = { alex: "M29,-7 L41,3 Q36,8 28,6", vera: "M30,-3 q8,2 5,7 q-3,3 -7,2", beto: "M28,-9 C40,-8 42,3 37,8 Q32,10 27,7", nia: "M29,-3 q9,3 4,8 q-3,2 -6,1" };
function cabeza(quien, cara, mira) {
  const [h0, q, ceja, boca, parpado] = CARAS[cara], [mx, my] = mira, h = h0 * 0.78, oy = -9 - (h - 11) * 0.6, piel = GENTE[quien].piel;
  const ojo = (x, a) => el(x, oy, a, h, W, 2.1) + (q ? pupila(x + mx * 1.8, oy + my * 3 + (parpado ? 2 : 0), +(a * 0.58 * Math.max(q, 0.6)).toFixed(1), +(h * 0.56 * Math.max(q, 0.55)).toFixed(1)) : espiral(x, oy, a * 0.95)) + (parpado ? fg(`M${x - a},${oy} A${a},${h} 0 0 1 ${x + a},${oy} Z`, quien === "nia" ? "#c4c4be" : "#e3e3de", 2.1) : "");
  const cejas = `<g transform="translate(0,${quien === "vera" ? -2 : 3})">${ln(ceja, quien === "beto" ? 4.6 : 3.2)}</g>`;
  if (quien === "zorro") return fg("M-24,-30 L-30,-66 L-4,-46 Z", piel) + fg("M-22,-38 L-26,-56 L-12,-46 Z", T, 1.5) + fg("M8,-47 L26,-68 L28,-34 Z", piel) + fg("M-29,-8 C-32,-38 -6,-50 10,-47 C24,-44 30,-32 33,-16 C44,-10 62,-4 66,4 C66,12 50,14 40,18 C28,34 0,36 -14,26 L-30,30 L-24,16 L-36,12 Z", piel)
    + fg("M34,6 C46,4 58,2 66,5 C64,13 50,14 40,18 C32,30 14,33 2,30 C12,22 22,10 34,6 Z", W, 1.8) + el(65, 2, 5.5, 4.6, T, 0) + ojo(6, 7.4) + ojo(22, 6.8) + cejas + ({ panico: fg("M30,18 q14,-4 18,-2 q-2,12 -14,14 z", T), furia: fg("M28,17 q14,-3 24,-5 q-4,10 -20,12 z") + ln("M36,16 l0,6 M43,14 l0,6", 1.6) }[cara] || ln("M30,20 Q44,18 54,9 M53,6 q4,2 3,6", 2.6));
  const cara0 = quien === "beto" ? "M-28,-12 C-32,-44 30,-48 31,-14 C31,-4 34,4 36,12 C38,34 14,40 -3,38 C-28,36 -28,10 -28,-12 Z" : quien === "alex" ? "M-25,-14 C-28,-43 28,-48 30,-14 C30,-4 30,2 28,8 C30,30 14,40 4,39 C-14,37 -24,14 -25,-14 Z" : "M-27,-13 C-31,-43 30,-46 31,-13 C31,-2 29,6 26,14 C20,30 10,35 1,35 C-18,33 -26,10 -27,-13 Z";
  const lentes = quien === "vera" ? `<g fill="none" stroke="${T}" stroke-width="2.8" stroke-linejoin="round"><rect x="-6" y="${f(oy - h - 3)}" width="20" height="${f(h * 2 + 6)}" rx="8"/><rect x="16" y="${f(oy - h - 3)}" width="17" height="${f(h * 2 + 6)}" rx="8"/><path d="M-6,${f(oy)} L-24,-6"/></g>` : "";
  const bigote = quien === "beto" ? fg("M34,8 C24,4 8,6 0,16 C10,15 16,19 22,17 C30,20 38,16 34,8 Z", "#8c8c87", 2.2) : "", aro = quien === "nia" ? el(-28, 15, 4, 5, W, 2) : "";
  return PELO[quien][0] + fg("M-23,-3 C-34,-8 -35,12 -22,10", piel) + aro + fg(cara0, piel) + PELO[quien][1] + ojo(5, 7.4) + ojo(22.5, 6.6) + lentes + fg(NARIZ[quien], piel, 2.4) + `<g transform="translate(2,3) scale(.86)">${boca()}</g>` + bigote + cejas;
}

/* ---------- cuerpo entero ---------- */
// (x, y): suelo entre los pies. Alto natural 240. manos: [x, y, giro, tipo] y codo opcional [kx, ky]
export function toon(x, y, { s = 1, quien = "alex", cara = "calma", flip = false, giro = 0, estira = [1, 1], lomo = 0, cab = [0, 0, 0], mira = [1, 0], m1 = [-44, -84, 100, "abierta"], m2 = [46, -84, 80, "abierta"], c1, c2, p1 = [-16, 0, 0], p2 = [16, 0, 0], r1, r2, tras = "", lleva = "", sudor = false, mareo = false } = {}) {
  const g = GENTE[quien], h1 = [-17 + lomo, -141], h2 = [19 + lomo, -140], cd = (h, m, l) => [(h[0] + m[0]) / 2 + l * 16, (h[1] + m[1]) / 2 + 20];
  const brazo = (h, m, c) => { const r = (m[2] || 0) * Math.PI / 180, fin = [m[0] - Math.cos(r) * 13, m[1] - Math.sin(r) * 13]; return manguera(h, fin, c, 10, quien === "beto" ? "#fff" : g.ropa) + mano(m[0], m[1], m[2], m[3], g.piel); };
  const pierna = (hx, p, r) => { const a = p[2] * Math.PI / 180, t = [p[0] + Math.sin(a) * 14, p[1] - Math.cos(a) * 14]; return manguera([hx, -76], t, r || [(hx + p[0]) / 2 + 9, (p[1] - 76) / 2 - 4], 13, g.pantalon) + zapato(...p, g.zapato); };
  const torso = `M${-15 + lomo},-150 C${-32 + lomo * 0.6},-140 -39,-96 -29,-76 Q0,-60 29,-76 C39,-98 ${33 + lomo * 0.6},-140 ${17 + lomo},-150 Z`;
  const [ta, th] = g.talla;
  const detalle = quien === "beto" ? fg(`M${-3 + lomo},-148 l8,0 l2,8 l-4,4 l8,40 l-8,10 l-8,-10 l2,-40 l-3,-4z`, T, 1.5) : quien === "nia" ? fg("M-20,-122 Q0,-116 22,-122 L26,-82 Q0,-72 -25,-82 Z", "#5a5a55", 2.2) + ln(`M-18,-122 L${-12 + lomo},-148 M20,-122 L${15 + lomo},-148`, 4) : "";
  const cola = quien === "zorro" ? fg("M-24,-84 C-70,-76 -92,-108 -84,-150 C-70,-136 -44,-134 -36,-112 C-30,-98 -26,-92 -20,-88 Z", "#c4c4be") + fg("M-84,-150 C-90,-128 -86,-116 -80,-108 C-74,-116 -66,-118 -60,-128 C-70,-134 -78,-140 -84,-150 Z", W, 2) : "";
  return `<g transform="translate(${f(x)},${f(y)}) scale(${flip ? -s : s},${s}) rotate(${giro}) scale(${f3(estira[0])},${f3(estira[1] * th)})">` + tras + cola + brazo(h1, m1, c1 || cd(h1, m1, -1)) + pierna(-13, p1, r1) + pierna(13, p2, r2) +
    `<g transform="scale(${ta},1)">` + fg("M-30,-84 Q-32,-62 -10,-62 L0,-68 L10,-62 Q32,-62 30,-84 Z", g.pantalon) + fg(torso, g.ropa) + ln("M-31,-83 Q0,-69 31,-83", 2) + detalle + (quien === "vera" || quien === "zorro" ? `<path d="M${-9 + lomo},-148 L${1 + lomo * 0.9},-128 L${12 + lomo},-148" fill="#fff" stroke="${T}" stroke-width="2.2" stroke-linejoin="round"/>` : ln(`M${-13 + lomo},-146 Q${2 + lomo},-136 ${15 + lomo},-146`, 2) + (quien === "alex" ? ln("M4,-140 l-2,16 M12,-140 l2,14", 1.8) + ln("M-16,-94 q18,8 36,0", 2) : "")) +
    `</g><g transform="translate(${2 + lomo + cab[0]},${-180 + cab[1]}) rotate(${cab[2]}) scale(1,${f3(1 / th)})">${cabeza(quien, cara, mira)}${sudor ? gotas(0, 0, [[-34, -40, -40], [-44, -20, -60], [44, -38, 40], [54, -18, 62]]) : ""}${mareo ? estrellas(4, -66) : ""}</g>` + lleva + brazo(h2, m2, c2 || cd(h2, m2, 1)) + `</g>`;
}

/* ---------- efectos ---------- */
export const gotas = (x, y, l) => l.map(([a, b, r, s = 1]) => `<path transform="translate(${x + a},${y + b}) rotate(${r}) scale(${s})" d="M0,-11 C5,-3 6,1 0,5 C-6,1 -5,-3 0,-11Z" fill="#fff" stroke="${T}" stroke-width="2.2"/>`).join("");
const cinco = (x, y, r, c = W, g = 0) => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + g, q = i % 2 ? r * 0.46 : r; d += (i ? "L" : "M") + f(x + Math.cos(a) * q) + "," + f(y + Math.sin(a) * q); } return fg(d + "Z", c, 2.2); };
export const estrellas = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="42" ry="12" fill="none" stroke="${T}" stroke-width="2" stroke-dasharray="7 7"/>` + cinco(x - 40, y - 2, 10, W, 0.2) + cinco(x + 6, y + 11, 13, T, -0.1) + cinco(x + 40, y - 4, 9, W, 0.3);
// Polvo: nube de bolas con un solo contorno y rizos por dentro
export function polvo(x, y, w, h = w * 0.55, n = 9, c = W) {
  const b = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = Math.min(w, h * 1.5) * (0.24 + rnd() * 0.1); return [x + Math.cos(a) * w * 0.36, y + Math.sin(a) * h * 0.3, r]; });
  return b.map(([a, d, r]) => `<circle cx="${f(a)}" cy="${f(d)}" r="${f(r + 2.6)}" fill="${T}"/>`).join("") + `<ellipse cx="${x}" cy="${y}" rx="${f(w * 0.4)}" ry="${f(h * 0.4)}" fill="${c}"/>` + b.map(([a, d, r]) => `<circle cx="${f(a)}" cy="${f(d)}" r="${f(r)}" fill="${c}"/>`).join("") +
    b.filter((_, i) => i % 2 === 0).map(([a, d, r], i) => ln(`M${f(a - r * 0.5)},${f(d + r * 0.1)} a${f(r * 0.5)},${f(r * 0.5)} 0 0 1 ${f(r)},0`, 2.2, `transform="rotate(${i * 47 - 60} ${f(a)} ${f(d)})"`)).join("");
}
export function estallido(cx, cy, R, r, n = 12, c = W, w = 3.2) { let d = ""; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + 0.13, q = i % 2 ? r : R * (0.8 + rnd() * 0.36); d += (i ? "L" : "M") + f(cx + Math.cos(a) * q * 1.12) + "," + f(cy + Math.sin(a) * q); } return fg(d + "Z", c, w); }
export const rayos = (cx, cy, c = "#d4d4cf", n = 14, R = 900) => { let d = ""; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.1, b = a + Math.PI / n; d += `M${cx},${cy}L${f(cx + Math.cos(a) * R)},${f(cy + Math.sin(a) * R)}L${f(cx + Math.cos(b) * R)},${f(cy + Math.sin(b) * R)}Z`; } return `<path d="${d}" fill="${c}"/>`; };
// Líneas de velocidad afiladas: [x, y, largo]; el ángulo es hacia dónde se fue quedando el aire
export const veloz = (l, a = 0) => l.map(([x, y, L, g = 5]) => `<path transform="translate(${x},${y}) rotate(${a})" d="M0,${-g / 2} L${L},0 L0,${g / 2} Q${-g},0 0,${-g / 2}Z" fill="${T}"/>`).join("");
export const tiembla = (l) => ln(l.map(([x, y, h, d]) => `M${x},${y} q${d * 11},${h / 2} 0,${h} M${x + d * 11},${y + 8} q${d * 8},${h / 2 - 8} 0,${h - 16}`).join(""), 2.8);
let nt = 0;
// Golpe de sonido con volumen: letra blanca, contorno grueso y sombra corrida, sobre un arco
export function pum(t, cx, cy, s = 60, { giro = -6, arco = 0.12, lleno = false } = {}) {
  t = tr(t);
  const id = "pm" + ++nt, L = t.length * s * 0.56, k = L * arco, d = `M${-L},${f(k * 2)} Q0,${f(-k * 2)} ${L},${f(k * 2)}`, tx = (c) => `<text class="pum ${c}" font-size="${s}" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${t}</textPath></text>`;
  return `<g transform="translate(${cx},${cy}) rotate(${giro})"><path id="${id}" d="${d}" fill="none"/><g transform="translate(${f(s * 0.06)},${f(s * 0.075)})">${tx("som")}</g>${tx(lleno ? "neg" : "bla")}</g>`;
}
export const banderin = (x, y, g, t) => `<g transform="translate(${x},${y}) rotate(${g})">${ln("M0,0 V-74", 4)}${fg(`M0,-74 q26,-12 48,0 t48,0 v36 q-24,12 -48,0 t-48,0z`)}<text x="48" y="-50" class="mono" font-size="15" text-anchor="middle">${t}</text></g>`;
export const mazo = (x, y, g, s = 1) => `<g transform="translate(${x},${y}) rotate(${g}) scale(${s})">${fg("M-6,0 h12 v130 h-12z", "#c4c4be")}${fg("M-52,-44 q-8,24 0,48 h104 q8,-24 0,-48z", "#8c8c87")}${ln("M-38,-44 q-7,24 0,48 M38,-44 q7,24 0,48", 2.2)}</g>`;
// Busto para globos en HTML: el mismo personaje, recortado del pecho para arriba
export const busto = (quien, cara, flip = false) => `<svg class="busto" viewBox="-62 -262 124 142" aria-hidden="true">${toon(-4 * (flip ? -1 : 1), 0, { quien, cara, flip, m1: [-52, -60, 100, "puno"], m2: [52, -60, 80, "puno"] })}</svg>`;
