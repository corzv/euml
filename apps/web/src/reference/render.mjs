// Páginas de referencia con el diseño del catálogo: símbolos, conectores y herramientas. Usa las mismas piezas que
// src/library/engine.mjs (clases .lib de library.css, escenas de art/ y client.mjs). Los textos vienen de esta carpeta,
// con los dos idiomas en cada uno («español | english»), y los nombres de la notación de @euml/core, que ya están en el
// idioma de la página (src/middleware.ts).
import { COMPARTMENT_NAMES, CONNECTORS, KIND_NAMES, KINDS, ORIGIN_NAMES, PRESENTATION_NAMES, SYMBOLS, parseDocument, setCatalogLang, toNotation } from '@euml/core';
import { edgePath, h, iconSvg, paint, stringify } from '@euml/svg';
import { EXAMPLES, localizeDoc, patternById } from '@euml/patterns';
import { h as heroe } from '../library/art/heroes.mjs';
import { ragIso } from '../library/art/scenes.mjs';
import { escena } from '../library/art/objects.mjs';
import { busto } from '../library/art/cartoon.mjs';
import { library } from '../library/engine.mjs';
import { FLECHA, esc, ligero, limpio, pinta, riel } from '../library/parts.mjs';
import { connectorHref, diagramNames, relatedConnectors, relatedSymbols, symbolDoc, symbolHref, symbolSlug } from '../lib/spec';
import AI from './symbols-ai.mjs';
import SYSTEM from './symbols-system.mjs';
import UML from './symbols-uml.mjs';
import LINKS from './connectors.mjs';
import { TOOL_PAGES } from './tools.mjs';
import { checkTitles, mainTopic, topicLinker } from './topics.mjs';

const GUIDES = { ...AI, ...SYSTEM, ...UML };
const EDITOR = import.meta.env?.PUBLIC_EDITOR_URL ?? 'https://app.euml.dev';
for (const s of SYMBOLS) if (!GUIDES[s.stereotype]) throw new Error(`Falta la ficha del símbolo ${s.stereotype} en src/reference`);
for (const c of CONNECTORS) if (!LINKS[c.type]) throw new Error(`Falta la ficha del conector ${c.type} en src/reference`);

/** Un texto «español | english» en su idioma; sin separador es igual en los dos. */
const de = (lang) => (x) => { if (typeof x !== 'string') return x; const p = x.split(' | '); if (lang === 'es' && p[1]) recuerda(p[0], p[1]); return p[lang === 'es' ? 0 : 1] ?? p[0]; };
const grupo = (c) => (c.ai ? 'ai' : c.uml ? 'uml' : 'flow');
const GRUPOS = ['flow', 'ai', 'uml'];
const slugDe = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Las anclas van en inglés también en las páginas en español, igual que las rutas: cada texto recuerda su par.
const PARES = new Map();
const recuerda = (es, en) => { PARES.set(es, en); return es; };
const idDe = (texto) => slugDe(PARES.get(texto) ?? texto);
const plano = (h) => h.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* ---------- diagramas de ejemplo ---------- */
const cache = new Map();
/** El documento del ejemplo de una ficha. Se publica en /library/<nombre>.json para que el editor lo abra. */
export function exampleDoc(guia, titulo, lang) {
  const t = de(lang), { els, cs, kind, k: ancho = 1 } = guia.d, clave = `${lang}/${titulo}/${Object.keys(els).join()}/${t(guia.d.cap)}`;
  if (cache.has(clave)) return cache.get(clave);
  const elements = {}, nodes = {}, connectors = {};
  // El id sale del nombre, para que la notación en texto se entienda sin el dibujo.
  const ids = {};
  for (const [k, [, name]] of Object.entries(els)) { const id = slugDe(t(name)).slice(0, 28).replace(/-$/, '') || k; ids[k] = Object.values(ids).includes(id) ? `${id}-${k}` : id; }
  for (const [c, [stereotype, name, x, y, mas = {}]] of Object.entries(els)) {
    const k = ids[c];
    elements[k] = { stereotype, name: t(name), ...Object.fromEntries(Object.entries(mas).map(([a, l]) => [a, l.map(t)])) };
    // Las formas de UML van como caja, con sus miembros a la vista; lo demás, con su ícono.
    nodes[k] = { x: Math.round(x * ancho), y, ...(SYMBOLS.find((s) => s.stereotype === stereotype).shape === 'classifier' ? { presentation: 'none' } : {}) };
  }
  cs.forEach(([type, from, to, label, a, b], i) => { connectors[`c${i}`] = { type, from: ids[from], to: ids[to], ...(label ? { label: t(label) } : {}), ...(a ? { fromEnd: t(a) } : {}), ...(b ? { toEnd: t(b) } : {}), ...(kind ? { order: i } : {}) }; });
  const doc = parseDocument({ euml: '0.3', title: titulo, model: { elements, connectors }, views: { main: { name: t('Principal | Main'), ...(kind ? { kind } : {}), nodes } } });
  cache.set(clave, doc);
  return doc;
}
export const symbolExample = (s) => `symbol-${symbolSlug(s)}`;
export const connectorExample = (c) => `connector-${c.type}`;
/** Todos los ejemplos, para /library/<nombre>.json. */
export function exampleDocs(lang) {
  setCatalogLang(lang);
  return [...SYMBOLS.map((s) => ({ name: symbolExample(s), doc: exampleDoc(GUIDES[s.stereotype], s.name, lang) })), ...CONNECTORS.map((c) => ({ name: connectorExample(c), doc: exampleDoc(LINKS[c.type], c.name, lang) }))];
}

