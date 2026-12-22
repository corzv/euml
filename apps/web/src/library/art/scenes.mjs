// Dibujos de la propuesta: historietas, láminas y portadas de estante. Vocabulario en historieta.mjs, objetos en propuesta-objetos.mjs.
import * as k from "./iso-kit.mjs";
import { mk } from "./pieces.mjs";
import { t as tr } from "../i18n.mjs";
import { f, globo, cartela, golpe, destello, trazos, persona, plano, piso, ventana, mesa, laptop, taza, planta, repisa, papeles, hoja } from "./comic.mjs";
import { objeto, limites, escena, conector, torre, hueco, buzon, OBJETOS } from "./objects.mjs";

// Viñeta de marco recto. El ritmo lo dan los anchos distintos, no la inclinación
let nid = 0;
export function vineta({ W, H = 330, tono = "#fbfaf6", fondo = "", fit, caja, draw, encima = "", fuera = "", label }) {
  const id = "vn" + ++nid; let arte = "";
  if (draw) { const [bx, by, bw, bh] = caja || [20, 20, W - 40, H - 40], P = k.fitProjection(fit, bw, bh, { pad: 0 }); P.origin = [P.origin[0] + bx, P.origin[1] + by]; arte = draw(mk(P), P); }
  // Un texto traducido puede ser más ancho: el globo se recorre lo justo para no salirse de la viñeta
  const cabe = (h) => h.replace(/<g data-ancho="(\S+) (\S+)">/g, (_, x0, x1) => { const dx = Math.max(0, 7 - x0) || Math.min(0, W - 7 - x1); return dx ? `<g transform="translate(${f(dx)},0)">` : "<g>"; });
  [fondo, arte, encima, fuera] = [fondo, arte, encima, fuera].map((h) => cabe(h || ""));
  return `<svg class="vineta" viewBox="0 0 ${W} ${H}" style="--w:${W}" role="img" aria-label="${label}"><clipPath id="${id}"><rect width="${W}" height="${H}" rx="3"/></clipPath><g clip-path="url(#${id})"><rect width="${W}" height="${H}" fill="${tono}"/>${fondo}${arte}${encima}</g><rect class="marco" x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="3"/>${fuera}</svg>`;
}
export const fila = (...v) => `<div class="fila" style="--cols:${v.map((x) => /--w:(\d+)/.exec(x)[1] + "fr").join(" ")}">${v.join("")}</div>`;
export const nota = (x, y, a, t, s = 14) => { t = tr(t); const w = t.length * s * 0.6 + 16; return `<g transform="translate(${x},${y}) rotate(${a})"><rect width="${f(w)}" height="${s + 13}" fill="#fff" stroke="#262624" stroke-width="1.8"/><text x="8" y="${s + 4}" class="mono" font-size="${s}">${t}</text></g>`; };
export const cable = (m, P, pts) => `<path class="cl" d="${pts.slice(1).map((p, i) => k.segment(pts[i], p, P)).join("")}"/>`;
export const circulo = (x, y, r, c) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r}" fill="${c}"/>`;

