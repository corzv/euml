// Vocabulario de historieta de eUML en línea clara: personas de proporción adulta, globos que abrazan el texto,
// cartelas, golpes de sonido y muebles planos. Sin rasgos de manga: ni tramas, ni líneas de foco, ni ojos grandes.
// Siempre en papel claro. Todo devuelve SVG en coordenadas de la viñeta.
import { lines } from "../i18n.mjs";
export const f = (v) => (+v).toFixed(1);
let semilla = 7;
export const rnd = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

/* ---------- texto medido ---------- */
// Avance real de IBM Plex Sans Condensed 700, en milésimas de em (medido en Chrome)
const AV = {"0":540,"1":540,"2":540,"3":540,"4":540,"5":540,"6":540,"7":540,"8":540,"9":540," ":212,"a":516,"b":550,"c":468,"d":550,"e":508,"f":341,"g":499,"h":540,"i":262,"j":266,"k":524,"l":277,"m":808,"n":540,"o":508,"p":550,"q":550,"r":367,"s":455,"t":342,"u":540,"v":490,"w":756,"x":501,"y":496,"z":466,"A":618,"B":602,"C":589,"D":630,"E":549,"F":528,"G":646,"H":654,"I":397,"J":506,"K":630,"L":480,"M":738,"N":654,"O":642,"P":595,"Q":642,"R":610,"S":556,"T":527,"U":630,"V":598,"W":884,"X":612,"Y":579,"Z":546,"á":516,"é":508,"í":262,"ó":508,"ú":540,"ñ":540,"Á":618,"É":549,"Í":397,"Ó":642,"Ú":630,"Ñ":654,"¿":447,"?":452,"¡":292,"!":292,".":284,",":284,":":304,";":304,"…":816,"(":304,")":304,"\"":452,"'":244,"-":360,"+":540,"=":540,"/":422};
export const ancho = (t, s) => [...t].reduce((a, c) => a + (AV[c] ?? 540), 0) * s / 1000;
const LH = 1.1;
const renglones = (txt, cx, cy, s, cls) => txt.map((t, i) => `<text class="${cls}" x="${f(cx)}" y="${f(cy + (i - (txt.length - 1) / 2) * s * LH + s * 0.34)}" font-size="${s}" text-anchor="middle">${t}</text>`).join("");