/* ---------- piezas de una página ---------- */
const kit = (lang) => {
  const t = de(lang), L = (es, en) => (lang === 'es' ? recuerda(es, en) : en);
  const dibujo = (doc, min = 0) => `<div class="scroll"><div class="dg"${min ? ` style="min-width:${min}px"` : ''}>${stringify(paint(doc, { embedStyles: false, title: doc.title }))}</div></div>`;
  const abrir = (q) => `<a class="abre-ed" href="${esc(`${EDITOR}/${q}`)}">${L('Abrir en el editor', 'Open in the editor')}${FLECHA}</a>`;
  let n = 0;
  const codigo = (archivo, txt, notas = []) => {
    const id = `cod-${++n}`, rs = txt.split('\n'), boton = `<button class="copia" type="button" data-copia="${id}">${L('Copiar', 'Copy')}</button>`;
    const nota = (i) => notas.find(([a]) => a === i);
    if (archivo === 'terminal') return `<div class="tm"><div class="tm-h"><span>${L('terminal', 'terminal')}</span>${boton}</div><div class="tm-c" id="${id}" role="group" aria-label="${L('Código', 'Code')}">${rs.map((l, i) => { const q = nota(i + 1); return `<div class="tm-g"><div class="ln orden">${esc(l.replace(/^\$ /, ''))}</div>${q ? `<div class="tm-n"><b>${t(q[2])}.</b> ${t(q[3])}</div>` : ''}</div>`; }).join('')}</div></div>`;
    const ln = (i) => `<div class="ln" style="--s:${/^ */.exec(rs[i - 1])[0].length + 2}">${pinta(rs[i - 1])}</div>`, tramo = (a, z) => { let o = ''; for (let i = a; i <= z; i++) o += ln(i); return o; };
    let h = '', u = 1;
    for (const [a, z, ti, tx] of notas) { if (a > u) h += `<div class="seg">${tramo(u, a - 1)}</div>`; h += `<div class="blq"><div class="nta"><b>${t(ti)}</b><span>${t(tx)}</span></div>${tramo(a, z)}</div>`; u = z + 1; }
    if (u <= rs.length) h += notas.length ? `<div class="seg">${tramo(u, rs.length)}</div>` : tramo(u, rs.length);
    return `<div class="ed${notas.length ? ' con-n' : ''}"><div class="ed-b"><span>${archivo}</span>${boton}</div><div class="ed-c" id="${id}" role="group" aria-label="${L('Código', 'Code')}">${h}</div></div>`;
  };
  const sino = (g) => `<div class="sino"><div><h3>${L('Úsalo si', 'Use it if')}</h3><ul>${g.u.map((x) => `<li>${temas(enlaza(t(x)))}</li>`).join('')}</ul></div><div class="no"><h3>${L('Mejor otra cosa si', 'Pick something else if')}</h3><ul>${g.n.map((x) => `<li>${temas(enlaza(t(x)))}</li>`).join('')}</ul></div></div>`;
  let cara = 0;
  const errores = (l, semilla = 0) => `<div class="tro">${l.map(([d, w, r]) => { const i = semilla + cara++; return `<div><div class="dicho">${busto(['alex', 'nia', 'beto', 'vera'][i % 4], ['panico', 'uff', 'furia', 'mareo'][i % 3])}<h3 class="glo">${t(d)}</h3></div><div><p>${t(w)}</p><p><b>${L('Arreglo.', 'Fix.')}</b> ${t(r)}</p></div></div>`; }).join('')}</div>`;
  const terminos = (l) => `<dl class="term" style="--n:${l.length % 3 ? 2 : 3}">${l.map(([a, b]) => `<div><dt>${t(a)}</dt><dd>${t(b)}</dd></div>`).join('')}</dl>`;
  // «ai:llm» o «sync» en un texto llevan a su página
  const enlaza = (x) => x.replace(/«([a-z:-]+)»/gi, (m, k) => { const s = SYMBOLS.find((q) => q.stereotype === k), c = !s && CONNECTORS.find((q) => q.type === k); return s || c ? `<a href="${s ? symbolHref(s) : connectorHref(c)}">${m}</a>` : m; });
  const temas = topicLinker(lang);
  const escenaDe = (g, label) => (g.s === 'RAG' ? ragIso() : heroe(g.s.replace(/;+\s*$/, '').replace(/;\s*;/g, ';'), g.m, label));
  return { t, L, dibujo, abrir, codigo, sino, errores, terminos, enlaza, temas, escenaDe };
};

