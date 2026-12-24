// Lo que se mueve en el catálogo: áreas (escena destacada, filtros), fichas (índice, preguntas) y los ejemplos de cada tema.
// Cada bloque arranca solo si su pieza está en la página. Los textos van aquí mismo en los dos idiomas.
const L = (es, en) => (document.documentElement.lang === "es" ? es : en);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const press = (list, on) => list.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));
const on = (b) => b.getAttribute("aria-checked") === "true";
const lim = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const cara = (d, i) => [...d.children].forEach((x, j) => x.classList.toggle("ve", i === j));
const quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
let oido = null; // los escuchas de documento y ventana de esta página: se sueltan al cambiar de idioma sin recargar

function arranca() {
if (!$(".lib")) return;
oido?.abort(); oido = new AbortController(); const vivo1 = { signal: oido.signal };

const con = (c) => $$("[data-c]").forEach((l) => l.classList.toggle("on", l.dataset.c === c));
$$("[data-con]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); con(b.dataset.con); })); if ($("[data-con]")) con("sistema");
$$(".stack").forEach((t) => { const h = $$("th", t).map((x) => x.textContent); $$("tbody tr", t).forEach((r) => $$("td", r).forEach((c, i) => { c.dataset.l = h[i]; if (!i && /^[\d\s.,%]+$/.test(c.textContent)) c.classList.add("num"); })); });
// Lo que no cabe a lo ancho se desvanece del lado por el que sigue, para que se note que se desliza.
const orilla = (e) => { const q = e.scrollWidth - e.clientWidth; e.classList.toggle("mas", q > 4 && e.scrollLeft < q - 4); e.classList.toggle("menos", q > 4 && e.scrollLeft > 4); };
const mide = new ResizeObserver((l) => l.forEach((x) => orilla(x.target)));
$$(".scroll, .bar-s").forEach((e) => { mide.observe(e); e.addEventListener("scroll", () => orilla(e), { passive: true }); });
vivo1.signal.addEventListener("abort", () => mide.disconnect());
const copia = async (txt, b, ok) => { const antes = b.textContent; try { await navigator.clipboard.writeText(txt); b.textContent = ok; } catch { b.textContent = L("No se pudo copiar", "Could not copy"); } setTimeout(() => (b.textContent = antes), 1800); };
$$("[data-copia]").forEach((b) => b.addEventListener("click", () => copia($$(".ln", $("#" + b.dataset.copia)).map((l) => l.textContent).join("\n"), b, L("Copiado", "Copied"))));
// Copiar para IA: el Markdown se pide al pulsar, dentro de la misma pulsación (Safari no deja copiar después)
$$("[data-md]").forEach((b) => b.addEventListener("click", async () => { const antes = b.textContent, txt = fetch(b.dataset.md).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
  try { if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ "text/plain": txt.then((t) => new Blob([t], { type: "text/plain" })) })]); else await navigator.clipboard.writeText(await txt); b.textContent = L("Copiado", "Copied"); } catch { b.textContent = L("No se pudo copiar", "Could not copy"); } setTimeout(() => (b.textContent = antes), 1800); }));

/* índice de la ficha: marca el apartado que se está leyendo */
const toc = $(".toc"), anclas = toc ? $$("a", toc).map((a) => [a, document.getElementById(a.hash.slice(1))]).filter(([, e]) => e) : []; let act = null, pend = false;
const sigue = () => { pend = false; const y = innerHeight * .3; let u = null; for (const [a, el] of anclas) if (el.getBoundingClientRect().top <= y) u = a; if (u === act) return; act?.removeAttribute("aria-current"); act = u; if (!u) return; u.setAttribute("aria-current", "true"); if (toc.scrollHeight > toc.clientHeight) toc.scrollTo({ top: u.offsetTop - toc.clientHeight / 2, behavior: quieto ? "auto" : "smooth" }); };
if (anclas.length) { addEventListener("scroll", () => { if (!pend) { pend = true; requestAnimationFrame(sigue); } }, { passive: true, ...vivo1 }); sigue(); }

/* nav flotante: marca que se desliza y píldora en pantallas angostas */
const marca = (r) => { const a = $("[aria-current]", r), m = $(".dr-mark", r); r.classList.toggle("has-active", !!a); if (a) m.style.transform = "translateY(" + (a.parentElement.offsetTop + a.offsetHeight / 2 - 8 + (a.parentElement.classList.contains("sep") ? 9 : 0)) + "px)"; };
const abreR = (r, on) => { r.classList.toggle("is-open", on); $(".dr-pill", r).setAttribute("aria-expanded", String(on)); if (on) marca(r); };
$$(".drail").forEach((r) => { $(".dr-pill", r).addEventListener("click", () => abreR(r, !r.classList.contains("is-open"))); r.addEventListener("click", (e) => { if (e.target.closest("a")) { abreR(r, false); e.target.closest("a").blur(); } }); });
document.addEventListener("pointerdown", (e) => $$(".drail.is-open").forEach((r) => { if (!r.contains(e.target)) abreR(r, false); }), vivo1);
document.addEventListener("keydown", (e) => { const r = e.key === "Escape" && $(".drail.is-open"); if (r) { abreR(r, false); $(".dr-pill", r).focus(); } }, vivo1);
$$(".drail").forEach(marca);