// Globo: la forma se calcula con el ancho de cada renglón, así el margen es parejo aunque el texto cambie.
// cola: punto al que apunta. tipo: habla, grito (picos) o piensa (nubecita y bolitas).
export function globo(cx, cy, txt, cola, { s = 20, tipo = "habla", aire = 10 } = {}) {
  txt = lines(txt, (r) => ancho(r, s));
  const n = tipo === "grito" ? 2.1 : 3.2, alto = txt.length * s * LH;
  const esq = txt.map((t, i) => { const y0 = -alto / 2 + i * s * LH, y1 = y0 + s * LH; return [ancho(t, s) / 2 + aire, Math.max(Math.abs(y0), Math.abs(y1)) - s * 0.12 + aire * 0.5]; });
  const maxW = Math.max(...esq.map((e) => e[0])), maxH = Math.max(...esq.map((e) => e[1]));
  // Busca la superelipse de menor área que contiene todas las esquinas
  let mejor = null;
  for (let a = maxW * 1.02; a < maxW * 1.6; a += 1) {
    let b = maxH * 1.04; for (const [x, y] of esq) b = Math.max(b, y / Math.pow(Math.max(1e-6, 1 - Math.pow(x / a, n)), 1 / n));
    if (!mejor || a * b < mejor[0] * mejor[1]) mejor = [a, b];
  }
  const [a, b] = mejor, P = (t, q = 1) => { const c = Math.cos(t), d = Math.sin(t); return [cx + Math.sign(c) * a * q * Math.abs(c) ** (2 / n), cy + Math.sign(d) * b * q * Math.abs(d) ** (2 / n)]; };
  const M = 720, per = [0]; for (let i = 1; i <= M; i++) { const u = P(((i - 1) / M) * Math.PI * 2), v = P((i / M) * Math.PI * 2); per.push(per[i - 1] + Math.hypot(v[0] - u[0], v[1] - u[1])); }
  const L = per[M], alArco = (l) => { l = ((l % L) + L) % L; let i = 1; while (per[i] < l) i++; return ((i - (per[i] - l) / (per[i] - per[i - 1] || 1)) / M) * Math.PI * 2; };
  const arcoDe = (t) => per[Math.round((((t / (Math.PI * 2)) % 1 + 1) % 1) * M)];
  // Ángulo del parámetro cuyo punto queda hacia la cola
  const hacia = (c) => { let k = 0, m = Infinity; for (let i = 0; i < M; i++) { const u = P((i / M) * Math.PI * 2), g = Math.hypot(c[0] - u[0], c[1] - u[1]); if (g < m) { m = g; k = i; } } return (k / M) * Math.PI * 2; };
  const pt = (p) => f(p[0]) + "," + f(p[1]);
  let d = "", extra = "";
  if (tipo === "grito") {
    const k = 2 * Math.round(L / 34), base = cola ? arcoDe(hacia(cola)) : 0;
    for (let i = 0; i < k; i++) { const t = alArco(base + (i / k) * L), u = P(t), g = 13 + rnd() * 9, q = Math.hypot(u[0] - cx, u[1] - cy); d += (i ? "L" : "M") + pt(i === 0 && cola ? cola : i % 2 ? u : [u[0] + (u[0] - cx) / q * g, u[1] + (u[1] - cy) / q * g]); }
    d += "Z";
  } else {
    const N = 72, dir = cola ? hacia(cola) : 0;
    const abre = tipo === "habla" && cola;
    const l0 = arcoDe(dir) + (abre ? 9 : 0), l1 = arcoDe(dir) + L - (abre ? 9 : 0), t0 = alArco(l0), t1 = alArco(l1);
    for (let i = 0; i <= N; i++) d += (i ? "L" : "M") + pt(P(alArco(l0 + (l1 - l0) * i / N)));
    if (abre) { const u = P(t1), v = P(t0), m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], q = (r, g) => [(r[0] + cola[0]) / 2 + (m[1] - cola[1]) * g, (r[1] + cola[1]) / 2 - (m[0] - cola[0]) * g];
      d += `Q${pt(q(u, 0.1))} ${pt(cola)}Q${pt(q(v, 0.1))} ${pt(v)}`; }
    if (tipo === "piensa" && cola) { const o = P(dir); extra = [[0.28, 6], [0.62, 4], [0.9, 2.6]].map(([q, r]) => `<circle class="globo" cx="${f(o[0] + (cola[0] - o[0]) * q)}" cy="${f(o[1] + (cola[1] - o[1]) * q)}" r="${r}"/>`).join(""); }
    d += "Z";
  }
  return `<g data-ancho="${f(cx - a)} ${f(cx + a)}"><path class="globo" d="${d}"/>${extra}${renglones(txt, cx, cy, s, "voz")}</g>`;
}
// Cartela de narración, del ancho exacto del texto
export function cartela(x, y, txt, s = 17) {
  txt = lines(txt, (r) => ancho(r, s));
  const w = Math.max(...txt.map((t) => ancho(t, s))) + 20, h = txt.length * s * LH + 11;
  return `<g data-ancho="${x} ${f(x + w)}"><rect class="cartela" x="${x}" y="${y}" width="${f(w)}" height="${f(h)}"/>` + txt.map((t, i) => `<text class="narra" x="${x + 10}" y="${f(y + 6 + s * 0.86 + i * s * LH)}" font-size="${s}">${t}</text>`).join("") + "</g>";
}
export const golpe = (t, x, y, s = 50, a = -8) => `<text class="golpe" font-size="${s}" text-anchor="middle" transform="translate(${x},${y}) rotate(${a}) skewX(-8)">${t}</text>`;


