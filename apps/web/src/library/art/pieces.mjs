// Piezas de la landing y de los patrones de eUML hechas con el kit de Anatomy (sólidos en coordenadas de mundo).
// Los personajes usan cuerpo sólido del kit y extremidades de línea con el mismo grosor que la silueta (--cw).
import * as k from "./iso-kit.mjs";

export const mk = (P) => {
  const at = (p) => k.iso(p, P);
  const S = (paths, style) => k.solidSvg(paths, style);
  const L = (d, style) => k.lineSvg(d, style);
  const D = (pts, style) => k.dotsSvg(pts, style);
  const f = (v) => (+v).toFixed(1);
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
  const halo = (plan, z = 0, h = 2, blur = 4) => `<path class="iso-halo" d="${k.haloOf(plan, z, h, P)}" style="filter:blur(${blur}px)"/>`;
  const rectY = (x0, x1, z0, z1, y) => k.segment([x0, y, z0], [x1, y, z0], P) + k.segment([x1, y, z0], [x1, y, z1], P) + k.segment([x1, y, z1], [x0, y, z1], P) + k.segment([x0, y, z1], [x0, y, z0], P);
  const rectX = (y0, y1, z0, z1, x) => k.segment([x, y0, z0], [x, y1, z0], P) + k.segment([x, y1, z0], [x, y1, z1], P) + k.segment([x, y1, z1], [x, y0, z1], P) + k.segment([x, y0, z1], [x, y0, z0], P);
  // Contenido dibujado en el plano de la cara +y (izquierda en pantalla): u a lo largo de x, v hacia abajo
  const onFaceY = (x, y, z, inner) => `<g transform="${k.sideMatrix([x, y], z, P, "left")}">${inner}</g>`;
  const onFaceX = (x, y, z, inner) => `<g transform="${k.sideMatrix([x, y], z, P, "right")}">${inner}</g>`;
  const ln = (d, cls = "cl") => `<path class="${cls}" d="${d}"/>`;
  const pts = (...p) => "M" + p.map((q) => f(q[0]) + "," + f(q[1])).join(" L");
  // Hueco en una cara +y: pared visible y fondo más oscuro (relieve hundido, no calcomanía)
  const recessY = (x0, x1, z0, z1, y, dep = 3) => {
    const a = at([x0, y, z1]), b = at([x1, y, z1]), c = at([x1, y, z0]), d = at([x0, y, z0]);
    const a2 = at([x0, y - dep, z1]), b2 = at([x1, y - dep, z1]), d2 = at([x0, y - dep, z0]);
    return `<path class="rc-floor" d="${pts(a, b, c, d)}Z"/>` +
      `<path class="rc-wall" d="${pts(a, b, b2, a2)}Z"/><path class="rc-wall2" d="${pts(a, a2, d2, d)}Z"/>` +
      `<path class="iso-line" data-tone="mid" d="${pts(a, b, c, d)}Z"/>`;
  };

  /* ---------- personajes ---------- */
  // Persona de línea: cabeza y torso rellenos con el papel de las caras, extremidades de un trazo.
  function person(x, y, { s = 1, armF = "M2,-49 L13,-42 L24,-46", armB = "M1,-49 L-6,-38 L-10,-27", flip = false, held = "" } = {}) {
    const [fx, fy] = at([x, y, 0]);
    const sc = P.scale * 1.3 * s;
    return `<g class="person" transform="translate(${f(fx)},${f(fy)}) scale(${flip ? -sc : sc},${sc})">` +
      `<ellipse class="psh" cx="2" cy="0" rx="15" ry="4.5"/>` + ln(armB) +
      ln("M0,-29 L-5,-15 L-7,-1 L-2,-1") + ln("M0,-29 L5,-15 L6,-1 L11,-1") +
      `<path class="pf" d="M-5,-50 Q0,-53 6,-50 L5,-29 Q0,-27 -4.5,-29 Z"/>` +
      `<circle class="pf" cx="2" cy="-63" r="10.5"/>` +
      `<circle class="pe" cx="5.5" cy="-64.5" r="1.5"/><circle class="pe" cx="10" cy="-64.5" r="1.5"/>` +
      `<path class="cl cl-thin" d="M5,-58.5 q2.6,2.2 5.2,0"/>` + held + ln(armF) + `</g>`;
  }
  // Símbolo personificado (documento, acción, mensaje): cuerpo sólido, cara en relieve impresa en su cara +y
  function critter(x, y, { base = 0, kind = "doc", mood = "ok", s = 1, legs = [[-4, 10], [4, 10]], arms = [[-9, 12], [9, 12]], dark = false } = {}) {
    const [w, d, h] = { doc: [24, 4, 34], box: [22, 20, 20], msg: [28, 4, 20] }[kind].map((v) => v * s);
    const leg = 12 * s, z0 = base + leg;
    const plan = { x: x - w / 2, y: y - d / 2, w, d, r: 1 };
    const yF = y + d / 2;
    let o = `<ellipse class="psh" cx="${f(at([x, y, base])[0])}" cy="${f(at([x, y, base])[1])}" rx="${f(w * P.scale * 0.55)}" ry="${f(w * P.scale * 0.18)}"/>`;
    // piernas: cadera, rodilla, pie con punta
    const hip = (dx) => at([x + dx * s, yF - d * 0.3, z0]);
    const legLine = (dx, [kx, ky]) => { const H = hip(dx), F = at([x + dx * s + kx * 0.2 * s, yF - d * 0.3, base]), K = [(H[0] + F[0]) / 2 + kx * 0.12 * P.scale, (H[1] + F[1]) / 2]; return ln(pts(H, K, F, [F[0] + 3.5 * P.scale * s, F[1]])); };
    o += legLine(-5, legs[0]) + legLine(5, legs[1]);
    // brazo de atrás
    const shB = at([x - w / 2, y, z0 + h * 0.55]), shF = at([x + w / 2, y, z0 + h * 0.55]);
    const arm = (S0, [ax, ay]) => { const sc = P.scale * s; const E = [S0[0] + ax * 0.75 * sc, S0[1] + ay * 0.4 * sc]; const W = [S0[0] + ax * sc, S0[1] + ay * sc]; return ln(pts(S0, E, W)); };
    o += arm(shB, arms[0]);
    o += `<g class="${dark ? "dk" : ""}">${S(k.slabOf(plan, z0, h, P, 2, 0.4), { tone: "hi", crease: "lo" })}</g>`;
    // cara en la cara +y
    const ex = w * 0.36, ex2 = w * 0.66, ey = -h * 0.74, my = -h * 0.56;
    const mouth = {
      ok: `<path class="fc" d="M${f(ex + 1)},${f(my)} q${f((ex2 - ex) / 2 - 1)},3 ${f(ex2 - ex - 2)},0"/>`,
      feliz: `<path class="fcf" d="M${f(ex)},${f(my - 1)} h${f(ex2 - ex)} q0,5 ${f(-(ex2 - ex) / 2)},5 q${f(-(ex2 - ex) / 2)},0 ${f(-(ex2 - ex) / 2)},-5Z"/>`,
      worry: `<path class="fc" d="M${f(ex)},${f(my + 1)} q2,-2.5 4,0 t4,0 t4,0"/>`,
      angry: `<path class="fc" d="M${f(ex + 1)},${f(my + 1)} h${f(ex2 - ex - 2)}"/>`,
    }[mood];
    const brows = mood === "worry" ? `<path class="fc" d="M${f(ex - 3)},${f(ey - 5)} l5,-2 M${f(ex2 + 3)},${f(ey - 5)} l-5,-2"/>` : mood === "angry" ? `<path class="fc" d="M${f(ex - 3)},${f(ey - 6)} l5,2.5 M${f(ex2 + 3)},${f(ey - 6)} l-5,2.5"/>` : "";
    const print = kind === "doc" ? `<path class="fl" d="M4,${f(-h * 0.36)} h${f(w - 8)} M4,${f(-h * 0.24)} h${f(w - 12)} M4,${f(-h * 0.12)} h${f(w - 10)}"/>`
      : kind === "msg" ? `<path class="fl" d="M1,${f(-h + 1)} L${f(w / 2)},${f(-h * 0.5)} L${f(w - 1)},${f(-h + 1)}"/>` : "";
    o += onFaceY(x - w / 2, yF, z0, print + `<ellipse class="fe" cx="${f(ex)}" cy="${f(ey)}" rx="1.7" ry="1.9"/><ellipse class="fe" cx="${f(ex2)}" cy="${f(ey)}" rx="1.7" ry="1.9"/>` + brows + mouth);
    o += arm(shF, arms[1]);
    return o;
  }

  /* ---------- agente ---------- */
  function robot(x, y, { arm = "down", s = 1 } = {}) {
    const q = (v) => v * s, o = [];
    o.push(halo({ x: x - q(26), y: y - q(26), w: q(52), d: q(52), r: q(26) }, 0, 2, 5));
    o.push(S(k.cylinder(x, y, q(24), 0, q(5), P, 56, 0.8), { tone: "mid" }));
    o.push(L(k.ring(x, y, q(20), q(5), P, 56), { tone: "faint" }));
    o.push(S(k.cylinder(x, y, q(15), q(5), q(5), P, 48, 0.6), { tone: "mid" }));
    o.push(S(k.cylinder(x, y, q(5.5), q(10), q(16), P, 24), { tone: "mid", crease: "none" }));
    const T = { x: x - q(21), y: y - q(17), w: q(42), d: q(34), r: q(4) };
    if (arm === "down") o.push(S(k.slabOf({ x: x - q(27), y: y - q(4), w: q(6), d: q(10), r: q(2.5) }, q(36), q(24), P, 3, 0.4), { tone: "mid" }));
    o.push(S(k.slabOf(T, q(26), q(40), P, 5, 1), { tone: "hi", crease: "lo", inner: L(k.sideSeam(T, q(60), P, 5), { tone: "faint" }) }));
    for (let i = 0; i < 4; i++) o.push(S(k.slabOf({ x: x - q(13), y: T.y + T.d, w: q(26), d: q(1.8), r: q(0.6) }, q(32 + i * 6), q(3), P, 2), { tone: "mid", crease: "none" }));
    o.push(D([at([T.x + q(4), T.y + T.d, q(63)]), at([T.x + T.w - q(4), T.y + T.d, q(63)])], { size: 0.5 }));
    if (arm === "reach") {
      o.push(S(k.slabOf({ x: x - q(46), y: y + q(4.5), w: q(22), d: q(7), r: q(2.5) }, q(50), q(7), P, 3, 0.5), { tone: "mid" }));
      o.push(S(k.slabOf({ x: x - q(52), y: y + q(2), w: q(7), d: q(12), r: q(2) }, q(48), q(11), P, 3, 0.5), { tone: "hi", crease: "lo" }));
    }
    if (arm === "down") {
      const ax = x + q(21);
      o.push(S(k.slabOf({ x: ax, y: y - q(4), w: q(6), d: q(10), r: q(2.5) }, q(36), q(24), P, 3, 0.4), { tone: "mid" }));
      o.push(S(k.cylinder(ax + q(3), y + q(1), q(4), q(30), q(6), P, 20), { tone: "hi", crease: "lo" }));
    }
    o.push(S(k.cylinder(x, y, q(7), q(66), q(6), P, 28), { tone: "mid" }));
    const Hd = { x: x - q(24), y: y - q(20), w: q(48), d: q(40), r: q(7) };
    o.push(S(k.slabOf(Hd, q(72), q(34), P, 8, 1.2), { tone: "hi", crease: "lo" }));
    o.push(L(k.planOutline(k.insetPlan(Hd, q(5)), q(106), P, 8), { tone: "faint" }));
    o.push(S(k.slabOf({ x: x - q(17), y: Hd.y + Hd.d, w: q(34), d: q(2.6), r: q(2.4) }, q(78), q(21), P, 4, 0.5), { tone: "hi", lit: true }));
    const eye = (ex) => { const [sx, sy] = at([ex, Hd.y + Hd.d + q(2.6), q(89)]); return `<ellipse class="eye" cx="${f(sx)}" cy="${f(sy)}" rx="${f(2.2 * P.scale * s / 1.1)}" ry="${f(3 * P.scale * s / 1.1)}"/>`; };
    o.push(eye(x - q(7)) + eye(x + q(7)));
    o.push(S(k.slabOf({ x: Hd.x + Hd.w, y: y - q(9), w: q(3), d: q(18), r: q(1.5) }, q(81), q(16), P, 3, 0.4), { tone: "mid" }));
    o.push(L(k.sideRing([Hd.x + Hd.w + q(3), y, q(89)], q(5.5), "x", P, 28) + k.sideRing([Hd.x + Hd.w + q(3), y, q(89)], q(2.6), "x", P, 20), { tone: "lo" }));
    o.push(S(k.cylinder(x + q(8), y - q(6), q(3.4), q(106), q(3), P, 20), { tone: "mid" }));
    o.push(S(k.cylinder(x + q(8), y - q(6), q(1.2), q(109), q(18), P, 12), { tone: "mid", crease: "none" }));
    o.push(S(k.cylinder(x + q(8), y - q(6), q(3.2), q(127), q(5), P, 20, 0.4), { tone: "hi", lit: true }));
    return o.join("");
  }

  /* ---------- infraestructura ---------- */
  function server(x, y, h = 104) {
    const B = { x, y, w: 40, d: 36, r: 2 }, o = [halo(B, 0, 2, 5)];
    o.push(S(k.slabOf(B, 0, h, P, 3, 0.8), { tone: "mid" }));
    const yF = y + B.d;
    const n = Math.floor((h - 10) / 16);
    for (let i = 0; i < n; i++) {
      const z = 6 + i * 16;
      o.push(S(k.slabOf({ x: x + 3, y: yF, w: 34, d: 2.2, r: 0.5 }, z, 12, P, 2, 0.3), { tone: "mid", crease: "none" }));
      o.push(S(k.slabOf({ x: x + 22, y: yF + 2.2, w: 11, d: 1.4, r: 0.4 }, z + 4, 3.5, P, 2), { tone: "hi", crease: "none" }));
      o.push(D([at([x + 8, yF + 2.2, z + 6])], { size: 0.9, tone: i === 1 ? "hi" : "mid" }));
    }
    for (let j = 0; j < 5; j++) o.push(L(k.segment([x + B.w, y + 8, h - 14 - j * 6], [x + B.w, y + 28, h - 14 - j * 6], P), { tone: "lo" }));
    o.push(L(k.planOutline(k.insetPlan(B, 4), h, P, 3), { tone: "faint" }));
    o.push(D(k.corners(B, 4).map(([px, py]) => at([px, py, h])), { size: 0.5 }));
    return o.join("");
  }
  function db(x, y, r = 24) {
    const o = [halo({ x: x - r, y: y - r, w: 2 * r, d: 2 * r, r }, 0, 2, 5)];
    [0, 20, 40].forEach((z, i) => {
      o.push(S(k.cylinder(x, y, r, z, 17, P, 64, 0.8), { tone: "mid", inner: L(k.sideArc(x, y, r, z + 8.5, P, 32), { tone: "faint" }) }));
      if (i < 2) o.push(S(k.cylinder(x, y, r - 4, z + 17, 3, P, 56), { tone: "mid", crease: "none" }));
    });
    o.push(L(k.ring(x, y, r - 5, 57, P, 56), { tone: "lo" }));
    o.push(D([0, 1, 2, 3, 4, 5].map((n) => { const a = n * Math.PI / 3; return at([x + Math.cos(a) * (r - 2.5), y + Math.sin(a) * (r - 2.5), 57]); }), { size: 0.5 }));
    return o.join("");
  }
  function chip(x, y, w = 34) {
    const B = { x, y, w, d: w, r: 2 }, o = [halo(B, 0, 2, 3)];
    const pins = [];
    for (let i = 0; i < 5; i++) {
      const u = x + 5 + i * (w - 10) / 4;
      pins.push({ x: u - 1.5, y: y - 4, w: 3, d: 5, r: 0.4 }, { x: u - 1.5, y: y + w - 1, w: 3, d: 5, r: 0.4 });
      const v = y + 5 + i * (w - 10) / 4;
      pins.push({ x: x - 4, y: v - 1.5, w: 5, d: 3, r: 0.4 }, { x: x + w - 1, y: v - 1.5, w: 5, d: 3, r: 0.4 });
    }
    const sorted = pins.sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
    const back = sorted.filter((p) => p.y < y + 2 || p.x < x + 2), front = sorted.filter((p) => !(p.y < y + 2 || p.x < x + 2));
    back.forEach((p) => o.push(S(k.slabOf(p, 1, 1.4, P, 2), { tone: "mid", crease: "none" })));
    o.push(S(k.slabOf(B, 0, 5, P, 3, 0.6), { tone: "hi", crease: "lo" }));
    front.forEach((p) => o.push(S(k.slabOf(p, 1, 1.4, P, 2), { tone: "mid", crease: "none" })));
    const core = k.insetPlan(B, 8);
    o.push(`<g class="dk">${S(k.slabOf(core, 5, 2.5, P, 3, 0.4), { tone: "hi" })}</g>`);
    o.push(D([at([x + 4, y + 4, 5])], { size: 1, tone: "mid" }));
    return o.join("");
  }
  // Nube y copa de árbol: figura plana con grosor (extrusión en pantalla), igual que en el kit de eUML
  function puff(cx, cy, shape, sc = 1, dep = 5) {
    const layer = (dx, dy, cls) => `<g transform="translate(${f(cx + dx)},${f(cy + dy)}) scale(${sc})"><g class="pu-s">${shape}</g><g class="${cls}">${shape}</g></g>`;
    return layer(dep * 0.6, dep * 0.55, "pu-b") + layer(0, 0, "pu-f");
  }
  const CLOUD = '<circle cx="-20" cy="0" r="15"/><circle cx="1" cy="-10" r="21"/><circle cx="23" cy="-1" r="15"/><rect x="-35" y="-2" width="73" height="16" rx="8"/>';
  function cloud(x, y, z, sc = 1) { const [cx, cy] = at([x, y, z]); return puff(cx, cy, CLOUD, sc * P.scale, 4) + `<path class="iso-line" data-tone="faint" d="M${f(cx - 8 * sc * P.scale)},${f(cy - 18 * sc * P.scale)} q${f(6 * sc * P.scale)},${f(-5 * sc * P.scale)} ${f(13 * sc * P.scale)},0"/>`; }
  function tree(x, y, sc = 1) {
    const o = [halo({ x: x - 12, y: y - 12, w: 24, d: 24, r: 12 }, 0, 2, 3)];
    o.push(S(k.cylinder(x, y, 4 * sc, 0, 30 * sc, P, 20), { tone: "mid", crease: "none" }));
    const [cx, cy] = at([x, y, 44 * sc]);
    o.push(puff(cx, cy, '<circle cx="-12" cy="2" r="13"/><circle cx="2" cy="-9" r="16"/><circle cx="14" cy="3" r="12"/><rect x="-22" y="0" width="44" height="13" rx="6.5"/>', sc * P.scale, 4));
    return o.join("");
  }
  // Plataforma de plano con zona punteada, dos nodos con su símbolo en volumen y un conector de la notación
  function platform(x, y, w = 220, d = 140) {
    const B = { x, y, w, d, r: 14 }, o = [halo(B, -10, 10, 8)];
    o.push(S(k.slabOf(B, -10, 10, P, 10, 1.2), { tone: "mid" }));
    o.push(L(k.planOutline(k.insetPlan(B, 14), 0, P, 10), { tone: "mid", dashed: true }));
    o.push(D(k.corners(B, 7).map(([px, py]) => at([px, py, 0])), { size: 0.55 }));
    const n1 = { x: x + 36, y: y + 46, w: 40, d: 40, r: 4 }, n2 = { x: x + w - 80, y: y + 46, w: 40, d: 40, r: 4 };
    const c1 = [n1.x + n1.w, n1.y + 20], c2 = [n2.x, n2.y + 20];
    o.push(L(k.lineOnTop(c1, [c2[0] - 6, c2[1]], 0.2, P), { tone: "hi" }));
    const tip = [at([c2[0], c2[1], 0.2]), at([c2[0] - 7, c2[1] - 3.5, 0.2]), at([c2[0] - 7, c2[1] + 3.5, 0.2])];
    o.push(`<path class="arrow" d="${pts(...tip)}Z"/>`);
    o.push(D([at([c1[0], c1[1], 0.2])], { size: 1.6, tone: "hi" }));
    o.push(S(k.slabOf(n1, 0, 8, P, 4, 0.6), { tone: "hi", crease: "lo" }));
    o.push(S(k.slabOf(n2, 0, 8, P, 4, 0.6), { tone: "hi", crease: "lo" }));
    // símbolos extruidos: cilindro (datos) y cubo (servicio)
    o.push(S(k.cylinder(n1.x + 20, n1.y + 20, 10, 8, 12, P, 40, 0.5), { tone: "hi", crease: "lo", inner: L(k.sideArc(n1.x + 20, n1.y + 20, 10, 14, P, 24), { tone: "faint" }) }));
    o.push(`<g class="dk">${S(k.slabOf({ x: n2.x + 11, y: n2.y + 11, w: 18, d: 18, r: 2 }, 8, 14, P, 3, 0.5), { tone: "hi" })}</g>`);
    return o.join("");
  }
  function conveyor(x, y, L0 = 200, Wd = 34, hgt = 26) {
    const B = { x, y, w: L0, d: Wd, r: 3 }, o = [halo({ x, y, w: L0, d: Wd, r: 3 }, 0, 2, 6)];
    for (const [lx, ly] of byDepth([[x + 14, y + 6], [x + L0 - 14, y + 6], [x + 14, y + Wd - 6], [x + L0 - 14, y + Wd - 6]])) {
      o.push(S(k.cylinder(lx, ly, 5, 0, 2, P, 20), { tone: "lo" }));
      o.push(S(k.cylinder(lx, ly, 3, 2, hgt - 2, P, 16), { tone: "mid", crease: "none" }));
    }
    o.push(S(k.slabOf(B, hgt, 12, P, 3, 0.6), { tone: "mid" }));
    for (let u = x + 10; u < x + L0 - 4; u += 16) o.push(L(k.sideRing([u, y + Wd, hgt + 6], 3.4, "y", P, 16), { tone: "lo" }) + D([at([u, y + Wd, hgt + 6])], { size: 0.5, tone: "mid" }));
    const belt = { x: x + 3, y: y + 3, w: L0 - 6, d: Wd - 6, r: 2 };
    o.push(S(k.slabOf(belt, hgt + 12, 1, P, 3), { tone: "mid", crease: "none" }));
    for (let u = x + 12; u < x + L0 - 6; u += 18) o.push(L(k.lineOnTop([u, y + 4], [u, y + Wd - 4], hgt + 13, P), { tone: "lo" }));
    return o.join("");
  }

  /* ---------- piezas de los patrones ---------- */
  function cabinet(x, y, open = 0, H = 124) {
    const CAB = { x, y, w: 76, d: 58, r: 3 }, FRONT = y + CAB.d, o = [halo(CAB, 0, 4, 5)];
    o.push(S(k.slabOf(k.insetPlan(CAB, -2), 0, 5, P, 4, 0.6), { tone: "mid" }));
    o.push(S(k.slabOf(CAB, 5, H - 9, P, 4, 0.8), { tone: "mid" }));
    o.push(S(k.slabOf(k.insetPlan(CAB, -2.5), H - 4, 4, P, 4, 0.8), { tone: "mid" }));
    o.push(L(k.planOutline(k.insetPlan(CAB, 5), H, P, 4), { tone: "faint" }));
    const vx = x + CAB.w;
    for (let i = 0; i < 6; i++) o.push(L(k.segment([vx, y + 14, H - 20 - i * 5], [vx, y + 44, H - 20 - i * 5], P), { tone: "lo" }));
    const Z = [10, 38, 66, 94].map((z) => z * H / 124), DH = 24 * H / 124;
    const front = (z, dy) => {
      const x0 = x + 5, x1 = x + CAB.w - 5, yy = FRONT + dy, r = [];
      r.push(S(k.slabOf({ x: x0, y: yy, w: x1 - x0, d: 3, r: 1 }, z, DH, P, 3, 0.5), { tone: "mid" }));
      r.push(L(rectY(x0 + 8, x0 + 30, z + DH * 0.54, z + DH * 0.83, yy + 3), { tone: "lo" }));
      const cx = (x0 + x1) / 2 + 12;
      r.push(S(k.slabOf({ x: cx - 10, y: yy + 3, w: 20, d: 2.6, r: 1 }, z + DH * 0.33, 4, P, 3), { tone: "hi", crease: "lo" }));
      return r.join("");
    };
    [3, 2, 0].forEach((i) => o.push(front(Z[i], 0)));
    if (open > 0) {
      const x0 = x + 7, x1 = x + CAB.w - 7, z = Z[1];
      o.push(S(k.slabOf({ x: x0, y: FRONT, w: 2, d: open, r: 0 }, z + 2, DH - 6, P, 2), { tone: "mid", crease: "none" }));
      o.push(S(k.slabOf({ x: x0, y: FRONT, w: x1 - x0, d: open, r: 0 }, z + 1, 2, P, 2), { tone: "lo", crease: "none" }));
      for (let i = 0; i < 6; i++) { const cy = FRONT + open - 6 - i * 5; if (cy < FRONT + 1) continue; o.push(S(k.slabOf({ x: x0 + 6, y: cy, w: x1 - x0 - 12, d: 1, r: 0 }, z + 3, 14 + (i % 2) * 3, P, 2), { tone: "hi", lit: i === 1, crease: "none" })); }
      o.push(S(k.slabOf({ x: x1 - 2, y: FRONT, w: 2, d: open, r: 0 }, z + 2, DH - 6, P, 2), { tone: "mid", crease: "none" }));
    }
    o.push(front(Z[1], open));
    return o.join("");
  }
  function console_(x, y) {
    const o = [halo({ x: x - 18, y: y - 18, w: 36, d: 36, r: 18 }, 0, 2, 4)];
    o.push(S(k.cylinder(x, y, 16, 0, 3, P, 40, 0.6), { tone: "mid" }));
    o.push(S(k.cylinder(x, y, 4.5, 3, 52, P, 24), { tone: "mid", crease: "none" }));
    o.push(S(k.cylinder(x, y, 7, 52, 4, P, 28), { tone: "mid" }));
    const top = { x: x - 20, y: y - 16, w: 40, d: 32, r: 2 };
    o.push(S(k.slabOf(top, 56, 4, P, 4, 0.7), { tone: "mid" }));
    o.push(S(k.slabOf({ x: x - 12, y: y - 9, w: 24, d: 17, r: 1 }, 60, 1, P, 2, 0.4), { tone: "hi", lit: true }));
    o.push(L(k.lineOnTop([x - 8, y - 4], [x + 8, y - 4], 61, P) + k.lineOnTop([x - 8, y], [x + 4, y], 61, P) + k.lineOnTop([x - 8, y + 4], [x + 6, y + 4], 61, P), { tone: "lo", free: true }));
    return o.join("");
  }
  function rails(x0, x1, ys = [4, 30]) {
    const o = [];
    for (const yy of ys) o.push(S(k.slabOf({ x: x0, y: yy, w: x1 - x0, d: 5, r: 1 }, 0, 3, P, 3, 0.4), { tone: "mid" }));
    for (const xx of [x0 - 5, x1]) o.push(S(k.slabOf({ x: xx, y: ys[0] - 3, w: 5, d: ys[1] - ys[0] + 11, r: 1.2 }, 0, 8, P, 3, 0.5), { tone: "mid" }));
    return o.join("");
  }
  function cart(cx, cards = 3) {
    const C = { x: cx - 18, y: 0, w: 36, d: 38, r: 3 }, o = [halo(k.insetPlan(C, 3), 3, 0.1, 4)];
    for (const [wx, wy] of byDepth([[C.x + 5, 6.5], [C.x + C.w - 5, 6.5], [C.x + 5, 32.5], [C.x + C.w - 5, 32.5]])) o.push(S(k.slabOf({ x: wx - 4, y: wy - 4, w: 8, d: 8, r: 1.4 }, 3, 4, P, 3, 0.4), { tone: "mid" }));
    o.push(S(k.slabOf(C, 7, 4, P, 5, 0.6), { tone: "mid" }));
    for (let n = 0; n < cards; n++) o.push(S(k.slabOf({ x: cx - 11 + n * 1.5, y: 7 + n * 1.5, w: 20, d: 24, r: 1 }, 11 + n * 1.4, 1.2, P, 2, 0.3), { tone: "hi", lit: n === cards - 1 }));
    return o.join("");
  }
  function bench(B, ruler = true) {
    const o = [`<path class="iso-halo" d="${k.haloOf(B, -18, 12, P)}"/>`];
    for (const [fx, fy] of byDepth(k.corners(B, 24))) { o.push(S(k.cylinder(fx, fy, 8, -18, 1.8, P, 28), { tone: "lo" })); o.push(S(k.cylinder(fx, fy, 6, -16.2, 4.2, P, 28), { tone: "mid" })); }
    o.push(S(k.slabOf(B, -12, 12, P, 8, 1.6), { tone: "mid" }));
    o.push(L(k.planOutline(k.insetPlan(B, 6), 0, P), { tone: "lo" }));
    o.push(D(k.corners(B, 11).map(([px, py]) => at([px, py, 0])), { size: 0.6 }));
    if (ruler) {
      const strip = { x: B.x + 26, y: B.y + B.d - 17, w: B.w * 0.6, d: 8, r: 1 };
      o.push(S(k.slabOf(strip, 0, 0.7, P, 3), { tone: "lo", crease: "none" }));
      const t = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.7, [2.2, 4], P);
      o.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
    }
    return o.join("");
  }
  function booth(x, y) {
    const B = { x, y, w: 44, d: 44, r: 2 }, o = [halo(B, 0, 2, 5)];
    o.push(S(k.slabOf(B, 0, 66, P, 3, 0.8), { tone: "mid" }));
    o.push(recessY(x + 8, x + 36, 26, 50, y + B.d, 4));
    o.push(S(k.slabOf({ x: x + 6, y: y + B.d, w: 32, d: 7, r: 1 }, 24, 3, P, 2, 0.4), { tone: "mid" }));
    o.push(S(k.slabOf(k.insetPlan(B, -5), 66, 7, P, 3, 0.8), { tone: "mid" }));
    o.push(L(rectX(y + 10, y + 34, 10, 56, x + B.w), { tone: "faint" }));
    return o.join("");
  }
  function gate(x, y, up = 0) {
    const o = [halo({ x, y, w: 16, d: 16, r: 2 }, 0, 2, 3)];
    o.push(S(k.slabOf({ x, y, w: 16, d: 16, r: 2 }, 0, 44, P, 3, 0.6), { tone: "mid" }));
    o.push(S(k.slabOf({ x: x + 13, y: y + 3, w: 5, d: 10, r: 1 }, 32, 14, P, 2, 0.4), { tone: "mid" }));
    for (let i = 0; i < 5; i++) {
      const seg = S(k.slabOf({ x: x + 16 + i * 16, y: y + 5, w: 16, d: 6, r: 0.5 }, 36, 6, P, 2), { tone: "hi", crease: "lo" });
      o.push(i % 2 ? seg : `<g class="dk">${seg}</g>`);
    }
    return o.join("");
  }
  function bin(x, y) {
    const B = { x, y, w: 62, d: 44, r: 3 }, o = [halo(B, 0, 2, 5)];
    o.push(`<g class="dk">${S(k.slabOf(B, 0, 32, P, 3, 0.8), { tone: "hi" })}</g>`);
    const inn = k.insetPlan(B, 5);
    o.push(`<path class="rc-floor" d="${k.planOutline(inn, 32, P, 3)}"/>`);
    o.push(L(k.planOutline(inn, 32, P, 3), { tone: "mid" }));
    o.push(L(k.sideSeam(B, 26, P, 3), { tone: "lo" }));
    return o.join("");
  }
  function toolboard(x, y) {
    const B = { x, y, w: 110, d: 6, r: 1 }, o = [halo(B, 0, 2, 4)];
    o.push(S(k.slabOf({ x: x + 6, y: y - 14, w: 12, d: 20, r: 2 }, 0, 4, P, 2), { tone: "mid" }), S(k.slabOf({ x: x + 92, y: y - 14, w: 12, d: 20, r: 2 }, 0, 4, P, 2), { tone: "mid" }));
    o.push(S(k.slabOf(B, 4, 96, P, 2, 0.6), { tone: "mid" }));
    const holes = [];
    for (let u = 8; u < 106; u += 10) for (let z = 12; z < 96; z += 10) holes.push(at([x + u, y + 6, z]));
    o.push(D(holes, { size: 0.8, tone: "lo" }));
    const yF = y + 6;
    // martillo
    o.push(S(k.slabOf({ x: x + 22, y: yF, w: 5, d: 3, r: 1 }, 30, 50, P, 2), { tone: "mid" }));
    o.push(`<g class="dk">${S(k.slabOf({ x: x + 13, y: yF, w: 23, d: 5, r: 1.2 }, 80, 10, P, 2, 0.4), { tone: "hi" })}</g>`);
    // llave
    o.push(S(k.slabOf({ x: x + 55, y: yF, w: 6, d: 3, r: 1 }, 30, 52, P, 2), { tone: "hi", crease: "lo" }));
    o.push(S(k.slabOf({ x: x + 50, y: yF, w: 16, d: 3, r: 4 }, 80, 10, P, 4), { tone: "hi", crease: "lo" }));
    // hueco punteado de la herramienta que falta
    o.push(L(rectY(x + 78, x + 96, 30, 86, yF), { tone: "mid", dashed: true }));
    return o.join("");
  }

  return { at, S, L, D, halo, person, critter, robot, server, db, chip, cloud, tree, platform, conveyor, cabinet, console_, rails, cart, bench, booth, gate, bin, toolboard };
};