/** Marco común: hero, nav flotante, capítulos, índice y cierre. */
function marco({ lang, migas, titulo, def, botones, ficha = '', md, escena: dib, num, meta, nav, caps, rel, relTitulo, cierre, ant, sig }) {
  const { t, L } = kit(lang), usados = new Set(), caps2 = caps.map((c) => { let id = idDe(c.t); while (usados.has(id)) id += '-2'; usados.add(id); return { ...c, id }; });
  return ligero(limpio(`<article class="fic"><header class="hero"><div class="w"><nav class="migas" aria-label="${L('Ruta', 'Breadcrumb')}">${migas.map(([x, h]) => `<a href="${h}">${x}</a>`).join('')}</nav>
  <div class="hero-g"><div class="hero-t"><h1>${titulo}</h1><p class="def">${def}</p><div class="bts">${botones}${md ? `<button class="sec" type="button" data-md="${md}.md">${L('Copiar para IA', 'Copy for AI')}</button>` : ''}</div>${ficha}</div><figure class="hero-d">${dib}</figure></div>
  <ol class="nums hero-n" style="--n:${num.length}">${num.map(([a, b]) => `<li><b>${t(a)}</b><span>${t(b)}</span></li>`).join('')}</ol>
  ${meta?.length ? `<dl class="meta">${meta.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}</div></header>
  ${nav}
  <div class="fic-g"><div class="cuerpo"><details class="toc-m"><summary>${L('En esta página', 'On this page')}</summary>${caps2.map((c) => `<a href="#${c.id}">${c.t}</a>`).join('')}</details>
  ${caps2.map((c) => `<section id="${c.id}" data-cap><h2>${c.t}</h2>${c.h}</section>`).join('')}
  ${rel.length ? `<section class="rel"><h2>${relTitulo}</h2><div>${rel.map((r) => `<a href="${r.href}"><span class="ob${r.linea ? ' ob-l' : ''}" aria-hidden="true">${r.ob}</span><span><b>${r.name}</b><small>${r.text}</small></span></a>`).join('')}</div></section>` : ''}
  <section class="tuyo"><div><h2>${cierre[0]}</h2><p>${cierre[1]}</p></div><a class="sec" href="${esc(cierre[2])}">${cierre[3]}</a></section>
  <nav class="ps" aria-label="${L('Anterior y siguiente', 'Previous and next')}">${ant ? `<a href="${ant[1]}"><small>${L('Anterior', 'Previous')}</small><b>${ant[0]}</b></a>` : '<span></span>'}${sig ? `<a class="s" href="${sig[1]}"><small>${L('Siguiente', 'Next')}</small><b>${sig[0]}</b></a>` : '<span></span>'}</nav></div>
  <nav class="toc" aria-label="${L('En esta página', 'On this page')}"><b>${L('En esta página', 'On this page')}</b>${caps2.map((c) => `<a href="#${c.id}">${c.t}</a>`).join('')}</nav></div></article>`, titulo));
}

const glifo = (id) => stringify(iconSvg(id, { class: 'euml glyph' }));
/** El trazo solo, grande: en una tarjeta importa la línea y no las piezas que une. */
const muestra = (c) => stringify(h('svg', { class: 'euml', viewBox: '0 0 240 56', role: 'img', 'aria-label': c.name }, h('text', { class: 'el', x: 120, y: 18, style: 'text-anchor:middle' }, c.keyword ?? c.sample), ...edgePath(c.type, [[10, 34], [230, 34]])));
/** Tarjeta de una página enlazada: una ficha del catálogo, un símbolo, un conector o una herramienta. */
function tarjeta(ruta, lang) {
  const t = de(lang), L = (es, en) => (lang === 'es' ? recuerda(es, en) : en), lib = library(lang);
  const ruta2 = ruta[0] === '/' ? ruta : `/library/${ruta}`, fin = ruta2.split('/').pop();
  if (ruta2.startsWith('/library/')) { const x = lib.topics.find((q) => q.slug === fin); if (!x) throw new Error(`No existe la ficha ${fin}`); return { href: ruta2, name: x.name, text: x.scene, ob: x.thumb }; }
  if (ruta2.startsWith('/specification/symbols/')) { const s = SYMBOLS.find((q) => symbolSlug(q) === fin); return { href: ruta2, name: s.name, text: s.description, ob: glifo(s.icon) }; }
  if (ruta2.startsWith('/tools/')) { const x = TOOL_PAGES.find((q) => q.slug === fin); return { href: ruta2, name: t(x.name), text: t(x.tag), ob: miniatura(x) }; }
  const [name, text, icono] = { '/specification': [L('Especificación', 'Specification'), L('El archivo .euml, la notación y cada regla del perfil', 'The .euml file, the notation and every rule of the profile'), 'component'], '/specification/symbols': [L('Símbolos', 'Symbols'), L(`Los ${SYMBOLS.length}, con ejemplo y cuándo usarlos`, `All ${SYMBOLS.length}, with an example and when to use them`), 'agent'], '/specification/connectors': [L('Conectores', 'Connectors'), L('Qué dice cada tipo de línea', 'What each type of line says'), 'router'], '/pricing': [L('Precios', 'Pricing'), L('Qué incluye cada plan', 'What each plan includes'), 'package'] }[ruta2];
  return { href: ruta2, name, text, ob: glifo(icono) };
}
/** La ficha del catálogo que va arriba en un símbolo o conector: quien llegó buscando el concepto la ve sin bajar. */
function fichaArriba(clave, g, lang) {
  const x = mainTopic(clave, g.g), { href, ob } = tarjeta(x.slug, lang);
  const lema = x.same ? de(lang)('La explicación completa | The full explanation') : de(lang)('Para profundizar | Go deeper');
  return `<a class="ficha-a" href="${href}"><span class="ob" aria-hidden="true">${ob}</span><span><small>${lema}</small><b>${x.title[lang]}</b></span></a>`;
}
const miniatura = (x) => escena(x.s.replace(/;+\s*$/, ''), 230, 170);
// Solo el grupo de la página: con los 49 la nav no cabe en la pantalla.
const navSimbolos = (lang, s) => riel(KIND_NAMES[s.kind], lang === 'es' ? 'Símbolos' : 'Symbols', '/specification/symbols', [SYMBOLS.filter((x) => x.kind === s.kind).map((x) => [symbolHref(x), x.name])], symbolHref(s));
const navConectores = (lang, c) => riel(nombreGrupo(grupo(c), (es, en) => (lang === 'es' ? recuerda(es, en) : en)), lang === 'es' ? 'Conectores' : 'Connectors', '/specification/connectors', [CONNECTORS.filter((x) => grupo(x) === grupo(c)).map((x) => [connectorHref(x), x.name])], connectorHref(c));
const navTools = (lang, sel) => riel(lang === 'es' ? 'Herramientas' : 'Tools', 'eUML', '/tools', [TOOL_PAGES.map((x) => [`/tools/${x.slug}`, de(lang)(x.name)])], sel);

/* ---------- símbolo ---------- */
const recorta = (s, n = 160) => (s.length <= n ? s : `${s.slice(0, n).replace(/[\s,.;:]+\S*$/, '')}.`);
const orden = KINDS.flatMap((k) => SYMBOLS.filter((s) => s.kind === k));
const symbolTitle = (s, lang) => { const g = GUIDES[s.stereotype], marca = `«${s.stereotype}»`; return g.t ? de(lang)(g.t) : lang === 'es' ? `Símbolo de ${s.name} (${marca}): uso y ejemplo` : `${s.name} symbol (${marca}): meaning and example`; };
export function symbolPage(s, lang) {
  setCatalogLang(lang);
  const k = kit(lang), { t, L } = k, g = GUIDES[s.stereotype], path = symbolHref(s), i = orden.indexOf(s), doc = exampleDoc(g, s.name, lang), ej = symbolExample(s);
  const formas = s.shape === 'icon' ? ['icon', 'decoration', 'label', 'none'] : null, marca = `«${s.stereotype}»`;
  const datos = [[L('Estereotipo', 'Stereotype'), marca], [L('Extiende', 'Extends'), `${s.extends}, ${L('metaclase de UML 2.5', 'a UML 2.5 metaclass')}`], [L('Origen', 'Origin'), ORIGIN_NAMES[s.origin]], [L('Grupo', 'Group'), KIND_NAMES[s.kind]], [L('Diagramas', 'Diagrams'), s.diagrams.length > 9 ? L('Todos', 'All of them') : diagramNames(s).join(', ')], ...(s.compartments?.length ? [[L('Compartimentos', 'Compartments'), s.compartments.map((c) => COMPARTMENT_NAMES[c]).join(', ')]] : [])];
  if (datos.length % 2) datos.push([L('Ícono', 'Icon'), s.icon]);
  const caps = [
    { t: L('Qué representa', 'What it stands for'), h: `<div class="abre"><div>${g.w.map((p, j) => `<p class="${j ? '' : 'ini-p'}">${k.temas(t(p))}</p>`).join('')}</div><div class="glifo-g"><span aria-hidden="true">${glifo(s.icon)}</span><code>${marca}</code></div></div>` },
    { t: L('Ejemplo en un diagrama', 'Example in a diagram'), h: `<figure class="lam-dg">${k.dibujo(doc, g.d.kind ? 520 : 0)}<figcaption>${t(g.d.cap)}</figcaption>${k.abrir(`?library=${ej}`)}</figure><div class="apt"><h3>${L('El mismo ejemplo en texto', 'The same example as text')}</h3>${k.codigo(`${ej}.euml`, toNotation(doc))}</div>` },
    { t: L('Cuándo usarlo', 'When to use it'), h: k.sino(g) },
    { t: L('El error más común', 'The most common mistake'), h: k.errores([g.e], i) },
    { t: L('Cómo se dibuja', 'How it is drawn'), h: `${formas ? `<p>${L('El mismo elemento se puede presentar de cuatro maneras. El modelo no cambia: eliges la que mejor le sirva a quien lee.', 'The same element can be shown in four ways. The model does not change: pick the one that serves your reader best.')}</p><div class="formas">${formas.map((p) => `<figure><div>${stringify(paint(symbolDoc(s, p), { embedStyles: false, title: `${s.name}, ${PRESENTATION_NAMES[p]}` }))}</div><figcaption>${PRESENTATION_NAMES[p]}</figcaption></figure>`).join('')}</div>` : `<p>${L('Es una forma del estándar UML 2.5, así que se dibuja siempre igual.', 'It is a standard UML 2.5 shape, so it is always drawn the same way.')}</p>`}${k.terminos(datos)}` },
  ];
  const nombre = t(s.name), ant = orden[i - 1], sig = orden[i + 1];
  const title = symbolTitle(s, lang);
  const description = recorta(`${s.description} ${L(`Qué representa ${marca}, un ejemplo, cuándo usarlo y el error más común.`, `What ${marca} means, an example diagram, when to use it and a common mistake.`)}`);
  const html = marco({ lang, migas: [[L('Especificación', 'Specification'), '/specification'], [L('Símbolos', 'Symbols'), '/specification/symbols'], [KIND_NAMES[s.kind], `/specification/symbols#cat-${s.kind}`]], titulo: nombre, def: s.description,
    botones: `<a class="pri" href="#${idDe(caps[1].t)}">${L('Ver el ejemplo', 'See the example')}</a>`, ficha: fichaArriba(s.stereotype, g, lang), md: path, escena: k.escenaDe(g, L(`Escena que explica ${nombre}`, `Scene explaining ${nombre}`)), num: g.p,
    meta: datos.slice(0, 4), nav: navSimbolos(lang, s), caps, relTitulo: L('Sigue con', 'Read next'),
    rel: [...g.g.map((x) => tarjeta(x, lang)), ...relatedSymbols(s, 12).filter((r) => !g.g.includes(symbolHref(r)))].slice(0, g.g.length % 2 ? g.g.length + 1 : g.g.length + 2).map((r) => (r.href ? r : tarjeta(symbolHref(r), lang))),
    cierre: [L('Llévalo a tu sistema', 'Bring it to your system'), L('El editor abre con el diagrama de esta página. Cambia los nombres por los tuyos.', 'The editor opens with this page\'s diagram. Swap the names for yours.'), `${EDITOR}/?library=${ej}`, L('Abrir el editor', 'Open the editor')],
    ant: ant && [ant.name, symbolHref(ant)], sig: sig && [sig.name, symbolHref(sig)] });
  return { html, title, description, name: nombre, path };
}