/* área: escena destacada, filtros y búsqueda */
const hub = $(".hub[data-area]");
if (hub) { const q = $(".bq input", hub), ahora = () => $('[data-cat][aria-pressed="true"]', hub).dataset.cat;
  const filtra = (cat, t) => { let n = 0; $$(".gru", hub).forEach((g) => { let m = 0; $$(".tj:not(.fan)", g).forEach((x) => { const ok = (!cat || g.dataset.gru === cat) && lim(x.dataset.b).includes(t); x.hidden = !ok; m += ok; }); g.hidden = !m; $$(".tj.fan", g).forEach((x) => (x.hidden = !!t)); n += m; }); const [uno, mas] = $(".cuan", hub).dataset.u?.split(",") ?? [L("tema", "topic"), L("temas", "topics")]; $(".cuan", hub).textContent = `${n} ${n === 1 ? uno : mas}`; $(".nada", hub).hidden = n > 0; };
  const pone = (cat) => { const b = $('[data-cat="' + cat + '"]', hub), t = $(".tinta", hub); press($$("[data-cat]", hub), b); t.style.width = b.offsetWidth + "px"; t.style.transform = "translateX(" + b.offsetLeft + "px)"; $$(".dr-list a", hub).forEach((a) => { if (cat && a.hash === "#" + $('.gru[data-gru="' + cat + '"]', hub).id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); marca($(".drail", hub)); filtra(cat, lim(q.value.trim())); };
  const porAncla = () => { const g = location.hash.startsWith("#cat-") && document.getElementById(location.hash.slice(1)); if (g) q.value = ""; pone(g ? g.dataset.gru : ""); if (g) g.scrollIntoView({ block: "start" }); };
  $$("[data-cat]", hub).forEach((b) => b.addEventListener("click", () => pone(b.dataset.cat))); q.addEventListener("input", () => pone(ahora())); $(".lim", hub).addEventListener("click", () => { q.value = ""; pone(""); });
  addEventListener("resize", () => pone(ahora()), vivo1); addEventListener("hashchange", porAncla, vivo1); document.fonts.ready.then(() => pone(ahora())); porAncla(); }
document.addEventListener("keydown", (e) => { const q = $(".bq input"); if (e.key !== "/" || !q || e.target.closest("input,textarea")) return; e.preventDefault(); q.focus(); }, vivo1);
/* carrusel: cada tarjeta es un enlace a su página; al pasar el cursor o enfocarla con el teclado muestra su escena */
$$("[data-dest]").forEach((d) => { const bs = $$("[data-ir]", d), es = $$("[data-esc]", d), pon = (i) => { bs.forEach((x, j) => x.classList.toggle("on", j === i)); es.forEach((x, j) => x.classList.toggle("on", j === i)); }; if (bs.length > 1 && !quieto && innerWidth > 700) d.classList.add("gira");
  let espera; const ver = (i) => { clearTimeout(espera); if (!bs[i].classList.contains("on")) pon(i); };
  bs.forEach((b, i) => { b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { clearTimeout(espera); espera = setTimeout(ver, 120, i); } }); b.addEventListener("pointerleave", () => clearTimeout(espera)); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) ver(i); }); b.addEventListener("animationend", (e) => { if (e.animationName === "llena") pon((i + 1) % bs.length); }); }); });
$$("[data-elige]").forEach((x) => { const bs = $$(":scope>.tabs button", x), ps = $$(":scope>.eli-p", x); bs.forEach((b, i) => b.addEventListener("click", () => { press(bs, b); ps.forEach((p, j) => (p.hidden = j !== i)); })); });

/* buscador de la portada */
const caja = $("#q-todo"), ql = $("#ql");
if (caja) { const temas = JSON.parse($("#temas").textContent);
const busca = () => { const t = lim(caja.value.trim()); ql.textContent = ""; ql.hidden = !t; if (!t) return; const l = temas.filter((x) => lim(x.n + " " + x.e + " " + x.c).includes(t)).sort((a, b) => lim(b.n).includes(t) - lim(a.n).includes(t)).slice(0, 8);
  for (const x of l) { const i = document.createElement("li"), a = document.createElement("a"), n = document.createElement("b"), s = document.createElement("small"); a.href = x.h; n.textContent = x.n; s.textContent = x.c; a.append(n, s); i.append(a); ql.append(i); } if (!l.length) { const i = document.createElement("li"), p = document.createElement("p"); p.textContent = L("Ningún tema con esas letras.", "No topic matches those letters."); i.append(p); ql.append(i); } };
caja.addEventListener("input", busca); caja.addEventListener("keydown", (e) => { if (e.key === "Enter") { const a = $("a", ql); if (a) location.href = a.href; } if (e.key === "Escape") ql.hidden = true; }); document.addEventListener("click", (e) => { if (!e.target.closest(".bus")) ql.hidden = true; }, vivo1); }

/* despieces */
$$("[data-explora]").forEach((x) => { const bs = $$("[data-pz]", x), gs = $$("[data-p]", x), abre = (i) => { bs.forEach((b, j) => { b.setAttribute("aria-expanded", String(j === i)); b.nextElementSibling.hidden = j !== i; }); gs.forEach((g) => { g.classList.toggle("si", +g.dataset.p === i); g.classList.toggle("no", +g.dataset.p !== i); }); }; bs.forEach((b, i) => b.addEventListener("click", () => abre(i))); gs.forEach((g) => g.addEventListener("click", () => abre(+g.dataset.p))); abre(0); });