export const trazos = (d, g = 2.4) => `<path class="trz" style="stroke-width:${g}" d="${d}"/>`;
// Destello: rayitas cortas y parejas alrededor de algo que suena o aparece
export function destello(cx, cy, rx, ry, n = 16, largo = 16, de = 0, a = Math.PI * 2) {
  let d = ""; for (let i = 0; i < n; i++) { const t = de + (i + 0.5) / n * a, c = Math.cos(t), s = Math.sin(t), l = largo * (i % 2 ? 0.6 : 1); d += `M${f(cx + c * rx)},${f(cy + s * ry)}L${f(cx + c * (rx + l))},${f(cy + s * (ry + l))}`; }
  return trazos(d, 2.6);
}

/* ---------- personas ---------- */
const TINTA = "#262624";
const codo = ([ax, ay], [bx, by], [cx, cy], r = 12) => { const u = Math.hypot(ax - bx, ay - by) || 1, v = Math.hypot(cx - bx, cy - by) || 1; return `M${f(ax)},${f(ay)}L${f(bx + (ax - bx) / u * r)},${f(by + (ay - by) / u * r)}Q${f(bx)},${f(by)} ${f(bx + (cx - bx) / v * r)},${f(by + (cy - by) / v * r)}L${f(cx)},${f(cy)}`; };
const miembro = (d, w, c) => `<path d="${d}" fill="none" stroke="${TINTA}" stroke-width="${w + 4.6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const GENTE = {
  alex: { sueter: "#cfcfca", pantalon: "#fbfaf6", zapato: "#3a3a37", pelo: "corto" },
  vera: { sueter: "#5c5c57", pantalon: "#e3e3de", zapato: "#fbfaf6", pelo: "chongo", lentes: true },
};
const CARA = {
  calma: ["M-3,-10q3,-2 6,-1M9,-11q3,-1.500 5,0", "M4,11q4,3 8,0"],
  risa: ["M-4,-11q3,-3 7,-1M8,-12q3,-2 6,1", "M3,9q5,7 10,0z"],
  duda: ["M-3,-9q3,-1 6,0M8,-14q3,-3 6,-1", "M5,12q3,-2 7,-1"],
  apuro: ["M-4,-9q3,-4 7,-4M8,-13q4,0 6,3", "M4,13q4,-4 8,0"],
  susto: ["M-4,-13q3,-4 7,-3M8,-15q4,-1 6,2", "M8,9.500a2.800,3.600 0 1 0 .1,0z"],
};
// x, y: punto entre los pies. Alto natural: 300. brazos: [[codo], [mano]] en coordenadas de la figura
export function persona(x, y, { s = 1, quien = "alex", cara = "calma", flip = false, cabeza = 0, tras = [[-46, -186], [-40, -146]], frente = [[44, -186], [38, -146]], piernas = [[-13, -78, -15, -9], [13, -78, 15, -9]], trae = "", traeTras = "", suda = false } = {}) {
  const g = GENTE[quien], [cejas, boca] = CARA[cara], piel = "#fff";
  const mano = ([mx, my]) => `<circle cx="${mx}" cy="${my}" r="7.500" fill="${piel}" stroke="${TINTA}" stroke-width="2.3"/>`;
  const brazo = (h, [c, m], atras) => { const u = Math.hypot(m[0] - c[0], m[1] - c[1]) || 1, e = [m[0] - (m[0] - c[0]) / u * 9, m[1] - (m[1] - c[1]) / u * 9], n = [(m[1] - c[1]) / u * 8, -(m[0] - c[0]) / u * 8], q = [e[0] - (m[0] - c[0]) / u * 3, e[1] - (m[1] - c[1]) / u * 3];
    return mano(m) + miembro(codo(h, c, e), 16, g.sueter).replace(/stroke-linecap="round"/g, 'stroke-linecap="butt"') + `<path d="M${f(e[0] - n[0])},${f(e[1] - n[1])}L${f(e[0] + n[0])},${f(e[1] + n[1])}" stroke="${TINTA}" stroke-width="2.3" stroke-linecap="round"/><path d="M${f(q[0] - n[0])},${f(q[1] - n[1])}L${f(q[0] + n[0])},${f(q[1] + n[1])}" stroke="${TINTA}" stroke-width="1.2" opacity=".6"/>` + (atras ? "" : `<circle cx="${h[0]}" cy="${h[1]}" r="10.3" fill="${g.sueter}"/>`); };
  const pie = (px, py) => `<path d="M${px - 9},${py + 9}v-9q0,-5 7,-5h7q3,5 12,6q6,1 6,8z" fill="${g.zapato}" stroke="${TINTA}" stroke-width="2.3" stroke-linejoin="round"/>`;
  const pierna = ([kx, ky, px, py], cx) => pie(px, py) + miembro(codo([cx, -146], [kx, ky], [px, py - 6], 16), 21, g.pantalon).replace(/stroke-linecap="round"/g, 'stroke-linecap="butt"') + `<path d="M${px - 11},${py - 6}h22" stroke="${TINTA}" stroke-width="2.3"/>`;
  const pelo = g.pelo === "corto"
    ? `<path d="M-20,3 C-27,-12 -22,-29 -6,-33 C8,-37 22,-29 20,-13 C15,-20 8,-20 1,-18 C-5,-16.500 -10,-13 -11,-6 C-11,-1 -13,4 -15,6 Z" fill="${TINTA}" stroke="${TINTA}" stroke-width="2" stroke-linejoin="round"/>`
    : `<circle cx="-16" cy="-32" r="10" fill="#a4a49e" stroke="${TINTA}" stroke-width="2.3"/><path d="M-20,7 C-28,-12 -20,-31 -3,-32 C13,-33 22,-22 19,-9 C12,-13 6,-20 3,-23 C-1,-15 -8,-10 -12,-7 C-12,-1 -12,6 -15,12 Z" fill="#a4a49e" stroke="${TINTA}" stroke-width="2.3" stroke-linejoin="round"/>`;
  return `<g transform="translate(${f(x)},${f(y)}) scale(${flip ? -s : s},${s})">` +
    brazo([-26, -226], tras, true) + traeTras + pierna(piernas[0], -12) + pierna(piernas[1], 12) +
    `<path d="M-6,-240 L-6,-262 H10 L10,-240 Z" fill="${piel}" stroke="${TINTA}" stroke-width="2.3"/>` +
    `<path d="M-13,-243 C-30,-240 -36,-234 -36,-220 L-30,-138 Q0,-131 30,-138 L36,-220 C36,-234 30,-240 17,-243 Q2,-232 -13,-243 Z" fill="${g.sueter}" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<path d="M-13,-243 Q2,-226 17,-243 M-30,-146 Q0,-139 30,-146" fill="none" stroke="${TINTA}" stroke-width="1.6"/>` +
    trae + brazo([27, -225], frente) +
    `<g transform="translate(2,-277) rotate(${cabeza})"><path d="M-17,-8 C-17,-28 18,-30 19,-8 C20,9 14,23 4,24 C-8,25 -17,10 -17,-8 Z" fill="${piel}" stroke="${TINTA}" stroke-width="2.4"/>` +
    `<path d="M-14,-1 c-7,-4 -10,8 -2,9" fill="${piel}" stroke="${TINTA}" stroke-width="2.1" stroke-linecap="round"/>` + pelo +
    `<circle cx="1" cy="-3" r="2.200" fill="${TINTA}"/><circle cx="12" cy="-3" r="2.200" fill="${TINTA}"/>` + (g.lentes ? `<circle cx="0.500" cy="-3" r="6.800" fill="none" stroke="${TINTA}" stroke-width="1.8"/><circle cx="13.500" cy="-3" r="6" fill="none" stroke="${TINTA}" stroke-width="1.8"/><path d="M-6,-4 l-8,-1" stroke="${TINTA}" stroke-width="1.8"/>` : "") +
    `<path d="M7,-1 q5,5 -0.500,6.500" fill="none" stroke="${TINTA}" stroke-width="2" stroke-linecap="round"/><path d="${cejas}" fill="none" stroke="${TINTA}" stroke-width="2" stroke-linecap="round"/><path d="${boca}" fill="${cara === "risa" || cara === "susto" ? TINTA : "none"}" stroke="${TINTA}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
    (suda ? `<path d="M27,-22 l9,-7 M29,-12 l12,-1 M-26,-26 l-9,-7 M-30,-15 l-11,-2" fill="none" stroke="${TINTA}" stroke-width="2.2" stroke-linecap="round"/>` : "") + `</g></g>`;
}