/* ---------- conector ---------- */
const ordenC = GRUPOS.flatMap((g) => CONNECTORS.filter((c) => grupo(c) === g));
const nombreGrupo = (g, L) => ({ flow: L('Flujo entre servicios', 'Flow between services'), ai: L('Agentes e IA', 'Agents and AI'), uml: L('Relaciones de UML', 'UML relationships') })[g];
const connectorTitle = (c, lang) => { const g = LINKS[c.type]; return g.t ? de(lang)(g.t) : lang === 'es' ? `${c.name}: conector, notación y ejemplo` : `${c.name} connector: notation, meaning and example`; };
export function connectorPage(c, lang) {
  setCatalogLang(lang);
  const k = kit(lang), { t, L } = k, g = LINKS[c.type], path = connectorHref(c), i = ordenC.indexOf(c), doc = exampleDoc(g, c.name, lang), ej = connectorExample(c), gr = nombreGrupo(grupo(c), L);
  const datos = [[L('Tipo', 'Type'), `<code>${c.type}</code>`], [L('Operador en texto', 'Text operator'), `<code>${esc(c.op)}</code>`], [L('Grupo', 'Group'), gr], [L('Multiplicidad en las puntas', 'Multiplicity at the ends'), c.ends ? L('Sí', 'Yes') : 'No']];
  const caps = [
    { t: L('Qué dice esta línea', 'What this line says'), h: `<div class="abre"><p class="ini-p">${k.temas(t(g.w[0]))}</p><figure class="trazo">${muestra(c)}</figure></div>` },
    { t: L('Ejemplo en un diagrama', 'Example in a diagram'), h: `<figure class="lam-dg">${k.dibujo(doc, g.d.kind ? 520 : 0)}<figcaption>${t(g.d.cap)}</figcaption>${k.abrir(`?library=${ej}`)}</figure>` },
    { t: L('Cuándo usarlo', 'When to use it'), h: k.sino(g) },
    { t: L('El error más común', 'The most common mistake'), h: k.errores([g.e], i) },
    { t: L('Cómo se escribe', 'How it is written'), h: `<p>${L(`En la notación de texto se escribe con el operador <code>${esc(c.op)}</code>. En el archivo .euml es <code>"type": "${c.type}"</code>.`, `In the text notation it is written with the <code>${esc(c.op)}</code> operator. In the .euml file it is <code>"type": "${c.type}"</code>.`)}</p>${k.codigo(`${ej}.euml`, toNotation(doc))}${k.terminos(datos)}` },
  ];
  const ant = ordenC[i - 1], sig = ordenC[i + 1], nombre = c.name;
  const title = connectorTitle(c, lang);
  const description = recorta(`${c.description} ${L('Qué significa la línea, un diagrama de ejemplo, cuándo usarla y el error más común.', 'What the line means, an example diagram, when to use it and a common mistake.')}`);
  const html = marco({ lang, migas: [[L('Especificación', 'Specification'), '/specification'], [L('Conectores', 'Connectors'), '/specification/connectors'], [gr, `/specification/connectors#cat-${grupo(c)}`]], titulo: nombre, def: c.description,
    botones: `<a class="pri" href="#${idDe(caps[1].t)}">${L('Ver el ejemplo', 'See the example')}</a>`, ficha: fichaArriba(c.type, g, lang), md: path, escena: k.escenaDe(g, L(`Escena que explica ${nombre}`, `Scene explaining ${nombre}`)), num: g.p, meta: datos.slice(0, 3),
    nav: navConectores(lang, c), caps, relTitulo: L('Sigue con', 'Read next'),
    rel: [...g.g.map((x) => tarjeta(x, lang)), ...relatedConnectors(c, 2).map((r) => ({ href: connectorHref(r), name: r.name, text: r.description, ob: muestra(r), linea: true }))].slice(0, g.g.length % 2 ? g.g.length + 1 : g.g.length + 2),
    cierre: [L('Llévalo a tu sistema', 'Bring it to your system'), L('El editor abre con el diagrama de esta página. Cambia los nombres por los tuyos.', 'The editor opens with this page\'s diagram. Swap the names for yours.'), `${EDITOR}/?library=${ej}`, L('Abrir el editor', 'Open the editor')],
    ant: ant && [ant.name, connectorHref(ant)], sig: sig && [sig.name, connectorHref(sig)] });
  return { html, title, description, name: nombre, path };
}