/* preguntas con opciones */
// Umbral: cada mensaje se dirige, se equivoca o pregunta según la confianza mínima
$$("[data-umbral]").forEach((x) => { const r = $("input", x), o = $("output", x), ls = $$("li", x), pon = () => { const u = +r.value, n = { bien: 0, mal: 0, duda: 0 }; o.textContent = u + "%"; ls.forEach((l) => { const e = +l.dataset.p < u ? "duda" : l.dataset.ok === "1" ? "bien" : "mal"; n[e]++; l.dataset.e = e; $$("[data-s]", l).forEach((s) => (s.hidden = s.dataset.s !== e)); }); $$("[data-n]", x).forEach((d) => (d.textContent = n[d.dataset.n])); }; r.addEventListener("input", pon); pon(); });
// Capas: lo detiene la primera que esté prendida; si no queda ninguna, pasa
$$("[data-capas]").forEach((x) => { const bs = $$("[data-capa]", x), pon = () => { const v = bs.filter(on).map((b) => b.dataset.capa); $$("li", x).forEach((l) => { const e = v.find((k) => l.dataset.para.split(" ").includes(k)) ?? "no"; l.dataset.e = e === "no" ? "mal" : "bien"; $$("[data-s]", l).forEach((s) => (s.hidden = s.dataset.s !== e)); }); }; bs.forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-checked", String(!on(b))); pon(); })); pon(); });
$$("[data-qz]").forEach((q) => { const bs = $$("button", q), r = $(".qz-r", q), c = q.dataset.qz, buena = bs.find((b) => b.textContent === c) ?? bs[+c]; bs.forEach((b) => b.addEventListener("click", () => { const si = b === buena; if (si) bs.forEach((x) => x.classList.remove("mal")); b.classList.add(si ? "bien" : "mal"); b.setAttribute("aria-pressed", "true"); r.innerHTML = si ? r.dataset.si : L("Esa no. Prueba con otra.", "Not that one. Try another."); })); });

/* módulos acoplados */
if ($("#mtz")) {
const MOD = L(["Pantallas", "Pedidos", "Cobro", "Inventario", "Avisos", "Reportes"], ["Screens", "Orders", "Billing", "Inventory", "Alerts", "Reports"]), DIR = [[1, 2, 5], [2, 3, 4], [1, 3], [1], [1, 0], [1, 2, 3, 4]], CTR = [[1], [2, 3], [], [], [1], [1]]; let acoM = 0, acoS = 3;
const mtz = () => { const D = acoM ? CTR : DIR, g = new Set([acoS]); let l = [acoS]; if (!acoM) while (l.length) { const n = []; l.forEach((x) => D.forEach((d, i) => { if (d.includes(x) && !g.has(i)) { g.add(i); n.push(i); } })); l = n; } else D.forEach((d, i) => { if (d.includes(acoS)) g.add(i); });
  const nv = new Map([[acoS, 0]]); let ola = [acoS]; for (let k = 1; ola.length; k++) { const n = []; ola.forEach((x) => D.forEach((d, i) => { if (d.includes(x) && g.has(i) && !nv.has(i)) { nv.set(i, k); n.push(i); } })); ola = n; }
  const P = [[310, 38], [104, 122], [516, 278], [310, 362], [104, 278], [516, 122]], corta = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.min(73 / Math.abs(dx || .01), 29 / Math.abs(dy || .01)); return [a[0] + dx * k, a[1] + dy * k]; };
  $("#mtz").innerHTML = D.flatMap((d, i) => d.map((j) => { const L = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), c = [(P[i][0] + P[j][0]) / 2 - (P[j][1] - P[i][1]) / L * 26, (P[i][1] + P[j][1]) / 2 + (P[j][0] - P[i][0]) / L * 26], a = corta(P[i], c), z = corta(P[j], c), an = Math.atan2(z[1] - c[1], z[0] - c[0]) * 180 / Math.PI; return [g.has(i) && g.has(j) && nv.get(i) > nv.get(j), '<g class="ar' + (g.has(i) && g.has(j) && nv.get(i) > nv.get(j) ? " si" : "") + '"><path d="M' + a + "Q" + c + " " + z + '"/><path class="pu" transform="translate(' + z + ") rotate(" + an + ')" d="M0,0L-11,-5.500V5.500Z"/></g>']; })).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join("") + MOD.map((m, i) => '<g class="mo' + (i === acoS ? " yo" : g.has(i) ? " toca" : "") + '" style="--d:' + (nv.get(i) || 0) + '" data-mod="' + i + '" tabindex="0" role="button" aria-pressed="' + (i === acoS) + '" transform="translate(' + P[i] + ')"><rect x="-70" y="-26" width="140" height="52" rx="6"/><text y="6" text-anchor="middle">' + m + "</text></g>").join("");
  const n = g.size - 1, ce = D[acoS].length, ca = D.filter((d) => d.includes(acoS)).length; $("#mtzr").innerHTML = '<div class="num">' + n + "</div><p><b>" + (n === 1 ? L("módulo más que revisar", "more module to check") : L("módulos más que revisar", "more modules to check")) + L("</b> si cambia ", "</b> if this changes: ") + MOD[acoS] + (n ? L(": ", ". It reaches ") + [...g].slice(1).map((i) => MOD[i]).join(", ") : "") + ".</p><p>" + ca + (ca === 1 ? L(" lo importa", " imports it") : L(" lo importan", " import it")) + L(" y él importa a ", " and it imports ") + ce + L(". Inestabilidad: ", ". Instability: ") + (ca + ce ? (ce / (ca + ce)).toFixed(2) : "0.00") + L(". Cerca de 0 lo usan muchos y conviene no moverlo; cerca de 1 se cambia sin miedo.</p>", ". Near 0, many depend on it and it is best left alone; near 1, change it without fear.</p>") + (acoM ? L("<p>Con contratos el cambio se detiene en quien usa el contrato: no sigue de largo.</p>", "<p>With contracts, the change stops at whoever uses the contract. It goes no further.</p>") : ""); cara($(".aco-r [data-caras]"), n > 3 ? 2 : n > 1 ? 1 : 0); };
$$("[data-aco]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); acoM = +b.dataset.aco; mtz(); })); const elMod = (e) => { const b = e.target.closest("[data-mod]"); if (b) { e.preventDefault(); acoS = +b.dataset.mod; mtz(); $('[data-mod="' + acoS + '"]').focus({ preventScroll: true }); } }; $("#mtz").addEventListener("click", elMod); $("#mtz").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") elMod(e); }); mtz();
}

/* observer en vivo */
if ($("#publicar")) {
let ped = 811;
$$("[data-sus],[data-obs]").forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-checked", String(!on(b))); publica(); }));
const publica = () => { ped++; const falla = on($('[data-obs="falla"]')), cuida = on($('[data-obs="cuida"]')); let roto = false, n = 0;
  $$("#obslog .obs-c").forEach((c, i) => { const pon = (e, t) => { c.dataset.e = e; $(".glo", c).textContent = t; cara($("[data-caras]", c), e === "ok" ? 0 : e === "mal" ? 1 : 2); c.classList.remove("nue"); void c.offsetWidth; c.style.setProperty("--d", i); c.classList.add("nue"); };
    if (!on($("[data-sus]", c))) return pon("no", L("No estoy suscrito.", "I'm not subscribed.")); if (roto) return pon("no", L("Nunca me enteré.", "I never found out.")); if (i === 1 && falla) { roto = !cuida; return pon("mal", cuida ? L("Fallé. El buzón lo anota y sigue.", "I failed. The mailbox logs it and moves on.") : L("Fallé, y el aviso se detuvo aquí.", "I failed, and the notice stopped here.")); } n++; pon("ok", L(["Mando el recibo.", "Aparto las piezas.", "Sumo una venta."], ["Sending the receipt.", "Reserving the items.", "Adding one sale."])[i]); });
  $("#obsped").textContent = L("Se creó el pedido ", "Order created: ") + ped + (n || falla ? "." : L(". Nadie escuchó, y a Pedido no le importa.", ". Nobody was listening, and Orders does not mind.")); };
$("#publicar").addEventListener("click", publica); publica();
}

/* tabla hash que crece */
if ($("#hcas")) {
const CL = ["ana", "luis", "sol", "iker", "eva", "hugo", "mar", "leo", "paz", "omar", "noa", "ines"]; let hn = 3, ho = 0;
const lugar = (c, n) => [...c].reduce((a, x) => a + x.charCodeAt(0), 0) % n;
const crece = () => { const l = CL.slice(0, hn); let n = 8; while (l.length > n * .75) n *= 2; const t = Array.from({ length: n }, () => []); let ch = 0, ult = ""; l.forEach((c) => { let i = lugar(c, n), p = 0; const casa = i; if (ho) while (t[i].length) { i = (i + 1) % n; p++; } const choca = ho ? p > 0 : t[i].length > 0; if (choca) ch++; t[i].push([c, choca]); if (c === l.at(-1)) ult = c + L(" va a la ", " goes to ") + casa + (choca ? (ho ? L(", está ocupada y termina en la ", ", which is taken, so it ends up in ") + i : L(", ya hay alguien y se forma detrás", ", someone is already there, so it lines up behind")) : L(", que estaba libre", ", which was free")) + "."; });
  $("#hcas").innerHTML = t.map((x, i) => "<div><small>" + i + "</small>" + x.map(([c, q]) => '<span class="' + (c === l.at(-1) ? "nue" : q ? "cho" : "") + '">' + c + "</span>").join("") + "</div>").join(""); const pc = Math.round(l.length / n * 100); $("#hbar").style.width = pc + "%"; $("#hpor").textContent = pc + "%"; $("#h-mas").disabled = hn >= CL.length; $("#htx").textContent = l.length ? (l.length === 7 ? L("Pasó de 75%: ahora hay 16 casillas y todas las claves se mudaron. ", "It went past 75%: now there are 16 slots and every key moved. ") : "") + ult + L(" Choques hasta ahora: ", " Collisions so far: ") + ch + "." : L("La tabla está vacía.", "The table is empty."); };
$("#h-mas").addEventListener("click", () => { hn++; crece(); }); $("#h-cero").addEventListener("click", () => { hn = 0; crece(); }); $$("[data-cho]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); ho = +b.dataset.cho; crece(); })); crece();
}

/* quién importa a quién */
if ($("#arb")) {
const arb = $$("#arb button"); let aD = 1, aA = 8, turno = 0; const PISO = L(["dominio", "puertos", "adaptadores", "el arranque"], ["domain", "ports", "adapters", "startup"]);
const arbol = () => { arb.forEach((b, i) => { b.classList.toggle("de", i === aD); b.classList.toggle("a", i === aA); }); const d = arb[aD], a = aA < 0 ? null : arb[aA]; if (!a) { $("#arbtx").innerHTML = "<b>" + d.textContent + "</b><p>" + L("¿A quién quieres importar?", "Who do you want to import?") + "</p>"; cara($(".guardia [data-caras]"), 2); return; } const x = +d.dataset.arch, y = +a.dataset.arch, si = x === 3 || (x === 2 && y < 2) || (x === 1 && y < 2) || (x === 0 && y === 0);
  cara($(".guardia [data-caras]"), si ? 0 : 1); $("#arbtx").innerHTML = '<code>import { ... } from "' + a.textContent.replace(".ts", "") + '"</code><b>' + (si ? L("Sí puede", "Allowed") : L("No puede", "Not allowed")) + "</b><p>" + (x === 3 ? L("El arranque conoce a todos: es quien los conecta. Por eso es uno solo y no tiene reglas.", "Startup knows everyone: it is what wires them together. That is why there is only one and it holds no rules.") : si ? L("La flecha va hacia el centro: ", "The arrow points to the center: ") + PISO[x] + (x === y ? L(" se conocen entre sí.", " know each other.") : L(" depende de ", " depends on ") + PISO[y] + ".") : y === 3 ? L("Nadie importa el arranque. Se ejecuta, no se usa.", "Nobody imports startup. It is run, not used.") : x === 2 ? L("Dos adaptadores no se hablan directo. Si uno necesita al otro, falta un puerto.", "Two adapters do not talk directly. If one needs the other, a port is missing.") : L("La flecha va hacia afuera. Si " + PISO[x] + " necesita algo de " + PISO[y] + ", que lo pida con un puerto.", "The arrow points outward. If " + PISO[x] + " needs something from " + PISO[y] + ", let it ask through a port.")) + "</p>"; };
aD = 0; aA = arb.findIndex((b) => b.textContent === "postgres.ts"); arb.forEach((b, i) => b.addEventListener("click", () => { if (aA >= 0) { aD = i; aA = -1; } else if (i !== aD) aA = i; arbol(); })); arbol();
}

/* la cuenta del coseno */
if ($("#ctar")) {
const FR = [[L("Mi gato no quiere comer", "My cat won't eat"), [.9, .1, .7, .1]], [L("El perro dejó su plato lleno", "The dog left its bowl full"), [.8, .2, .8, .1]], [L("Se descompuso el camión", "The truck broke down"), [.1, .9, .1, .6]], [L("Receta de sopa de verduras", "Vegetable soup recipe"), [.1, .1, .9, .3]]], RA = L(["animal", "transporte", "comida", "arreglo"], ["animal", "transport", "food", "repair"]); let f1 = 0, f2 = 1;
const cuenta = () => { [["#fr1", f1], ["#fr2", f2]].forEach(([s, v]) => ($(s).innerHTML = FR.map(([t], i) => '<button type="button" data-f="' + i + '" aria-pressed="' + (i === v) + '">' + t + "</button>").join(""))); const a = FR[f1][1], z = FR[f2][1], p = a.map((x, i) => x * z[i]), s = p.reduce((q, x) => q + x, 0), A = Math.hypot(...a), Z = Math.hypot(...z), c = s / A / Z;
  $("#ctar").innerHTML = "<table><thead><tr><th>" + L("Rasgo", "Trait") + "</th><th>A</th><th>B</th><th>" + L("A por B", "A times B") + "</th></tr></thead><tbody>" + a.map((x, i) => "<tr><td>" + RA[i] + "</td><td>" + x.toFixed(1) + "</td><td>" + z[i].toFixed(1) + "</td><td>" + p[i].toFixed(2) + "</td></tr>").join("") + '</tbody></table><div class="res"><b>' + c.toFixed(2) + "</b><p>" + s.toFixed(2) + L(" entre ", " divided by ") + A.toFixed(2) + L(" por ", " times ") + Z.toFixed(2) + ". " + (f1 === f2 ? L("Es la misma frase: apuntan igual.", "It is the same sentence: they point the same way.") : L("Lo que más las une es ", "What brings them closest is ") + RA[p.indexOf(Math.max(...p))] + ".") + "</p></div>"; };
[["#fr1", (i) => (f1 = i)], ["#fr2", (i) => (f2 = i)]].forEach(([s, set]) => $(s).addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { set(+b.dataset.f); cuenta(); $(s + ' [data-f="' + b.dataset.f + '"]').focus(); } })); cuenta();
}