/* ---------- adaptador de proveedores ---------- */
export function comicAdaptador() {
  const a = vineta({ W: 640, tono: "#ecece7", label: "Oficina. Vera entra con una hoja y avisa que cambian de proveedor; Alex, detrás de su escritorio, no lo puede creer",
    fondo: piso(640, 330, 282) + ventana(40, 84, 130, 104) + planta(590, 306, 0.82), encima: persona(242, 312, { s: 0.72, cara: "duda", frente: [[46, -188], [22, -168]], tras: [[-48, -188], [-26, -160]] }) + mesa(118, 218, 236, 90) + laptop(216, 218, 78) + taza(150, 218, 0.95) +
      persona(500, 314, { s: 0.78, quien: "vera", flip: true, cara: "calma", frente: [[54, -196], [84, -214]], trae: "" }) + hoja(428, 142, -8, 0.95) + globo(430, 40, ["Cambiamos", "de proveedor."], [478, 94], { s: 19 }) + globo(262, 48, ["¿Otra vez?"], [246, 84], { s: 21 }) + cartela(14, 14, ["Lunes, 9:00"], 18) });
  const b = vineta({ W: 360, tono: "#d9d9d4", label: "Una clavija redonda que no entra en un conector triangular", fondo: circulo(180, 190, 122, "#f4f4f2"),
    fit: [[-34, -34, 0], [34, 34, 0], [-34, 34, 0], [34, -34, 0], [0, 0, 112]], caja: [92, 86, 176, 206],
    draw: (m, P) => { const c = m.at([0, 0, 104]), d = `M${f(c[0])},${f(c[1])} C${f(c[0] - 6)},${f(c[1] - 60)} ${f(c[0] + 60)},${f(c[1] - 50)} ${f(c[0] + 70)},-20`; return m.S(k.slabOf({ x: -34, y: -34, w: 68, d: 68, r: 5 }, 0, 34, P, 4, 1), { tone: "hi", lit: true }) + hueco(P, 0, 0, 34, 23, 3) + `<path class="cable" d="${d}"/><path class="cable2" d="${d}"/>` + m.S(k.cylinder(0, 0, 17, 62, 16, P, 40, 0.5), { tone: "hi", lit: true }) + `<g class="dk">${m.S(k.cylinder(0, 0, 25, 78, 24, P, 40, 0.8), { tone: "hi" })}</g>`; },
    encima: destello(180, 206, 74, 26, 12, 20) + golpe("¡TOC!", 74, 92, 46, -12) + golpe("¡TOC!", 296, 146, 34, 8) });
  const c = vineta({ W: 400, tono: "#fbfaf6", label: "Alex entre dos pilas de papeles con condiciones por proveedor", fondo: piso(400, 330, 288, "#ecece7"),
    encima: persona(202, 330, { s: 0.86, cara: "apuro", suda: true, cabeza: -4, tras: [[-66, -246], [-26, -290]], frente: [[66, -246], [30, -290]] }) + mesa(30, 246, 340, 96) + papeles(48, 246, 15, 76) + papeles(276, 246, 20, 76) + laptop(160, 246, 84) + nota(40, 112, -7, "if (a) {") + nota(262, 84, 5, "else if (b)") + nota(22, 66, 4, "catch (e)", 13) + cartela(14, 14, ["Tres días después"], 18) });
  const d = vineta({ W: 600, tono: "#ecece7", label: "Aparece la pieza que faltaba: un adaptador con tres formas de conector", fondo: `<path d="M0,330 V232 L600,150 V330Z" fill="#dcdcd7"/>`,
    fit: [[-62, -34, 0], [62, 34, 0], [-62, 34, 0], [62, -34, 0], [0, 0, 60]], caja: [140, 84, 320, 226],
    draw: (m, P) => { const pl = { x: -62, y: -30, w: 124, d: 60, r: 6 }; return m.halo(pl, 0, 4, 8) + m.S(k.slabOf(pl, 0, 30, P, 5, 1.2), { tone: "hi", lit: true }) + m.L(k.planOutline(k.insetPlan(pl, 5), 30, P, 5), { tone: "lo" }) + [0, 1, 2, 3, 4].map((i) => m.S(k.slabOf({ x: -50 + i * 21, y: 30, w: 15, d: 2, r: 0.5 }, 9, 12, P, 2), { tone: "mid", crease: "none" })).join("") + [[-38, 3], [0, 4], [38, 40]].map(([x, n], i) => { const q = conector(m, P, x, 0, 30, 15, 12, n, { tone: "hi", lit: i !== 1 }); return i === 1 ? `<g class="dk">${q}</g>` : q; }).join(""); },
    encima: destello(300, 196, 196, 124, 22, 20) + cartela(14, 14, ["Hasta que alguien puso una sola pieza en medio"], 18) + golpe("¡CLAC!", 508, 104, 54, 6) });
  const e = vineta({ W: 580, H: 350, tono: "#fbfaf6", label: "El agente trabaja con un solo cable hacia el adaptador y tres proveedores detrás", fit: [...k.boxCorners({ x: -250, y: -120, w: 500, d: 250 }, -18, 0), [-190, 10, 150], [170, -80, 90]], caja: [16, 50, 548, 290], draw: (m, P) => tablero(m, P),
    encima: globo(346, 50, ["Hoy contestó", "otro proveedor."], [214, 96], { s: 22 }) });
  const g = vineta({ W: 420, H: 350, tono: "#dcdcd7", label: "Vera pregunta cuánto código cambió y Alex contesta que una línea", fondo: piso(420, 350, 304, "#c4c4be") + ventana(150, 116, 120, 96),
    encima: persona(118, 334, { s: 0.74, quien: "vera", cara: "calma", frente: [[42, -190], [20, -176]] }) + persona(316, 334, { s: 0.74, cara: "risa", flip: true, frente: [[50, -192], [44, -222]] }) + taza(284, 168, 0.9) + globo(116, 50, ["¿Cuánto código", "cambió?"], [122, 102], { s: 21 }) + globo(318, 54, ["Una línea."], [312, 102], { s: 21 }) });
  return fila(a, b) + fila(c, d) + fila(e, g);
}

/* ---------- principios ---------- */
export function comicAcople() {
  const suelo = { x: -90, y: -70, w: 180, d: 140, r: 8 }, base = (m, P) => m.S(k.slabOf(suelo, -8, 8, P, 5, 1), { tone: "mid" });
  const antes = vineta({ W: 560, H: 380, tono: "#dcdcd7", label: "Alex jala un bloque y la torre completa se mueve", fondo: piso(560, 380, 318, "#c4c4be"), fit: [...k.boxCorners(suelo, -8, 0), [0, 0, 150]], caja: [232, 60, 306, 304],
    draw: (m, P) => base(m, P) + objeto("jenga 0 0 1", m, P), encima: persona(118, 364, { s: 0.94, cara: "susto", suda: true, frente: [[58, -192], [118, -176]], tras: [[-54, -214], [-74, -254]] }) + globo(206, 46, ["Solo cambié", "un botón."], [150, 92], { s: 23 }) + trazos("M262,150 q-12,18 0,36 M250,156 q-8,12 0,24 M518,140 q12,18 0,36 M530,146 q8,12 0,24", 2.6) + golpe("CRAC", 462, 66, 58, 6) });
  const despues = vineta({ W: 440, H: 380, tono: "#fbfaf6", label: "Las mismas piezas en repisas propias: Alex cambia una y las demás no se enteran", fondo: piso(440, 380, 318, "#ecece7"), fit: [...k.boxCorners(suelo, -8, 0), [0, 0, 80]], caja: [16, 92, 270, 270],
    draw: (m, P) => base(m, P) + [[-70, -56], [-14, -56], [-70, 4], [42, -56], [-14, 4], [42, 4]].sort((p, q) => p[0] + p[1] - q[0] - q[1]).map(([x, y]) => { const act = x === 42 && y === 4, b = m.S(k.slabOf({ x: x + 4, y: y + 6, w: 24, d: 32, r: 2 }, act ? 56 : 8, 26, P, 3, 0.5), { tone: "hi", lit: true }); return m.S(k.slabOf({ x, y, w: 32, d: 44, r: 3 }, 0, 8, P, 3, 0.5), { tone: "mid" }) + (act ? hueco(P, x + 16, y + 22, 8, 9, 4) + `<g class="dk">${b}</g>` : b); }).join(""),
    encima: persona(350, 364, { s: 0.94, cara: "calma", flip: true, frente: [[56, -200], [116, -184]] }) + cartela(14, 14, ["Sale una pieza, entra otra", "y nadie más se mueve"], 18) });
  return fila(antes, despues);
}