// Los nombres del catálogo cambian con el idioma, así que cada título se arma con el suyo puesto.
{
  const pages = [...SYMBOLS.map((s) => ({ kind: 'symbol', key: s.stereotype, title: {}, de: (l) => symbolTitle(s, l) })), ...CONNECTORS.map((c) => ({ kind: 'connector', key: c.type, title: {}, de: (l) => connectorTitle(c, l) }))];
  for (const lang of ['es', 'en']) { setCatalogLang(lang); for (const p of pages) p.title[lang] = p.de(lang); }
  checkTitles(pages);
}

/* ---------- herramienta ---------- */
const MUESTRA = ['agent', 'llm', 'tool', 'mcp', 'router', 'rag', 'vector', 'guard', 'memory', 'component', 'db', 'queue', 'storage', 'auth', 'cdn', 'cloud', 'web', 'mobile'];
export function toolPage(slug, lang) {
  setCatalogLang(lang);
  const x = TOOL_PAGES.find((q) => q.slug === slug), k = kit(lang), { t, L } = k, i = TOOL_PAGES.indexOf(x), path = `/tools/${slug}`, listo = x.status === 'ready';
  const vis = () => {
    if (x.vis === 'icons') return `<figure class="lam-dg"><ul class="iconos">${MUESTRA.map((id) => `<li>${glifo(id)}<code>${id}</code></li>`).join('')}</ul><figcaption>${t(x.visCap)}</figcaption></figure>`;
    const doc = x.vis === 'soporte' ? EXAMPLES.soporte : patternById(x.vis).doc;
    return `<figure class="lam-dg">${k.dibujo(localizeDoc(doc, lang), 640)}<figcaption>${t(x.visCap)}</figcaption>${x.vis === 'soporte' ? '' : k.abrir(`?pattern=${x.vis}`)}</figure>`;
  };
  const pieza = (p) => {
    if (p === 'w') return x.w.map((q, j) => `<p class="${j ? 'una-t' : 'ini-p'}">${t(q)}</p>`).join('');
    if (p === 'vis') return vis();
    if (p === 'pasos') return `<ol class="pasos-l" style="--n:${x.pasos.length}">${x.pasos.map(([a, b]) => `<li><b>${t(a)}</b><p>${t(b)}</p></li>`).join('')}</ol>`;
    if (p === 'f') return k.terminos(x.f);
    if (p === 'tabla') return `<div class="scroll"><table class="stack"><thead><tr>${x.tabla.cab.map((c) => `<th>${t(c)}</th>`).join('')}</tr></thead><tbody>${x.tabla.filas.map((r) => `<tr>${r.map((c, j) => `<td>${j ? t(c) : `<b>${t(c)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (p === 'sino') return k.sino(x);
    if (p === 'e') return k.errores(x.e, i);
    if (/^code\d$/.test(p)) { const c = x.code[+p[4]]; return k.codigo(t(c.archivo), c.txtEn ? (lang === 'es' ? c.txt : c.txtEn) : t(c.txt), c.notas); }
    return x[p].map((q) => `<p>${t(q)}</p>`).join('');
  };
  const caps = x.cap.map(([ti, l]) => ({ t: t(ti), h: l.map(pieza).join('') }));
  const donde = slug === 'editor' || slug === 'export' ? [EDITOR, L('Abrir el editor', 'Open the editor')] : slug === 'mcp' ? [`#${idDe(caps[1].t)}`, L('Conectarlo', 'Connect it')] : ['react', 'svg', 'icons'].includes(slug) ? [`#${idDe(caps[1].t)}`, L('Ver el código', 'See the code')] : [`#${idDe(caps.at(-1).t)}`, L('Qué hacer mientras', 'What to do meanwhile')];
  const html = marco({ lang, migas: [[L('Herramientas', 'Tools'), '/tools'], [t(x.kind), `/tools#cat-${slugDe(x.kind.split(' | ')[1])}`]], titulo: t(x.name), def: t(x.tag),
    botones: `<a class="pri" href="${donde[0]}">${donde[1]}</a>`, md: path, escena: k.escenaDe(x, L(`Escena de ${t(x.name)}`, `Scene for ${t(x.name)}`)), num: x.p,
    meta: [[L('Estado', 'Status'), listo ? L('Disponible', 'Available') : L('Pronto', 'Coming soon')], [L('Plan', 'Plan'), t(x.plan)], ...(['react', 'svg', 'icons'].includes(slug) ? [[L('Paquete', 'Package'), `<a href="https://www.npmjs.com/package/@euml/${slug}" rel="noopener">@euml/${slug}</a>`]] : [])],
    nav: navTools(lang, path), caps, rel: x.g.map((q) => tarjeta(q, lang)), relTitulo: L('Sigue con', 'Read next'),
    cierre: [L('Dibuja el tuyo', 'Draw your own'), L('Empieza gratis en el navegador, sin crear cuenta.', 'Start free in the browser, with no account.'), EDITOR, L('Abrir el editor', 'Open the editor')],
    ant: TOOL_PAGES[i - 1] && [t(TOOL_PAGES[i - 1].name), `/tools/${TOOL_PAGES[i - 1].slug}`], sig: TOOL_PAGES[i + 1] && [t(TOOL_PAGES[i + 1].name), `/tools/${TOOL_PAGES[i + 1].slug}`] });
  return { html, title: t(x.t), description: t(x.md), name: t(x.name), path };
}

/* ---------- índices ---------- */
const hub = ({ lang, id, migas, h1, p, nav, cabeza, filtro, grupos, unidad, cierre, busca }) => {
  const L = (es, en) => (lang === 'es' ? recuerda(es, en) : en), total = grupos.reduce((a, g) => a + g.items.length, 0);
  return ligero(limpio(`<div class="hub"${filtro ? ` data-area="${id}"` : ""}>${nav}<div class="w">${migas ? `<nav class="migas" aria-label="${L('Ruta', 'Breadcrumb')}">${migas}</nav>` : ''}
  <header class="hub-h"><h1>${h1}</h1><p>${p}</p></header>
  ${cabeza}
  ${filtro ? `<div class="filtro"><div class="bar-s"><div class="cats" role="group" aria-label="${L('Grupos', 'Groups')}"><i class="tinta" aria-hidden="true"></i><button type="button" data-cat="" aria-pressed="true">${L('Todos', 'All')}<em>${total}</em></button>${grupos.map((g) => `<button type="button" data-cat="${g.id}" aria-pressed="false">${g.corto ?? g.name}<em>${g.items.length}</em></button>`).join('')}</div></div><span class="cuan" aria-live="polite" data-u="${unidad}">${total} ${unidad.split(',')[1]}</span><label class="bq"><span class="oc">${busca}</span><input id="q-area" type="search" placeholder="${busca}" autocomplete="off"><kbd>/</kbd></label></div>` : ''}
  ${grupos.map((g) => `<section class="gru" data-gru="${g.id}" id="cat-${g.id}"><h2 class="gru-t">${g.name}</h2>${g.text ? `<p class="gru-p">${g.text}</p>` : ''}<ul class="lam${g.cols ? ` col-${g.cols}` : ''}">${[...g.items, ...(g.extra ? [g.extra] : [])].map((x) => `<li class="tj ${x.cls === 'fan' ? '' : 'hay '}${x.cls ?? ''}" data-b="${esc(`${x.name} ${x.text} ${x.busca ?? ''}`.toLowerCase())}"><div class="ob" aria-hidden="true">${x.ob}</div><div class="tj-t"><b><a class="va" href="${x.href}">${x.name}</a></b>${x.code ? `<code>${x.code}</code>` : ''}<span>${x.text}</span></div>${x.pie ? `<span class="leer q">${x.pie}</span>` : ''}</li>`).join('')}</ul></section>`).join('')}
  ${filtro ? `<p class="nada" hidden>${L('Nada con esas letras.', 'Nothing matches those letters.')} <button type="button" class="lim">${L('Ver todos', 'See all')}</button></p>` : ''}
  <section class="tuyo"><div><h2>${cierre[0]}</h2><p>${cierre[1]}</p></div><a class="sec" href="${esc(cierre[2])}">${cierre[3]}</a></section></div></div>`, id));
};
const cuenta = (l) => `<dl class="cuen">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

// El 404 de cubos apilados, un renglón por piso y de abajo hacia arriba: los dos 4 enteros y el 0 a medio armar, con lo que
// falta en punteado. Todo lleva "!" para dibujarse en el orden de la lista: el muro primero y los personajes al frente.
const CUATRO = [[4], [4], [0, 1, 2, 3, 4], [0, 4], [0, 4], [0, 4]], CERO = [[0, 1, 2, 3, 4], [0, 4], [0, 4], [0, 4], [0, 4], [0, 1, 2, 3, 4]];
const escena404 = () => {
  const u = 26, y = -50, cubo = (x, yy, z, m = '') => `b ${x} ${yy} ${z} ${u - 1} ${u - 1} ${u - 1} ${m} !`;
  const muro = CUATRO.flatMap((_, z) => [[CUATRO, -260], [CERO, -52], [CUATRO, 156]].flatMap(([n, x0]) => n[z].map((k) => {
    if (n === CERO && z === 2 && k === 0) return cubo(x0, y, z * u + 10, 'k');
    return cubo(x0 + k * u, y, z * u, n === CERO && (z > 2 || (z === 2 && k === 0)) ? 'd' : '');
  })));
  return escena(['b 0 30 -14 590 270 14', ...muro, cubo(-226, 104, 0), 'msg -168 92 feliz 1.6 !', cubo(-112, 122, 0),
    cubo(0, 62, 0), cubo(28, 50, 0), cubo(14, 56, u), cubo(10, 108, 0), 'doc 96 96 worry 1.5 !', 'robot 222 96 .75 !'].join(';'), 900, 560, { pad: 14 });
};

/** Lo que muestra la 404: el número en obra, la dirección que se pidió (la pone el script de la página) y a dónde seguir. */
export function notFound(lang) {
  setCatalogLang(lang);
  const { L } = kit(lang), en = lang === 'es' ? '/es' : '', de = (slug) => library(lang).topics.find((q) => q.slug === slug)?.thumb;
  const a = (href, t, s, ob) => `<a href="${en}${href}"><span class="ob" aria-hidden="true">${ob}</span><span><b>${t}</b><small>${s}</small></span></a>`;
  return ligero(limpio(`<div class="w falta"><div class="falta-e" aria-hidden="true">${escena404()}<p class="glo">${L('Juro que el 0 estaba aquí', 'I swear the 0 was right here')}</p></div>
  <h1>${L('Esta página no existe', 'This page does not exist')}</h1><p class="def">${L('No encontramos <code data-ruta>esa dirección</code>. Puede que haya cambiado o que tenga una letra de más.', 'We could not find <code data-ruta>that address</code>. It may have moved, or it may have a typo.')}</p>
  <nav class="rel" aria-label="${L('Sigue por aquí', 'Keep going')}"><div>${a('/library', L('Catálogo', 'Library'), L('Guías de software, redes e IA', 'Guides on software, networks and AI'), de('rag'))}${a('/specification/symbols', L('Símbolos', 'Symbols'), L('Qué representa cada pieza', 'What each piece stands for'), glifo('agent'))}${a('/tools', L('Herramientas', 'Tools'), L('Editor, componentes y MCP', 'Editor, components and MCP'), escena(TOOL_PAGES[0].s.replace(/;+\s*$/, ''), 230, 170))}</div></nav></div>`));
}

export function symbolsHub(lang) {
  setCatalogLang(lang);
  const L = (es, en) => (lang === 'es' ? recuerda(es, en) : en), t = de(lang);
  const TX = { people: 'Quién usa el sistema y desde dónde entra. | Who uses the system and where they come in.', service: 'Lo que corre, avisa y conecta. | What runs, notifies and connects.', data: 'Dónde queda guardado. | Where things are kept.', ai: 'Las piezas de un sistema con modelos de lenguaje. | The pieces of a system with language models.', uml: 'Las formas del estándar, para clases, estados y actividades. | The standard shapes, for classes, states and activities.' };
  const grupos = KINDS.map((k) => ({ id: k, name: KIND_NAMES[k], corto: { people: L('Personas', 'People'), service: L('Servicios', 'Services'), ai: L('IA', 'AI') }[k], cols: k === 'people' ? 3 : 4, text: TX[k] && t(TX[k]), items: SYMBOLS.filter((s) => s.kind === k).map((s) => ({ href: symbolHref(s), name: s.name, code: `«${s.stereotype}»`, text: s.description, ob: glifo(s.icon), busca: s.extends })), ...(k === 'service' ? { extra: { href: '/specification#zones', name: L('Zonas', 'Zones'), text: L('Marcos para agrupar piezas por capa, proveedor o límite de confianza.', 'Frames to group pieces by layer, provider or trust boundary.'), ob: escena('b 0 0 0 170 110 1 d;b -46 -10 0 40 40 26;b 20 -10 0 40 40 26 k;b 20 40 0 60 24 10', 230, 170), cls: 'fan' } } : {}) })).filter((g) => g.items.length);
  const html = hub({ lang, id: 'symbols', migas: `<a href="/specification">${L('Especificación', 'Specification')}</a><span aria-current="page">${L('Símbolos', 'Symbols')}</span>`, h1: L('Símbolos', 'Symbols'),
    p: L('Cada símbolo dice qué es una pieza sin tener que explicarlo. Abre uno para ver qué representa, un ejemplo, cuándo usarlo y el error más común.', 'Each symbol says what a piece is without having to explain it. Open one to see what it stands for, an example, when to use it and the most common mistake.'),
    nav: riel(L('Símbolos', 'Symbols'), L('Especificación', 'Specification'), '/specification', [grupos.map((g) => [`#cat-${g.id}`, g.name])], ''),
    cabeza: cuenta([[L('Símbolos', 'Symbols'), SYMBOLS.length], [L('De IA', 'For AI'), SYMBOLS.filter((s) => s.ai).length], [L('De UML 2.5', 'From UML 2.5'), SYMBOLS.filter((s) => s.origin === 'uml').length]]), filtro: true, grupos, unidad: L('símbolo,símbolos', 'symbol,symbols'), busca: L('Buscar un símbolo', 'Search symbols'),
    cierre: [L('Pruébalos en un diagrama', 'Try them in a diagram'), L('Todos están en la biblioteca del editor, con búsqueda y filtros.', 'They are all in the editor library, with search and filters.'), EDITOR, L('Abrir el editor', 'Open the editor')] });
  return { html, title: L('Símbolos UML y de IA: lista completa con ejemplos', 'UML and AI diagram symbols: full list with examples'), description: L(`Los ${SYMBOLS.length} símbolos de eUML: agentes, modelos, tools, MCP, RAG, servicios, datos y UML 2.5. Cada uno con su significado y un ejemplo.`, `All ${SYMBOLS.length} eUML symbols: agents, models, tools, MCP, RAG, services, data and UML 2.5. Each with its meaning and an example diagram.`), name: L('Símbolos', 'Symbols'), items: SYMBOLS.map((s) => ({ name: s.name, path: symbolHref(s) })) };
}