/* reordenamiento */
if ($("#rer")) {
const FI = [[L("Cómo abrir tu caja sin dañarla", "How to open your box without damage"), .84, .08], [L("Horario de devoluciones", "Returns desk hours"), .82, .41], [L("Productos nuevos de temporada", "New products this season"), .8, .03], [L("Devolver un producto sin abrir", "Returning an unopened product"), .79, .55], [L("Garantía por defecto", "Default warranty"), .77, .62], [L("Devoluciones de artículos abiertos", "Returns of opened items"), .75, .97], [L("Qué pasa si falta el empaque original", "What if the original box is missing"), .73, .88], [L("Formas de pago", "Payment methods"), .7, .02]], BU = [5, 6];
const rer = () => { const n = +$("#corte").value, lis = (k) => FI.map((x, i) => [x, i]).sort((a, b) => b[0][k] - a[0][k]), pinta = (k) => "<ol>" + lis(k).map(([x, i], j) => '<li class="' + (j < n ? "pasa " : "") + (BU.includes(i) ? "buena" : "") + '">' + x[0] + "<em>" + x[k].toFixed(2) + "</em></li>").join("") + "</ol>", hay = (k) => lis(k).slice(0, n).filter(([, i]) => BU.includes(i)).length;
  $("#corn").textContent = n; $("#rer").innerHTML = "<h4>" + L("Orden del índice", "Index order") + "</h4><h4>" + L("Orden del segundo lector", "Second reader order") + "</h4>" + pinta(1) + pinta(2); const a = hay(1), z = hay(2); $("#rertx").textContent = L("De las dos fichas que contestan la pregunta, el índice deja pasar " + a + " y el segundo lector " + z + ".", "Of the two passages that answer the question, the index lets " + a + " through and the second reader " + z + ".") + (a === 2 ? L(" Con tantas fichas da igual el orden, pero pagas por leer relleno.", " With this many passages the order does not matter, but you pay to read filler.") : ""); };
$("#corte").addEventListener("input", rer); rer();
}

