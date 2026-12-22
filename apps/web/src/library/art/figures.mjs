// Figuras técnicas de la parte "A fondo". Todas son HTML o SVG con los tokens de la página, sin color.
const e = (t) => String(t).replace(/&(?![a-z#0-9]+;)/g, "&amp;");

// Cabecera de un protocolo: filas de 32 bits. Cada campo es [nombre, bits, "k" si es protagonista]
export const bits = (titulo, filas, pie = "") => `<figure class="fbits"><div class="scroll" tabindex="0" role="group" aria-label="${titulo}"><div class="bits"><div class="bits-r" aria-hidden="true">${[0, 8, 16, 24].map((n) => `<span>bit ${n}</span>`).join("")}</div>${filas.map((f) => `<div class="bits-f">${f.map(([n, b, k]) => `<div style="--b:${b}"${k ? ' class="k"' : ""}><b>${n}</b><small>${b} ${b === 1 ? "bit" : "bits"}</small></div>`).join("")}</div>`).join("")}</div></div><figcaption>${titulo}. ${pie}</figcaption></figure>`;

// Tira de partes con ancho proporcional: [nombre, detalle, peso, clase]
export const tira = (titulo, partes, pie = "") => `<figure class="ftira"><div class="scroll" tabindex="0" role="group" aria-label="${titulo}"><div class="tiras">${partes.map(([n, d, w, c = ""]) => `<div class="${c}" style="--w:${w}"><b>${n}</b><small>${d}</small></div>`).join("")}</div></div><figcaption>${titulo}. ${pie}</figcaption></figure>`;

// Dos o tres actores que se turnan en el tiempo: [columna, orden, nota]
export const turnos = (quien, filas, pie = "") => `<figure class="fturnos" style="--n:${quien.length}"><div class="tur-c">${quien.map((q) => `<b>${q}</b>`).join("")}</div><ol>${filas.map(([c, t, n = "", m = ""], i) => `<li style="--c:${c + 1};--r:${i + 1}" class="${m}"><div><small>${quien[c]}</small><code>${t}</code>${n ? `<span>${n}</span>` : ""}</div></li>`).join("")}</ol>${pie ? `<figcaption>${pie}</figcaption>` : ""}</figure>`;

export const fr = (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;
export const formula = (x, donde = []) => `<div class="fml"><div class="scroll"><p>${x}</p></div>${donde.length ? `<dl>${donde.map(([s, d]) => `<div><dt>${s}</dt><dd>${d}</dd></div>`).join("")}</dl>` : ""}</div>`;

// Curvas con el nombre al final de cada línea. series: [nombre, puntos, clase]
export const curva = (titulo, { series, x, y, ejex, ejey, pie = "" }) => {
  const W = 680, H = 300, L = 62, R = 150, T = 34, B = 46, px = (v) => L + (v - x[0]) / (x[1] - x[0]) * (W - L - R), py = (v) => H - B - (v - y[0]) / (y[1] - y[0]) * (H - T - B), r = (n) => n.toFixed(1);
  return `<figure class="fcurva"><div class="scroll" tabindex="0" role="group" aria-label="${titulo}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${titulo}">${y[2].map((v) => `<path class="rj" d="M${L} ${r(py(v))}H${W - R}"/><text class="tk" x="${L - 10}" y="${r(py(v) + 4)}" text-anchor="end">${v}</text>`).join("")}${x[2].map(([v, t]) => `<text class="tk" x="${r(px(v))}" y="${H - B + 20}" text-anchor="middle">${t}</text>`).join("")}<path class="ej" d="M${L} ${T}V${H - B}H${W - R}"/><text class="tl" x="${L}" y="16">${ejey}</text><text class="tl" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">${ejex}</text>${series.map(([n, p, c = "", dy = 0]) => { const u = p.at(-1); return `<path class="cu ${c}" d="M${p.map(([a, b]) => r(px(a)) + " " + r(py(b))).join("L")}"/><text class="cn" x="${r(px(u[0]) + 10)}" y="${r(py(u[1]) + 5 + dy)}">${n}</text>`; }).join("")}</svg></div><figcaption>${titulo}. ${pie}</figcaption></figure>`;
};
export const puntos = (f, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const v = a + (b - a) * i / n; return [v, f(v)]; });

// Plano de abstracción e inestabilidad (Martin): dos zonas y la secuencia principal
export const planoMartin = () => `<figure class="fcurva plano"><svg viewBox="0 0 460 390" role="img" aria-label="Plano de abstracción contra inestabilidad"><defs></defs><path class="zo" d="M70 330V200A130 130 0 0 1 200 330Z"/><path class="zo" d="M370 30H240A130 130 0 0 0 370 160Z"/><path class="ej" d="M70 30H370V330H70Z"/><path class="cu" d="M70 30L370 330"/><circle class="pt" cx="100" cy="300" r="7"/><circle class="pt h" cx="235" cy="195" r="7"/><text class="tl" x="70" y="18">Abstracción (A)</text><text class="tk" x="58" y="36" text-anchor="end">1</text><text class="tk" x="58" y="334" text-anchor="end">0</text><text class="tk" x="70" y="352" text-anchor="middle">0</text><text class="tk" x="370" y="352" text-anchor="middle">1</text><text class="tl" x="220" y="376" text-anchor="middle">Inestabilidad (I)</text></svg><ul class="ley"><li><i class="zo"></i><span><b>Zona de dolor</b>, abajo a la izquierda. Concreto y con muchos que dependen de él: cada cambio cuesta.</span></li><li><i class="zo"></i><span><b>Zona de inutilidad</b>, arriba a la derecha. Abstracto y sin nadie que lo use.</span></li><li><i class="li"></i><span><b>Secuencia principal</b>, la diagonal. Ahí A + I = 1.</span></li><li><i class="pt"></i><span><b>Inventario</b>: A = 0.1 e I = 0.1, así que D = 0.8. Urge un contrato.</span></li><li><i class="pt h"></i><span><b>Cobro</b>: A = 0.45 e I = 0.55, D = 0. Está donde debe.</span></li></ul></figure>`;

// Matriz de atención con máscara: solo se mira hacia atrás
export const mascara = (pal, w) => `<figure class="fmasc"><div class="scroll"><table><thead><tr><td></td>${pal.map((p) => `<th scope="col">${p}</th>`).join("")}</tr></thead><tbody>${pal.map((p, i) => `<tr><th scope="row">${p}</th>${pal.map((_, j) => j > i ? '<td class="no" aria-label="tapado"></td>' : `<td style="--p:${w[i][j]}">${w[i][j].toFixed(2)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><figcaption>Cada renglón suma 1. Lo tapado vale menos infinito antes de softmax, así que su peso queda en 0.</figcaption></figure>`;

// Detalle que solo abre quien lo necesita
export const fino = (t, h) => `<details class="fino"><summary>${t}</summary><div>${h}</div></details>`;

export { e as escapa };