export function connectorsHub(lang) {
  setCatalogLang(lang);
  const L = (es, en) => (lang === 'es' ? recuerda(es, en) : en);
  const TX = { flow: L('Cómo se hablan dos servicios: quién llama, quién espera y quién solo avisa.', 'How two services talk: who calls, who waits and who just notifies.'), ai: L('Lo que pasa alrededor de un modelo: pedir una tool, traer contexto, encargar trabajo.', 'What happens around a model: asking for a tool, fetching context, handing over work.'), uml: L('Las líneas del estándar, para clases, casos de uso, secuencias, actividades y estados.', 'The standard lines, for classes, use cases, sequences, activities and states.') };
  const grupos = GRUPOS.map((g) => ({ id: g, name: nombreGrupo(g, L), corto: { flow: L('Servicios', 'Services'), ai: L('IA', 'AI'), uml: 'UML' }[g], cols: g === 'flow' ? 3 : 4, text: TX[g], items: CONNECTORS.filter((c) => grupo(c) === g).map((c) => ({ href: connectorHref(c), name: c.name, code: esc(c.op), text: c.description, ob: muestra(c), cls: 'linea', busca: c.type })) }));
  const html = hub({ lang, id: 'connectors', migas: `<a href="/specification">${L('Especificación', 'Specification')}</a><span aria-current="page">${L('Conectores', 'Connectors')}</span>`, h1: L('Conectores', 'Connectors'),
    p: L('La línea también dice algo: si alguien espera, si solo avisa o si un modelo decidió la llamada. Abre uno para ver cuándo usarlo y con qué se confunde.', 'The line says something too: whether someone waits, just notifies, or whether a model decided the call. Open one to see when to use it and what it gets confused with.'),
    nav: riel(L('Conectores', 'Connectors'), L('Especificación', 'Specification'), '/specification', [grupos.map((g) => [`#cat-${g.id}`, g.name])], ''),
    cabeza: cuenta([[L('Conectores', 'Connectors'), CONNECTORS.length], ...grupos.map((g) => [g.name, g.items.length])]), filtro: true, grupos, unidad: L('conector,conectores', 'connector,connectors'), busca: L('Buscar un conector', 'Search connectors'),
    cierre: [L('Pruébalos en un diagrama', 'Try them in a diagram'), L('En el editor eliges el tipo al unir dos piezas y lo cambias cuando quieras.', 'In the editor you choose the type when joining two pieces and change it anytime.'), EDITOR, L('Abrir el editor', 'Open the editor')] });
  return { html, title: L('Flechas y líneas UML: qué significa cada conector', 'UML arrows and lines: what each connector means'), description: L(`Los ${CONNECTORS.length} conectores de eUML: llamadas, eventos, datos, tools, recuperación y las relaciones de UML. Qué significa cada línea, con ejemplo.`, `All ${CONNECTORS.length} eUML connectors: calls, events, data, tools, retrieval and UML relationships. What each line means, with an example.`), name: L('Conectores', 'Connectors'), items: CONNECTORS.map((c) => ({ name: c.name, path: connectorHref(c) })) };
}