/* mesa del agente */
if ($("#mesab")) {
const ms = $$("[data-ms]"), mesa = () => { const v = ms.map((x) => +x.value), t = v.reduce((a, x) => a + x, 0), k = Math.max(200, t); $("#mesab").innerHTML = v.map((x) => '<i style="width:' + x / k * 100 + '%"></i>').join(""); v.forEach((x, i) => ($("#msv" + i).textContent = x + L(" mil", "k"))); $("#mesatx").textContent = t > 200 ? L("Se pasó por " + (t - 200) + " mil. Lo primero que cae es lo más viejo del historial: justo lo que le pediste al principio.", "Over by " + (t - 200) + "k. The first thing to fall off is the oldest history: exactly what you asked for at the start.") : t > 160 ? L("Queda poco: " + (200 - t) + " mil. Es momento de resumir, antes de que un resultado grande la desborde.", "Running low: " + (200 - t) + "k left. Time to summarize, before a large result makes it overflow.") : L("Quedan " + (200 - t) + " mil libres. ", (200 - t) + "k free. ") + (v[1] > 50 ? L("Las herramientas ocupan mucho antes de usarse: carga solo las de esta tarea.", "Tools take up a lot before they are even used: load only the ones for this task.") : L("Hay lugar para trabajar.", "There is room to work.")); };
ms.forEach((x) => x.addEventListener("input", mesa)); mesa();
}

