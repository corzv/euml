// Arma el catálogo completo en un idioma: portada, áreas y fichas como HTML, con su Markdown y sus diagramas .euml.
// Uso: const { home, areas, topics } = library('en'). Las páginas están en src/pages/[...lang]/library.
import { parseDocument } from '@euml/core';
import { paint, routes, stringify } from '@euml/svg';
import { AREAS, CATS, CORTO, areaDe } from './data/areas.mjs';
import { HEROES } from './art/heroes.mjs';
import * as A from './art/scenes.mjs';
import * as C0 from './art/comics.mjs';
import * as TI from './art/strips.mjs';
import * as FG from './art/figures.mjs';
import * as MC from './art/strips-more.mjs';
import { busto } from './art/cartoon.mjs';
import { obj } from './art/objects.mjs';
import armar from './content/topics.mjs';
import fondoCodigo from './content/depth-code.mjs';
import fondoRedes from './content/depth-networks.mjs';
import fondoIa from './content/depth-ai.mjs';
import masRedes from './content/more-web.mjs';
import masSistemas from './content/more-systems.mjs';
import masIa from './content/more-security-ai.mjs';
import recorridoCodigo from './content/path-code.mjs';
import recorridoRedes from './content/path-networks.mjs';
import recorridoIa from './content/path-ai.mjs';
import { L, deep, setLang, t, tcode, th, within } from './i18n.mjs';
import { SENSES } from './en/senses.mjs';
import { AREA_META, TOPIC_META, areaPath, topicPath } from './meta.mjs';
import { WORDS } from './en/words.mjs';
import { CODES } from './en/codes.mjs';

// El código y los diagramas ya salen en su idioma: viajan como marcador para que el traductor no los toque.
const STASH = [];
const stash = (h) => `\u0002${STASH.push(h) - 1}\u0003`;
const back = (h) => (typeof h === "string" ? h.replace(/\u0002(\d+)\u0003/g, (_, i) => back(STASH[+i])) : h);
const ready = (v) => (typeof v === "string" ? back(v) : Array.isArray(v) ? v.map(ready) : v && v.constructor === Object ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ready(x)])) : v);
const slug = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/* ---------- código con resaltado de editor, sin color: peso, cursiva y tono ---------- */
const RE = /((?<!:)\/\/.*)|("(?:[^"\\]|\\.)*"|'[^'\n]*')(\s*:)?|\b(const|let|new|function|throw|try|catch|while|static|implements|begin|commit|update|select|where|and|class|return|for|of|in|if|else|await|async|interface|type|import|export|from|this|POST|GET)\b|\b(boolean|string|number|unknown)\b|\b([A-Z][A-Za-z]+)\b|([A-Za-z_$#][\w$#-]*)(?=\s*\()|([A-Za-z_$#][\w$#-]*)(?=\??\s*:)|\b(\d[\d.]*)\b|(=>|[{}()[\];,.:=<>|?])/g;
const pinta = (t) => { let o = "", u = 0; for (const m of t.matchAll(RE)) { o += esc(t.slice(u, m.index)); u = m.index + m[0].length; const [x, co, st, dp, kw, ba, ty, fn, pr, nu] = m;
  o += co ? `<i class="h-c">${esc(co)}</i>` : st ? (dp ? `<i class="h-p">${esc(st)}</i><i class="h-u">${dp}</i>` : `<i class="h-s">${esc(st)}</i>`) : `<i class="${kw ? "h-k" : ba ? "h-b" : ty ? "h-t" : fn ? "h-f" : pr ? "h-p" : nu ? "h-n" : "h-u"}">${esc(x)}</i>`; } return o + esc(t.slice(u)); };