/* ---------- básicos: Observer en tres actos ---------- */
export function comicObserver() {
  const fit = [[-80, -50, 0], [80, 50, 0], [-80, 50, 0], [80, -50, 0], [0, 0, 80]], grupo = [[-62, 8], [-6, 32], [52, 44]];
  const doc = (m, x, y, mood) => m.critter(x, y, { kind: "doc", mood, s: 1.15, arms: [[-12, -12], [12, -12]] });
  const a = vineta({ W: 380, tono: "#dcdcd7", label: "Tres suscriptores preguntan sin parar si ya hay novedades", fit, caja: [40, 112, 300, 200],
    draw: (m, P) => buzon(m, P, 0, -46) + doc(m, -62, 8, "angry") + doc(m, -6, 32, "worry") + doc(m, 52, 44, "angry"), encima: globo(66, 74, ["¿Ya?"], [86, 124], { s: 25 }) + globo(166, 44, ["¿Ya?"], [148, 164], { s: 32 }) + globo(306, 288, ["¿Ya?"], [230, 238], { s: 25 }) });
  const b = vineta({ W: 260, tono: "#fbfaf6", label: "El buzón ofrece avisar", fondo: circulo(130, 216, 98, "#ecece7"), fit: [[-30, -30, 0], [30, 30, 0], [-30, 30, 0], [30, -30, 0], [0, 0, 72]], caja: [58, 126, 144, 180], draw: (m, P) => buzon(m, P, 0, 0, true), encima: globo(130, 56, ["Dejen su dirección.", "Yo les aviso."], [130, 122], { s: 21 }) });
  const c = vineta({ W: 360, tono: "#ecece7", label: "Llega un evento y los tres reciben su mensaje a la vez", fit, caja: [30, 112, 300, 200],
    draw: (m, P) => { const s = m.at([0, -46, 66]); return buzon(m, P, 0, -46, true) + grupo.map(([x, y]) => doc(m, x, y, "feliz")).join("") + grupo.map(([x, y], i) => { const t = m.at([x, y, 62]), X = s[0] - 24 + (t[0] - s[0] + 26) * [0.5, 0.52, 0.6][i], Y = Math.min(s[1], t[1]) - [18, 4, -12][i];
      return trazos(`M${f(s[0] - 22)},${f(s[1] + i * 5)} Q${f(X)},${f(Y - 14)} ${f(t[0] + 4)},${f(t[1] - 8)}`, 2.2) + `<g transform="translate(${f(0.2 * (s[0] - 22) + 0.5 * X + 0.3 * (t[0] + 4) - 12)},${f(0.2 * s[1] + 0.5 * (Y - 14) + 0.3 * (t[1] - 8) - 9)}) rotate(${-14 + i * 14}) scale(.9)"><rect width="26" height="17" rx="2" fill="#fff" stroke="#262624" stroke-width="2.2"/><path d="M1,1 L13,10 L25,1" fill="none" stroke="#262624" stroke-width="2"/></g>`; }).join(""); },
    encima: golpe("¡DING!", 262, 66, 52, 5) + cartela(14, 14, ["Un evento,", "tres avisos"], 18) });
  return fila(a, b, c);
}