$$("[data-prov]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); $$("[data-pet]").forEach((d) => (d.hidden = d.dataset.pet !== b.dataset.prov)); }));

/* respaldo entre proveedores */
if ($("#tabtx")) {
const vivo = [true, true, true], sw = $$("[data-sw]");
const respaldo = () => { const q = vivo.indexOf(true), ABC = "ABC"; sw.forEach((b, i) => b.setAttribute("aria-checked", String(vivo[i]))); $$("#tab [data-tw],#tab [data-cb]").forEach((g) => { const i = +(g.dataset.tw ?? g.dataset.cb); g.classList.toggle("act", i === q); g.classList.toggle("cae", !vivo[i]); });
  const caidos = [...ABC].filter((_, i) => !vivo[i] && (q < 0 || i < q)); $("#tabtx").textContent = q < 0 ? L("Nadie contesta. El adaptador devuelve un error claro en vez de dejar esperando a la persona.", "Nobody answers. The adapter returns a clear error instead of leaving the person waiting.") : caidos.length ? L("Contesta " + ABC[q] + ", porque " + caidos.join(" y ") + (caidos.length > 1 ? " no responden" : " no responde") + ". Tu aplicación recibe la misma forma de respuesta.", ABC[q] + " answers, because " + caidos.join(" and ") + (caidos.length > 1 ? " are down" : " is down") + ". Your application gets the same response shape.") : L("Contesta A, el primero de la lista. ", "A answers, the first on the list. ") + (vivo[1] || vivo[2] ? L("Los demás esperan su turno.", "The others wait their turn.") : L("Ya no queda respaldo.", "There is no fallback left.")); };
const cambia = (i) => { vivo[i] = !vivo[i]; respaldo(); };
sw.forEach((b, i) => b.addEventListener("click", () => cambia(i))); $("#tab").addEventListener("click", (e) => { const g = e.target.closest("[data-tw]"); if (g) cambia(+g.dataset.tw); }); respaldo();
}

/* circuit breaker */
if ($("#cb-go")) {
const sw = $("#cb-sw"), log = $("#cb-log"), LIM = 3; let est = "c", fallas = 0, num = 0;
const pinta = (t) => { $$(".cb-e li").forEach((x) => x.classList.toggle("si", x.dataset.e === est)); $("#cb-t").disabled = est !== "a"; if (t) $("#cb-tx").textContent = t; };
const anota = (tipo, t, ms) => { const li = document.createElement("li"), b = document.createElement("b"), q = document.createElement("span"), m = document.createElement("em"); li.className = tipo; b.textContent = ++num; q.textContent = t; m.textContent = ms; li.append(b, q, m); log.prepend(li); while (log.children.length > 3) log.lastChild.remove(); };
sw.addEventListener("click", () => { sw.setAttribute("aria-checked", String(!on(sw))); pinta(on(sw) ? (est === "a" ? L("Pagos ya se levantó, pero el interruptor todavía no lo sabe.", "Payments is back up, but the breaker does not know yet.") : L("Pagos funciona.", "Payments is up.")) : L("Pagos se cayó. Manda unas peticiones.", "Payments is down. Send a few requests.")); });
$("#cb-go").addEventListener("click", () => {
  if (est === "a") { anota("no", L("Rechazada sin llamar. Se usa el respaldo", "Rejected without calling. Fallback used"), "0 ms"); return pinta(L("Está abierto: Pagos no recibió esta petición. Deja pasar 30 segundos.", "It is open: Payments never got this request. Let 30 seconds go by.")); }
  if (on(sw)) { const volvio = est === "m"; est = "c"; fallas = 0; anota("ok", L("Cobro hecho", "Payment made"), "48 ms"); return pinta(volvio ? L("La prueba salió bien. Se cierra y todo vuelve a pasar.", "The trial worked. It closes and everything goes through again.") : L("Todo pasa. Ahora apaga el servicio de pagos.", "Everything goes through. Now turn the payment service off.")); }
  fallas++; anota("mal", L("Se agotó el tiempo", "Timed out"), "2,000 ms");
  if (est === "m") { est = "a"; return pinta(L("La prueba falló. Se abre otros 30 segundos.", "The trial failed. It opens for another 30 seconds.")); }
  if (fallas >= LIM) { est = "a"; return pinta(L("Tercera falla seguida: se abre.", "Third failure in a row: it opens.")); }
  pinta(L("Van " + fallas + " de 3 fallas seguidas.", fallas + " of 3 failures in a row."));
});
$("#cb-t").addEventListener("click", () => { est = "m"; pinta(L("Pasó el tiempo. La siguiente petición es la prueba.", "Time is up. The next request is the trial.")); });
["52 ms", "47 ms", "48 ms"].forEach((m) => anota("ok", L("Cobro hecho", "Payment made"), m)); pinta(L("Todo pasa. Manda una petición o apaga el servicio de pagos.", "Everything goes through. Send a request or turn the payment service off."));
}

/* saga */
if ($(".saga")) {
const TX = JSON.parse($(".saga").dataset.tx);
let caso = 2, paso = -1;
const saga = () => { $$("[data-sq]").forEach((d) => (d.hidden = +d.dataset.sq !== caso)); const d = $('[data-sq="' + caso + '"]'), n = TX[caso].length;
  $$("[data-edge],[data-label]", d).forEach((g) => { const i = +(g.dataset.edge || g.dataset.label).slice(1); g.classList.toggle("luego", paso >= 0 && i > paso); g.classList.toggle("ahora", paso < 0 ? i === +d.dataset.mal : i === paso); });
  $("#s-ant").disabled = paso === 0; $("#s-sig").disabled = paso === n - 1; $("#s-todo").disabled = paso < 0;
  $("#sagatx").textContent = paso < 0 ? (caso ? L("Nadie puede deshacer lo ajeno: cada servicio que ya confirmó ejecuta su propia compensación, en orden inverso.", "Nobody can undo someone else's work: each service that already committed runs its own compensation, in reverse order.") : L("Cada servicio confirma lo suyo y Pedido coordina. No hay una transacción que abarque a todos.", "Each service commits its own part and Order coordinates. No transaction spans them all.")) : L("Mensaje ", "Message ") + (paso + 1) + L(" de ", " of ") + n + ". " + TX[caso][paso]; };
$$(".sq [data-label]").forEach((g) => { if (g.textContent.trim() === L("cancelar", "cancel")) g.classList.add("propio"); });
$$("[data-falla]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); caso = +b.dataset.falla; paso = -1; saga(); }));
$("#s-ant").addEventListener("click", () => { paso = paso < 0 ? TX[caso].length - 1 : Math.max(0, paso - 1); saga(); }); $("#s-sig").addEventListener("click", () => { paso = Math.min(TX[caso].length - 1, paso + 1); saga(); }); $("#s-todo").addEventListener("click", () => { paso = -1; saga(); }); saga();
}

/* búsqueda binaria */
if ($("#bin")) {
const DAT = [3, 8, 12, 19, 27, 31, 44, 58, 63, 70, 82, 95];
const bin = (meta) => { let a = 0, b = DAT.length - 1, h = "", n = 0; while (a <= b) { const m = (a + b) >> 1, v = DAT[m]; n++;
  h += '<div class="paso"><span>' + L("Paso ", "Step ") + n + '</span><div class="celdas">' + DAT.map((x, j) => '<button type="button" data-v="' + x + '" aria-label="' + L("Buscar el ", "Search for ") + x + '" class="' + (j === m ? "mira" : j < a || j > b ? "fuera" : "") + '">' + x + "</button>").join("") + "</div><p>" + (v === meta ? v + L(": encontrado en ", ": found in ") + n + (n === 1 ? L(" paso.", " step.") : L(" pasos.", " steps.")) : v < meta ? v + L(" es menor que ", " is less than ") + meta + L(": se descarta la izquierda.", ": the left side is discarded.") : v + L(" es mayor que ", " is greater than ") + meta + L(": se descarta la derecha.", ": the right side is discarded.")) + "</p></div>"; if (v === meta) break; v < meta ? (a = m + 1) : (b = m - 1); } $("#bin").innerHTML = h; };
$("#bin").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { bin(+b.dataset.v); $('#bin [data-v="' + b.dataset.v + '"]').focus({ preventScroll: true }); } }); bin(58);
}