export function toolsHub(lang) {
  setCatalogLang(lang);
  const L = (es, en) => (lang === 'es' ? recuerda(es, en) : en), t = de(lang), listas = TOOL_PAGES.filter((x) => x.status === 'ready').length;
  const G = [['draw', L('Para dibujar', 'To draw'), L('Del lienzo al archivo y a la imagen.', 'From the canvas to the file and the image.'), 3], ['code', L('Para tu código', 'For your code'), L('El mismo motor del editor, en tu proyecto.', 'The same engine as the editor, in your project.'), 4], ['ai', L('Con IA', 'With AI'), L('Un asistente que lee y escribe tus diagramas.', 'An assistant that reads and writes your diagrams.'), 1]];
  const grupos = G.map(([id, name, text, cols]) => ({ id, name, text, cols, items: TOOL_PAGES.filter((x) => slugDe(x.kind.split(' | ')[1]) === id).map((x) => ({ href: `/tools/${x.slug}`, name: t(x.name), text: t(x.tag), ob: miniatura(x), cls: x.status === 'soon' ? 'pronto' : '', pie: x.status === 'soon' ? L('Pronto', 'Coming soon') : L('Disponible', 'Available') })) }));
  const html = hub({ lang, id: 'tools', h1: L('Herramientas', 'Tools'),
    p: L('Lo que puedes hacer con un diagrama de eUML: dibujarlo en el navegador, llevarlo a un documento, ponerlo en tu sitio o pedírselo a Claude.', 'What you can do with an eUML diagram: draw it in the browser, take it to a document, put it on your site or ask Claude for it.'),
    nav: navTools(lang, ''), cabeza: cuenta([[L('Disponibles', 'Available'), listas], [L('Pronto', 'Coming soon'), TOOL_PAGES.length - listas]]), filtro: false, grupos,
    cierre: [L('Empieza por el editor', 'Start with the editor'), L('Se abre en el navegador, sin instalar nada ni crear cuenta.', 'It opens in the browser, with nothing to install and no account.'), EDITOR, L('Abrir el editor', 'Open the editor')] });
  return { html, title: L('Herramientas para diagramas UML y de IA', 'Tools for UML and AI architecture diagrams'), description: L('Editor online gratis, exportación a PDF, SVG y PNG, componentes de React, motor SVG, íconos y servidor MCP para crear diagramas con Claude.', 'Free online editor, PDF, SVG and PNG export, React components, SVG engine, icons and an MCP server to create diagrams with Claude.'), name: L('Herramientas', 'Tools'), items: TOOL_PAGES.map((x) => ({ name: t(x.name), path: `/tools/${x.slug}` })) };
}