/* ---------- distribuidos: saga ---------- */
export function comicSaga() {
  const mostrador = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="120" fill="#fff" stroke="#262624" stroke-width="2.4"/><rect x="${x - 8}" y="${y - 10}" width="${w + 16}" height="12" rx="2" fill="#a4a49e" stroke="#262624" stroke-width="2.4"/>` + trazos(`M${x + 16},${y + 18}h${w - 32}M${x + 16},${y + 34}h${w - 32}`, 1.6);
  const billete = (x, y, a) => `<g transform="translate(${x},${y}) rotate(${a})"><rect x="-19" y="-11" width="38" height="22" rx="2" fill="#fff" stroke="#262624" stroke-width="2.2"/><circle r="6" fill="#c4c4be" stroke="#262624" stroke-width="1.8"/></g>`;
  const a = vineta({ W: 390, H: 340, tono: "#ecece7", label: "Vera paga en el mostrador y Alex recibe el dinero", fondo: piso(390, 340, 294) + repisa(212, 142, 126),
    encima: persona(96, 326, { s: 0.8, quien: "vera", cara: "risa", frente: [[52, -196], [94, -196]] }) + persona(292, 330, { s: 0.8, cara: "risa", flip: true, frente: [[50, -196], [78, -206]] }) + mostrador(210, 226, 164) + billete(196, 168, -10) + globo(270, 40, ["¡Pago recibido!"], [294, 84], { s: 22 }) });
  const b = vineta({ W: 320, H: 340, tono: "#d9d9d4", label: "El estante está vacío", fondo: circulo(160, 204, 128, "#f4f4f2"), fit: limites(ESTANTE), caja: [66, 96, 188, 222], draw: (m, P) => objeto(ESTANTE, m, P), encima: golpe("¡VACÍO!", 160, 74, 58, -5) });
  const c = vineta({ W: 290, H: 340, tono: "#fbfaf6", label: "Alex devuelve el cobro y cancela el pedido", fondo: piso(290, 340, 294, "#ecece7"),
    encima: persona(72, 330, { s: 0.74, quien: "vera", cara: "calma" }) + persona(218, 332, { s: 0.74, cara: "duda", flip: true, frente: [[50, -188], [92, -178]] }) + billete(134, 200, 8) + globo(150, 50, ["Te devuelvo el cobro", "y cancelo el pedido."], [208, 100], { s: 19 }) });
  return fila(a, b, c);
}
export const ESTANTE = "b 0 -14 0 120 5 116;b 0 6 0 120 40 6;b -32 6 6 28 26 24 d;b 24 6 6 28 26 24 d;b 0 6 54 120 40 5;b -32 6 59 28 26 24 d;b 24 6 59 28 26 24 d;b 0 6 110 120 40 6";

/* ---------- agentes ---------- */
export function comicHarness() {
  const a = vineta({ W: 340, tono: "#dcdcd7", label: "Un modelo solo en un cuarto vacío", fondo: piso(340, 330, 250, "#c4c4be"), fit: [[-40, -40, 0], [40, 40, 0], [-40, 40, 0], [40, -40, 0], [0, 0, 134]], caja: [140, 108, 180, 206], draw: (m) => m.robot(0, 0, { arm: "down" }), encima: globo(146, 58, ["Sé qué hacer,", "pero no tengo", "con qué."], [204, 126], { s: 21, tipo: "piensa" }) });
  const b = vineta({ W: 660, tono: "#fbfaf6", label: "Alex y Vera acercan las herramientas, la memoria y los permisos", fondo: piso(660, 330, 250, "#ecece7"), fit: [[-140, -60, 128], [-140, 20, 0], [150, -80, 100], [170, 40, 0], [20, 70, 0]], caja: [130, 34, 400, 280],
    draw: (m) => m.cabinet(-150, -70, 22) + m.toolboard(0, -96) + m.robot(10, 20, { arm: "down" }) + m.gate(84, 24), encima: persona(84, 322, { s: 0.82, cara: "calma", frente: [[56, -196], [104, -196]], tras: [[-30, -190], [10, -176]] }) + persona(606, 322, { s: 0.8, quien: "vera", flip: true, cara: "risa", frente: [[56, -200], [100, -206]] }) + golpe("¡CLAC!", 104, 50, 40, -8) + golpe("¡CLAC!", 478, 66, 38, 7) + cartela(230, 290, ["Todo lo que rodea al modelo es el harness"], 17) });
  return fila(a, b);
}

/* ---------- fallas de la ficha ---------- */
export const FALLA_ESC = [
  "b 0 0 -10 270 110 10;b -84 0 0 50 50 44;b -84 0 44 50 50 44 d;b 0 0 0 50 50 44 k;b 0 0 44 50 50 18 d;b 84 0 0 50 50 44;b 84 0 44 50 50 66 d;ld -120 26 44 120 26 44 !",
  "b 0 0 -10 230 150 10;torre -56 -34 3 64;torre 56 -34 40 64 1;a -56 -8 -56 22 .5;a 56 -8 56 22 .5;doc -56 44 feliz 1.3;doc 56 44 worry 1.3",
  "b 0 0 -10 290 110 10;b 104 0 0 60 70 100 k;r 86 122 12 78 35;o 104 35 88 5;box -108 6 angry 1.2;box -64 6 worry 1.2;box -20 6 angry 1.2;box 24 6 worry 1.2",
  "cabinet 0 0 30;c 4 48 86 9 4 k !;b 26 48 86 34 5 4 k !;b 38 53 86 4 8 4 k !",
];
export const fallaIso = (i, W, H) => escena(FALLA_ESC[i], W, H, { pad: 10 });

/* ---------- portadas de estante ---------- */
const ISLA = {
  principios: ["b 0 0 -14 170 170 14", "jenga 0 0 1;tree -52 52 .7;b 58 58 0 22 22 16"],
  basicos: ["b 0 0 -14 210 190 14", OBJETOS.basicos[2]],
  estructuras: ["b 8 8 -14 210 210 14", OBJETOS.estructuras[5]],
  algoritmos: ["b 0 0 -14 230 170 14", OBJETOS.algoritmos[2].replace(/ 0 0 23/g, " -30 0 23") + ";ld -90 34 .3 90 34 .3;p 0 46 0 11 22 3 k;c -90 34 0 5 5;c 90 34 0 5 5"],
  arquitecturas: ["b 0 0 -14 230 200 14", OBJETOS.arquitecturas[1] + ";tree 104 76 .5"],
  distribuidos: ["b -4 4 -14 210 210 14", OBJETOS.distribuidos[5]],
  modelos: ["b 0 0 -14 220 180 14", OBJETOS.modelos[1].replace(/^[^;]+;/, "")],
  recuperacion: ["b 0 0 -14 200 180 14", "cabinet -36 -20 30;doc 46 0 feliz;doc 62 48 ok;b -50 66 0 30 24 5 k"],
  agentes: ["b 0 0 -14 230 200 14", "tools -20 -80;ld -62 -40 .3 62 -40 .3 62 60 .3 -62 60 .3 -62 -40 .3;robot 0 10;console -86 40;chip 86 -40 40;box 82 50 feliz"],
  plataforma: ["b 0 0 -14 220 180 14", "l 0 0 .3 -70 0 .3;l 20 0 .3 70 -56 .3;b -10 0 0 70 120 30;torre 76 -58 3 60;torre 76 0 4 60 1;torre 76 58 40 60;p -4 -40 30 13 9 3;b -4 0 30 22 22 9 k;c -4 40 30 13 9"],
  evaluacion: ["b 0 0 -14 230 180 14", OBJETOS.evaluacion[0].replace(/^[^;]+;/, "")],
  pruebas: ["b 0 0 -14 200 180 14", "b -10 -10 0 120 120 26;b -10 -10 26 80 80 26;b -10 -10 52 40 40 26 k;doc 70 66 feliz"],
  maquina: ["b 0 0 -14 210 190 14", "chip -40 -30 90;b 60 -30 0 20 80 26;b 86 -30 0 14 80 26 k;l 6 -30 .3 50 -30 .3;l -40 20 .3 -40 60 .3 20 60 .3;console 40 66"],
  red: ["b 0 0 -14 220 200 14", "l -70 40 .3 -10 -20 .3 60 -50 .3;ld -10 -20 .3 50 40 .3 60 -50 .3;console -76 50;c -10 -20 0 20 18 k;c 50 40 0 20 18;server 70 -60 76;msg 6 60 feliz 1.2"],
  http: ["b 0 0 -14 220 190 14", "console -76 10;server 76 -30 90;a -50 -30 40 -30 .5 k;a 40 20 -40 20 .5;doc 10 60 feliz;msg 0 -50 ok"],
  navegador: ["b 0 0 -14 200 180 14", "b 0 -30 0 150 12 110;b 0 -23 84 130 3 14;b -34 -23 14 50 3 60 k;b 34 -23 44 60 3 30;b 34 -23 14 60 3 22;doc 40 50 feliz;box -40 50 feliz"],
  apis: ["b 0 0 -14 220 190 14", "b -50 -20 0 24 130 70;r -60 -40 0 44 45;b 50 -60 0 50 40 40;b 50 -6 0 50 40 40 k;b 50 48 0 50 40 40;a -96 10 -70 10 .5;msg -80 60 feliz"],
  modelosdb: ["b 0 0 -14 210 190 14", "db -50 -40 30;db 40 -50 24;b 50 40 0 60 60 8;g 50 40 8.300 40 4;b -40 50 0 50 10 40;b -40 62 0 50 10 32 k"],
  garantias: ["b 0 0 -14 210 180 14", "cabinet -40 -30 20;c 60 -40 0 26 40;c 60 40 0 26 60 k;a 60 -8 60 10 .5"],
  entrega: ["b 0 0 -14 230 190 14", "b -50 -40 0 90 50 34;b -50 14 0 90 50 34 k;b -50 -14 34 90 50 34;b 66 -30 0 14 14 130;b 30 -30 124 110 10 8;ld -10 -30 124 -10 -30 80 !;box 60 60 feliz"],
  ataques: ["b 0 0 -14 220 200 14", "b -10 -30 0 130 100 80;r -60 -26 0 52 21;r 10 40 28 56 21;h 20 -40 80 18 4;msg -40 66 angry 1.2;msg 30 76 angry 1.2;box 86 10 angry"],
  defensa: ["b 0 0 -14 210 190 14", "b -10 -30 0 110 90 100;b -10 17 14 84 4 72;c -10 24 46 18 6 k;gate 50 60;doc -70 66 feliz"],
};
// Islas unidas por un cable: cada una es una categoría. Devuelve el dibujo y dónde va cada rótulo, en porcentaje
export function portada(cats, { W, H, paso = 212, sube = 0, onda = 0 }) {
  const sitio = cats.map((_, i) => { const u = (i % 2 ? 1 : -1) * onda + i * sube; return [i * paso + u, -i * paso + u]; });
  const partes = cats.map((c, i) => ISLA[c].map((t) => [t, ...sitio[i]]));
  const P = k.fitProjection(partes.flat().flatMap(([t, x, y]) => limites(t, x, y)), W, H, { pad: 14 }), m = mk(P);
  let hilo = ""; for (let i = 1; i < sitio.length; i++) { const [a, b] = sitio[i - 1], [c, d] = sitio[i], q = [[a, b, -14], [c, b, -14], [c, d, -14]]; hilo += `<path class="hilo" d="${k.pathOf(q.map((z) => k.iso(z, P)))}"/><path class="hilo2" d="${k.pathOf(q.map((z) => k.iso(z, P)))}"/><path class="hilo3" d="${k.pathOf(q.map((z) => k.iso(z, P)))}"/>`; }
  const ord = cats.map((_, i) => i).sort((a, b) => sitio[a][0] + sitio[a][1] - sitio[b][0] - sitio[b][1]);
  const svg = k.figureSvg({ width: W, height: H, label: "", body: [hilo + ord.map((i) => `<g class="isla" style="--i:${i}">${partes[i].map(([t, x, y]) => objeto(t, m, P, x, y)).join("")}</g>`).join("")] }).replace('role="img" aria-label=""', 'aria-hidden="true"');
  return { svg, rotulos: cats.map((c, i) => { const b = /b (\S+) (\S+) \S+ (\S+) (\S+)/.exec(ISLA[c][0]).slice(1).map(Number), [x, y] = k.iso([sitio[i][0] + b[0] + b[2] / 2, sitio[i][1] + b[1] + b[3] / 2, -14], P); return [c, x / W * 100, y / H * 100]; }) };
}

/* ---------- láminas ---------- */
// Números en círculo de tinta, anclados a un punto del mundo
const marcas = (P, list) => list.map(([n, p]) => { const [x, y] = k.iso(p, P); return `<g class="mk" data-step="${n}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"/><text x="${x.toFixed(1)}" y="${(y + 0.5).toFixed(1)}">${n}</text></g>`; }).join("");
export function lamina({ W = 1000, H = 540, fit, draw, marcas: ms = [], label, pad = 14 }) {
  const P = k.fitProjection(fit, W, H, { pad });
  return k.figureSvg({ width: W, height: H, label, body: [draw(mk(P), P) + marcas(P, ms)] });
}
export const rotTop = (P, x, y, z, t, s = 11, cls = "it") => `<g transform="${k.topMatrix([x, y], z, P)}"><text class="${cls}" font-size="${s}" text-anchor="middle" dominant-baseline="central">${t}</text></g>`;

// Tabla hash real: suma de códigos de letra módulo 8
export const CLAVES = ["ana", "luis", "sol", "iker", "eva", "hugo"];
export const casilla = (c) => [...c].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 8;
export function hashIso(marcas = []) {
  const B = { x: -220, y: -60, w: 440, d: 210, r: 10 };
  return lamina({ H: 520, marcas, label: "Tabla hash de ocho casillas; las claves que caen en la misma casilla se encadenan", fit: [...k.boxCorners(B, -18, 0), [0, -40, 50]],
    draw: (m, P) => { let o = m.bench(B, false); const cad = Array.from({ length: 8 }, () => []); CLAVES.forEach((c) => cad[casilla(c)].push(c));
      for (let i = 0; i < 8; i++) { const x = -200 + i * 50; const s = m.S(k.slabOf({ x, y: -44, w: 46, d: 40, r: 2 }, 0, 24, P, 3, 0.6), { tone: "hi", lit: true });
        o += `<g data-b="${i}" class="${cad[i].length ? "dk" : ""}">${s}</g>` + rotTop(P, x + 23, -24, 24, i, 17);
        cad[i].forEach((c, j) => { const y = 14 + j * 60; o += cable(m, P, [[x + 23, y - 18, 1], [x + 23, y, 1]]) + m.S(k.slabOf({ x: x + 1, y, w: 44, d: 42, r: 4 }, 0, 12, P, 4, 0.6), { tone: "hi", lit: true }) + rotTop(P, x + 23, y + 21, 12, c, 14); }); }
      return o; } });
}

export function hexagonalIso() {
  const hex = (r, z, h, P, m, dk) => { const s = m.S(k.cylinder(0, 0, r, z, h, P, 6, 1), { tone: "hi", lit: !dk }); return dk ? `<g class="dk">${s}</g>` : s; };
  const pt = (r, i, z) => [r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3), z];
  return lamina({ H: 640, label: "Arquitectura hexagonal en tres niveles: dominio arriba, puertos en medio y adaptadores en la base", fit: [...[0, 1, 2, 3, 4, 5].map((i) => pt(170, i, -8)), [0, 0, 236]],
    draw: (m, P) => { const guia = (r1, r2, z1, z2, l) => m.L(l.map((i) => k.segment(pt(r1, i, z1), pt(r2, i, z2), P)).join(""), { tone: "mid", dashed: true });
      const t = (n) => k.onTop(k.circleRing(0, 0, n, 6), 0.2, P, true);
      return hex(170, -8, 8, P, m) + m.L(t(96), { tone: "mid", dashed: true }) + m.server(-128, -20, 64) + m.db(20, -122, 17) +
        m.critter(126, -34, { kind: "msg", s: 1.1 }) + m.critter(-62, 112, { kind: "doc", mood: "feliz", s: 1.1 }) + m.chip(84, 62, 34) +
        guia(96, 78, 0, 92, [0, 1, 2, 3]) + hex(78, 92, 14, P, m) + [0, 1, 2, 3].map((i) => { const [x, y] = pt(66, i, 0); return m.S(k.cylinder(x, y, 6, 106, 6, P, 24), { tone: "hi", lit: true }); }).join("") +
        guia(50, 40, 106, 168, [0, 1, 2, 3]) + hex(40, 168, 34, P, m, true); },
    marcas: [[1, [0, 0, 240]], [2, [66, 0, 126]], [3, [150, 36, 14]]] });
}

export function ragIso() {
  const B = { x: -240, y: -104, w: 480, d: 208, r: 10 };
  return lamina({ H: 560, label: "Banco del archivero: la pregunta abre el cajón, el carro lleva fichas y un segundo lector las ordena antes del agente", fit: [...k.boxCorners(B, -18, 0), [-128, -94, 130], [190, 12, 136], [-226, 16, 110]],
    draw: (m, P) => m.bench(B, false) + m.rails(-118, 142) + m.cabinet(-128, -94, 30) + m.critter(-222, 22, { kind: "msg", mood: "ok", s: 1.3 }) + m.console_(-176, 16) + m.cart(-24, 5) +
      m.booth(34, -72) + m.cart(100, 2) + m.robot(196, 12, { arm: "reach" }),
    marcas: [[1, [-176, 16, 84]], [2, [-134, -30, 150]], [3, [56, -50, 112]], [4, [204, 4, 162]]] });
}

export function harnessIso() {
  const B = { x: -250, y: -140, w: 500, d: 290, r: 12 };
  return lamina({ H: 620, label: "Harness de agente: el modelo al centro y a su alrededor herramientas, memoria, permisos, contexto y registro", fit: [...k.boxCorners(B, -18, 0), [-60, -110, 120], [0, 0, 135], [-200, -100, 125]],
    draw: (m, P) => { const zona = { x: -72, y: -52, w: 144, d: 116, r: 12 };
      return m.bench(B, false) + `<g data-p="2">${m.cabinet(-226, -118, 26)}</g>` + `<g data-p="1">${m.toolboard(-52, -112)}</g>` + `<g data-p="5">${m.server(150, -118, 92)}</g>` +
        m.L(k.planOutline(zona, 0.2, P), { tone: "mid", dashed: true }) +
        cable(m, P, [[-188, -30, 0.3], [-188, 6, 0.3], [-72, 6, 0.3]]) + cable(m, P, [[2, -98, 0.3], [2, -52, 0.3]]) + cable(m, P, [[72, -20, 0.3], [170, -20, 0.3], [170, -78, 0.3]]) + cable(m, P, [[72, 40, 0.3], [140, 40, 0.3]]) + cable(m, P, [[-30, 64, 0.3], [-30, 100, 0.3], [-100, 100, 0.3]]) +
        `<g data-p="0">${m.robot(0, 4, { arm: "down", s: 1 })}</g>` + `<g data-p="3">${m.console_(-128, 98)}</g>` + `<g data-p="4">${m.gate(142, 32) + m.critter(212, 92, { kind: "box", mood: "worry", s: 0.95 })}</g>`; },
    marcas: [[1, [0, 4, 158]], [2, [4, -112, 116]], [3, [-186, -88, 150]], [4, [-128, 98, 92]], [5, [150, 40, 72]], [6, [170, -100, 122]]] });
}

// El tablero sirve para la viñeta, para la lámina y para la muestra donde se apagan proveedores (vivo)
export function tablero(m, P, vivo = false) {
  const B = { x: -250, y: -120, w: 500, d: 250, r: 12 }, ys = [-78, 5, 88], n = [3, 4, 40], act = (i) => !vivo && i === 1;
  let o = m.bench(B, false) + cable(m, P, [[-150, 5, 0.3], [-52, 5, 0.3]]);
  ys.forEach((y, i) => (o += `<g class="cb" data-cb="${i}">${cable(m, P, [[14, y, 0.3], [150, y, 0.3]])}</g>`));
  o += m.S(k.slabOf({ x: -52, y: -104, w: 66, d: 218, r: 6 }, 0, 30, P, 5, 1.2), { tone: "hi", lit: true }) + m.S(k.cylinder(-36, 5, 8, 30, 8, P, 32, 0.4), { tone: "hi", lit: true });
  ys.forEach((y, i) => (o += `<g class="cb" data-cb="${i}">${m.L(k.lineOnTop([-28, 5], [-10, y], 30.2, P), { tone: "mid", dashed: true })}</g><g class="tw${act(i) ? " dk" : ""}" data-tw="${i}">${conector(m, P, -4, y, 30, 13, 9, n[i], { tone: "hi", lit: !act(i) })}</g>`));
  const tw = (i) => `<g class="tw" data-tw="${i}">${torre(m, P, 172, ys[i], n[i], 66, act(i))}</g>`;
  return o + tw(0) + tw(1) + m.robot(-186, 5, { arm: "down" }) + tw(2);
}
const TAB = { H: 560, fit: [...k.boxCorners({ x: -250, y: -120, w: 500, d: 250 }, -18, 0), [-190, 10, 136], [170, -80, 90]] };
export const plataformaIso = () => lamina({ ...TAB, label: "Tu aplicación se conecta con un solo cable al adaptador, y el adaptador con tres proveedores de conectores distintos", draw: (m, P) => tablero(m, P), marcas: [[1, [-186, 5, 158]], [2, [-52, -100, 62]], [3, [172, -78, 104]]] });
export const respaldoIso = () => lamina({ ...TAB, label: "Tres proveedores detrás del adaptador; se apagan para ver cuál responde", draw: (m, P) => tablero(m, P, true) });

/* ---------- despiece: pisos que flotan, uno por componente ---------- */
export function despiece(pisos, label, { W = 430, H = 820, w = 156, d = 116, salto = 118 } = {}) {
  const n = pisos.length, zs = pisos.map((_, i) => (n - 1 - i) * salto), plan = { x: -w / 2, y: -d / 2, w, d, r: 6 };
  const P = k.fitProjection([...k.boxCorners(plan, -8, 0), ...k.boxCorners(plan, 0, (n - 1) * salto + 46)], W, H, { pad: 20 }), alto = k.iso([0, 0, 0], P)[1] - k.iso([0, 0, 1], P)[1];
  let o = "";
  for (let i = n - 1; i >= 0; i--) { const Q = { ...P, origin: [P.origin[0], P.origin[1] - zs[i] * alto] }, m = mk(Q), c = k.iso([w / 2, -d / 2, 0], Q);
    if (i < n - 1) { const g = [[-w / 2 + 8, d / 2 - 8], [w / 2 - 8, -d / 2 + 8]]; o += mk(P).L(g.map((p) => k.segment([...p, zs[i + 1]], [...p, zs[i] - 8], P)).join(""), { tone: "mid", dashed: true }); }
    o += `<g data-p="${i}">${m.S(k.slabOf(plan, -8, 8, Q, 5, 1), { tone: "hi", lit: true }) + m.L(k.planOutline(k.insetPlan(plan, 6), 0, Q, 4), { tone: "lo" }) + objeto(pisos[i], m, Q)}<g class="mk"><circle cx="${f(c[0] + 18)}" cy="${f(c[1])}" r="13"/><text x="${f(c[0] + 18)}" y="${f(c[1] + 0.5)}">${i + 1}</text></g></g>`; }
  return k.figureSvg({ width: W, height: H, label, body: [o] });
}

/* ---------- ciudad del catálogo: una construcción por categoría y un bloque por tema ---------- */
// Alturas por columna (x hacia abajo a la derecha, y hacia abajo a la izquierda): cada categoría tiene su silueta
const SILUETA = {
  principios: [[3, 2, 1], [2, 1, 0], [1, 0, 0]], basicos: [[5, 1, 1], [1, 1, 1], [1, 1, 1]], estructuras: [[4, 4, 4], [0, 0, 0], [0, 0, 0]], algoritmos: [[4, 0, 0], [3, 0, 0], [3, 2, 0]],
  arquitecturas: [[4, 1, 4], [1, 0, 1], [0, 0, 0]], distribuidos: [[3, 0, 3], [0, 0, 0], [3, 0, 3]], modelos: [[1, 1, 1], [1, 3, 1], [1, 1, 1]], recuperacion: [[2, 2, 2], [2, 1, 1], [0, 0, 0]],
  agentes: [[4, 4, 0], [4, 0, 0], [0, 0, 2]], plataforma: [[3, 3, 3], [1, 0, 1], [0, 0, 0]], evaluacion: [[0, 0, 5], [0, 3, 0], [2, 0, 0]],
};
function huecosDe(id, n) {
  const h = SILUETA[id].map((r) => [...r]), cel = () => h.flatMap((r, x) => r.map((a, y) => [x, y, a])); let t = cel().reduce((a, c) => a + c[2], 0);
  while (t < n) { const c = cel().filter((q) => q[2]).sort((a, b) => a[2] - b[2] || a[0] + a[1] - b[0] - b[1])[0]; h[c[0]][c[1]]++; t++; }
  while (t > n) { const c = cel().sort((a, b) => b[2] - a[2] || b[0] + b[1] - a[0] - a[1])[0]; h[c[0]][c[1]]--; t--; }
  return cel().flatMap(([x, y, a]) => Array.from({ length: a }, (_, z) => ({ x, y, z, cima: z === a - 1 })));
}
export function barrio(cats, { W, H, paso = 190, pad = 8 }) {
  const B = 38, G = 3, HZ = 27, L = 3 * B + 2 * G, R = L / 2 + 15, sitio = cats.map((_, i) => [i * paso, -i * paso]), plan = ([x, y]) => ({ x: x - R, y: y - R, w: 2 * R, d: 2 * R, r: 8 });
  const P = k.fitProjection(cats.flatMap((c, i) => [...k.boxCorners(plan(sitio[i]), -12, 0), ...k.boxCorners({ x: sitio[i][0] - L / 2, y: sitio[i][1] - L / 2, w: B, d: B }, 0, 5 * (HZ + 2) + 4)]), W, H, { pad }), m = mk(P);
  let hilo = ""; for (let i = 1; i < cats.length; i++) { const [a, b] = sitio[i - 1], [c, d] = sitio[i], q = k.pathOf([[a, b, -12], [c, b, -12], [c, d, -12]].map((z) => k.iso(z, P))); hilo += `<path class="hilo" d="${q}"/><path class="hilo2" d="${q}"/><path class="hilo3" d="${q}"/>`; }
  const orden = { 0: 0, 2: 1, 1: 2 };
  const una = (c, i) => { const [X, Y] = sitio[i], l = c.temas.map((t, j) => [t, j]).sort((a, b) => orden[a[0][2]] - orden[b[0][2]]), hs = huecosDe(c.id, l.length);
    // los primeros de la tanda van a la cima y al frente, donde se ven
    const cubos = [...hs].sort((a, b) => a.cima - b.cima || a.x + a.y - b.x - b.y).map((h, n) => ({ ...h, t: l[n][0], j: l[n][1] })).sort((a, b) => a.z - b.z || a.x + a.y - b.x - b.y);
    return `<g class="to" data-to="${c.id}">${m.S(k.slabOf(plan(sitio[i]), -12, 12, P, 5, 1), { tone: "hi", lit: true })}${cubos.map(({ x, y, z, t, j }) => { const x0 = X - L / 2 + x * (B + G), y0 = Y - L / 2 + y * (B + G), z0 = z * (HZ + 2), top = m.at([x0 + B / 2, y0 + B / 2, z0 + HZ]);
      return `<g class="cu" data-m="${c.id}-${j}" data-s="${t[2]}">${m.S(k.slabOf({ x: x0, y: y0, w: B, d: B, r: 3 }, z0, HZ, P, 3, 0.8), { tone: "hi", lit: true })}<path class="ok" d="M${f(top[0] - 7)},${f(top[1])}l5,4 9,-9"/></g>`; }).join("")}</g>`; };
  const svg = k.figureSvg({ width: W, height: H, label: "Construcciones de temas: " + cats.map((c) => `${c.nombre}, ${c.temas.length}`).join("; "), body: [hilo + cats.map((c, i) => una(c, i)).reverse().join("")] });
  return { svg, rotulos: cats.map((c, i) => { const [x, y] = k.iso([sitio[i][0] + R, sitio[i][1] + R, -12], P); return [c, x / W * 100, y / H * 100]; }) };
}