/* casilla de una clave */
if ($("#clave")) {
const hash = () => { const c = $("#clave").value.trim().toLowerCase(), t = [...c].reduce((a, x) => a + x.charCodeAt(0), 0), n = t % 8; $$("[data-b]").forEach((g) => g.classList.toggle("elige", !!c && +g.dataset.b === n)); $("#clavetx").textContent = c ? L(c + " suma " + t + ". Entre 8 sobran " + n + ": va a la casilla " + n + ".", c + " adds up to " + t + ". Divided by 8, the remainder is " + n + ": it goes in slot " + n + ".") : L("Escribe una palabra.", "Type a word."); };
$("#clave").addEventListener("input", hash); hash();
}

/* coseno */
if ($("#cos")) {
const vec = (x, y, t, an) => { const L = Math.hypot(x, y), ux = x / L, uy = y / L, X = 170 + x, Y = 215 - y; return '<line class="vec" x1="170" y1="215" x2="' + (X - ux * 10) + '" y2="' + (Y + uy * 10) + '"/><path class="pta" d="M' + X + "," + Y + "L" + (X - ux * 15 - uy * 7) + "," + (Y + uy * 15 - ux * 7) + "L" + (X - ux * 15 + uy * 7) + "," + (Y + uy * 15 + ux * 7) + 'Z"/><text class="tx" text-anchor="' + an + '" x="' + (X + ux * 10) + '" y="' + (Y - uy * 14 + 5) + '">' + t + "</text>"; };
const cos = () => { const g = +$("#ang").value, a = g * Math.PI / 180, lar = +$("#lar").value, c = Math.cos(a), bx = lar * c, by = lar * Math.sin(a);
  $("#cos").innerHTML = '<line class="eje" x1="20" y1="215" x2="400" y2="215"/><line class="eje" x1="170" y1="65" x2="170" y2="250"/>' + (g > 3 ? '<path class="arc" d="M210,215 A40,40 0 0 0 ' + (170 + 40 * c) + "," + (215 - 40 * Math.sin(a)) + '"/>' : "") + vec(130, 0, L("frase A", "phrase A"), "start").replace(/y="[^"]*">(frase A|phrase A)/, 'y="242">$1').replace(/x="[^"]*" y="242"/, 'x="262" y="242"') + vec(bx, by, L("frase B", "phrase B"), g > 100 ? "end" : "start") + '<text class="gran" x="400" y="102" text-anchor="end">' + c.toFixed(2).replace("-0.00", "0.00") + "</text>";
  const pr = 130 * bx; $("#costx").textContent = (c > .85 ? L("Dicen casi lo mismo.", "They say almost the same.") : c > .4 ? L("Tienen algo en común.", "They have something in common.") : c > -.2 ? L("Hablan de cosas distintas.", "They talk about different things.") : L("Apuntan a lados opuestos.", "They point in opposite directions.")) + L(" Producto punto ", " Dot product ") + Math.round(pr) + L(", entre los largos 130 y ", ", divided by the lengths 130 and ") + lar + L(", da ", ", gives ") + c.toFixed(2).replace("-0.00", "0.00") + L(". Cambia el largo: el resultado no se mueve.", ". Change the length: the result does not move."); };
$("#ang").addEventListener("input", cos); $("#lar").addEventListener("input", cos); cos();
}