/* ---------- cosas planas para el lugar ---------- */
const caja = (x, y, w, h, c = "#fff", g = 2.4, r = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${TINTA}" stroke-width="${g}"/>`;
export const plano = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
export const piso = (W, H, y, c = "#d9d9d4") => plano(0, y, W, H - y, c) + trazos(`M0,${y}H${W}`, 2);
export const ventana = (x, y, w, h) => caja(x, y, w, h, "#fff") + `<path d="M${x},${y + h * 0.78}h${w * 0.18}v${-h * 0.28}h${w * 0.2}v${h * 0.12}h${w * 0.16}v${-h * 0.34}h${w * 0.2}v${h * 0.26}h${w * 0.26}V${y + h}H${x}Z" fill="#dcdcd7" stroke="${TINTA}" stroke-width="1.5"/>` + trazos(`M${x + w / 2},${y}v${h}M${x},${y + h * 0.4}h${w}`, 2.2) + caja(x - 6, y + h, w + 12, 7);
export const mesa = (x, y, w, h) => caja(x + 14, y + 10, 12, h - 10, "#c4c4be") + caja(x + w - 26, y + 10, 12, h - 10, "#c4c4be") + caja(x + 26, y + 10, w - 52, 26, "#ecece7") + caja(x, y, w, 11, "#fff");
export const laptop = (x, y, w = 74) => caja(x, y - w * 0.62, w, w * 0.6, "#a4a49e", 2.4, 4) + `<circle cx="${x + w / 2}" cy="${y - w * 0.32}" r="4" fill="#fff"/>` + caja(x - 5, y - 5, w + 10, 5, "#fff", 2);
export const taza = (x, y, s = 1) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M11,-14 q10,0 8,7 q-2,5 -9,4" fill="none" stroke="${TINTA}" stroke-width="2.4"/><path d="M-10,-18 H12 L10,0 H-8 Z" fill="#fff" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/></g>`;
export const planta = (x, y, s = 1) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M0,-34 C-30,-44 -34,-74 -26,-88 C-10,-78 -2,-60 0,-34 C0,-66 4,-92 18,-104 C28,-84 20,-56 0,-34 C14,-48 30,-54 42,-50 C38,-36 20,-30 0,-34" fill="#bcbcb6" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-20,-34 H20 L14,0 H-14 Z" fill="#fff" stroke="${TINTA}" stroke-width="2.4" stroke-linejoin="round"/></g>`;
export const repisa = (x, y, w) => { let o = "", u = x + 8, i = 0; for (const [a, h] of [[12, 40], [9, 46], [14, 36], [10, 44], [16, 30], [9, 42], [12, 38], [14, 45]]) { if (u + a > x + w - 10) break; o += caja(u, y - h, a, h, ["#fff", "#c4c4be", "#ecece7", "#8c8c87"][i++ % 4], 2); u += a + (i === 4 ? 12 : 1); } return o + caja(x, y, w, 7); };
export const papeles = (x, y, n, w = 70) => { let o = ""; for (let i = 0; i < n; i++) o += `<rect x="${f(x + (rnd() - 0.5) * 12)}" y="${f(y - 7 * (i + 1))}" width="${w}" height="7" fill="${i % 4 === 2 ? "#dcdcd7" : "#fff"}" stroke="${TINTA}" stroke-width="1.7" transform="rotate(${f((rnd() - 0.5) * 5)} ${x + w / 2} ${y - 7 * i})"/>`; return o; };
export const hoja = (x, y, a = 0, s = 1) => `<g transform="translate(${x},${y}) rotate(${a}) scale(${s})"><path d="M-17,-22 H10 L17,-15 V22 H-17 Z" fill="#fff" stroke="${TINTA}" stroke-width="2.200" stroke-linejoin="round"/><path d="M-10,-9 H8 M-10,-1 H10 M-10,7 H4" stroke="#8c8c87" stroke-width="2"/></g>`;