// marcas: { concepto: [renglones] } señala el mismo dato en dos archivos.
// notas: [[primer renglón, último, título, texto]]. Van dentro del código, como un globo que apunta a sus renglones. En una
// terminal van debajo, como la respuesta de cada orden, igual que en la landing. Un renglón que solo nombra un archivo es una pestaña.
const vacio = (l) => !l.trim(), ARCH = /^(\/\/|--|#) ([\w./-]+\.\w+)$/;
const code = (id, es, archivo, { marcas = {}, notas = [] } = {}) => { const t = tcode(id, es), de = {}; for (const [c, ls] of Object.entries(marcas)) ls.forEach((l) => (de[l] = c));
  const rs = t.split("\n"), tramos = []; let u = 1; for (const [a, z, ti, tx] of notas) { if (a > u) tramos.push([u, a - 1]); tramos.push([a, z, ti, tx]); u = z + 1; } if (u <= rs.length) tramos.push([u, rs.length]);
  const cab = (n) => `<div class="${n}"><span>${n === "tm-h" ? L("~/tienda", "~/shop") : archivo}</span><button class="copia" type="button" data-copia="${id}">${L("Copiar", "Copy")}</button></div>`, caja = (k, h) => `<div class="${k}-c" id="${id}" role="group" aria-label="${L("Código", "Code")}">${h}</div>`;
  if (archivo.startsWith("terminal")) { const hay$ = rs.some((l) => l.startsWith("$ "));
    return `<div class="tm">${cab("tm-h")}${caja("tm", tramos.map(([a, z, ti, tx]) => `<div class="tm-g">${rs.slice(a - 1, z).map((l) => `<div class="ln ${!hay$ || l.startsWith("$ ") ? "orden" : "sale"}">${stash(esc(l.replace(/^\$ /, "")))}</div>`).join("")}${ti ? `<div class="tm-n"><b>${ti}.</b> ${tx}</div>` : ""}</div>`).join(""))}<div class="tm-p" aria-hidden="true"><b>&gt;</b><i></i></div></div>`; }
  const ln = (i, mudo) => { const l = rs[i - 1], ar = ARCH.exec(l); return `<div class="ln${mudo ? " mudo" : ar ? " arch" : ""}" style="--s:${/^ */.exec(l)[0].length + 2}"${de[i] ? ` data-c="${de[i]}"` : ""}>${ar ? `<i class="oc-c">${ar[1]} </i>${stash(ar[2])}` : stash(pinta(l))}</div>`; };
  const cuerpo = tramos.map(([a, z, ti, tx]) => { let p = a, q = z; if (notas.length) { while (p <= z && vacio(rs[p - 1])) p++; while (q >= p && vacio(rs[q - 1])) q--; } const h = Array.from({ length: z - a + 1 }, (_, k) => ln(a + k, a + k < p || a + k > q)).join(""); return ti ? `<div class="blq"><div class="nta"><b>${ti}</b><span>${tx}</span></div>${h}</div>` : p > z ? h : `<div class="seg">${h}</div>`; }).join("");
  return `<div class="ed${notas.length ? " con-n" : ""}">${cab("ed-b")}${caja("ed", cuerpo)}</div>`; };

function make(lang) {
setLang(lang, WORDS, CODES);
/* ---------- diagramas eUML con el renderizador real ---------- */
// Cada diagrama lleva su documento: la página lo publica como .json y el editor lo abre con ?library=.
const DOCS = [];
const pone = (doc, min) => { const n = DOCS.push(doc) - 1; return `<div class="scroll"><div class="dg" style="min-width:${min}px">${stash(stringify(paint(doc, { embedStyles: false, title: doc.title })))}</div></div>\u0004${n}\u0005`; };
const diagrama = (title, elements, connectors, nodes, min = 640, kind) => {
  const en = (o, k) => Object.fromEntries(Object.entries(o).map(([i, v]) => [i, v[k] ? { ...v, [k]: t(v[k]) } : v]));
  return pone(parseDocument({ euml: "0.3", title: t(title), model: { elements: en(elements, "name"), connectors: en(connectors, "label") }, views: { main: { name: L("Principal", "Main"), ...(kind ? { kind } : {}), nodes } } }), min);
};
const con = (type, from, to, label) => ({ type, from, to, ...(label ? { label } : {}) });

/* ---------- saga: cuatro secuencias eUML, una por falla ---------- */
const PART = { web: ["client:web", "tienda"], pedido: ["component", "pedido"], pago: ["external", "pago"], inv: ["component", "inventario"], envio: ["external", "envío"] };
const SAGA = [
  { sv: "pago", hace: ["cobrar", "cobrado"], des: ["devolver cobro", "devuelto"], no: "tarjeta rechazada", t: "Pago cobra y confirma por su cuenta.", x: "El banco rechaza la tarjeta.", u: "Pago devuelve lo que cobró. El cobro no se borra: queda registrado con su devolución." },
  { sv: "inv", hace: ["apartar piezas", "apartadas"], des: ["liberar piezas", "liberadas"], no: "sin existencias", t: "Inventario aparta las piezas y también confirma.", x: "Ya no quedan piezas.", u: "Inventario suelta las piezas que tenía apartadas." },
  { sv: "envio", hace: ["agendar envío", "agendado"], no: "sin cobertura", t: "Envío agenda la entrega.", x: "La dirección queda fuera de cobertura." },
];
function secuencia(falla) {
  const ms = [["sync", "web", "pedido", "comprar", "La tienda pide la compra. Pedido coordina todo lo que sigue."]]; let comp = null;
  SAGA.some((p, i) => { ms.push(["sync", "pedido", p.sv, p.hace[0], L(`Pedido le habla a ${PART[p.sv][1]}.`, `Order calls ${t(PART[p.sv][1])}.`)]); const mal = i === falla; ms.push(["reply", p.sv, "pedido", mal ? p.no : p.hace[1], mal ? p.x : p.t]); return mal; });
  if (falla >= 0) { comp = ms.length; for (let i = falla - 1; i >= 0; i--) { const p = SAGA[i]; ms.push(["sync", "pedido", p.sv, p.des[0], L(`Empieza a compensar, en orden inverso: ${PART[p.sv][1]}.`, `It starts compensating, in reverse order: ${t(PART[p.sv][1])}.`)], ["reply", p.sv, "pedido", p.des[1], p.u]); } ms.push(["sync", "pedido", "pedido", "cancelar", "Pedido se marca como cancelado."]); }
  ms.push(["reply", "pedido", "web", falla < 0 ? "pedido listo" : "no se pudo comprar", falla < 0 ? "Los tres confirmaron. Nunca hubo una transacción que los abarcara a todos." : "La tienda recibe una respuesta clara y nadie se quedó con dinero ni con piezas."]);
  const nodes = Object.fromEntries(Object.keys(PART).map((k, i) => [k, { x: 70 + i * 175, y: 0 }]));
  const base = { euml: "0.3", title: "Saga", model: { elements: Object.fromEntries(Object.entries(PART).map(([k, [stereotype, name]]) => [k, { stereotype, name: t(name) }])), connectors: Object.fromEntries(ms.map(([type, from, to, label], i) => ["m" + i, { type, from, to, label: t(label), order: i }])) }, views: { main: { name: L("Principal", "Main"), kind: "sequence", nodes } } };
  let doc = parseDocument(base);
  if (comp !== null) { const y = (i) => routes(doc, doc.views.main).find((q) => q.id === "m" + i).points[0][1], y0 = y(comp) - 30, y1 = y(ms.length - 2) + 32;
    doc = parseDocument({ ...base, model: { ...base.model, zones: { comp: { kind: "fragment", title: "opt", subtitle: L("[falla]", "[failure]"), contains: [] } } }, views: { main: { ...base.views.main, nodes, zones: { comp: { x: 104, y: y0, w: 141 + Math.max(falla, 0.6) * 175 + 24, h: y1 - y0 } } } } }); }
  return { doc, svg: stash(stringify(paint(doc, { embedStyles: false, title: L("Secuencia de la saga", "Saga sequence") }))), textos: ms.map((m) => t(m[4])), mal: falla < 0 ? -1 : comp - 1 };
}
const SECUENCIAS = [-1, 0, 1, 2].map((q) => [q, secuencia(q)]);

/* ---------- ficha de ejemplo ---------- */
const CODIGO = `const ia = crearIA({
  modelos: {
    preciso: { proveedor: "a", llave: env.LLAVE_A },
    rapido:  { proveedor: "b", llave: env.LLAVE_B },
  },
  respaldo: { preciso: ["rapido"] },
});

const r = await ia.generar({
  modelo: "preciso",
  sistema: "Ayudas con pedidos. Responde breve.",
  mensajes: [
    { rol: "usuario", texto: "¿Dónde va el pedido 812?" },
  ],
  herramientas: [buscarPedido],
});

r.texto; r.llamadas; r.uso.entrada; r.fin;`;
const CONTRATO = `interface Proveedor {
  capacidades: Capacidades;

  generar(p: Peticion): Promise<Respuesta>;
  transmitir(p: Peticion): AsyncIterable<Evento>;
  clasificarError(e: unknown): Salida;
}

type Capacidades = {
  herramientas: boolean;
  imagen: boolean;
  esquema: boolean;
};

type Salida = "reintentar" | "cambiar" | "detener";`;
const NOTAS_CONTRATO = [[2, 2, "Capacidades", "Se consulta antes de pedir."], [4, 6, "Tres verbos", "Contestar completo, contestar por partes mientras se escribe, y traducir cada error a una decisión."], [9, 13, "La declaración", "Cada proveedor dice lo que sabe hacer. Así el adaptador avisa en tu máquina, y no en producción, que le pediste imagen a uno que solo lee texto."], [15, 15, "Tres salidas", "No hay un «quizá»."]];
const PETICIONES = {
  Anthropic: `POST /v1/messages
x-api-key: LLAVE

{
  "model": "MODELO",
  "max_tokens": 1024,
  "system": "Ayudas con pedidos. Responde breve.",
  "messages": [
    { "role": "user", "content": "¿Dónde va el pedido 812?" }
  ],
  "tools": [
    { "name": "buscar_pedido", "input_schema": { … } }
  ]
}`,
  OpenAI: `POST /v1/chat/completions
Authorization: Bearer LLAVE

{
  "model": "MODELO",
  "messages": [
    { "role": "system", "content": "Ayudas con pedidos. Responde breve." },
    { "role": "user", "content": "¿Dónde va el pedido 812?" }
  ],
  "tools": [
    { "type": "function",
      "function": { "name": "buscar_pedido", "parameters": { … } } }
  ]
}`,
  Gemini: `POST /v1beta/models/MODELO:generateContent
x-goog-api-key: LLAVE

{
  "systemInstruction": { "parts": [{ "text": "Ayudas con pedidos. Responde breve." }] },
  "contents": [
    { "role": "user", "parts": [{ "text": "¿Dónde va el pedido 812?" }] }
  ],
  "tools": [
    { "functionDeclarations": [
      { "name": "buscar_pedido", "parameters": { … } } ] }
  ]
}`,
};
const TRADUCCION = [
  ["sistema", "system, aparte", "mensaje con rol system", "systemInstruction"],
  ["llamadas", "bloque tool_use, ya como objeto", "tool_calls, argumentos en texto JSON", "parte functionCall, ya como objeto"],
  ["resultado de herramienta", "bloque tool_result en un mensaje user", "mensaje con rol tool", "parte functionResponse"],
  ["fin", "stop_reason", "finish_reason", "finishReason"],
  ["uso.entrada", "usage.input_tokens", "usage.prompt_tokens", "usageMetadata.promptTokenCount"],
];
const CONCEPTOS = { llave: "Llave", sistema: "Instrucciones", mensaje: "Mensaje", tools: "Herramientas" };
const M_APP = { llave: [3, 4], sistema: [11], mensaje: [12, 13, 14], tools: [15] };
const M_PET = { Anthropic: { llave: [2], sistema: [7], mensaje: [8, 9, 10], tools: [11, 12, 13] }, OpenAI: { llave: [2], sistema: [7], mensaje: [8], tools: [10, 11, 12, 13] }, Gemini: { llave: [2], sistema: [5], mensaje: [6, 7, 8], tools: [9, 10, 11] } };
const CAMBIA = `<p>Elige un dato para verlo en los dos lados.</p>
  <div class="tabs conc" role="group" aria-label="Dato que quieres seguir">${Object.entries(CONCEPTOS).map(([c, n]) => `<button type="button" data-con="${c}" aria-pressed="${c === "sistema"}">${n}</button>`).join("")}</div>
  <div class="dos api">
    <div><h4>Lo que escribes tú</h4>${code("c-app", CODIGO, "pedidos.ts", { marcas: M_APP })}</div>
    <div><div class="tabs" role="group" aria-label="Proveedor">${Object.keys(PETICIONES).map((p, i) => `<button type="button" data-prov="${p}" aria-pressed="${!i}">${p}</button>`).join("")}</div>
    ${Object.entries(PETICIONES).map(([p, t], i) => `<div data-pet="${p}"${i ? " hidden" : ""}>${code("c-" + p.toLowerCase(), t, "lo que sale a la red", { marcas: M_PET[p] })}</div>`).join("")}</div>
  </div>`;
const CAMPOS = `<table class="stack"><thead><tr><th>Tu contrato</th><th>Anthropic, Messages</th><th>OpenAI, Chat Completions</th><th>Gemini, generateContent</th></tr></thead><tbody>${TRADUCCION.map((r) => `<tr>${r.map((c, i) => `<td>${i ? c : `<b>${c}</b>`}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <p class="nota">Al publicar, cada nombre se vuelve a revisar contra la referencia oficial y la ficha lleva la fecha de esa revisión: <a href="https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons">Anthropic</a>, <a href="https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create/index.html">OpenAI</a> y <a href="https://ai.google.dev/api/generate-content?hl=en">Gemini</a>.</p>`;

/* ---------- muestras por categoría ---------- */
const hashFilas = Object.entries(A.CLAVES.reduce((o, c) => ((o[A.casilla(c)] ||= []).push(c), o), {}));
const choque = hashFilas.filter(([, l]) => l.length > 1).map(([n, l]) => L(`${l.join(" y ")} caen en la ${n}`, `${l.join(" and ")} land in ${n}`)).join("; ");
const DATOS = [3, 8, 12, 19, 27, 31, 44, 58, 63, 70, 82, 95], META = 58;
const pasos = []; for (let a = 0, b = DATOS.length - 1; a <= b;) { const m = (a + b) >> 1; pasos.push([a, b, m]); if (DATOS[m] === META) break; DATOS[m] < META ? (a = m + 1) : (b = m - 1); }

const TRAZA = [
  ["Petición completa", 0, 4200, 0, "¿Dónde va el pedido 812?", "Va en camino, llega el jueves.", ""],
  ["Guardrail de entrada", 0, 180, 1, "Texto de la persona", "Sin datos sensibles", ""],
  ["Buscar en el índice", 180, 420, 1, "Vector de la pregunta, k = 20", "20 fichas de políticas de envío", ""],
  ["Reordenar", 420, 760, 1, "20 fichas", "5 fichas. La política de retrasos quedó fuera.", "Aquí empezó la falla: faltó la ficha que explica los retrasos."],
  ["Modelo, primera vuelta", 760, 2360, 1, "Pregunta y 5 fichas", "Pide la herramienta buscar_pedido", ""],
  ["Herramienta buscar_pedido", 2360, 2900, 1, "id = 812", "En tránsito, con un día de retraso", ""],
  ["Modelo, segunda vuelta", 2900, 4200, 1, "Resultado de la herramienta", "Va en camino, llega el jueves.", "No avisó del retraso, porque no tenía la política a la vista."],
];

const COSENO = `<div class="inst"><h4>Similitud de coseno</h4><svg id="cos" viewBox="0 55 420 200" role="img" aria-label="Dos vectores y el ángulo entre ellos"></svg>
      <label for="ang">Ángulo entre las dos frases</label><input id="ang" type="range" min="0" max="180" value="35">
      <label for="lar">Largo de la segunda</label><input id="lar" type="range" min="40" max="130" value="80"><p id="costx" class="lectura"></p></div>`;
const BUZON = `class Buzon {
  #suscritos = new Set();

  suscribir(fn) {
    this.#suscritos.add(fn);
    return () => this.#suscritos.delete(fn);
  }

  publicar(evento) {
    for (const fn of this.#suscritos) fn(evento);
  }
}

const buzon = new Buzon();
const salir = buzon.suscribir(enviarCorreo);

buzon.publicar({ tipo: "pedido.creado", id: 812 });
salir();`;
const MUESTRA = {
  estructuras: { fig: `<figure class="iso-fig2">${A.hashIso()}</figure>`, txt: `<h4>Tabla hash</h4><label class="cam" for="clave">Prueba con otra clave</label><input id="clave" type="text" maxlength="10" value="mar" autocomplete="off"><p id="clavetx" class="lectura" aria-live="polite"></p><dl class="costos"><div><dt>Leer</dt><dd>O(1)</dd></div><div><dt>Insertar</dt><dd>O(1)</dd></div><div><dt>Peor caso</dt><dd>O(n)</dd></div></dl>` },
  algoritmos: { fig: `<div class="tira" id="bin" aria-live="polite"></div>`, txt: `<h4>Buscar partiendo a la mitad</h4><p>Toca cualquier número para buscarlo.</p><dl class="costos col"><div><dt>Con 12 datos</dt><dd>4 pasos</dd></div><div><dt>Con mil</dt><dd>10 pasos</dd></div><div><dt>Con un millón</dt><dd>20 pasos</dd></div></dl><p class="nota">Son máximos. Solo sirve si los datos ya están ordenados: es la condición que más se olvida.</p>` },
  arquitecturas: { fig: `<figure class="iso-fig2">${A.hexagonalIso()}</figure>`, txt: `<h4>Hexagonal</h4><ol class="leyenda uno"><li><b>Dominio.</b> Las reglas del negocio. No importa nada de los otros pisos.</li><li><b>Puertos.</b> Lo que el dominio pide o ofrece, escrito como interfaz.</li><li><b>Adaptadores.</b> Web, base de datos, mensajes, pantallas. Se cambian sin subir de piso.</li></ol>` },
  distribuidos: { fig: `<div class="saga" data-tx="${esc(JSON.stringify(SECUENCIAS.map(([, q]) => q.textos)))}"><div class="barra"><div class="tabs" role="group" aria-label="Qué servicio falla">${["Todo bien", "Falla el pago", "Falla el inventario", "Falla el envío"].map((t, i) => `<button type="button" data-falla="${i}" aria-pressed="${i === 2}">${t}</button>`).join("")}</div>
    <div class="pasos"><button type="button" id="s-ant" aria-label="Mensaje anterior">←</button><button type="button" id="s-sig" aria-label="Mensaje siguiente">→</button><button type="button" id="s-todo">Ver completa</button></div></div>
    <div class="scroll">${SECUENCIAS.map(([, q], i) => `<div class="sq" data-sq="${i}" data-mal="${q.mal}"${i === 2 ? "" : " hidden"}>${q.svg}</div>`).join("")}</div><p id="sagatx" class="lectura" aria-live="polite"></p></div>\u0004${DOCS.push(SECUENCIAS[2][1].doc) - 1}\u0005` },
  modelos: { fig: `<div class="inst"><h4>Atención</h4><p class="peq">Toca una palabra para ver a cuáles mira.</p><div class="scroll"><svg id="ate" viewBox="0 0 560 250" role="img" aria-label="Pesos de atención entre palabras"></svg></div><p id="atetx" class="lectura"></p><p class="nota">Pesos inventados para explicar la idea. En un modelo real hay muchas cabezas a la vez y cada una mira cosas distintas.</p></div>` },
  recuperacion: { fig: `<figure class="iso-fig2">${A.ragIso()}</figure><ol class="leyenda cuatro"><li><b>Pregunta.</b> Entra tal como la escribe la persona.</li><li><b>Índice.</b> Se abre el cajón más parecido y salen veinte fichas.</li><li><b>Segundo lector.</b> La caseta es la única pieza nueva: compara cada ficha con la pregunta.</li><li><b>Agente.</b> Recibe cinco fichas buenas en vez de veinte regulares.</li></ol>` },
  agentes: { fig: `<figure class="iso-fig2">${A.harnessIso()}</figure><ol class="leyenda tres"><li><b>Modelo.</b> Decide el siguiente paso. Es lo único que cambias al cambiar de proveedor.</li><li><b>Herramientas.</b> Lo que puede tocar, con nombre, esquema y límites.</li><li><b>Memoria.</b> Lo que sobrevive cuando termina la sesión.</li><li><b>Contexto.</b> La hoja que el modelo lee en cada vuelta: instrucciones, historial, resultados.</li><li><b>Permisos.</b> La barrera que detiene una acción hasta que alguien la apruebe.</li><li><b>Registro.</b> Cada vuelta queda como traza para poder repetirla y medirla.</li></ol>` },
  plataforma: { fig: `<figure class="iso-fig2" id="tab">${A.respaldoIso()}</figure>`, txt: `<h4>Apaga un proveedor</h4><div class="llaves" role="group" aria-label="Proveedores encendidos">${["A", "B", "C"].map((l, i) => `<button type="button" role="switch" aria-checked="true" data-sw="${i}"><i></i>Proveedor ${l}</button>`).join("")}</div><p id="tabtx" class="lectura" aria-live="polite"></p>` },
  evaluacion: { fig: `<div class="lado traza"><div id="tz" data-tz="${esc(JSON.stringify(TRAZA.map((q) => q.map((v) => (typeof v === "string" && v ? t(v) : v)))))}" role="group" aria-label="Tramos de la traza"><div class="eje-t" aria-hidden="true"><span></span><span class="riel">${[0, 1, 2, 3, 4].map((v) => `<em style="left:${(v / 4.2 * 100).toFixed(2)}%">${v} s</em>`).join("")}</span><span></span></div>${TRAZA.map(([n, a, b, niv, , , f], i) => `<button type="button" data-t="${i}" aria-pressed="${i === 3}"><span class="n${niv}">${n}</span><span class="riel"><i class="${f ? "mal" : ""}" style="left:${(a / 42).toFixed(2)}%;width:${((b - a) / 42).toFixed(2)}%"></i></span><span class="ms">${((b - a) / 1000).toFixed(2)} s</span></button>`).join("")}</div><div id="tzd" aria-live="polite"></div></div><p class="nota">Traza de ejemplo. En negro, los tramos que explican la falla.</p>` },
};
/* ---------- piezas de las fichas ---------- */
const NOTACION = new Map();
const dg = (titulo, els, cs, min = 300, kind) => { const slug = (k) => t(els[k][1]).replace(/,/g, "").replace(/\s+/g, "-");
  const h = diagrama(titulo, Object.fromEntries(Object.entries(els).map(([k, [stereotype, name]]) => [k, { stereotype, name }])), Object.fromEntries(cs.map(([ty, a, b, l], i) => ["c" + i, { ...con(ty, a, b, l), ...(kind ? { order: i } : {}) }])), Object.fromEntries(Object.entries(els).map(([k, [, , x, y]]) => [k, { x, y }])), min, kind);
  NOTACION.set(h, [...Object.keys(els).map((k) => `  ${els[k][0]} ${slug(k)}`), ...cs.map(([ty, a, b, l]) => `  ${slug(a)} -${ty}-> ${slug(b)}${l ? ` : "${t(l)}"` : ""}`)]); return h; };
const DG_ADAPTADOR = dg("Adaptador de proveedores", { app: ["ai:agent", "tu aplicación", 60, 200], contrato: ["component", "contrato único", 290, 200], llaves: ["auth", "llaves", 290, 50], registro: ["datastore", "trazas", 290, 350], a: ["ai:llm", "proveedor A", 540, 50], b: ["ai:llm", "proveedor B", 540, 200], c: ["ai:llm", "proveedor C", 540, 350] },
  [["sync", "app", "contrato", "generar"], ["sync", "contrato", "a"], ["sync", "contrato", "b", "traduce"], ["sync", "contrato", "c"], ["sync", "contrato", "llaves", "pide llave"], ["async", "contrato", "registro", "uso y costo"]], 520);
const DG_OBSERVER = dg("Observer", { pub: ["component", "buzón", 60, 160], s1: ["component", "correo", 320, 40], s2: ["component", "inventario", 320, 160], s3: ["component", "métricas", 320, 280] }, [["async", "pub", "s1", "avisar"], ["async", "pub", "s2", "avisar"], ["async", "pub", "s3", "avisar"]], 320);
NOTACION.set(MUESTRA.distribuidos.fig, [...Object.values(PART).map(([st, n]) => `  ${st} ${t(n)}`), ...Object.values(SECUENCIAS[2][1].doc.model.connectors).map((c) => `  ${t(PART[c.from][1])} -${c.type}-> ${t(PART[c.to][1])} : "${c.label}"`)]);
const elige = (l) => `<div class="eli" data-elige><div class="tabs" role="group" aria-label="Opciones">${l.map(([t], i) => `<button type="button" aria-pressed="${!i}">${t}</button>`).join("")}</div>${l.map(([, h], i) => `<div class="eli-p"${i ? " hidden" : ""}>${h}</div>`).join("")}</div>`;
const quiz = (l, ops) => `<div class="qz${l.length % 2 ? " non" : ""}">${l.map(([q, a, p, o, quien, cara]) => `<div class="qz-i${quien ? " dice" : ""}" data-qz="${a}">${quien ? `<div class="dicho">${busto(quien, cara)}<p class="glo">${q}</p></div>` : `<p class="qz-q">${q}</p>`}<div class="qz-o" role="group" aria-label="Respuestas">${(o || ops).map((x) => `<button type="button">${x}</button>`).join("")}</div><p class="qz-r" aria-live="polite" data-si="${esc(p)}"></p></div>`).join("")}</div>`;
const tabla = (cab, filas) => `<div class="scroll"><table class="stack"><thead><tr>${cab.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${filas.map((r) => `<tr>${r.map((c, i) => `<td>${i ? c : `<b>${c}</b>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const explora = (svg, partes, cls = "") => `<div class="exp-l ${cls}" data-explora><figure class="iso-fig2">${svg}</figure><ol>${partes.map(([n, q, en, sa, sin], i) => `<li><button type="button" data-pz="${i}" aria-expanded="${!i}"><i>${i + 1}</i>${n}</button><div${i ? " hidden" : ""}><p>${q}</p><dl><div><dt>Entra</dt><dd>${en}</dd></div><div><dt>Sale</dt><dd>${sa}</dd></div></dl><p class="sin"><b>Si falta.</b> ${sin}</p></div></li>`).join("")}</ol></div>`;
const DESPIECE = A.despiece(["g -28 0 0.3 64 5;doc 44 8 feliz 1.1", "l -66 0 0.3 0 0 0.3 60 -34 0.3;ld 0 0 0.3 60 0 0.3;ld 0 0 0.3 60 34 0.3;c 0 0 0 15 15 k;c 60 -34 0 6 8;c 60 0 0 6 8;c 60 34 0 6 8", "c -36 0 0 17 6;h -36 0 6 8;b 14 0 0 72 9 6;b 30 10 0 8 13 6;b 44 10 0 8 13 6", "p -46 0 0 17 14 3;b 0 0 0 30 30 14 k;c 46 0 0 16 14", "a -50 24 50 24 0.3;a 50 -14 -50 -14 0.3 k", "c -54 -30 0 9 14;p -54 0 0 10 14 3;b -54 30 0 16 16 14;a -36 0 6 0 0.3;b 38 0 0 44 72 16 k", "c -30 0 0 21 14;c -30 0 16 21 14 k;g 38 0 0.3 44 5"], "Siete pisos del adaptador, del contrato al registro");
const C = { ...C0, ...TI, ...MC };
let FICHAS = armar({ code, dg, C, quiz, busto, M: MUESTRA, tabla, elige, explora, X: { DG_ADAPTADOR, DG_OBSERVER, COSENO, BUZON, DESPIECE, CODIGO: CAMBIA, CAMPOS, CONTRATO: code("c-contrato", CONTRATO, "proveedor.ts", { notas: NOTAS_CONTRATO }) } });
const masFichas = [masRedes, masSistemas, masIa].flatMap((f) => f({ code, dg, C, tabla, elige, quiz, F: FG, n: (t, h) => ({ t, h }) }));
const ORDEN = TOPIC_META.map((m) => m.id);
FICHAS = [...FICHAS, ...masFichas].sort((a, b) => ORDEN.indexOf(a.id) - ORDEN.indexOf(b.id));
const FONDO = Object.assign({}, ...[fondoCodigo, fondoRedes, fondoIa].map((f) => f({ code, dg, tabla, F: FG })));
for (const q of FICHAS) { q.fo ??= FONDO[q.id]; if (!q.fo) throw new Error("Falta el fondo de " + q.id); }

/* ---------- recorridos: el orden propio de cada ficha ---------- */
const RECORRIDO = Object.assign({}, ...[recorridoCodigo, recorridoRedes, recorridoIa].map((f) => f({ code, dg, tabla, F: FG, n: (t, h) => ({ t, h }) })));
for (const q of FICHAS) {
  const r = q.camino ?? RECORRIDO[q.id]; delete q.camino; if (!r) throw new Error("Falta el recorrido de " + q.id);
  q.cap = r.map(([t, ...ps]) => ({ t, es: q.id + "-" + slug(t), ps: ps.flatMap((p) => typeof p === "string" ? p.split(" ") : [p]) }));
  const hay = q.cap.flatMap((c) => c.ps.filter((p) => typeof p === "string").map((p) => p.replace("*", ""))), va = ["mas", "ana", "sc", "pasos", "dg", "ej", "tip", "si", ...(q.comic ? ["comic"] : []), ...(q.cod ? ["cod"] : []), ...(q.como.extra ? ["extra"] : []), ...q.term.map((_, i) => "t" + (i + 1)), ...q.fo.f.map((_, i) => "f" + (i + 1)), ...q.fo.p.map((_, i) => "P" + (i + 1)), ...q.fo.m.map((_, i) => "M" + (i + 1)), ...q.err.map((_, i) => "E" + (i + 1))];
  const falta = va.filter((x) => !hay.includes(x)), sobra = hay.filter((x, i) => !va.includes(x) || hay.indexOf(x) !== i); if (falta.length || sobra.length) throw new Error(`Recorrido de ${q.id}: falta ${falta.join(" ") || "nada"}, sobra ${sobra.join(" ") || "nada"}`);
}

/* ---------- datos derivados: a partir de aquí el contenido ya está en el idioma de la página ---------- */
for (const q of FICHAS) { q.i = CATS[q.cat].temas.findIndex((t) => t[0] === q.tema); if (q.i < 0) throw new Error("La ficha no está en su categoría: " + q.id); if (!HEROES[q.hero[0]]) throw new Error("Falta la escena de " + q.id); q.nota = stash(NOTACION.get(q.como.dg)?.join("\n") ?? ""); if (back(q.nota) === "") throw new Error("Falta la notación de " + q.id); q.fig = q.hero[0]; q.meta = TOPIC_META.find((m) => m.id === q.id); if (!q.meta) throw new Error("Falta la dirección de " + q.id); }
const ANCLA = new Map();
FICHAS = FICHAS.map((q) => { const { comic, id, cat, fig, meta, rel, hero, cap, i, ...x } = q; return within(SENSES[meta.slug], () => ({ ...ready(deep({ ...x, num: hero[1] })), cap: cap.map((c) => ({ es: c.es, t: th(c.t), ps: c.ps.map((p) => (typeof p === "string" ? p : ready(deep(p)))) })), comic, id, cat, fig, meta, rel, i, area: areaDe(cat) })); });
for (const q of FICHAS) for (const c of q.cap) { c.id = slug(c.t); ANCLA.set(c.es, `${topicPath(q.meta)}#${c.id}`); }
for (const m of TOPIC_META) if (!FICHAS.some((q) => q.id === m.id) && !WIP) throw new Error("Falta la ficha " + m.id);
const FI = Object.fromEntries(FICHAS.map((q) => [q.id, q])), FICHA = Object.fromEntries(FICHAS.map((q) => [q.cat + "/" + q.i, q]));
for (const q of FICHAS) { q.rel = q.rel.filter((r) => FI[r]); }
const plano = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").trim();
const fichasDe = (a) => FICHAS.filter((q) => q.area.id === a), temasDe = (a) => a.cats.flatMap((c) => CATS[c].temas.map((x, i) => ({ c, i, n: t(x[0]), e: t(x[1]), pub: x[2] ? PATRON[x[0]] : null, q: FICHA[c + "/" + i] })));
const nombre = (c) => t(CATS[c].nombre), corto = (c) => (CORTO[c] ? t(CORTO[c]) : nombre(c)), escena = (q) => t(CATS[q.cat].temas[q.i][1]);
const AR = AREAS.map((a) => ({ ...a, nombre: t(a.nombre), texto: t(a.texto), href: areaPath(AREA_META.find((m) => m.id === a.id)) }));
const TODOS = AR.flatMap((a) => temasDe(a).map((t) => ({ ...t, a })));
const NAV = L({ codigo: "Código", computacion: "Algoritmos", redes: "Redes", datos: "Datos", sistemas: "Sistemas", seguridad: "Seguridad", ia: "IA" }, { codigo: "Code", computacion: "Algorithms", redes: "Networks", datos: "Data", sistemas: "Systems", seguridad: "Security", ia: "AI" });
const notacion = (q) => `${L("catálogo", "library")} "${q.tema}" {\n${q.nota}\n}`;
const filasIA = (h) => { const cab = [...h.matchAll(/<th>(.*?)<\/th>/g)].map((m) => plano(m[1])); return [...h.matchAll(/<tr>(<td>.*?)<\/tr>/gs)].map((m) => { const c = [...m[1].matchAll(/<td>(.*?)<\/td>/gs)].map((x) => plano(x[1])); return "- " + c[0] + ": " + c.slice(1).map((v, i) => (cab[i + 1] ? cab[i + 1] + ": " : "") + v).join("; "); }).join("\n"); };
const prosaIA = (h) => [[...h.matchAll(/<(p|li)>(.*?)<\/\1>/gs)].filter((m) => !h.slice(0, m.index).match(/<ol class="nts"(?![\s\S]*<\/ol>)/)).map((m) => (m[1] === "li" ? "- " : "") + plano(m[2])).join("\n"), filasIA(h)].filter(Boolean).join("\n");
const piezaIA = (q, x) => { if (typeof x !== "string") return `### ${x.t}\n${prosaIA(x.h)}`; const k = x.replace("*", ""), i = +k.slice(1) - 1, l = (r) => "- " + r.map(plano).join(": ");
  if (/^t\d/.test(k)) return l(q.term[i]); if (/^f\d/.test(k)) return `### ${q.fo.f[i][0]}\n${prosaIA(q.fo.f[i][1])}`; if (/^P\d/.test(k)) return `${L("- Punto de partida, ", "- Starting point, ")}${l(q.fo.p[i]).slice(2)}`; if (/^M\d/.test(k)) return `${L("- Qué medir, ", "- What to measure, ")}${l(q.fo.m[i]).slice(2)}`; if (/^E\d/.test(k)) return `${L("- Error común: ", "- Common mistake: ")}${q.err[i].map(plano).join(" ")}`;
  return { mas: () => plano(q.mas), ana: () => L("Es como: ", "It is like: ") + plano(q.ana), sc: () => `${L("Sin esto", "Without it")}: ${plano(q.sin)}\n${L("Con esto", "With it")}: ${plano(q.con)}`, pasos: () => q.como.pasos.map(([t, p], j) => `${j + 1}. ${t}: ${plano(p)}`).join("\n"), dg: () => L("Notación eUML", "eUML notation") + ":\n" + notacion(q), tip: () => `### ${q.tip.t}\n${prosaIA(q.tip.html)}`, si: () => `${q.cat === "ataques" ? L("Haz esto", "Do this") : L("Úsalo cuando", "Use it when")}:\n${q.si.map((v) => "- " + plano(v)).join("\n")}\n${q.cat === "ataques" ? L("Evita esto", "Avoid this") : L("Evítalo cuando", "Avoid it when")}:\n${q.no.map((v) => "- " + plano(v)).join("\n")}` }[k]?.() || ""; };
const paraIA = (q) => `# ${q.tema}\n\n${plano(q.def)}\n\n${q.cap.map((c) => `## ${c.t}\n${c.ps.map((x) => piezaIA(q, x)).filter(Boolean).join("\n")}`).join("\n\n")}\n\n## ${L("Para recordar", "Key takeaways")}\n${q.rec.map((x) => "- " + plano(x)).join("\n")}\n\n## ${L("Fuentes", "Sources")}\n${q.fo.src.map(([t, d, u]) => `- ${plano(t)}. ${plano(d)}${u ? " " + u : ""}`).join("\n")}`;

/* ---------- iconos de categoría: mismo trazo, 20 x 20 ---------- */
const ICO = {
  todos: "M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z", principios: "M10 3v14M4 17h12M4 6h12M4 6l-2 5h4zM16 6l-2 5h4z", basicos: "M3 4h6v5H3zM11 11h6v5h-6zM9 6.500h5V11", pruebas: "M7 3h6M8 3v5l-4 8h12l-4-8V3M6 13h8",
  estructuras: "M10 3v4M10 7L5 12M10 7l5 5M3 12h4v4H3zM13 12h4v4h-4z", algoritmos: "M3 16h3v-4H3zM8.500 16h3V8h-3zM14 16h3V4h-3z", maquina: "M5 5h10v10H5zM8 2v3M12 2v3M8 15v3M12 15v3M2 8h3M2 12h3M15 8h3M15 12h3",
  red: "M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M3 10h14M10 3c-4 4-4 10 0 14M10 3c4 4 4 10 0 14", http: "M3 7h13M12 3l4 4-4 4M17 13H4M8 9.500L4 13l4 4", apis: "M7 3v4M13 3v4M5 7h10v3a5 5 0 0 1-10 0zM10 15v3", navegador: "M2.500 4h15v12h-15zM2.500 7.500h15M5 5.800h.1M7 5.800h.1",
  modelosdb: "M4 5c0-3 12-3 12 0v10c0 3-12 3-12 0zM4 5c0 3 12 3 12 0M4 10c0 3 12 3 12 0", garantias: "M3 4h14M3 9h9M3 14h6M12 14l2 2 4-5", arquitecturas: "M10 3l7 4-7 4-7-4zM3 10.500l7 4 7-4M3 14l7 4 7-4", distribuidos: "M10 3h.1M4 15a2 2 0 1 0 .1 0M16 15a2 2 0 1 0 .1 0M10 3a2 2 0 1 0 .1 0M9 7l-4 8M11 7l4 8M6 17h8", entrega: "M3 7l7-4 7 4v7l-7 4-7-4zM3 7l7 4 7-4M10 11v7",
  ataques: "M10 3l8 14H2zM10 8v4M10 14.500h.1", defensa: "M10 2.500l6.500 2.500v5c0 4-3 6.500-6.500 7.500c-3.500-1-6.500-3.500-6.500-7.500V5zM7 10l2 2 4-4", modelos: "M4 5h.1M4 10h.1M4 15h.1M16 7h.1M16 13h.1M5 5l10 2M5 5l10 8M5 10l10-3M5 10l10 3M5 15l10-8M5 15l10-2", recuperacion: "M4 3h9v6M4 3v14h5M7 6h3M12.500 10a3 3 0 1 0 .1 0M14.800 15.200L17.500 18", agentes: "M4 7h12v9H4zM10 7V3M7.500 11v1.500M12.500 11v1.500", plataforma: "M3 4h14v4H3zM3 12h14v4H3zM6 6h.1M6 14h.1M10 8v4", evaluacion: "M4 3h12v14H4zM7 7l1 1 2-2M12 7h2M7 12l1 1 2-2M12 12h2",
};
const ico = (id) => `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="${ICO[id]}"/></svg>`;
for (const c of Object.keys(CATS)) if (!ICO[c]) throw new Error("Falta el icono de " + c);

/* ---------- piezas compartidas por las páginas ---------- */
const FLECHA = '<svg class="fl" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h15M11 1l5 5-5 5"/></svg>';
const thumb = (x, W = 250, H = 180) => th(obj(x.c, x.i, W, H, { pad: 8 }));
const escenaGrande = (q) => (q.svg ??= th(HEROES[q.fig]()));
const abrir = (href, txt) => `<a class="abre-ed" href="${esc(href)}">${txt}${FLECHA}</a>`;
const editorDe = (name) => `${editor}/?library=${name}`;
const LOGO = '<svg viewBox="0 0 48 48" width="24" height="24" aria-hidden="true"><rect width="48" height="48" rx="12" fill="var(--ink)"/><g fill="none" stroke="var(--sheet)" stroke-width="2.4"><rect x="10" y="10" width="12" height="12" rx="3.4"/><rect x="26" y="10" width="12" height="12" rx="3.4"/><rect x="10" y="26" width="12" height="12" rx="3.4"/></g><circle cx="32" cy="32" r="6.4" fill="var(--sheet)"/></svg>';
// Nav flotante, la de la Especificación: números cerrada, nombres al abrir
const riel = (nombre, chico, ir, grupos, sel) => { let k = 0; const act = grupos.flat().findIndex(([h]) => h === sel); return `<nav class="drail${act < 0 ? "" : " has-active"}" aria-label="${nombre}"><a class="dr-head" href="${ir}"><span class="dr-ico">${LOGO}</span><span class="dr-lab"><small>${chico}</small><b>${nombre}</b></span></a><ol class="dr-list">${grupos.map((g, j) => g.map(([h, x], i) => { const n = k++; return `<li style="--i:${n}"${j && !i && grupos.flat().length >= grupos.length * 2 ? ' class="sep"' : ""}><a href="${h}"${h === sel ? ' aria-current="page"' : ""}><small>${String(n + 1).padStart(2, "0")}</small><span class="dr-lab">${x}</span></a></li>`; }).join("")).join("")}<li class="dr-mark" aria-hidden="true"></li></ol><button class="dr-pill" type="button" aria-expanded="false"><span class="dr-ico">${LOGO}</span><small>${act < 0 ? "" : String(act + 1).padStart(2, "0")}</small><b>${act < 0 ? nombre : grupos.flat()[act][1]}</b><i aria-hidden="true"></i></button></nav>`; };
const CAT = L("Catálogo", "Library"), LEER = L("Leer la ficha", "Read the guide"), COPIA = L("Copiar para IA", "Copy for AI");
const copiaIA = (q) => `<button class="sec" type="button" data-md="${L("/es", "")}${topicPath(q.meta)}.md">${COPIA}</button>`;
const buscador = (id, txt) => `<label class="bq"><span class="oc">${txt}</span><input id="${id}" type="search" placeholder="${txt}" autocomplete="off"><kbd>/</kbd></label>`;

/* ---------- área: la misma estructura que Patrones ---------- */
const escenaDe = (q, i) => `<article class="esc${i ? "" : " on"}" data-esc="${i}"><div class="esc-t"><small>${nombre(q.cat)}</small><h2>${q.tema}</h2><p>${plano(q.def)}</p><div class="bts"><a class="pri" href="${topicPath(q.meta)}">${LEER}</a>${copiaIA(q)}</div></div><div class="esc-d" aria-hidden="true">${escenaGrande(q)}</div><div class="esc-p"><ol class="nums">${q.num.slice(0, 3).map(([a, p]) => `<li><b>${a}.</b> ${p}</li>`).join("")}</ol><div class="nota-e"><div><span>${q.meta.slug}.euml</span><span>${L("notación eUML", "eUML notation")}</span></div><pre>${esc([`${L("catálogo", "library")} "${q.tema}" {`, ...q.nota.split("\n").slice(0, 6), "}"].join("\n"))}</pre></div></div></article>`;
const vistaArea = (a) => { const fs = fichasDe(a.id), ts = temasDe(a), listo = (x) => x.q || x.pub, cie = ts.filter((x) => !listo(x)), des = fs.slice(0, fs.length > 6 ? 8 : 6), col = des.length === 6 || des.length === 3 ? 3 : 4, hueco = (col - des.length % col) % col, fan = cie.slice(0, hueco), pub = ts.filter((x) => x.pub).length;
  return `<div class="hub" data-area="${a.id}">${riel(NAV[a.id], CAT, "/library", [a.cats.map((c) => ["#cat-" + c, nombre(c)])], "")}<div class="w">
  <nav class="migas" aria-label="${L("Ruta", "Breadcrumb")}"><a href="/library">${CAT}</a><span aria-current="page">${a.nombre}</span></nav>
  <header class="hub-h"><h1>${a.nombre}</h1><p>${a.texto} ${L("Cada tema tiene su escena, su diagrama y un ejemplo para mover.", "Every topic has its scene, its diagram and an example to play with.")}</p></header>
  <div class="dest" data-dest><div class="escs">${des.map(escenaDe).join("")}</div>
  <div class="sel" style="--n:${col}">${des.map((q, i) => `<button type="button" data-ir="${i}" aria-pressed="${!i}"><span class="ob" aria-hidden="true">${thumb({ c: q.cat, i: q.i })}</span><span class="sel-t"><small>${corto(q.cat)}</small><b>${q.tema}</b><span>${escena(q)}</span><i class="av"><i></i></i></span></button>`).join("")}${fan.map((x) => `<div class="fan"><span class="ob" aria-hidden="true">${thumb(x)}</span><span class="sel-t"><small>${corto(x.c)}, ${L("por venir", "coming soon")}</small><b>${x.n}</b><span>${x.e}</span></span></div>`).join("")}</div></div>
  <div class="todo"><div class="todo-h"><div><h2>${L("Todos los temas", "All topics")}</h2><p>${L(`${ts.length} temas en ${a.cats.length} categorías. Los de lámina clara ya se pueden leer; los punteados vienen después.`, `${ts.length} topics in ${a.cats.length} categories. The ones on a light sheet are ready to read; the dashed ones come next.`)}</p></div><dl class="cuen"><div><dt>${L("Fichas", "Guides")}</dt><dd>${fs.length}</dd></div>${pub ? `<div><dt>${L("Patrones", "Patterns")}</dt><dd>${pub}</dd></div>` : ""}<div><dt>${L("Categorías", "Categories")}</dt><dd>${a.cats.length}</dd></div><div class="ve"><dt>${L("Por venir", "Coming soon")}</dt><dd>${cie.length}</dd></div></dl></div>
  <div class="filtro"><div class="bar-s"><div class="cats" role="group" aria-label="${L("Categorías", "Categories")}"><i class="tinta" aria-hidden="true"></i><button type="button" data-cat="" aria-pressed="true">${ico("todos")}${L("Todos", "All")}<em>${ts.length}</em></button>${a.cats.map((c) => `<button type="button" data-cat="${c}" aria-pressed="false">${ico(c)}${corto(c)}<em>${CATS[c].temas.length}</em></button>`).join("")}</div></div><span class="cuan" aria-live="polite">${ts.length} ${L("temas", "topics")}</span>${buscador("q-area", L("Buscar en esta área", "Search this area"))}</div>
  ${a.cats.map((c) => `<section class="gru" data-gru="${c}" id="cat-${c}"><h3>${ico(c)}${nombre(c)}</h3><ul class="lam">${ts.filter((x) => x.c === c).sort((x, y) => !!y.q - !!x.q || !!y.pub - !!x.pub).map((x) => { const href = x.q ? topicPath(x.q.meta) : x.pub ? `/patterns/${x.pub}` : ""; return `<li class="tj${href ? " hay" : ""}" data-b="${esc((x.n + " " + x.e).toLowerCase())}"><div class="ob" aria-hidden="true">${thumb(x)}</div><div class="tj-t"><b>${href ? `<a class="va" href="${href}">${x.n}</a>` : x.n}</b><span>${x.e}</span></div>${href ? `<span class="leer" aria-hidden="true">${x.q ? LEER : L("Ver el patrón", "See the pattern")} ${FLECHA}</span>` : `<span class="leer q">${L("Por venir", "Coming soon")}</span>`}</li>`; }).join("")}</ul></section>`).join("")}
  <p class="nada" hidden>${L("Ningún tema con esas letras.", "No topic matches those letters.")} <button type="button" class="lim">${L("Ver todos", "See all")}</button></p></div>
  ${cierreEditor(L("Dibuja el tuyo", "Draw your own"), L("Los diagramas de estas fichas se abren en el editor de eUML, listos para cambiarlos por tu sistema.", "The diagrams in these guides open in the eUML editor, ready to turn into your own system."))}</div></div>`; };
const cierreEditor = (h, p, href = editor) => `<section class="tuyo"><div><h2>${h}</h2><p>${p}</p></div><a class="sec" href="${esc(href)}">${L("Abrir el editor", "Open the editor")}</a></section>`;

/* ---------- ficha: mismo hero y mismo cierre; en medio, el recorrido propio del tema ---------- */
const barras = (niv) => niv.map(([x, v]) => `<div><dt>${x}</dt><dd class="niv" role="img" aria-label="${v} ${L("de", "out of")} 3">${[1, 2, 3].map((i) => `<i class="${i <= v ? "s" : ""}"></i>`).join("")}</dd></div>`).join("");
// Si el texto rodea una sola figura, la figura va al lado y no debajo
const aLado = (h) => { const a = /^(?:<p>(?:(?!<\/p>).)*<\/p>)+/s.exec(h), z = /(?:<p>(?:(?!<\/p>).)*<\/p>)+$/s.exec(h); if (!a || a[0].length === h.length) return h; const med = h.slice(a[0].length, z ? h.length - z[0].length : h.length); return !/<div class="fml"><div class="scroll"><p>(?:<[^>]+>|[^<]){31,}<\/p>/.test(med) && /^(<div class="fml">|<figure class="fmasc">)/.test(med) && !/<table class="stack"|<svg|class="ed|<details|<p>.*<\/p>\s*<(div|figure)/s.test(med.replace(/<div class="scroll"><p>.*?<\/p><\/div>/gs, "")) ? `<div class="par"><div>${a[0]}${z ? z[0] : ""}</div><div>${med}</div></div>` : h; };
let nd = 0;
const vistaFicha = (q) => { const a = AR.find((x) => x.id === q.area.id), hs = fichasDe(a.id), k = hs.indexOf(q), ant = hs[k - 1], sig = hs[k + 1], atq = q.cat === "ataques", yo = topicPath(q.meta);
  const usados = new Set(["q", "bin", "cos", "ate", "tz", "tzd", "tab", "ang", "lar", "clave", "corte"]), uid = (x) => { const b = slug(plano(x)); let id = b, n = 2; while (usados.has(id)) id = `${b}-${n++}`; usados.add(id); return id; };
  for (const c of q.cap) { if (usados.has(c.id)) throw new Error(`Capítulo repetido en ${q.id}: ${c.id}`); usados.add(c.id); }
  const EJ = L("ejemplo", "example"); usados.add(EJ);
  let subs = []; const una = { mas: () => `<p class="ini-p">${q.mas}</p>`, ana: () => `<div class="ana"><span class="ob" aria-hidden="true">${thumb({ c: q.cat, i: q.i }, 200, 150)}</span><div><b>${L("Es como", "It is like")}</b><p>${q.ana}</p></div></div>`,
    sc: () => q.comic ? `<p class="pie-c"><b>${atq ? L("Sin protección.", "Unprotected.") : L("Sin esto.", "Without it.")}</b> ${q.sin}</p><p class="pie-c"><b>${atq ? L("Con protección.", "Protected.") : L("Con esto.", "With it.")}</b> ${q.con}</p>` : `<div class="sc"><div class="sin-l"><b>${atq ? L("Sin protección", "Unprotected") : L("Sin esto", "Without it")}</b><p>${q.sin}</p></div><div class="con-l"><b>${atq ? L("Con protección", "Protected") : L("Con esto", "With it")}</b><p>${q.con}</p></div></div>`,
    comic: () => `<figure class="manga">${th(q.comic())}</figure>`, pasos: () => `<ol class="pasos-l" style="--n:${q.como.pasos.length}">${q.como.pasos.map(([t, p]) => `<li><b>${t}</b><p>${p}</p></li>`).join("")}</ol>`, dg: () => q.como.suelto ? q.como.dg : `<figure class="lam-dg">${q.como.dg}</figure>`, extra: () => q.como.extra.replace(/^<h3>.*?<\/h3>/, ""),
    ej: () => { subs.push([EJ, q.ej.t]); return `<div class="ejem" id="${EJ}"><h3>${q.ej.t}</h3>${q.ej.html}</div>`; }, cod: () => q.cod, tip: () => q.tip.html,
    si: () => `<div class="sino"><div><h3>${atq ? L("Haz esto", "Do this") : L("Úsalo si", "Use it if")}</h3><ul>${q.si.map((x) => `<li>${x}</li>`).join("")}</ul></div><div class="no"><h3>${atq ? L("Evita esto", "Avoid this") : L("Mejor no si", "Better not if")}</h3><ul>${q.no.map((x) => `<li>${x}</li>`).join("")}</ul></div></div>` };
  const junta = { t: (l) => l.length === 1 ? `<p class="una-t"><b>${q.term[l[0]][0]}.</b> ${q.term[l[0]][1]}</p>` : `<dl class="term" style="--n:${l.length === 4 ? 2 : Math.min(3, l.length)}">${l.map((i) => `<div><dt>${q.term[i][0]}</dt><dd>${q.term[i][1]}</dd></div>`).join("")}</dl>`, P: (l) => `<ul class="part${l.length === 1 ? " uno" : ""}" style="--n:${l.length === 4 ? 2 : Math.min(3, l.length)}">${l.map((i) => { const [t, v, w] = q.fo.p[i]; return `<li><small>${t}</small><b>${v}</b><p>${w}</p></li>`; }).join("")}</ul>`, E: (l) => `<div class="tro">${l.map((i) => { const [t, w, r] = q.err[i], n = nd++; return `<div><div class="dicho">${busto(["alex", "nia", "beto", "vera"][n % 4], ["panico", "uff", "furia", "panico", "uff", "mareo", "plan"][n % 7])}<h4 class="glo">${t}</h4></div><div><p>${w}</p><p><b>${L("Arreglo.", "Fix.")}</b> ${r}</p></div></div>`; }).join("")}</div>`, M: (l) => l.length === 1 ? `<div class="mide"><b><small>${L("Qué medir", "What to measure")}</small>${q.fo.m[l[0]][0]}</b><p>${q.fo.m[l[0]][1]}</p></div>` : `<div class="mira"><b>${L("Qué medir", "What to measure")}</b><dl class="med">${l.map((i) => `<div><dt>${q.fo.m[i][0]}</dt><dd>${q.fo.m[i][1]}</dd></div>`).join("")}</dl></div>` };
  const caps = q.cap.map((c) => { subs = []; const o = []; const sub = (t, h) => { const id = uid(t); subs.push([id, t]); o.push(`<div class="apt"><h3 id="${id}">${t}</h3>${aLado(h)}</div>`); };
    for (let i = 0; i < c.ps.length; i++) { const x = c.ps[i]; if (typeof x !== "string") { c.ps.length === 1 || i ? sub(x.t, x.h) : sub(x.t, x.h); continue; }
      const k2 = x.replace("*", ""), g = /^([tPEM])\d+$/.exec(k2)?.[1];
      if (g) { const l = [+k2.slice(1) - 1]; while (typeof c.ps[i + 1] === "string" && c.ps[i + 1][0] === g && /^.\d+$/.test(c.ps[i + 1])) l.push(+c.ps[++i].slice(1) - 1); o.push(junta[g](l)); }
      else if (/^f\d$/.test(k2)) { const [t, h] = q.fo.f[+k2[1] - 1]; x.includes("*") ? o.push(`<div class="apt">${aLado(h)}</div>`) : sub(t, h); }
      else if (k2 === "tip" && i) sub(q.tip.t, q.tip.html);
      else if (k2 === "mas" && c.ps[i + 1] === "ana") { i++; o.push(`<div class="abre">${una.mas()}${una.ana()}</div>`); }
      else o.push(una[k2]()); }
    return { ...c, subs, h: o.join("") }; });
  const cierre = `<ol class="rec">${q.rec.map((x) => `<li>${x}</li>`).join("")}</ol><details class="preg"><summary><span>${L("Compruébalo", "Check yourself")}</span>${q.preg[0]}</summary><p>${q.preg[1]}</p></details><h3>${L("Fuentes", "Sources")}</h3><ul class="fue">${q.fo.src.map(([t, d, u]) => `<li>${u ? `<a href="${u}" target="_blank" rel="noopener"><b>${t}</b></a>` : `<b>${t}</b>`}<span>${d}</span></li>`).join("")}</ul>`;
  const RE_T = L("Para recordar", "Key takeaways"); caps.push({ t: RE_T, id: uid(RE_T), subs: [], h: cierre });
  const todo = Math.max(3, Math.round(plano(caps.map((c) => c.h.replace(/<svg[\s\S]*?<\/svg>/g, "")).join(" ")).split(" ").length / 200));
  const docs = [], main = +/\u0004(\d+)\u0005/.exec(q.como.dg)?.[1];
  const nombreDoc = (n) => { let d = docs.find((x) => x.n === n); if (!d) docs.push((d = { n, name: n === main ? q.meta.slug : `${q.meta.slug}-${docs.filter((x) => x.n !== main).length + 2}`, doc: DOCS[n] })); return d.name; };
  if (Number.isNaN(main)) throw new Error("Sin diagrama principal: " + q.id);
  const cuerpo = caps.map((c) => `<section id="${c.id}" data-cap><h2>${c.t}</h2>${c.h}</section>`).join("").replace(/\u0004(\d+)\u0005/g, (_, n) => abrir(editorDe(nombreDoc(+n)), L("Abrir en el editor", "Open in the editor"))).replace(/href="#([\w-]+)"/g, (m, h) => { const d = ANCLA.get(h) ?? (FI[h] && topicPath(FI[h].meta)); return d ? `href="${d.startsWith(yo + "#") ? d.slice(yo.length) : d}"` : m; });
  const html = `<article class="fic">
  <header class="hero"><div class="w"><nav class="migas" aria-label="${L("Ruta", "Breadcrumb")}"><a href="/library">${CAT}</a><a href="${a.href}">${a.nombre}</a><a href="${a.href}#cat-${q.cat}">${nombre(q.cat)}</a></nav>
  <div class="hero-g"><div class="hero-t"><h1>${q.tema}</h1><p class="def">${q.def}</p><div class="bts"><a class="pri" href="#${EJ}">${L("Ir al ejemplo", "Jump to the example")}</a>${copiaIA(q)}</div></div><figure class="hero-d">${escenaGrande(q)}</figure></div>
  <ol class="nums hero-n" style="--n:${q.num.length === 6 ? 3 : Math.min(4, q.num.length)}">${q.num.map(([x, p]) => `<li><b>${x}</b><span>${p}</span></li>`).join("")}</ol>
  <dl class="meta">${barras(q.niv)}<div><dt>${L("Lectura", "Reading time")}</dt><dd>${todo} min</dd></div></dl></div></header>
  ${riel(NAV[a.id], CAT, a.href, a.cats.map((c) => hs.filter((x) => x.cat === c).map((x) => [topicPath(x.meta), x.tema])).filter((l) => l.length), yo)}
  <div class="fic-g"><div class="cuerpo"><details class="toc-m"><summary>${L("En esta página", "On this page")}</summary>${caps.map((c) => `<a href="#${c.id}">${c.t}</a>`).join("")}</details>${cuerpo}
  <section class="rel"><h2>${L("Sigue con", "Read next")}</h2><div>${q.rel.map((r) => FI[r]).map((x) => `<a href="${topicPath(x.meta)}"><span class="ob" aria-hidden="true">${thumb({ c: x.cat, i: x.i }, 230, 170)}</span><span><b>${x.tema}</b><small>${escena(x)}</small></span></a>`).join("")}</div></section>
  ${cierreEditor(L("Llévalo a tu sistema", "Bring it to your system"), L("El editor abre con el diagrama de esta página. Cambia los nombres por los tuyos.", "The editor opens with this page's diagram. Swap the names for yours."), editorDe(q.meta.slug))}
  <nav class="ps" aria-label="${L("Anterior y siguiente", "Previous and next")}">${ant ? `<a href="${topicPath(ant.meta)}"><small>${L("Anterior", "Previous")}</small><b>${ant.tema}</b></a>` : "<span></span>"}${sig ? `<a class="s" href="${topicPath(sig.meta)}"><small>${L("Siguiente", "Next")}</small><b>${sig.tema}</b></a>` : `<a class="s" href="${a.href}"><small>${L("Terminaste esta área", "You finished this area")}</small><b>${L("Volver a", "Back to")} ${a.nombre}</b></a>`}</nav></div>
  <nav class="toc" aria-label="${L("En esta página", "On this page")}"><b>${L("En esta página", "On this page")}</b>${caps.map((c) => `<a href="#${c.id}">${c.t}</a>${c.subs.map(([id, x]) => `<a class="sub-a" href="#${id}">${x}</a>`).join("")}`).join("")}</nav></div></article>`;
  nombreDoc(main);
  return { html, docs: docs.map(({ name, doc }) => ({ name, doc })), minutes: todo }; };

/* ---------- portada ---------- */
const RUTAS = L([["Qué pasa al abrir una página", ["dns", "tcp", "tls", "http"]], ["Elegir cómo se hablan dos sistemas", ["rest", "graphql", "sse", "websocket"]], ["Ordenar un sistema que ya duele", ["acoplamiento", "capas", "hexagonal", "microservicios"]], ["Cuidar lo que publicas", ["vulnerabilidades", "inyeccion-sql", "jwt", "oauth"]], ["Meter IA a tu producto", ["coseno", "rag", "mcp", "harness"]]],
  [["What happens when you open a page", ["dns", "tcp", "tls", "http"]], ["Choosing how two systems talk", ["rest", "graphql", "sse", "websocket"]], ["Untangling a system that already hurts", ["acoplamiento", "capas", "hexagonal", "microservicios"]], ["Protecting what you publish", ["vulnerabilidades", "inyeccion-sql", "jwt", "oauth"]], ["Adding AI to your product", ["coseno", "rag", "mcp", "harness"]]]);
const PUERTA = { codigo: "acoplamiento", computacion: "tabla-hash", redes: "http", datos: "acid", sistemas: "capas", seguridad: "vulnerabilidades", ia: "harness" };
// Índice de la portada: [área, ancho en sextos, columnas, filas]. Las áreas chicas comparten renglón con otra de su mismo alto para no dejar huecos.
const INDICE = [["codigo", 3, 1, 2], ["computacion", 3, 1, 2], ["redes", 6, 3, 4], ["datos", 2, 1, 2], ["seguridad", 4, 2, 2], ["sistemas", 6, 3, 2], ["ia", 6, 3, 3]].map(([id, ...r]) => [AR.find((a) => a.id === id), ...r]);
if (INDICE.length !== AR.length || INDICE.some(([a, , c, f]) => !a || fichasDe(a.id).length + (a.id === "ia") !== c * f)) throw new Error("El índice de la portada no cubre todas las áreas o deja huecos: ajusta INDICE");
const vistaInicio = () => `<div class="hub" id="inicio">${riel(CAT, "eUML", "/library", [AR.map((a) => [a.href, a.nombre])], "")}<div class="w"><header class="hub-h"><h1>${L("Todo lo que sostiene un sistema, explicado con dibujos", "Everything that holds a system up, explained with drawings")}</h1><div><p>${L(`${FICHAS.length} fichas en siete áreas, de un paquete de red a un agente de IA. Con historietas, diagramas y ejemplos para mover.`, `${FICHAS.length} guides in seven areas, from a network packet to an AI agent. With comics, diagrams and examples to play with.`)}</p><div class="bus">${buscador("q-todo", L("Buscar un tema", "Search a topic"))}<ul id="ql" hidden></ul></div></div></header>
  <div class="dest areas" data-dest><div class="escs">${AR.map((a, i) => { const { svg } = A.portada(a.cats, { W: 760, H: a.cats.length > 3 ? 330 : 390, paso: a.cats.length > 3 ? 200 : 190, onda: a.cats.length > 3 ? 46 : a.cats.length > 2 ? 34 : 0 }); const p = FI[PUERTA[a.id]]; return `<article class="esc${i ? "" : " on"}" data-esc="${i}"><div class="esc-t"><small>${fichasDe(a.id).length} ${fichasDe(a.id).length === 1 ? L("ficha", "guide") : L("fichas", "guides")}</small><h2>${a.nombre}</h2><p>${a.texto}</p><div class="bts"><a class="pri" href="${a.href}">${L("Entrar", "Explore")}</a><a class="sec" href="${topicPath(p.meta)}">${p.tema}</a></div></div><div class="esc-d" aria-hidden="true">${svg}</div><ul class="esc-c">${a.cats.map((c) => `<li><a href="${a.href}#cat-${c}">${ico(c)}<span>${nombre(c)}</span><em>${CATS[c].temas.length}</em></a></li>`).join("")}</ul></article>`; }).join("")}</div>
  <div class="sel mini" style="--n:7">${AR.map((a, i) => { const q = FI[PUERTA[a.id]]; return `<button type="button" data-ir="${i}" aria-pressed="${!i}"><span class="ob" aria-hidden="true">${thumb({ c: q.cat, i: q.i }, 150, 110)}</span><span class="sel-t"><b>${a.nombre}</b><i class="av"><i></i></i></span></button>`; }).join("")}</div></div>
  <section class="blo"><div class="blo-h"><h2>${L("¿Por dónde empiezo?", "Where do I start?")}</h2><p>${L("Cinco recorridos de cuatro fichas cada uno.", "Five paths of four guides each.")}</p></div><div class="rutas">${RUTAS.map(([x, l]) => `<section><h3>${x}</h3><ol>${l.filter((r) => FI[r]).map((r) => `<li><a href="${topicPath(FI[r].meta)}">${FI[r].tema}</a></li>`).join("")}</ol></section>`).join("")}</div></section>
  <section class="blo"><div class="blo-h"><h2>${L("Todas las fichas", "All guides")}</h2><p>${L("Ordenadas por área. Los patrones de IA tienen además su escena animada.", "Sorted by area. The AI patterns also have their own animated scene.")}</p></div><div class="indice">${INDICE.map(([a, ancho, cols, filas]) => `<section style="--a:${ancho};--c:${cols};--f:${filas}"><h3><a href="${a.href}">${a.nombre}</a></h3><ul>${fichasDe(a.id).map((q) => `<li><a href="${topicPath(q.meta)}"><b>${q.tema}</b><span>${escena(q)}</span></a></li>`).join("")}${a.id === "ia" ? `<li><a href="/library/ai-patterns"><b>${L("Patrones de IA", "AI patterns")}</b><span>${L("Ocho arquitecturas contadas como una escena", "Eight architectures told as a scene")}</span></a></li>` : ""}</ul></section>`).join("")}</div></section>
  ${cierreEditor(L("Dibuja el tuyo", "Draw your own"), L("Todos los diagramas de estas fichas están hechos con eUML y se abren en el editor.", "Every diagram in these guides is made with eUML and opens in the editor."))}</div></div>`;
const buscar = TODOS.filter((x) => x.q || x.pub).map((x) => ({ n: x.n, e: x.e, c: x.a.nombre, h: x.q ? topicPath(x.q.meta) : `/patterns/${x.pub}` }));

const limpio = (h, donde) => { const m = h.match(new RegExp(".{0,40}[" + String.fromCharCode(0xb7, 0x2014, 0xa7) + "].{0,20}")); if (m) throw new Error(`Signo prohibido en ${donde}: ${m[0]}`); return h; };
const topics = FICHAS.map((q) => { const v = vistaFicha(q); return { id: q.id, slug: q.meta.slug, area: q.area.id, name: q.tema, scene: escena(q), summary: plano(q.def), hero: escenaGrande(q), ...v, html: limpio(v.html, q.id), md: paraIA(q) }; });
const areas = AR.map((a) => ({ id: a.id, slug: AREA_META.find((m) => m.id === a.id).slug, name: a.nombre, text: a.texto, html: limpio(vistaArea(a), a.id), topics: fichasDe(a.id).map((q) => ({ name: q.tema, path: topicPath(q.meta) })) }));
for (const x of [...topics, ...areas]) x.html = ligero(x.html);
return { home: ligero(vistaInicio()), search: buscar, areas, topics };
}

/** Trazos de los dibujos con coordenadas relativas: el mismo dibujo con cerca de la mitad de letras. Cuenta en décimas,
 *  que es la precisión con la que se dibujan, para no acumular redondeos. */
const corto = (n) => { const v = String(n / 10).replace(/^(-?)0\./, '$1.'); return v; };
const ligero = (html) => html.replace(/ d="(M[-\d. MLZ]+)"/g, (todo, d) => {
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

/** Temas que ya tienen página como patrón de IA. */
const PATRON = { 'Agente con tools': 'p-01', 'Supervisor multiagente': 'p-03', 'Aprobación humana': 'p-04', 'Router de intención': 'p-05', 'Memoria a largo plazo': 'p-06', 'Evaluación con LLM-judge': 'p-07', 'Guardrails de entrada y salida': 'p-08' };
const editor = import.meta.env?.PUBLIC_EDITOR_URL ?? 'https://app.euml.dev';
const WIP = globalThis.process?.env?.LIBRARY_WIP === '1';
const listas = new Map();
/** El catálogo en un idioma; se arma una vez por proceso. */
export const library = (lang) => { if (!listas.has(lang)) listas.set(lang, make(lang)); return listas.get(lang); };