/* atención */
if ($("#ate")) {
const PAL = L(["El", "gato", "no", "cruzó", "porque", "estaba", "cansado"], ["The", "cat", "didn't", "cross", "because", "it was", "tired"]), X = [28, 88, 146, 218, 308, 398, 500];
const PES = [[.5, .5, 0, 0, 0, 0, 0], [.2, .5, .02, .15, .02, .03, .08], [.02, .1, .28, .55, .03, .01, .01], [.02, .42, .3, .2, .03, .01, .02], [.02, .06, .12, .4, .2, .08, .12], [.03, .5, .03, .06, .05, .13, .2], [.02, .52, .03, .08, .05, .2, .1]];
const ate = (i) => { const m = Math.max(...PES[i].map((p, j) => j === i ? 0 : p));
  $("#ate").innerHTML = PES[i].map((p, j) => j === i || p < .02 ? "" : '<path class="lazo" style="stroke-width:' + (1 + p * 16) + ";opacity:" + (.25 + .75 * p / m) + '" d="M' + X[i] + ",178 Q" + (X[i] + X[j]) / 2 + "," + (178 - Math.abs(X[i] - X[j]) * .72) + " " + X[j] + ',178"/>').join("") +
    PAL.map((w, j) => '<g tabindex="0" role="button" aria-label="' + w + '" data-w="' + j + '"><rect x="' + (X[j] - 40) + '" y="184" width="80" height="60" fill="transparent"/><text class="tx" x="' + X[j] + '" y="206" text-anchor="middle" style="' + (j === i ? "font-weight:700;text-decoration:underline;text-underline-offset:5px" : "font-weight:500") + '">' + w + '</text><text x="' + X[j] + '" y="230" text-anchor="middle" style="fill:var(--ink-2);font:500 13px var(--mono)">' + Math.round(PES[i][j] * 100) + "%</text></g>").join("");
  const top = PES[i].map((p, j) => [p, j]).filter(([, j]) => j !== i).sort((a, b) => b[0] - a[0])[0]; $("#atetx").textContent = L("«" + PAL[i] + "» mira sobre todo a «" + PAL[top[1]] + "»", "“" + PAL[i] + "” looks mostly at “" + PAL[top[1]] + "”") + (i > 4 ? L(": así el modelo sabe quién estaba cansado.", ": that is how the model knows who was tired.") : "."); };
$("#ate").addEventListener("click", (e) => { const g = e.target.closest("[data-w]"); if (g) ate(+g.dataset.w); });
$("#ate").addEventListener("keydown", (e) => { const g = e.target.closest("[data-w]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const n = g.dataset.w; ate(+n); $('[data-w="' + n + '"]').focus(); } }); ate(6);
}

/* traza */
if ($("#tz")) {
const TZ = JSON.parse($("#tz").dataset.tz);
const tz = (i) => { const [n, , , , en, sa, f] = TZ[i]; $("#tzd").innerHTML = "<h4>" + n + "</h4><dl><div><dt>" + L("Entró", "In") + "</dt><dd>" + en + "</dd></div><div><dt>" + L("Salió", "Out") + "</dt><dd>" + sa + "</dd></div></dl>" + (f ? '<p class="alerta">' + f + '</p><p class="nota">' + L("Se guarda en el data set: la pregunta, la ficha que faltó y la respuesta esperada. La próxima versión tiene que pasarlo.", "It is saved to the data set: the question, the missing passage and the expected answer. The next version has to pass it.") + "</p>" : ""); };
$$("[data-t]").forEach((b, _, l) => b.addEventListener("click", () => { press(l, b); tz(+b.dataset.t); })); tz(3);
}

/* pregunta GraphQL */
if ($("#gq1")) {
const EN = (x) => L(x, { nombre: "name", correo: "email", pedidos: "orders", total: "total", foto: "photo", id: "id" }[x]);
const gq = $$("[data-gq]"), gql = () => { const s = new Set(gq.filter(on).map((b) => b.dataset.gq)), p = s.has("pedidos"), sub = ["total", "foto"].filter((x) => s.has(x)); gq.forEach((b) => { if (b.dataset.gq === "total" || b.dataset.gq === "foto") b.disabled = !p; }); const hijos = sub.length ? sub : ["id"], c = { nombre: "Ana", correo: L("ana@tienda.example", "ana@shop.example") }, r = {}; let q = L("{\n  cliente(id: 7) {\n", "{\n  customer(id: 7) {\n");
  ["nombre", "correo"].forEach((x) => { if (s.has(x)) { q += "    " + EN(x) + "\n"; r[EN(x)] = c[x]; } }); if (p) { q += "    " + EN("pedidos") + " {\n" + hijos.map((x) => "      " + EN(x) + "\n").join("") + "    }\n"; r[EN("pedidos")] = [["P1", 90, L("cafe.jpg", "coffee.jpg")], ["P2", 45, L("te.jpg", "tea.jpg")]].map(([id, total, foto]) => Object.fromEntries(hijos.map((x) => [EN(x), { id, total, foto }[x]]))); } const n = Object.keys(r).length; $("#gq1").textContent = q + "  }\n}"; $("#gq2").textContent = n ? JSON.stringify({ data: { [L("cliente", "customer")]: r } }, null, 2) : L("Error: elige al menos un campo de cliente", "Error: pick at least one customer field");
  $("#gqt").textContent = n ? L("Una petición. La respuesta tiene la misma forma que la pregunta", "One request. The answer has the same shape as the question") + (p && !sub.length ? L(". Un pedido no se puede pedir vacío, así que aquí va su id.", ". An order cannot be requested empty, so its id is included.") : ".") : L("Una pregunta sin campos no pasa la validación.", "A query with no fields does not pass validation."); };
gq.forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-checked", String(!on(b))); gql(); })); gql();
}

/* inyección SQL: simulación con tres nombres */
if ($("#injq")) {
const SQL = L("select * from clientes\nwhere nombre", "select * from customers\nwhere name");
const NOM = ["ana", "luis", "O'Hara"], iq = $("#injq"), inj = () => { const t = iq.value, m = document.createElement("mark"), a = $("#inj1"), z = $("#inj2"), com = (t.match(/'/g) || []).length, k = t.indexOf("'"); a.textContent = "" + SQL + " = '" + (k < 0 ? t : t.slice(0, k)); if (k >= 0) { m.textContent = t.slice(k) + "'"; a.append(m); } else a.append("'"); z.textContent = "" + SQL + " = $1\n\n$1 = " + JSON.stringify(t);
  const hay = NOM.filter((n) => n === t), sal = (l) => l.length ? L("Devuelve ", "Returns ") + l.length + (l.length === 1 ? L(" cliente: ", " customer: ") : L(" clientes: ", " customers: ")) + l.join(", ") + "." : L("No devuelve a nadie: ningún cliente se llama así.", "Returns nobody: no customer has that name."); $("#inj1t").textContent = k < 0 ? sal(hay) : com % 2 ? (NOM.includes(t) ? L("Error de sintaxis. Un apellido real rompe la consulta.", "Syntax error. A real last name breaks the query.") : L("Error de sintaxis: quedó una comilla abierta. Es la pista de que el texto llega a la orden.", "Syntax error: a quote was left open. It is the clue that the text reaches the command.")) : /or\s*'(.*?)'\s*=\s*'\1$/i.test(t) ? L("Devuelve 3 clientes: todos. La condición agregada siempre es cierta.", "Returns 3 customers: all of them. The added condition is always true.") : L("La consulta cambió de forma: la base ya lee parte del texto como orden.", "The query changed shape: the database now reads part of the text as a command."); $("#inj2t").textContent = sal(hay); $$("[data-inj]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.inj === t))); };
$$("[data-inj]").forEach((b) => b.addEventListener("click", () => { iq.value = b.dataset.inj; inj(); })); iq.addEventListener("input", inj); inj();
}

}
document.addEventListener("astro:page-load", arranca);