/* ---------- Markdown para asistentes (en inglés) ---------- */
const lista = (l, t) => l.map((x) => `- ${t(x)}`).join('\n');
export function guideMarkdown(kind, key) {
  const t = de('en'), g = kind === 'symbol' ? GUIDES[key] : LINKS[key];
  return [`## What it stands for`, '', ...g.w.flatMap((p) => [t(p), '']), '## When to use it', '', lista(g.u, t), '', '## Pick something else if', '', lista(g.n, t), '', '## Common mistake', '', `${t(g.e[0])}. ${t(g.e[1])} Fix: ${t(g.e[2])}`, '', '## Example', '', t(g.d.cap), ''].join('\n');
}
export function toolGuideMarkdown(slug) {
  const x = TOOL_PAGES.find((q) => q.slug === slug), t = de('en'), o = [];
  for (const [ti, l] of x.cap) { o.push(`## ${t(ti)}`, ''); for (const p of l) {
    if (p === 'w') o.push(...x.w.flatMap((q) => [t(q), '']));
    else if (p === 'pasos') o.push(...x.pasos.map(([a, b], i) => `${i + 1}. ${t(a)}: ${t(b)}`), '');
    else if (p === 'f') o.push(...x.f.map(([a, b]) => `- ${plano(t(a))}: ${t(b)}`), '');
    else if (p === 'tabla') o.push(`| ${x.tabla.cab.map(t).join(' | ')} |`, `|${' --- |'.repeat(x.tabla.cab.length)}`, ...x.tabla.filas.map((r) => `| ${r.map(t).join(' | ')} |`), '');
    else if (p === 'sino') o.push('Use it if:', '', lista(x.u, t), '', 'Pick something else if:', '', lista(x.n, t), '');
    else if (p === 'e') o.push(...x.e.map((e) => `Common mistake: ${t(e[0])}. ${t(e[1])} Fix: ${t(e[2])}`), '');
    else if (/^code\d$/.test(p)) { const c = x.code[+p[4]]; o.push(`\`${t(c.archivo)}\``, '', '```', c.txtEn ?? t(c.txt), '```', ''); }
    else if (p !== 'vis') o.push(...x[p].flatMap((q) => [t(q), '']));
  } }
  return o.join('\n');
}
