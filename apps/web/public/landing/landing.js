// Landing de eUML.
// Corre dentro de una función para poder volver a correr cuando la página cambia de idioma sin recargar (el router de
// Astro cambia el <body>). Cada corrida es una generación: las animaciones, temporizadores y escuchas de la ventana de una
// generación anterior se apagan solos, porque sus nombres aquí adentro tapan a los globales.
(() => {
const GEN = (window.__eumlLanding = (window.__eumlLanding || 0) + 1);
const alive = () => window.__eumlLanding === GEN;
const requestAnimationFrame = (f) => window.requestAnimationFrame((t) => { if (alive()) f(t); });
const setTimeout = (f, ms) => window.setTimeout(() => { if (alive()) f(); }, ms);
const setInterval = (f, ms) => { const id = window.setInterval(() => { if (alive()) f(); else clearInterval(id); }, ms); return id; };
const addEventListener = (type, f, opt) => window.addEventListener(type, (e) => { if (alive()) f(e); }, opt);
const NS = 'http://www.w3.org/2000/svg';
const STEP = 24;
const el = (tag, attrs, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
};
let motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let S = null;



function title(svg) {
  const word = el('text', { class: 'word' }, svg);
  word.innerHTML = '<tspan class="e">e</tspan>UML';
  const over = el('g', {}, svg);
  return () => {
    const fs = parseFloat(getComputedStyle(word).fontSize), W = svg.clientWidth;
    const H = Math.round(fs * 0.74) + 36;
    svg.setAttribute('height', H);
    const base = H - fs * 0.02;
    word.setAttribute('x', 0); word.setAttribute('y', base);
    const b = [0, 1, 2, 3].map((i) => word.getExtentOfChar(i));
    const left = b[0].x + fs * 0.03, right = b[3].x + b[3].width - fs * 0.02;
    const top = base - 0.698 * fs, y = top - 20, mid = (left + right) / 2;
    over.replaceChildren();
    const draw = (d) => el('path', { class: 'dim', d }, over);
    draw(`M${left} ${y}H${right}`);
    draw(`M${left} ${y - 6}V${y + 6}`); draw(`M${right} ${y - 6}V${y + 6}`);
    el('path', { class: 'dim ext', d: `M${left} ${y + 8}V${top - 4}M${right} ${y + 8}V${top - 4}` }, over);
    const t = el('text', { class: 'dimt', x: mid, y: y - 7, 'text-anchor': 'middle' }, over);
    t.textContent = `${Math.round(right - left)} px`;
    const x = right + 16;
    draw(`M${x} ${base}V${top}`); draw(`M${x - 6} ${top}H${x + 6}`);
    el('text', { class: 'dimt', x: x + 10, y: top + 14 }, over).textContent = 'cap 0.70';
    // Como en el footer: guías ajustadas a la cuadrícula y la letra bajo el puntero seleccionada con su ancho.
    const cur = el('g', { class: 'tcur' }, over);
    const vx = el('line', { class: 'guide', y1: -24, y2: H + 8 }, cur), hy = el('line', { class: 'guide', x1: -24, x2: x + 90 }, cur);
    const xy = el('text', { class: 'guidet' }, cur), sel = el('rect', { class: 'selh', rx: 4 }, cur), selt = el('text', { class: 'selt' }, cur);
    const tops = [base - 0.516 * fs, top, top, top];
    svg.onpointermove = (ev) => {
      if (ev.pointerType === 'touch') return;
      const r = svg.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top;
      const sx = Math.round(px / STEP) * STEP, sy = Math.round(py / STEP) * STEP;
      vx.setAttribute('x1', sx); vx.setAttribute('x2', sx); hy.setAttribute('y1', sy); hy.setAttribute('y2', sy);
      xy.setAttribute('x', sx + 8); xy.setAttribute('y', sy - 8);
      xy.textContent = `x ${sx}  y ${Math.round(H - sy)}`;
      const k = b.findIndex((c, i) => px >= c.x && px <= c.x + c.width && py >= tops[i] - 10);
      sel.style.display = selt.style.display = k < 0 ? 'none' : '';
      if (k >= 0) {
        const c = b[k], pad = 8;
        sel.setAttribute('x', c.x - pad); sel.setAttribute('y', tops[k] - pad); sel.setAttribute('width', c.width + pad * 2); sel.setAttribute('height', base - tops[k] + pad * 2);
        selt.setAttribute('x', c.x + c.width / 2); selt.setAttribute('y', tops[k] - pad - 8);
        selt.textContent = `${'eUML'[k]}  ${Math.round(c.width)} px`;
      }
      cur.classList.add('on');
    };
    svg.onpointerleave = () => cur.classList.remove('on');
  };
}

// Debajo de este ancho el sistema ya no cabe alrededor del mensaje: el hero usa la distribución vertical del mismo diagrama.
const COMPACT = matchMedia('(max-width: 1180px)');

function diagram(host, compact) {
  const svg = document.getElementById(compact ? 'diagram-m' : 'diagram').content.querySelector('svg.euml').cloneNode(true);
  host.replaceWith(svg);
  const VW = compact ? 390 : 1440, VH = compact ? 610 : 848;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  if (!compact) {
    // Una sola zona, punteada como la del diagrama original, que agrupa Stripe y Postgres con el mismo margen a cada lado.
    const zone = el('g', { 'data-zone': 'pagos' });
    el('rect', { class: 'z z-loop', x: 1272, y: 232, width: 136, height: 410, rx: 14 }, zone);
    el('text', { class: 'zt', x: 1286, y: 252 }, zone).textContent = 'pagos';
    // Las etiquetas de cobra y SQL pasan al lado izquierdo de su tramo vertical para no pisar el borde de la zona.
    ['c8', 'c9'].forEach((id) => { const t = svg.querySelector(`[data-label="${id}"] text`); if (t) { t.setAttribute('x', 1237); t.style.textAnchor = 'end'; } });
    svg.insertBefore(zone, svg.firstChild);
  }
  // Selección del editor al pasar el puntero.
  const gd = el('g', { class: 'guides' }, svg);
  const vx = el('line', { class: 'guide', y1: 0, y2: VH }, gd), hy = el('line', { class: 'guide', x1: 0, x2: VW }, gd), xy = el('text', { class: 'guidet' }, gd);
  const halo = el('rect', { class: 'selh', rx: 6 }, svg), lab = el('text', { class: 'selt' }, svg);
  halo.style.display = lab.style.display = 'none';
  svg.querySelectorAll('[data-node]').forEach((n) => {
    n.addEventListener('pointerenter', () => {
      const b = n.getBBox(), m = n.transform.baseVal.consolidate()?.matrix, pad = 7;
      const x = b.x + (m ? m.e : 0), y = b.y + (m ? m.f : 0);
      halo.setAttribute('x', x - pad); halo.setAttribute('y', y - pad); halo.setAttribute('width', b.width + pad * 2); halo.setAttribute('height', b.height + pad * 2);
      lab.setAttribute('x', x + b.width + pad + 6); lab.setAttribute('y', y - pad + 4); lab.style.textAnchor = 'start';
      lab.textContent = `${Math.round(b.width)} × ${Math.round(b.height)}`;
      halo.style.display = lab.style.display = '';
      const cx = m ? m.e : 0, cy = m ? m.f : 0;
      vx.setAttribute('x1', cx); vx.setAttribute('x2', cx); hy.setAttribute('y1', cy); hy.setAttribute('y2', cy);
      // Las coordenadas van sobre la guía horizontal, fuera del recuadro de selección.
      xy.setAttribute('x', x - pad - 10); xy.setAttribute('y', cy - 6); xy.setAttribute('text-anchor', 'end');
      xy.textContent = `x ${Math.round(cx)}  y ${Math.round(cy)}`;
      gd.classList.add('on');
    });
    n.addEventListener('pointerleave', () => { halo.style.display = lab.style.display = 'none'; gd.classList.remove('on'); });
  });
  const pk = el('g', { class: 'packets' }, svg);
  const edges = Object.fromEntries([...svg.querySelectorAll('[data-edge]')].map((g) => {
    const e = { type: g.dataset.type, path: g.querySelector('.e') };
    e.len = e.path.getTotalLength(); e.node = packetShape(e.type, pk);
    return [g.dataset.edge, e];
  }));
  return { svg, edges };
}


function packetShape(type, g) {
  const p = el('g', { style: 'display:none' }, g);
  switch (type) {
    case 'tool': el('path', { class: 'pko', d: 'M-4 -5.5L2 0L-4 5.5', fill: 'none' }, p); break;
    case 'delegate': el('path', { class: 'pko', d: 'M-8 -5.5L-2 0L-8 5.5M-1 -5.5L5 0L-1 5.5', fill: 'none' }, p); break;
    case 'retrieve': el('rect', { class: 'pkw', x: -6, y: -7.5, width: 12, height: 15, rx: 1 }, p); el('path', { class: 'pko', d: 'M-3.5 -3H3.5M-3.5 0H3.5M-3.5 3H1.5', 'stroke-width': 1 }, p); break;
    case 'stream': for (let j = 0; j < 5; j++) el('rect', { class: 'pk', x: -j * 12 - 3.5, y: -2.5, width: 7, height: 5, rx: 1 }, p); break;
    case 'event': for (let j = 0; j < 3; j++) el('circle', { class: 'pko', cx: -j * 12, cy: 0, r: 3.4 }, p); break;
    case 'external': el('path', { class: 'pk', d: 'M0 -6L6 0L0 6L-6 0Z' }, p); break;
    case 'data': el('rect', { class: 'pk', x: -8, y: -3, width: 16, height: 6, rx: 1 }, p); break;
    default: el('rect', { class: 'pk', x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 }, p);
  }
  return p;
}
function place(e, u) {
  const d = u * e.len, p = e.path.getPointAtLength(d), q = e.path.getPointAtLength(Math.min(e.len, d + 1)), o = e.path.getPointAtLength(Math.max(0, d - 1));
  e.node.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI).toFixed(1)})`);
}
// El hero llega en el HTML (index.astro); aquí se le agregan el diagrama, las cotas del título y el botón de copiar.
function build(screen) {
  const hero = screen.querySelector('.hero');
  const relayout = title(screen.querySelector('.title'));
  const dg = diagram(hero.querySelector('.dg'), COMPACT.matches);
  const copy = hero.querySelector('.npm button');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('pnpm add @euml/react'); copy.textContent = 'copiado'; } catch { copy.textContent = 'no se pudo'; }
    setTimeout(() => (copy.textContent = 'copiar'), 1600);
  });
  relayout();
  S = { screen, dg, relayout, started: performance.now() + 400 };
  // Al girar el teléfono o cambiar el ancho: las cotas se miden de nuevo y el diagrama cambia de distribución si hace falta.
  addEventListener('resize', () => relayout());
  COMPACT.addEventListener('change', () => { if (alive()) S.dg = diagram(S.dg.svg, COMPACT.matches); });
}

// Todo el sistema en movimiento a la vez: cada conector con su paquete, sin atenuar nada.
function tick(now) {
  if (S) {
    const svg = S.dg.svg, edges = Object.values(S.dg.edges);
    const live = motion && now >= S.started;
    svg.classList.toggle('gestures', live);
    const t = now - S.started;
    edges.forEach((e, k) => {
      e.node.style.display = live ? '' : 'none';
      if (live) place(e, ((t / (e.type === 'stream' ? 2600 : 2200)) + k * 0.23) % 1);
    });
  }
  requestAnimationFrame(tick);
}

const setMotion = (v) => { motion = v; };


const LAYERS = {"infra": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Infraestructura\"><g data-edge=\"c1\" data-type=\"sync\"><path class=\"e\" d=\"M66 60 L 167 60\"/><path class=\"hd\" transform=\"translate(174 60) rotate(0)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c2\" data-type=\"sync\"><path class=\"e\" d=\"M226 60 L 327 60\"/><path class=\"hd\" transform=\"translate(334 60) rotate(0)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c3\" data-type=\"data\"><path class=\"e e-data\" d=\"M360 133 L 360 159 L 300 159 L 300 184\"/><circle class=\"hd\" cx=\"360\" cy=\"159\" r=\"3.4\"/></g><g data-edge=\"c4\" data-type=\"data\"><path class=\"e e-data\" d=\"M360 133 L 360 159 L 440 159 L 440 184\"/><circle class=\"hd\" cx=\"360\" cy=\"159\" r=\"3.4\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"120\" y=\"52\">HTTPS</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"308\" y=\"175.5\" style=\"text-anchor:start\">SQL</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"448\" y=\"175.5\" style=\"text-anchor:start\">URL firmada</text></g><g data-node=\"web\" data-icon=\"web\" transform=\"translate(40 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text></svg><text class=\"nm\" y=\"42\">App web</text><text class=\"st\" y=\"55\">«client:web»</text><text class=\"mt\" y=\"67\">app.acme.ai</text></g><g data-node=\"cdn\" data-icon=\"cdn\" transform=\"translate(200 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"32\" r=\"22\"/><ellipse class=\"m-spin\" cx=\"32\" cy=\"32\" rx=\"10\" ry=\"22\"/><path d=\"M10 32H54M14 21H50M14 43H50\"/></svg><text class=\"nm\" y=\"42\">CDN</text><text class=\"st\" y=\"55\">«cdn»</text></g><g data-node=\"api\" data-icon=\"component\" transform=\"translate(360 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"17\" y=\"12\" width=\"38\" height=\"40\" rx=\"2\"/><rect class=\"w m-tab\" x=\"10\" y=\"20\" width=\"14\" height=\"7\" rx=\"1\"/><rect class=\"w m-tab m-tab-b\" x=\"10\" y=\"36\" width=\"14\" height=\"7\" rx=\"1\"/></svg><text class=\"nm\" y=\"42\">api</text><text class=\"st\" y=\"55\">«component»</text><text class=\"mt\" y=\"67\">railway</text></g><g data-node=\"db\" data-icon=\"db\" transform=\"translate(300 210)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><path class=\"m-ring\" d=\"M12 27a20 7 0 0 0 40 0M12 38a20 7 0 0 0 40 0\"/></svg><text class=\"nm\" y=\"42\">Postgres</text><text class=\"st\" y=\"55\">«datastore»</text></g><g data-node=\"files\" data-icon=\"storage\" transform=\"translate(440 210)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 18a2 2 0 0 1 2-2h14l5 5h25a2 2 0 0 1 2 2v27a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z\"/><path class=\"m-lid\" d=\"M8 27H56\"/></svg><text class=\"nm\" y=\"42\">archivos</text><text class=\"st\" y=\"55\">«storage»</text><text class=\"mt\" y=\"67\">S3</text></g></svg>", "infra-uml": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Infraestructura\"><g data-edge=\"c1\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M110 60 L 133 60\"/><path class=\"hdo\" transform=\"translate(134 60) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c2\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M266 60 L 293 60\"/><path class=\"hdo\" transform=\"translate(294 60) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c3\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M360 86 L 360 135 L 300 135 L 300 183\"/><path class=\"hdo\" transform=\"translate(300 184) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"360\" cy=\"135\" r=\"3.4\"/></g><g data-edge=\"c4\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M360 86 L 360 135 L 440 135 L 440 183\"/><path class=\"hdo\" transform=\"translate(440 184) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"360\" cy=\"135\" r=\"3.4\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"122\" y=\"52\">HTTPS</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"308\" y=\"163.5\" style=\"text-anchor:start\">SQL</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"448\" y=\"163.5\" style=\"text-anchor:start\">URL firmada</text></g><g data-node=\"web\" data-icon=\"web\" transform=\"translate(40 60)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><rect class=\"cbox\" x=\"-70\" y=\"-26\" width=\"140\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M49.5 -18H55L59 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H49.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M55 -18V-15a1 1 0 0 0 1 1H59\"/><text class=\"cnm\" y=\"-4\">App web</text><text class=\"cht\" y=\"12\">app.acme.ai</text></g><g data-node=\"cdn\" data-icon=\"cdn\" transform=\"translate(200 60)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">CDN</text></g><g data-node=\"api\" data-icon=\"component\" transform=\"translate(360 60)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"-4\">api</text><text class=\"cht\" y=\"12\">railway</text></g><g data-node=\"db\" data-icon=\"db\" transform=\"translate(300 210)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Postgres</text></g><g data-node=\"files\" data-icon=\"storage\" transform=\"translate(440 210)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"-4\">archivos</text><text class=\"cht\" y=\"12\">S3</text></g></svg>", "serv": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Servicios\"><g data-edge=\"c1\" data-type=\"sync\"><path class=\"e\" d=\"M66 60 L 197 60\"/><path class=\"hd\" transform=\"translate(204 60) rotate(0)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c2\" data-type=\"sync\"><path class=\"e\" d=\"M222 120.5 L 222 152 L 160 152 L 160 177\"/><path class=\"hd\" transform=\"translate(160 184) rotate(90)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c3\" data-type=\"event\"><path class=\"e e-event\" d=\"M238 120.5 L 238 152 L 330 152 L 330 177\"/><path class=\"hd\" transform=\"translate(330 184) rotate(90)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c4\" data-type=\"webhook\"><path class=\"e e-webhook\" d=\"M394 60 L 263 60\"/><path class=\"hd\" transform=\"translate(256 60) rotate(180)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"135\" y=\"52\">REST</text></g><g data-label=\"c2\"><text class=\"lt\" x=\"191\" y=\"144\">JWT</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"284\" y=\"144\">eventos</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"325\" y=\"52\">webhook</text></g><g data-node=\"app\" data-icon=\"mobile\" transform=\"translate(40 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><g class=\"m-buzz\"><rect class=\"a\" x=\"19\" y=\"7\" width=\"26\" height=\"50\" rx=\"4\"/><path d=\"M28 13H36\"/><circle class=\"i n\" cx=\"32\" cy=\"50\" r=\"2\"/></g></svg><text class=\"nm\" y=\"42\">App móvil</text><text class=\"st\" y=\"55\">«client:mobile»</text></g><g data-node=\"api\" data-icon=\"component\" transform=\"translate(230 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"17\" y=\"12\" width=\"38\" height=\"40\" rx=\"2\"/><rect class=\"w m-tab\" x=\"10\" y=\"20\" width=\"14\" height=\"7\" rx=\"1\"/><rect class=\"w m-tab m-tab-b\" x=\"10\" y=\"36\" width=\"14\" height=\"7\" rx=\"1\"/></svg><text class=\"nm\" y=\"42\">pedidos</text><text class=\"st\" y=\"55\">«component»</text></g><g data-node=\"stripe\" data-icon=\"cloud\" transform=\"translate(420 60)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a m-drift\" d=\"M18 46H48A10 10 0 0 0 49 26A14 14 0 0 0 23 23A11 11 0 0 0 18 46Z\"/></svg><text class=\"nm\" y=\"42\">Stripe</text><text class=\"st\" y=\"55\">«external»</text></g><g data-node=\"auth\" data-icon=\"auth\" transform=\"translate(160 210)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M32 7L52 14V30C52 42 43 51 32 57C21 51 12 42 12 30V14Z\"/><g class=\"m-key\"><circle class=\"w\" cx=\"32\" cy=\"27\" r=\"5\"/><path d=\"M32 32V41\"/></g></svg><text class=\"nm\" y=\"42\">auth</text><text class=\"st\" y=\"55\">«auth»</text></g><g data-node=\"jobs\" data-icon=\"queue\" transform=\"translate(330 210)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a m-q1\" x=\"10\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"a m-q2\" x=\"26.5\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"b m-q3\" x=\"43\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><path class=\"m-arr\" d=\"M10 50H53M47 45l6 5-6 5\"/></svg><text class=\"nm\" y=\"42\">jobs</text><text class=\"st\" y=\"55\">«queue»</text></g></svg>", "serv-uml": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Servicios\"><g data-edge=\"c1\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M108 60 L 163 60\"/><path class=\"hdo\" transform=\"translate(164 60) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c2\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M230 86 L 230 135 L 160 135 L 160 183\"/><path class=\"hdo\" transform=\"translate(160 184) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"230\" cy=\"135\" r=\"3.4\"/></g><g data-edge=\"c3\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M230 86 L 230 135 L 330 135 L 330 183\"/><path class=\"hdo\" transform=\"translate(330 184) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"230\" cy=\"135\" r=\"3.4\"/></g><g data-edge=\"c4\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M354 60 L 297 60\"/><path class=\"hdo\" transform=\"translate(296 60) rotate(180)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"136\" y=\"52\">REST</text></g><g data-label=\"c2\"><text class=\"lt\" x=\"168\" y=\"163.5\" style=\"text-anchor:start\">JWT</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"338\" y=\"163.5\" style=\"text-anchor:start\">eventos</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"325\" y=\"52\">webhook</text></g><g data-node=\"app\" data-icon=\"mobile\" transform=\"translate(40 60)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M47.5 -18H53L57 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H47.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M53 -18V-15a1 1 0 0 0 1 1H57\"/><text class=\"cnm\" y=\"4\">App móvil</text></g><g data-node=\"api\" data-icon=\"component\" transform=\"translate(230 60)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">pedidos</text></g><g data-node=\"stripe\" data-icon=\"cloud\" transform=\"translate(420 60)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Stripe</text></g><g data-node=\"auth\" data-icon=\"auth\" transform=\"translate(160 210)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">auth</text></g><g data-node=\"jobs\" data-icon=\"queue\" transform=\"translate(330 210)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">jobs</text></g></svg>", "ia": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Agentes e IA\"><g data-edge=\"c1\" data-type=\"sync\"><path class=\"e\" d=\"M66 70 L 207 70\"/><path class=\"hd\" transform=\"translate(214 70) rotate(0)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c2\" data-type=\"stream\"><path class=\"e e-stream\" d=\"M140 194 L 140 162 L 232 162 L 232 137.5\"/><path class=\"hd\" transform=\"translate(232 130.5) rotate(-90)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-edge=\"c3\" data-type=\"tool\"><path class=\"e e-tool\" d=\"M266 70 L 413 70\"/><path class=\"hdo\" transform=\"translate(414 70) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"266\" cy=\"70\" r=\"3\"/></g><g data-edge=\"c4\" data-type=\"retrieve\"><path class=\"e e-dbl-out\" d=\"M340 194 L 340 162 L 248 162 L 248 137.5\"/><path class=\"e e-dbl-in\" d=\"M340 194 L 340 162 L 248 162 L 248 140.5\"/><path class=\"hd\" transform=\"translate(248 130.5) rotate(-90)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"140\" y=\"62\">valida</text></g><g data-label=\"c2\"><text class=\"lt\" x=\"186\" y=\"154\">tokens</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"340\" y=\"62\">tool_use</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"294\" y=\"154\">top-k</text></g><g data-edge-loop=\"agente\"><g data-loop=\"true\"><path class=\"e e-tool\" d=\"M228 48C220 8 178 36 215 61\"/><path class=\"hd\" transform=\"translate(215 61) rotate(36.25383773744479)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g></g><g data-node=\"guard\" data-icon=\"guard\" transform=\"translate(40 70)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"13\" y=\"20\" width=\"6\" height=\"34\"/><rect class=\"b\" x=\"45\" y=\"20\" width=\"6\" height=\"34\"/><g class=\"m-boom\"><rect class=\"w\" x=\"8\" y=\"22\" width=\"48\" height=\"11\"/><path class=\"i n\" d=\"M14 22h6l-6 11H8ZM26 22h6l-6 11h-6ZM38 22h6l-6 11h-6ZM50 22h6l-6 11h-6Z\"/><rect x=\"8\" y=\"22\" width=\"48\" height=\"11\"/></g><path d=\"M10 54H54\"/></svg><text class=\"nm\" y=\"42\">guardrails</text><text class=\"st\" y=\"55\">«ai:guardrail»</text></g><g data-node=\"agente\" data-icon=\"agent\" transform=\"translate(240 70)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"9\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"b\" x=\"49\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"a\" x=\"14\" y=\"18\" width=\"36\" height=\"31\" rx=\"8\"/><path d=\"M32 18V11\"/><circle class=\"i n m-ant\" cx=\"32\" cy=\"9\" r=\"3.2\"/><circle class=\"i n m-eye\" cx=\"25\" cy=\"31\" r=\"3.5\"/><circle class=\"i n m-eye\" cx=\"39\" cy=\"31\" r=\"3.5\"/><path d=\"M26 41H38\"/></svg><text class=\"nm\" y=\"42\">agente</text><text class=\"st\" y=\"55\">«ai:agent»</text></g><g data-node=\"mcp\" data-icon=\"mcp\" transform=\"translate(440 70)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"m-plug\" d=\"M26 22V11M38 22V11\"/><rect class=\"a\" x=\"16\" y=\"21\" width=\"32\" height=\"21\" rx=\"3\"/><path class=\"m-cable\" d=\"M32 42V48Q32 54 38 54H54\"/><text class=\"tx\" x=\"32\" y=\"35\" style=\"font-size:9px\">MCP</text></svg><text class=\"nm\" y=\"42\">mcp-crm</text><text class=\"st\" y=\"55\">«ai:mcp»</text></g><g data-node=\"claude\" data-icon=\"llm\" transform=\"translate(140 220)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"m-pins\" d=\"M23 16V9M32 16V9M41 16V9M23 48V55M32 48V55M41 48V55M16 23H9M16 32H9M16 41H9M48 23H55M48 32H55M48 41H55\"/><rect class=\"a m-core\" x=\"16\" y=\"16\" width=\"32\" height=\"32\" rx=\"3\"/><text class=\"tx\" x=\"32\" y=\"36\" style=\"font-size:9.5px\">LLM</text></svg><text class=\"nm\" y=\"42\">Claude</text><text class=\"st\" y=\"55\">«ai:llm»</text></g><g data-node=\"indice\" data-icon=\"vector\" transform=\"translate(340 220)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><circle class=\"i n m-v\" cx=\"21\" cy=\"31\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"31\" cy=\"27\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"43\" cy=\"32\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"26\" cy=\"41\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"37\" cy=\"44\" r=\"2.3\"/><circle class=\"i n m-v\" cx=\"45\" cy=\"42\" r=\"2.3\"/></svg><text class=\"nm\" y=\"42\">índice</text><text class=\"st\" y=\"55\">«ai:vector-store»</text></g></svg>", "ia-uml": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-40 0 600 320\" role=\"img\" aria-label=\"Agentes e IA\"><g data-edge=\"c1\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M106 70 L 173 70\"/><path class=\"hdo\" transform=\"translate(174 70) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c2\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M140 194 L 140 145 L 232 145 L 232 97\"/><path class=\"hdo\" transform=\"translate(232 96) rotate(-90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c3\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M306 70 L 373 70\"/><path class=\"hdo\" transform=\"translate(374 70) rotate(0)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c4\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M340 194 L 340 145 L 248 145 L 248 97\"/><path class=\"hdo\" transform=\"translate(248 96) rotate(-90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-label=\"c1\"><text class=\"lt\" x=\"140\" y=\"62\">valida</text></g><g data-label=\"c2\"><text class=\"lt\" x=\"186\" y=\"137\">tokens</text></g><g data-label=\"c3\"><text class=\"lt\" x=\"340\" y=\"62\">tool_use</text></g><g data-label=\"c4\"><text class=\"lt\" x=\"294\" y=\"137\">top-k</text></g><g data-edge-loop=\"agente\"><g data-loop=\"true\"><path class=\"e e-tool\" d=\"M228 48C220 8 178 36 215 61\"/><path class=\"hd\" transform=\"translate(215 61) rotate(36.25383773744479)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g></g><g data-node=\"guard\" data-icon=\"guard\" transform=\"translate(40 70)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"cnm\" y=\"4\">guardrails</text></g><g data-node=\"agente\" data-icon=\"agent\" transform=\"translate(240 70)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">agente</text></g><g data-node=\"mcp\" data-icon=\"mcp\" transform=\"translate(440 70)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">mcp-crm</text></g><g data-node=\"claude\" data-icon=\"llm\" transform=\"translate(140 220)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Claude</text></g><g data-node=\"indice\" data-icon=\"vector\" transform=\"translate(340 220)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">índice</text></g></svg>", "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-30 20 600 340\" role=\"img\" aria-label=\"Código\"><g data-edge=\"c1\" data-type=\"association\"><path class=\"e\" d=\"M200 90 L 308 90\"/></g><g data-edge=\"c2\" data-type=\"realization\"><path class=\"e e-dash\" d=\"M400 217 L 400 137\"/><path class=\"hdt\" transform=\"translate(400 126) rotate(-90)\" d=\"M0 0L-11 -6.2L-11 6.2Z\"/></g><g class=\"ends\"><text class=\"el\" x=\"214\" y=\"83\">1</text><text class=\"el\" x=\"294\" y=\"83\" style=\"text-anchor:end\">0..*</text></g><g data-node=\"Agente\" data-icon=\"uml-class\" transform=\"translate(110 90)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"53\" rx=\"79.2\" ry=\"4\"/><rect class=\"cbox\" x=\"-90\" y=\"-50\" width=\"180\" height=\"100\" rx=\"3\"/><path class=\"cdiv\" d=\"M-90 -22H90\"/><path class=\"cdiv\" d=\"M-90 22H90\"/><text class=\"cnm\" y=\"-32\">Agente</text><text class=\"cmb\" x=\"-80\" y=\"-4\">- modelo: string</text><text class=\"cmb\" x=\"-80\" y=\"12\">- tools: Tool[]</text><text class=\"cmb\" x=\"-80\" y=\"40\">+ responder(m): Respuesta</text></g><g data-node=\"Tool\" data-icon=\"uml-interface\" transform=\"translate(400 90)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-36\" width=\"184\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-92 8H92\"/><text class=\"ckw\" y=\"-18\">«interface»</text><text class=\"cnm\" y=\"-2\">Tool</text><text class=\"cmb\" x=\"-82\" y=\"26\">+ invocar(args): Resultado</text></g><g data-node=\"Cobro\" data-icon=\"uml-class\" transform=\"translate(400 250)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"36\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-33\" width=\"184\" height=\"66\" rx=\"3\"/><path class=\"cdiv\" d=\"M-92 -5H92\"/><path class=\"cdiv\" d=\"M-92 5H92\"/><text class=\"cnm\" y=\"-15\">Cobrar</text><text class=\"cmb\" x=\"-82\" y=\"23\">+ invocar(args): Resultado</text></g></svg>", "code-uml": "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-30 20 600 340\" role=\"img\" aria-label=\"Código\"><g data-edge=\"c1\" data-type=\"association\"><path class=\"e\" d=\"M200 90 L 308 90\"/></g><g data-edge=\"c2\" data-type=\"realization\"><path class=\"e e-dash\" d=\"M400 217 L 400 137\"/><path class=\"hdt\" transform=\"translate(400 126) rotate(-90)\" d=\"M0 0L-11 -6.2L-11 6.2Z\"/></g><g class=\"ends\"><text class=\"el\" x=\"214\" y=\"83\">1</text><text class=\"el\" x=\"294\" y=\"83\" style=\"text-anchor:end\">0..*</text></g><g data-node=\"Agente\" data-icon=\"uml-class\" transform=\"translate(110 90)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"53\" rx=\"79.2\" ry=\"4\"/><rect class=\"cbox\" x=\"-90\" y=\"-50\" width=\"180\" height=\"100\" rx=\"3\"/><path class=\"cdiv\" d=\"M-90 -22H90\"/><path class=\"cdiv\" d=\"M-90 22H90\"/><text class=\"cnm\" y=\"-32\">Agente</text><text class=\"cmb\" x=\"-80\" y=\"-4\">- modelo: string</text><text class=\"cmb\" x=\"-80\" y=\"12\">- tools: Tool[]</text><text class=\"cmb\" x=\"-80\" y=\"40\">+ responder(m): Respuesta</text></g><g data-node=\"Tool\" data-icon=\"uml-interface\" transform=\"translate(400 90)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-36\" width=\"184\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-92 8H92\"/><text class=\"ckw\" y=\"-18\">«interface»</text><text class=\"cnm\" y=\"-2\">Tool</text><text class=\"cmb\" x=\"-82\" y=\"26\">+ invocar(args): Resultado</text></g><g data-node=\"Cobro\" data-icon=\"uml-class\" transform=\"translate(400 250)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"36\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-33\" width=\"184\" height=\"66\" rx=\"3\"/><path class=\"cdiv\" d=\"M-92 -5H92\"/><path class=\"cdiv\" d=\"M-92 5H92\"/><text class=\"cnm\" y=\"-15\">Cobrar</text><text class=\"cmb\" x=\"-82\" y=\"23\">+ invocar(args): Resultado</text></g></svg>"};
const CATALOG = [{"st":"class","name":"Clase","ext":"Class","kind":"uml","origin":"uml","ai":false,"desc":"Nombre, atributos y operaciones, con visibilidad + - # ~.","shape":"classifier","icon":"<rect class=\"a\" x=\"10\" y=\"11\" width=\"44\" height=\"42\" rx=\"3\"/><path d=\"M10 23H54M10 38H54\"/><path d=\"M23 17H41M17 30.5H37M17 45.5H33\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Clase\"><g data-node=\"n\" data-icon=\"uml-class\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"10\" y=\"11\" width=\"44\" height=\"42\" rx=\"3\"/><path d=\"M10 23H54M10 38H54\"/><path d=\"M23 17H41M17 30.5H37M17 45.5H33\"/></svg><text class=\"nm\" y=\"42\">Clase</text><text class=\"st\" y=\"55\">«class»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -88 204 176\" role=\"img\" aria-label=\"Clase\"><g data-node=\"n\" data-icon=\"uml-class\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"53\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-50\" width=\"128\" height=\"100\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 -22H64\"/><path class=\"cdiv\" d=\"M-64 22H64\"/><text class=\"cnm\" y=\"-32\">Clase</text><text class=\"cmb\" x=\"-54\" y=\"-4\">+ id: string</text><text class=\"cmb\" x=\"-54\" y=\"12\">+ nombre: string</text><text class=\"cmb\" x=\"-54\" y=\"40\">+ guardar(): void</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -88 204 176\" role=\"img\" aria-label=\"Clase\"><g data-node=\"n\" data-icon=\"uml-class\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"53\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-50\" width=\"128\" height=\"100\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 -22H64\"/><path class=\"cdiv\" d=\"M-64 22H64\"/><text class=\"cnm\" y=\"-32\">Clase</text><text class=\"cmb\" x=\"-54\" y=\"-4\">+ id: string</text><text class=\"cmb\" x=\"-54\" y=\"12\">+ nombre: string</text><text class=\"cmb\" x=\"-54\" y=\"40\">+ guardar(): void</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -88 204 176\" role=\"img\" aria-label=\"Clase\"><g data-node=\"n\" data-icon=\"uml-class\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"53\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-50\" width=\"128\" height=\"100\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 -22H64\"/><path class=\"cdiv\" d=\"M-64 22H64\"/><text class=\"cnm\" y=\"-32\">Clase</text><text class=\"cmb\" x=\"-54\" y=\"-4\">+ id: string</text><text class=\"cmb\" x=\"-54\" y=\"12\">+ nombre: string</text><text class=\"cmb\" x=\"-54\" y=\"40\">+ guardar(): void</text></g></svg>"}},{"st":"interface","name":"Interfaz","ext":"Interface","kind":"uml","origin":"uml","ai":false,"desc":"Operaciones que otra clase se compromete a ofrecer.","shape":"classifier","icon":"<path d=\"M32 22V31\"/><circle class=\"a\" cx=\"32\" cy=\"15\" r=\"7\"/><rect class=\"w\" x=\"11\" y=\"31\" width=\"42\" height=\"22\" rx=\"3\"/><path d=\"M11 40H53M18 46.5H38\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-73.55 -62 147.1 156.5\" role=\"img\" aria-label=\"Interfaz\"><g data-node=\"n\" data-icon=\"uml-interface\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path d=\"M32 22V31\"/><circle class=\"a\" cx=\"32\" cy=\"15\" r=\"7\"/><rect class=\"w\" x=\"11\" y=\"31\" width=\"42\" height=\"22\" rx=\"3\"/><path d=\"M11 40H53M18 46.5H38\"/></svg><text class=\"nm\" y=\"42\">Interfaz</text><text class=\"st\" y=\"55\">«interface»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -74 204 148\" role=\"img\" aria-label=\"Interfaz\"><g data-node=\"n\" data-icon=\"uml-interface\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-36\" width=\"128\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 8H64\"/><text class=\"ckw\" y=\"-18\">«interface»</text><text class=\"cnm\" y=\"-2\">Interfaz</text><text class=\"cmb\" x=\"-54\" y=\"26\">+ guardar(): void</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -74 204 148\" role=\"img\" aria-label=\"Interfaz\"><g data-node=\"n\" data-icon=\"uml-interface\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-36\" width=\"128\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 8H64\"/><text class=\"ckw\" y=\"-18\">«interface»</text><text class=\"cnm\" y=\"-2\">Interfaz</text><text class=\"cmb\" x=\"-54\" y=\"26\">+ guardar(): void</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-102 -74 204 148\" role=\"img\" aria-label=\"Interfaz\"><g data-node=\"n\" data-icon=\"uml-interface\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"56.32\" ry=\"4\"/><rect class=\"cbox\" x=\"-64\" y=\"-36\" width=\"128\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-64 8H64\"/><text class=\"ckw\" y=\"-18\">«interface»</text><text class=\"cnm\" y=\"-2\">Interfaz</text><text class=\"cmb\" x=\"-54\" y=\"26\">+ guardar(): void</text></g></svg>"}},{"st":"enumeration","name":"Enumeración","ext":"Enumeration","kind":"uml","origin":"uml","ai":false,"desc":"Un conjunto fijo de valores.","shape":"classifier","icon":"<rect class=\"a\" x=\"12\" y=\"9\" width=\"40\" height=\"46\" rx=\"3\"/><path d=\"M12 21H52M22 15H42M25 30.5H43M25 38.5H39M25 46.5H41\"/><circle class=\"i n\" cx=\"19\" cy=\"30.5\" r=\"2\"/><circle class=\"i n\" cx=\"19\" cy=\"38.5\" r=\"2\"/><circle class=\"i n\" cx=\"19\" cy=\"46.5\" r=\"2\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-79.65 -62 159.3 156.5\" role=\"img\" aria-label=\"Enumeración\"><g data-node=\"n\" data-icon=\"uml-enumeration\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"12\" y=\"9\" width=\"40\" height=\"46\" rx=\"3\"/><path d=\"M12 21H52M22 15H42M25 30.5H43M25 38.5H39M25 46.5H41\"/><circle class=\"i n\" cx=\"19\" cy=\"30.5\" r=\"2\"/><circle class=\"i n\" cx=\"19\" cy=\"38.5\" r=\"2\"/><circle class=\"i n\" cx=\"19\" cy=\"46.5\" r=\"2\"/></svg><text class=\"nm\" y=\"42\">Enumeración</text><text class=\"st\" y=\"55\">«enumeration»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -82 196 164\" role=\"img\" aria-label=\"Enumeración\"><g data-node=\"n\" data-icon=\"uml-enumeration\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-44\" width=\"120\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-60 0H60\"/><text class=\"ckw\" y=\"-26\">«enumeration»</text><text class=\"cnm\" y=\"-10\">Enumeración</text><text class=\"cmb\" x=\"-50\" y=\"18\">ACTIVO</text><text class=\"cmb\" x=\"-50\" y=\"34\">PAUSADO</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -82 196 164\" role=\"img\" aria-label=\"Enumeración\"><g data-node=\"n\" data-icon=\"uml-enumeration\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-44\" width=\"120\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-60 0H60\"/><text class=\"ckw\" y=\"-26\">«enumeration»</text><text class=\"cnm\" y=\"-10\">Enumeración</text><text class=\"cmb\" x=\"-50\" y=\"18\">ACTIVO</text><text class=\"cmb\" x=\"-50\" y=\"34\">PAUSADO</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -82 196 164\" role=\"img\" aria-label=\"Enumeración\"><g data-node=\"n\" data-icon=\"uml-enumeration\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-44\" width=\"120\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-60 0H60\"/><text class=\"ckw\" y=\"-26\">«enumeration»</text><text class=\"cnm\" y=\"-10\">Enumeración</text><text class=\"cmb\" x=\"-50\" y=\"18\">ACTIVO</text><text class=\"cmb\" x=\"-50\" y=\"34\">PAUSADO</text></g></svg>"}},{"st":"datatype","name":"Tipo de dato","ext":"DataType","kind":"uml","origin":"uml","ai":false,"desc":"Valor sin identidad propia, como Money o Fecha.","shape":"classifier","icon":"<rect class=\"a\" x=\"11\" y=\"14\" width=\"42\" height=\"36\" rx=\"3\"/><path d=\"M11 26H53M23 20H41\"/><text class=\"tx\" x=\"32\" y=\"42\">0.00</text>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-83.2 -62 166.4 156.5\" role=\"img\" aria-label=\"Tipo de dato\"><g data-node=\"n\" data-icon=\"uml-datatype\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"11\" y=\"14\" width=\"42\" height=\"36\" rx=\"3\"/><path d=\"M11 26H53M23 20H41\"/><text class=\"tx\" x=\"32\" y=\"42\">0.00</text></svg><text class=\"nm\" y=\"42\">Tipo de dato</text><text class=\"st\" y=\"55\">«dataType»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -82 200 164\" role=\"img\" aria-label=\"Tipo de dato\"><g data-node=\"n\" data-icon=\"uml-datatype\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-44\" width=\"124\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 0H62\"/><text class=\"ckw\" y=\"-26\">«dataType»</text><text class=\"cnm\" y=\"-10\">Tipo de dato</text><text class=\"cmb\" x=\"-52\" y=\"18\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"34\">+ nombre: string</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -82 200 164\" role=\"img\" aria-label=\"Tipo de dato\"><g data-node=\"n\" data-icon=\"uml-datatype\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-44\" width=\"124\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 0H62\"/><text class=\"ckw\" y=\"-26\">«dataType»</text><text class=\"cnm\" y=\"-10\">Tipo de dato</text><text class=\"cmb\" x=\"-52\" y=\"18\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"34\">+ nombre: string</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -82 200 164\" role=\"img\" aria-label=\"Tipo de dato\"><g data-node=\"n\" data-icon=\"uml-datatype\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"47\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-44\" width=\"124\" height=\"88\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 0H62\"/><text class=\"ckw\" y=\"-26\">«dataType»</text><text class=\"cnm\" y=\"-10\">Tipo de dato</text><text class=\"cmb\" x=\"-52\" y=\"18\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"34\">+ nombre: string</text></g></svg>"}},{"st":"object","name":"Objeto","ext":"InstanceSpecification","kind":"uml","origin":"uml","ai":false,"desc":"Una instancia concreta con sus valores.","shape":"classifier","icon":"<rect class=\"w\" x=\"10\" y=\"15\" width=\"44\" height=\"34\" rx=\"3\"/><path d=\"M10 30H54M21 20.5H43M17 40.5H39\"/><path d=\"M21 24.5H43\" style=\"stroke-width:1.6\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Objeto\"><g data-node=\"n\" data-icon=\"uml-object\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"w\" x=\"10\" y=\"15\" width=\"44\" height=\"34\" rx=\"3\"/><path d=\"M10 30H54M21 20.5H43M17 40.5H39\"/><path d=\"M21 24.5H43\" style=\"stroke-width:1.6\"/></svg><text class=\"nm\" y=\"42\">Objeto</text><text class=\"st\" y=\"55\">«object»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -74 200 148\" role=\"img\" aria-label=\"Objeto\"><g data-node=\"n\" data-icon=\"uml-object\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-36\" width=\"124\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 -8H62\"/><text class=\"cnm und\" y=\"-18\">Objeto</text><text class=\"cmb\" x=\"-52\" y=\"10\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"26\">+ nombre: string</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -74 200 148\" role=\"img\" aria-label=\"Objeto\"><g data-node=\"n\" data-icon=\"uml-object\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-36\" width=\"124\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 -8H62\"/><text class=\"cnm und\" y=\"-18\">Objeto</text><text class=\"cmb\" x=\"-52\" y=\"10\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"26\">+ nombre: string</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -74 200 148\" role=\"img\" aria-label=\"Objeto\"><g data-node=\"n\" data-icon=\"uml-object\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"39\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-36\" width=\"124\" height=\"72\" rx=\"3\"/><path class=\"cdiv\" d=\"M-62 -8H62\"/><text class=\"cnm und\" y=\"-18\">Objeto</text><text class=\"cmb\" x=\"-52\" y=\"10\">+ id: string</text><text class=\"cmb\" x=\"-52\" y=\"26\">+ nombre: string</text></g></svg>"}},{"st":"boundary","name":"Boundary","ext":"Class","kind":"uml","origin":"uml","ai":false,"desc":"Lo que toca al actor: pantallas, APIs, formularios.","shape":"icon","icon":"<path d=\"M9 18V46M9 32H20\"/><circle class=\"a\" cx=\"37\" cy=\"32\" r=\"17\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-70.5 -62 141 156.5\" role=\"img\" aria-label=\"Boundary\"><g data-node=\"n\" data-icon=\"uml-boundary\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path d=\"M9 18V46M9 32H20\"/><circle class=\"a\" cx=\"37\" cy=\"32\" r=\"17\"/></svg><text class=\"nm\" y=\"42\">Boundary</text><text class=\"st\" y=\"55\">«boundary»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Boundary\"><g data-node=\"n\" data-icon=\"uml-boundary\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path d=\"M9 18V46M9 32H20\"/><circle class=\"a\" cx=\"37\" cy=\"32\" r=\"17\"/></svg><text class=\"ckw\" y=\"-4\">«boundary»</text><text class=\"cnm\" y=\"12\">Boundary</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Boundary\"><g data-node=\"n\" data-icon=\"uml-boundary\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«boundary»</text><text class=\"cnm\" y=\"12\">Boundary</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Boundary\"><g data-node=\"n\" data-icon=\"uml-boundary\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Boundary</text></g></svg>"}},{"st":"control","name":"Control","ext":"Class","kind":"uml","origin":"uml","ai":false,"desc":"La lógica que coordina un caso de uso.","shape":"icon","icon":"<circle class=\"a\" cx=\"32\" cy=\"34\" r=\"18\"/><path d=\"M38 11L31 16L38 21\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-67.45 -62 134.9 156.5\" role=\"img\" aria-label=\"Control\"><g data-node=\"n\" data-icon=\"uml-control\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"34\" r=\"18\"/><path d=\"M38 11L31 16L38 21\"/></svg><text class=\"nm\" y=\"42\">Control</text><text class=\"st\" y=\"55\">«control»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Control\"><g data-node=\"n\" data-icon=\"uml-control\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"34\" r=\"18\"/><path d=\"M38 11L31 16L38 21\"/></svg><text class=\"ckw\" y=\"-4\">«control»</text><text class=\"cnm\" y=\"12\">Control</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Control\"><g data-node=\"n\" data-icon=\"uml-control\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«control»</text><text class=\"cnm\" y=\"12\">Control</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Control\"><g data-node=\"n\" data-icon=\"uml-control\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Control</text></g></svg>"}},{"st":"entity","name":"Entity","ext":"Class","kind":"uml","origin":"uml","ai":false,"desc":"Los datos que el sistema guarda.","shape":"icon","icon":"<circle class=\"a\" cx=\"32\" cy=\"27\" r=\"17\"/><path d=\"M13 51H51\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Entity\"><g data-node=\"n\" data-icon=\"uml-entity\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"27\" r=\"17\"/><path d=\"M13 51H51\"/></svg><text class=\"nm\" y=\"42\">Entity</text><text class=\"st\" y=\"55\">«entity»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Entity\"><g data-node=\"n\" data-icon=\"uml-entity\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"27\" r=\"17\"/><path d=\"M13 51H51\"/></svg><text class=\"ckw\" y=\"-4\">«entity»</text><text class=\"cnm\" y=\"12\">Entity</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Entity\"><g data-node=\"n\" data-icon=\"uml-entity\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«entity»</text><text class=\"cnm\" y=\"12\">Entity</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Entity\"><g data-node=\"n\" data-icon=\"uml-entity\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Entity</text></g></svg>"}},{"st":"usecase","name":"Caso de uso","ext":"UseCase","kind":"uml","origin":"uml","ai":false,"desc":"Lo que un actor quiere lograr con el sistema.","shape":"usecase","icon":"<ellipse class=\"a\" cx=\"32\" cy=\"32\" rx=\"26\" ry=\"16\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-79.6 -62 159.2 156.5\" role=\"img\" aria-label=\"Caso de uso\"><g data-node=\"n\" data-icon=\"uml-usecase\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><ellipse class=\"a\" cx=\"32\" cy=\"32\" rx=\"26\" ry=\"16\"/></svg><text class=\"nm\" y=\"42\">Caso de uso</text><text class=\"st\" y=\"55\">«usecase»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -70 216 140\" role=\"img\" aria-label=\"Caso de uso\"><g data-node=\"n\" data-icon=\"uml-usecase\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"35\" rx=\"61.6\" ry=\"4\"/><ellipse class=\"cbox\" cx=\"0\" cy=\"0\" rx=\"70\" ry=\"32\"/><text class=\"ckw\" y=\"-4\">«usecase»</text><text class=\"cnm\" y=\"12\">Caso de uso</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -70 216 140\" role=\"img\" aria-label=\"Caso de uso\"><g data-node=\"n\" data-icon=\"uml-usecase\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"35\" rx=\"61.6\" ry=\"4\"/><ellipse class=\"cbox\" cx=\"0\" cy=\"0\" rx=\"70\" ry=\"32\"/><text class=\"ckw\" y=\"-4\">«usecase»</text><text class=\"cnm\" y=\"12\">Caso de uso</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -64 216 128\" role=\"img\" aria-label=\"Caso de uso\"><g data-node=\"n\" data-icon=\"uml-usecase\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><ellipse class=\"cbox\" cx=\"0\" cy=\"0\" rx=\"70\" ry=\"26\"/><text class=\"cnm\" y=\"4\">Caso de uso</text></g></svg>"}},{"st":"action","name":"Acción","ext":"Action","kind":"uml","origin":"uml","ai":false,"desc":"Un paso de una actividad, con un verbo.","shape":"classifier","icon":"<rect class=\"a\" x=\"8\" y=\"18\" width=\"48\" height=\"28\" rx=\"12\"/><path d=\"M20 32H40M35 27l5 5-5 5\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Acción\"><g data-node=\"n\" data-icon=\"uml-action\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"18\" width=\"48\" height=\"28\" rx=\"12\"/><path d=\"M20 32H40M35 27l5 5-5 5\"/></svg><text class=\"nm\" y=\"42\">Acción</text><text class=\"st\" y=\"55\">«action»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -58 196 116\" role=\"img\" aria-label=\"Acción\"><g data-node=\"n\" data-icon=\"uml-action\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"23\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-20\" width=\"120\" height=\"40\" rx=\"12\"/><text class=\"cnm\" y=\"4\">Acción</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -58 196 116\" role=\"img\" aria-label=\"Acción\"><g data-node=\"n\" data-icon=\"uml-action\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"23\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-20\" width=\"120\" height=\"40\" rx=\"12\"/><text class=\"cnm\" y=\"4\">Acción</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -58 196 116\" role=\"img\" aria-label=\"Acción\"><g data-node=\"n\" data-icon=\"uml-action\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"23\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-20\" width=\"120\" height=\"40\" rx=\"12\"/><text class=\"cnm\" y=\"4\">Acción</text></g></svg>"}},{"st":"objectnode","name":"Nodo de objeto","ext":"ObjectNode","kind":"uml","origin":"uml","ai":false,"desc":"Un objeto que pasa entre acciones, con su estado entre corchetes.","shape":"classifier","icon":"<rect class=\"w\" x=\"10\" y=\"18\" width=\"44\" height=\"28\" rx=\"2\"/><path d=\"M19 29H45M23 37H41\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-90.4 -62 180.8 156.5\" role=\"img\" aria-label=\"Nodo de objeto\"><g data-node=\"n\" data-icon=\"uml-objectnode\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"w\" x=\"10\" y=\"18\" width=\"44\" height=\"28\" rx=\"2\"/><path d=\"M19 29H45M23 37H41\"/></svg><text class=\"nm\" y=\"42\">Nodo de objeto</text><text class=\"st\" y=\"55\">«objectnode»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -52 200 104\" role=\"img\" aria-label=\"Nodo de objeto\"><g data-node=\"n\" data-icon=\"uml-objectnode\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"17\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-14\" width=\"124\" height=\"28\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Nodo de objeto</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -52 200 104\" role=\"img\" aria-label=\"Nodo de objeto\"><g data-node=\"n\" data-icon=\"uml-objectnode\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"17\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-14\" width=\"124\" height=\"28\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Nodo de objeto</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-100 -52 200 104\" role=\"img\" aria-label=\"Nodo de objeto\"><g data-node=\"n\" data-icon=\"uml-objectnode\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"17\" rx=\"54.56\" ry=\"4\"/><rect class=\"cbox\" x=\"-62\" y=\"-14\" width=\"124\" height=\"28\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Nodo de objeto</text></g></svg>"}},{"st":"state","name":"Estado","ext":"State","kind":"uml","origin":"uml","ai":false,"desc":"Una situación del objeto, con sus actividades entry, do y exit.","shape":"classifier","icon":"<rect class=\"a\" x=\"9\" y=\"13\" width=\"46\" height=\"38\" rx=\"10\"/><path d=\"M9 26H55M22 19.5H42M17 34.5H38M17 42.5H33\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Estado\"><g data-node=\"n\" data-icon=\"uml-state\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"9\" y=\"13\" width=\"46\" height=\"38\" rx=\"10\"/><path d=\"M9 26H55M22 19.5H42M17 34.5H38M17 42.5H33\"/></svg><text class=\"nm\" y=\"42\">Estado</text><text class=\"st\" y=\"55\">«state»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -57 196 114\" role=\"img\" aria-label=\"Estado\"><g data-node=\"n\" data-icon=\"uml-state\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"22\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-19\" width=\"120\" height=\"38\" rx=\"10\"/><path class=\"cdiv\" d=\"M-60 9H60\"/><text class=\"cnm\" y=\"-1\">Estado</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -57 196 114\" role=\"img\" aria-label=\"Estado\"><g data-node=\"n\" data-icon=\"uml-state\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"22\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-19\" width=\"120\" height=\"38\" rx=\"10\"/><path class=\"cdiv\" d=\"M-60 9H60\"/><text class=\"cnm\" y=\"-1\">Estado</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-98 -57 196 114\" role=\"img\" aria-label=\"Estado\"><g data-node=\"n\" data-icon=\"uml-state\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"22\" rx=\"52.8\" ry=\"4\"/><rect class=\"cbox\" x=\"-60\" y=\"-19\" width=\"120\" height=\"38\" rx=\"10\"/><path class=\"cdiv\" d=\"M-60 9H60\"/><text class=\"cnm\" y=\"-1\">Estado</text></g></svg>"}},{"st":"initial","name":"Inicio","ext":"InitialNode","kind":"uml","origin":"uml","ai":false,"desc":"Donde empieza la actividad o la máquina de estados.","shape":"pseudo","icon":"<circle class=\"c\" cx=\"32\" cy=\"32\" r=\"13\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-48 -48 96 96\" role=\"img\" aria-label=\"Inicio\"><g data-node=\"n\" data-icon=\"uml-initial\" transform=\"translate(0 0)\"><circle class=\"pfill\" r=\"10\"/></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-48 -48 96 96\" role=\"img\" aria-label=\"Inicio\"><g data-node=\"n\" data-icon=\"uml-initial\" transform=\"translate(0 0)\"><circle class=\"pfill\" r=\"10\"/></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-48 -48 96 96\" role=\"img\" aria-label=\"Inicio\"><g data-node=\"n\" data-icon=\"uml-initial\" transform=\"translate(0 0)\"><circle class=\"pfill\" r=\"10\"/></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-48 -48 96 96\" role=\"img\" aria-label=\"Inicio\"><g data-node=\"n\" data-icon=\"uml-initial\" transform=\"translate(0 0)\"><circle class=\"pfill\" r=\"10\"/></g></svg>"}},{"st":"final","name":"Fin","ext":"ActivityFinalNode","kind":"uml","origin":"uml","ai":false,"desc":"Donde termina todo.","shape":"pseudo","icon":"<circle class=\"w\" cx=\"32\" cy=\"32\" r=\"17\"/><circle class=\"c\" cx=\"32\" cy=\"32\" r=\"10\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin\"><g data-node=\"n\" data-icon=\"uml-final\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><circle class=\"pfill\" r=\"7\"/></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin\"><g data-node=\"n\" data-icon=\"uml-final\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><circle class=\"pfill\" r=\"7\"/></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin\"><g data-node=\"n\" data-icon=\"uml-final\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><circle class=\"pfill\" r=\"7\"/></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin\"><g data-node=\"n\" data-icon=\"uml-final\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><circle class=\"pfill\" r=\"7\"/></g></svg>"}},{"st":"flowfinal","name":"Fin de flujo","ext":"FlowFinalNode","kind":"uml","origin":"uml","ai":false,"desc":"Termina solo ese camino; los demás siguen.","shape":"pseudo","icon":"<circle class=\"w\" cx=\"32\" cy=\"32\" r=\"17\"/><path d=\"M20 20L44 44M44 20L20 44\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin de flujo\"><g data-node=\"n\" data-icon=\"uml-flowfinal\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><path class=\"cdiv\" d=\"M-8.399999999999999 -8.399999999999999L8.399999999999999 8.399999999999999M8.399999999999999 -8.399999999999999L-8.399999999999999 8.399999999999999\"/></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin de flujo\"><g data-node=\"n\" data-icon=\"uml-flowfinal\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><path class=\"cdiv\" d=\"M-8.399999999999999 -8.399999999999999L8.399999999999999 8.399999999999999M8.399999999999999 -8.399999999999999L-8.399999999999999 8.399999999999999\"/></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin de flujo\"><g data-node=\"n\" data-icon=\"uml-flowfinal\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><path class=\"cdiv\" d=\"M-8.399999999999999 -8.399999999999999L8.399999999999999 8.399999999999999M8.399999999999999 -8.399999999999999L-8.399999999999999 8.399999999999999\"/></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-50 -50 100 100\" role=\"img\" aria-label=\"Fin de flujo\"><g data-node=\"n\" data-icon=\"uml-flowfinal\" transform=\"translate(0 0)\"><circle class=\"cbox\" r=\"12\"/><path class=\"cdiv\" d=\"M-8.399999999999999 -8.399999999999999L8.399999999999999 8.399999999999999M8.399999999999999 -8.399999999999999L-8.399999999999999 8.399999999999999\"/></g></svg>"}},{"st":"decision","name":"Decisión","ext":"DecisionNode","kind":"uml","origin":"uml","ai":false,"desc":"Elige un camino según su guarda; también une caminos.","shape":"pseudo","icon":"<path class=\"a\" d=\"M32 12L52 32L32 52L12 32Z\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-56 -56 112 112\" role=\"img\" aria-label=\"Decisión\"><g data-node=\"n\" data-icon=\"uml-decision\" transform=\"translate(0 0)\"><path class=\"pdia\" d=\"M0 -18L18 0L0 18L-18 0Z\"/></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-56 -56 112 112\" role=\"img\" aria-label=\"Decisión\"><g data-node=\"n\" data-icon=\"uml-decision\" transform=\"translate(0 0)\"><path class=\"pdia\" d=\"M0 -18L18 0L0 18L-18 0Z\"/></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-56 -56 112 112\" role=\"img\" aria-label=\"Decisión\"><g data-node=\"n\" data-icon=\"uml-decision\" transform=\"translate(0 0)\"><path class=\"pdia\" d=\"M0 -18L18 0L0 18L-18 0Z\"/></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-56 -56 112 112\" role=\"img\" aria-label=\"Decisión\"><g data-node=\"n\" data-icon=\"uml-decision\" transform=\"translate(0 0)\"><path class=\"pdia\" d=\"M0 -18L18 0L0 18L-18 0Z\"/></g></svg>"}},{"st":"fork","name":"Fork o join","ext":"ForkNode","kind":"uml","origin":"uml","ai":false,"desc":"Abre o junta caminos que corren en paralelo.","shape":"pseudo","icon":"<path d=\"M32 8V26M18 34V56M32 34V56M46 34V56\"/><rect class=\"c\" x=\"9\" y=\"26\" width=\"46\" height=\"8\" rx=\"2\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-86 -42 172 84\" role=\"img\" aria-label=\"Fork o join\"><g data-node=\"n\" data-icon=\"uml-fork\" transform=\"translate(0 0)\"><rect class=\"pfill\" x=\"-48\" y=\"-4\" width=\"96\" height=\"8\" rx=\"1.5\"/></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-86 -42 172 84\" role=\"img\" aria-label=\"Fork o join\"><g data-node=\"n\" data-icon=\"uml-fork\" transform=\"translate(0 0)\"><rect class=\"pfill\" x=\"-48\" y=\"-4\" width=\"96\" height=\"8\" rx=\"1.5\"/></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-86 -42 172 84\" role=\"img\" aria-label=\"Fork o join\"><g data-node=\"n\" data-icon=\"uml-fork\" transform=\"translate(0 0)\"><rect class=\"pfill\" x=\"-48\" y=\"-4\" width=\"96\" height=\"8\" rx=\"1.5\"/></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-86 -42 172 84\" role=\"img\" aria-label=\"Fork o join\"><g data-node=\"n\" data-icon=\"uml-fork\" transform=\"translate(0 0)\"><rect class=\"pfill\" x=\"-48\" y=\"-4\" width=\"96\" height=\"8\" rx=\"1.5\"/></g></svg>"}},{"st":"history","name":"Historial","ext":"Pseudostate","kind":"uml","origin":"uml","ai":false,"desc":"Vuelve al último estado interno en que se estaba.","shape":"pseudo","icon":"<circle class=\"a\" cx=\"32\" cy=\"32\" r=\"18\"/><path d=\"M25 23V41M39 23V41M25 32H39\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-51 -51 102 102\" role=\"img\" aria-label=\"Historial\"><g data-node=\"n\" data-icon=\"uml-history\" transform=\"translate(0 0)\"><circle class=\"pdia\" r=\"13\"/><text class=\"cnm\" y=\"4.5\">H</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-51 -51 102 102\" role=\"img\" aria-label=\"Historial\"><g data-node=\"n\" data-icon=\"uml-history\" transform=\"translate(0 0)\"><circle class=\"pdia\" r=\"13\"/><text class=\"cnm\" y=\"4.5\">H</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-51 -51 102 102\" role=\"img\" aria-label=\"Historial\"><g data-node=\"n\" data-icon=\"uml-history\" transform=\"translate(0 0)\"><circle class=\"pdia\" r=\"13\"/><text class=\"cnm\" y=\"4.5\">H</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-51 -51 102 102\" role=\"img\" aria-label=\"Historial\"><g data-node=\"n\" data-icon=\"uml-history\" transform=\"translate(0 0)\"><circle class=\"pdia\" r=\"13\"/><text class=\"cnm\" y=\"4.5\">H</text></g></svg>"}},{"st":"note","name":"Nota","ext":"Comment","kind":"uml","origin":"uml","ai":false,"desc":"Un comentario libre, unido con línea punteada a lo que explica.","shape":"note","icon":"<path class=\"a\" d=\"M16 9H42L52 19V53a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z\"/><path class=\"w\" d=\"M42 9V17a2 2 0 0 0 2 2H52\"/><path d=\"M21 30H45M21 38H45M21 46H36\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-94 -54 188 108\" role=\"img\" aria-label=\"Nota\"><g data-node=\"n\" data-icon=\"uml-note\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"19\" rx=\"49.28\" ry=\"4\"/><path class=\"cnote\" d=\"M-54 -16H46L56 -6V14a2 2 0 0 1-2 2H-54a2 2 0 0 1-2-2V-14a2 2 0 0 1 2-2Z\"/><path class=\"cnote-f\" d=\"M46 -16V-8a2 2 0 0 0 2 2H56\"/><text class=\"cmb\" x=\"-46\" y=\"4\">Nota</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-94 -54 188 108\" role=\"img\" aria-label=\"Nota\"><g data-node=\"n\" data-icon=\"uml-note\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"19\" rx=\"49.28\" ry=\"4\"/><path class=\"cnote\" d=\"M-54 -16H46L56 -6V14a2 2 0 0 1-2 2H-54a2 2 0 0 1-2-2V-14a2 2 0 0 1 2-2Z\"/><path class=\"cnote-f\" d=\"M46 -16V-8a2 2 0 0 0 2 2H56\"/><text class=\"cmb\" x=\"-46\" y=\"4\">Nota</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-94 -54 188 108\" role=\"img\" aria-label=\"Nota\"><g data-node=\"n\" data-icon=\"uml-note\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"19\" rx=\"49.28\" ry=\"4\"/><path class=\"cnote\" d=\"M-54 -16H46L56 -6V14a2 2 0 0 1-2 2H-54a2 2 0 0 1-2-2V-14a2 2 0 0 1 2-2Z\"/><path class=\"cnote-f\" d=\"M46 -16V-8a2 2 0 0 0 2 2H56\"/><text class=\"cmb\" x=\"-46\" y=\"4\">Nota</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-94 -54 188 108\" role=\"img\" aria-label=\"Nota\"><g data-node=\"n\" data-icon=\"uml-note\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"19\" rx=\"49.28\" ry=\"4\"/><path class=\"cnote\" d=\"M-54 -16H46L56 -6V14a2 2 0 0 1-2 2H-54a2 2 0 0 1-2-2V-14a2 2 0 0 1 2-2Z\"/><path class=\"cnote-f\" d=\"M46 -16V-8a2 2 0 0 0 2 2H56\"/><text class=\"cmb\" x=\"-46\" y=\"4\">Nota</text></g></svg>"}},{"st":"actor","name":"Actor","ext":"Actor","kind":"people","origin":"uml","ai":false,"desc":"Persona o sistema que inicia una interacción.","shape":"icon","icon":"<g class=\"m-bob\"><circle class=\"a\" cx=\"32\" cy=\"14\" r=\"7\"/><path d=\"M32 21V40M18 28H46M32 40L21 56M32 40L43 56\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Actor\"><g data-node=\"n\" data-icon=\"actor\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><g class=\"m-bob\"><circle class=\"a\" cx=\"32\" cy=\"14\" r=\"7\"/><path d=\"M32 21V40M18 28H46M32 40L21 56M32 40L43 56\"/></g></svg><text class=\"nm\" y=\"42\">Actor</text><text class=\"st\" y=\"55\">«actor»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Actor\"><g data-node=\"n\" data-icon=\"actor\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Actor</text><text class=\"st\" y=\"55\">«actor»</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Actor\"><g data-node=\"n\" data-icon=\"actor\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Actor</text><text class=\"st\" y=\"55\">«actor»</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 144\" role=\"img\" aria-label=\"Actor\"><g data-node=\"n\" data-icon=\"actor\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Actor</text></g></svg>"}},{"st":"actor:users","name":"Usuarios","ext":"Actor","kind":"people","origin":"euml","ai":false,"desc":"Un grupo de usuarios de una app, con su rol.","shape":"icon","icon":"<rect class=\"a\" x=\"8\" y=\"10\" width=\"48\" height=\"32\" rx=\"3\"/><path class=\"m-l1\" d=\"M16 19H40\"/><path class=\"m-l2\" d=\"M16 25H48\"/><path class=\"m-l3\" d=\"M16 31H36\"/><path d=\"M32 42V50M22 52H42\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-79.65 -62 159.3 156.5\" role=\"img\" aria-label=\"Usuarios\"><g data-node=\"n\" data-icon=\"user\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"10\" width=\"48\" height=\"32\" rx=\"3\"/><path class=\"m-l1\" d=\"M16 19H40\"/><path class=\"m-l2\" d=\"M16 25H48\"/><path class=\"m-l3\" d=\"M16 31H36\"/><path d=\"M32 42V50M22 52H42\"/></svg><text class=\"nm\" y=\"42\">Usuarios</text><text class=\"st\" y=\"55\">«actor:users»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-79.65 -62 159.3 156.5\" role=\"img\" aria-label=\"Usuarios\"><g data-node=\"n\" data-icon=\"user\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Usuarios</text><text class=\"st\" y=\"55\">«actor:users»</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-79.65 -62 159.3 156.5\" role=\"img\" aria-label=\"Usuarios\"><g data-node=\"n\" data-icon=\"user\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Usuarios</text><text class=\"st\" y=\"55\">«actor:users»</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-68.8 -62 137.6 144\" role=\"img\" aria-label=\"Usuarios\"><g data-node=\"n\" data-icon=\"user\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Usuarios</text></g></svg>"}},{"st":"client:cli","name":"CLI o cliente API","ext":"Node","kind":"people","origin":"euml","ai":false,"desc":"Terminal, SDK o cliente programático.","shape":"icon","icon":"<rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"4\"/><path d=\"M18 26l8 6-8 6\"/><path class=\"m-cur\" d=\"M30 40H42\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 156.5\" role=\"img\" aria-label=\"CLI o cliente API\"><g data-node=\"n\" data-icon=\"terminal\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"4\"/><path d=\"M18 26l8 6-8 6\"/><path class=\"m-cur\" d=\"M30 40H42\"/></svg><text class=\"nm\" y=\"42\">CLI o cliente API</text><text class=\"st\" y=\"55\">«client:cli»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-136 -74 282 138\" role=\"img\" aria-label=\"CLI o cliente API\"><g data-node=\"n\" data-icon=\"terminal\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"86.24\" ry=\"4\"/><path class=\"nft\" d=\"M-98 -26l10 -10h196l-10 10Z\"/><path class=\"nfs\" d=\"M98 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-98\" y=\"-26\" width=\"196\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"70\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"4\"/><path d=\"M18 26l8 6-8 6\"/><path class=\"m-cur\" d=\"M30 40H42\"/></svg><text class=\"ckw\" y=\"-4\">«client:cli»</text><text class=\"cnm\" y=\"12\">CLI o cliente API</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-112 -74 234 138\" role=\"img\" aria-label=\"CLI o cliente API\"><g data-node=\"n\" data-icon=\"terminal\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"65.12\" ry=\"4\"/><path class=\"nft\" d=\"M-74 -26l10 -10h148l-10 10Z\"/><path class=\"nfs\" d=\"M74 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-74\" y=\"-26\" width=\"148\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«client:cli»</text><text class=\"cnm\" y=\"12\">CLI o cliente API</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-112 -74 234 138\" role=\"img\" aria-label=\"CLI o cliente API\"><g data-node=\"n\" data-icon=\"terminal\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"65.12\" ry=\"4\"/><path class=\"nft\" d=\"M-74 -26l10 -10h148l-10 10Z\"/><path class=\"nfs\" d=\"M74 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-74\" y=\"-26\" width=\"148\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">CLI o cliente API</text></g></svg>"}},{"st":"client:web","name":"App web","ext":"Artifact","kind":"people","origin":"euml","ai":false,"desc":"Frontend servido desde un host o CDN.","shape":"icon","icon":"<rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-76.6 -62 153.2 156.5\" role=\"img\" aria-label=\"App web\"><g data-node=\"n\" data-icon=\"web\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text></svg><text class=\"nm\" y=\"42\">App web</text><text class=\"st\" y=\"55\">«client:web»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-110 -64 220 128\" role=\"img\" aria-label=\"App web\"><g data-node=\"n\" data-icon=\"web\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"63.36\" ry=\"4\"/><rect class=\"cbox\" x=\"-72\" y=\"-26\" width=\"144\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"44\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text></svg><text class=\"ckw\" y=\"-4\">«client:web»</text><text class=\"cnm\" y=\"12\">App web</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-110 -64 220 128\" role=\"img\" aria-label=\"App web\"><g data-node=\"n\" data-icon=\"web\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"63.36\" ry=\"4\"/><rect class=\"cbox\" x=\"-72\" y=\"-26\" width=\"144\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M51.5 -18H57L61 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H51.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M57 -18V-15a1 1 0 0 0 1 1H61\"/><text class=\"ckw\" y=\"-4\">«client:web»</text><text class=\"cnm\" y=\"12\">App web</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"App web\"><g data-node=\"n\" data-icon=\"web\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M45.5 -18H51L55 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H45.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M51 -18V-15a1 1 0 0 0 1 1H55\"/><text class=\"cnm\" y=\"4\">App web</text></g></svg>"}},{"st":"client:mobile","name":"App móvil","ext":"Artifact","kind":"people","origin":"euml","ai":false,"desc":"App nativa o híbrida en el dispositivo.","shape":"icon","icon":"<g class=\"m-buzz\"><rect class=\"a\" x=\"19\" y=\"7\" width=\"26\" height=\"50\" rx=\"4\"/><path d=\"M28 13H36\"/><circle class=\"i n\" cx=\"32\" cy=\"50\" r=\"2\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-85.75 -62 171.5 156.5\" role=\"img\" aria-label=\"App móvil\"><g data-node=\"n\" data-icon=\"mobile\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><g class=\"m-buzz\"><rect class=\"a\" x=\"19\" y=\"7\" width=\"26\" height=\"50\" rx=\"4\"/><path d=\"M28 13H36\"/><circle class=\"i n\" cx=\"32\" cy=\"50\" r=\"2\"/></g></svg><text class=\"nm\" y=\"42\">App móvil</text><text class=\"st\" y=\"55\">«client:mobile»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"App móvil\"><g data-node=\"n\" data-icon=\"mobile\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"52\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><g class=\"m-buzz\"><rect class=\"a\" x=\"19\" y=\"7\" width=\"26\" height=\"50\" rx=\"4\"/><path d=\"M28 13H36\"/><circle class=\"i n\" cx=\"32\" cy=\"50\" r=\"2\"/></g></svg><text class=\"ckw\" y=\"-4\">«client:mobile»</text><text class=\"cnm\" y=\"12\">App móvil</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"App móvil\"><g data-node=\"n\" data-icon=\"mobile\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M59.5 -18H65L69 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H59.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M65 -18V-15a1 1 0 0 0 1 1H69\"/><text class=\"ckw\" y=\"-4\">«client:mobile»</text><text class=\"cnm\" y=\"12\">App móvil</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"App móvil\"><g data-node=\"n\" data-icon=\"mobile\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M47.5 -18H53L57 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H47.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M53 -18V-15a1 1 0 0 0 1 1H57\"/><text class=\"cnm\" y=\"4\">App móvil</text></g></svg>"}},{"st":"client:storefront","name":"Tienda","ext":"Artifact","kind":"people","origin":"euml","ai":false,"desc":"Frente de tienda o sitio de e-commerce.","shape":"icon","icon":"<rect class=\"a\" x=\"13\" y=\"24\" width=\"38\" height=\"28\"/><rect class=\"b\" x=\"26\" y=\"36\" width=\"12\" height=\"16\"/><g class=\"m-awn\"><path class=\"b\" d=\"M10 23L14 12H50L54 23Z\"/><path class=\"w\" d=\"M10 23q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-97.94999999999999 -62 195.89999999999998 156.5\" role=\"img\" aria-label=\"Tienda\"><g data-node=\"n\" data-icon=\"store\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"13\" y=\"24\" width=\"38\" height=\"28\"/><rect class=\"b\" x=\"26\" y=\"36\" width=\"12\" height=\"16\"/><g class=\"m-awn\"><path class=\"b\" d=\"M10 23L14 12H50L54 23Z\"/><path class=\"w\" d=\"M10 23q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0\"/></g></svg><text class=\"nm\" y=\"42\">Tienda</text><text class=\"st\" y=\"55\">«client:storefront»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-130 -64 260 128\" role=\"img\" aria-label=\"Tienda\"><g data-node=\"n\" data-icon=\"store\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-26\" width=\"184\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"64\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"13\" y=\"24\" width=\"38\" height=\"28\"/><rect class=\"b\" x=\"26\" y=\"36\" width=\"12\" height=\"16\"/><g class=\"m-awn\"><path class=\"b\" d=\"M10 23L14 12H50L54 23Z\"/><path class=\"w\" d=\"M10 23q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0q5.5 7 11 0\"/></g></svg><text class=\"ckw\" y=\"-4\">«client:storefront»</text><text class=\"cnm\" y=\"12\">Tienda</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-130 -64 260 128\" role=\"img\" aria-label=\"Tienda\"><g data-node=\"n\" data-icon=\"store\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"80.96\" ry=\"4\"/><rect class=\"cbox\" x=\"-92\" y=\"-26\" width=\"184\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M71.5 -18H77L81 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H71.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M77 -18V-15a1 1 0 0 0 1 1H81\"/><text class=\"ckw\" y=\"-4\">«client:storefront»</text><text class=\"cnm\" y=\"12\">Tienda</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Tienda\"><g data-node=\"n\" data-icon=\"store\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M45.5 -18H51L55 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H45.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M51 -18V-15a1 1 0 0 0 1 1H55\"/><text class=\"cnm\" y=\"4\">Tienda</text></g></svg>"}},{"st":"component","name":"Servicio","ext":"Component","kind":"service","origin":"euml","ai":false,"desc":"Proceso desplegable con una responsabilidad propia.","shape":"icon","icon":"<rect class=\"a\" x=\"17\" y=\"12\" width=\"38\" height=\"40\" rx=\"2\"/><rect class=\"w m-tab\" x=\"10\" y=\"20\" width=\"14\" height=\"7\" rx=\"1\"/><rect class=\"w m-tab m-tab-b\" x=\"10\" y=\"36\" width=\"14\" height=\"7\" rx=\"1\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-73.55 -62 147.1 156.5\" role=\"img\" aria-label=\"Servicio\"><g data-node=\"n\" data-icon=\"component\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"17\" y=\"12\" width=\"38\" height=\"40\" rx=\"2\"/><rect class=\"w m-tab\" x=\"10\" y=\"20\" width=\"14\" height=\"7\" rx=\"1\"/><rect class=\"w m-tab m-tab-b\" x=\"10\" y=\"36\" width=\"14\" height=\"7\" rx=\"1\"/></svg><text class=\"nm\" y=\"42\">Servicio</text><text class=\"st\" y=\"55\">«component»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Servicio\"><g data-node=\"n\" data-icon=\"component\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"17\" y=\"12\" width=\"38\" height=\"40\" rx=\"2\"/><rect class=\"w m-tab\" x=\"10\" y=\"20\" width=\"14\" height=\"7\" rx=\"1\"/><rect class=\"w m-tab m-tab-b\" x=\"10\" y=\"36\" width=\"14\" height=\"7\" rx=\"1\"/></svg><text class=\"ckw\" y=\"-4\">«component»</text><text class=\"cnm\" y=\"12\">Servicio</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Servicio\"><g data-node=\"n\" data-icon=\"component\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"47\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"44\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"44\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«component»</text><text class=\"cnm\" y=\"12\">Servicio</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Servicio\"><g data-node=\"n\" data-icon=\"component\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Servicio</text></g></svg>"}},{"st":"datastore","name":"Base de datos","ext":"Node","kind":"data","origin":"euml","ai":false,"desc":"Almacén relacional o documental.","shape":"icon","icon":"<path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><path class=\"m-ring\" d=\"M12 27a20 7 0 0 0 40 0M12 38a20 7 0 0 0 40 0\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-86.80000000000001 -62 173.60000000000002 156.5\" role=\"img\" aria-label=\"Base de datos\"><g data-node=\"n\" data-icon=\"db\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><path class=\"m-ring\" d=\"M12 27a20 7 0 0 0 40 0M12 38a20 7 0 0 0 40 0\"/></svg><text class=\"nm\" y=\"42\">Base de datos</text><text class=\"st\" y=\"55\">«datastore»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-122 -74 254 138\" role=\"img\" aria-label=\"Base de datos\"><g data-node=\"n\" data-icon=\"db\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"73.92\" ry=\"4\"/><path class=\"nft\" d=\"M-84 -26l10 -10h168l-10 10Z\"/><path class=\"nfs\" d=\"M84 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-84\" y=\"-26\" width=\"168\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"56\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><path class=\"m-ring\" d=\"M12 27a20 7 0 0 0 40 0M12 38a20 7 0 0 0 40 0\"/></svg><text class=\"ckw\" y=\"-4\">«datastore»</text><text class=\"cnm\" y=\"12\">Base de datos</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Base de datos\"><g data-node=\"n\" data-icon=\"db\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«datastore»</text><text class=\"cnm\" y=\"12\">Base de datos</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Base de datos\"><g data-node=\"n\" data-icon=\"db\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Base de datos</text></g></svg>"}},{"st":"queue","name":"Cola","ext":"Node","kind":"service","origin":"euml","ai":false,"desc":"Mensajes, jobs o pub/sub.","shape":"icon","icon":"<rect class=\"a m-q1\" x=\"10\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"a m-q2\" x=\"26.5\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"b m-q3\" x=\"43\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><path class=\"m-arr\" d=\"M10 50H53M47 45l6 5-6 5\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-66 -62 132 156.5\" role=\"img\" aria-label=\"Cola\"><g data-node=\"n\" data-icon=\"queue\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a m-q1\" x=\"10\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"a m-q2\" x=\"26.5\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"b m-q3\" x=\"43\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><path class=\"m-arr\" d=\"M10 50H53M47 45l6 5-6 5\"/></svg><text class=\"nm\" y=\"42\">Cola</text><text class=\"st\" y=\"55\">«queue»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Cola\"><g data-node=\"n\" data-icon=\"queue\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a m-q1\" x=\"10\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"a m-q2\" x=\"26.5\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><rect class=\"b m-q3\" x=\"43\" y=\"12\" width=\"11\" height=\"28\" rx=\"2\"/><path class=\"m-arr\" d=\"M10 50H53M47 45l6 5-6 5\"/></svg><text class=\"ckw\" y=\"-4\">«queue»</text><text class=\"cnm\" y=\"12\">Cola</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Cola\"><g data-node=\"n\" data-icon=\"queue\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«queue»</text><text class=\"cnm\" y=\"12\">Cola</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Cola\"><g data-node=\"n\" data-icon=\"queue\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Cola</text></g></svg>"}},{"st":"storage","name":"Almacenamiento","ext":"Node","kind":"data","origin":"euml","ai":false,"desc":"Buckets, archivos y URLs firmadas.","shape":"icon","icon":"<path class=\"a\" d=\"M8 18a2 2 0 0 1 2-2h14l5 5h25a2 2 0 0 1 2 2v27a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z\"/><path class=\"m-lid\" d=\"M8 27H56\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-90.4 -62 180.8 156.5\" role=\"img\" aria-label=\"Almacenamiento\"><g data-node=\"n\" data-icon=\"storage\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 18a2 2 0 0 1 2-2h14l5 5h25a2 2 0 0 1 2 2v27a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z\"/><path class=\"m-lid\" d=\"M8 27H56\"/></svg><text class=\"nm\" y=\"42\">Almacenamiento</text><text class=\"st\" y=\"55\">«storage»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -74 258 138\" role=\"img\" aria-label=\"Almacenamiento\"><g data-node=\"n\" data-icon=\"storage\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><path class=\"nft\" d=\"M-86 -26l10 -10h172l-10 10Z\"/><path class=\"nfs\" d=\"M86 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"58\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 18a2 2 0 0 1 2-2h14l5 5h25a2 2 0 0 1 2 2v27a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2Z\"/><path class=\"m-lid\" d=\"M8 27H56\"/></svg><text class=\"ckw\" y=\"-4\">«storage»</text><text class=\"cnm\" y=\"12\">Almacenamiento</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Almacenamiento\"><g data-node=\"n\" data-icon=\"storage\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«storage»</text><text class=\"cnm\" y=\"12\">Almacenamiento</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Almacenamiento\"><g data-node=\"n\" data-icon=\"storage\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Almacenamiento</text></g></svg>"}},{"st":"package","name":"Paquete","ext":"Package","kind":"uml","origin":"uml","ai":false,"desc":"Librería o módulo compartido.","shape":"icon","icon":"<rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-67.45 -62 134.9 156.5\" role=\"img\" aria-label=\"Paquete\"><g data-node=\"n\" data-icon=\"package\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"nm\" y=\"42\">Paquete</text><text class=\"st\" y=\"55\">«package»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -76 208 140\" role=\"img\" aria-label=\"Paquete\"><g data-node=\"n\" data-icon=\"package\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26V-36a2 2 0 0 1 2 -2H-24a2 2 0 0 1 2 2V-26Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"2\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"ckw\" y=\"-4\">«package»</text><text class=\"cnm\" y=\"12\">Paquete</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -76 208 140\" role=\"img\" aria-label=\"Paquete\"><g data-node=\"n\" data-icon=\"package\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26V-36a2 2 0 0 1 2 -2H-24a2 2 0 0 1 2 2V-26Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"2\"/><text class=\"ckw\" y=\"-4\">«package»</text><text class=\"cnm\" y=\"12\">Paquete</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -76 208 140\" role=\"img\" aria-label=\"Paquete\"><g data-node=\"n\" data-icon=\"package\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26V-36a2 2 0 0 1 2 -2H-24a2 2 0 0 1 2 2V-26Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"2\"/><text class=\"cnm\" y=\"4\">Paquete</text></g></svg>"}},{"st":"auth","name":"Identidad","ext":"Component","kind":"service","origin":"euml","ai":false,"desc":"Login, tokens y verificación de JWT.","shape":"icon","icon":"<path class=\"a\" d=\"M32 7L52 14V30C52 42 43 51 32 57C21 51 12 42 12 30V14Z\"/><g class=\"m-key\"><circle class=\"w\" cx=\"32\" cy=\"27\" r=\"5\"/><path d=\"M32 32V41\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-72.4 -62 144.8 156.5\" role=\"img\" aria-label=\"Identidad\"><g data-node=\"n\" data-icon=\"auth\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M32 7L52 14V30C52 42 43 51 32 57C21 51 12 42 12 30V14Z\"/><g class=\"m-key\"><circle class=\"w\" cx=\"32\" cy=\"27\" r=\"5\"/><path d=\"M32 32V41\"/></g></svg><text class=\"nm\" y=\"42\">Identidad</text><text class=\"st\" y=\"55\">«auth»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Identidad\"><g data-node=\"n\" data-icon=\"auth\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M32 7L52 14V30C52 42 43 51 32 57C21 51 12 42 12 30V14Z\"/><g class=\"m-key\"><circle class=\"w\" cx=\"32\" cy=\"27\" r=\"5\"/><path d=\"M32 32V41\"/></g></svg><text class=\"ckw\" y=\"-4\">«auth»</text><text class=\"cnm\" y=\"12\">Identidad</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Identidad\"><g data-node=\"n\" data-icon=\"auth\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"47\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"44\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"44\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«auth»</text><text class=\"cnm\" y=\"12\">Identidad</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Identidad\"><g data-node=\"n\" data-icon=\"auth\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"47\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"44\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"44\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Identidad</text></g></svg>"}},{"st":"cdn","name":"CDN o red","ext":"Node","kind":"service","origin":"euml","ai":false,"desc":"Distribución en el borde o red pública.","shape":"icon","icon":"<circle class=\"a\" cx=\"32\" cy=\"32\" r=\"22\"/><ellipse class=\"m-spin\" cx=\"32\" cy=\"32\" rx=\"10\" ry=\"22\"/><path d=\"M10 32H54M14 21H50M14 43H50\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-72.4 -62 144.8 156.5\" role=\"img\" aria-label=\"CDN o red\"><g data-node=\"n\" data-icon=\"cdn\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"32\" r=\"22\"/><ellipse class=\"m-spin\" cx=\"32\" cy=\"32\" rx=\"10\" ry=\"22\"/><path d=\"M10 32H54M14 21H50M14 43H50\"/></svg><text class=\"nm\" y=\"42\">CDN o red</text><text class=\"st\" y=\"55\">«cdn»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -74 222 138\" role=\"img\" aria-label=\"CDN o red\"><g data-node=\"n\" data-icon=\"cdn\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><path class=\"nft\" d=\"M-68 -26l10 -10h136l-10 10Z\"/><path class=\"nfs\" d=\"M68 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"32\" r=\"22\"/><ellipse class=\"m-spin\" cx=\"32\" cy=\"32\" rx=\"10\" ry=\"22\"/><path d=\"M10 32H54M14 21H50M14 43H50\"/></svg><text class=\"ckw\" y=\"-4\">«cdn»</text><text class=\"cnm\" y=\"12\">CDN o red</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"CDN o red\"><g data-node=\"n\" data-icon=\"cdn\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«cdn»</text><text class=\"cnm\" y=\"12\">CDN o red</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"CDN o red\"><g data-node=\"n\" data-icon=\"cdn\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">CDN o red</text></g></svg>"}},{"st":"external","name":"Servicio externo","ext":"Node","kind":"service","origin":"euml","ai":false,"desc":"API de un tercero fuera de tu control.","shape":"icon","icon":"<path class=\"a m-drift\" d=\"M18 46H48A10 10 0 0 0 49 26A14 14 0 0 0 23 23A11 11 0 0 0 18 46Z\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-97.6 -62 195.2 156.5\" role=\"img\" aria-label=\"Servicio externo\"><g data-node=\"n\" data-icon=\"cloud\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a m-drift\" d=\"M18 46H48A10 10 0 0 0 49 26A14 14 0 0 0 23 23A11 11 0 0 0 18 46Z\"/></svg><text class=\"nm\" y=\"42\">Servicio externo</text><text class=\"st\" y=\"55\">«external»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-132 -74 274 138\" role=\"img\" aria-label=\"Servicio externo\"><g data-node=\"n\" data-icon=\"cloud\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"82.72\" ry=\"4\"/><path class=\"nft\" d=\"M-94 -26l10 -10h188l-10 10Z\"/><path class=\"nfs\" d=\"M94 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-94\" y=\"-26\" width=\"188\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"66\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a m-drift\" d=\"M18 46H48A10 10 0 0 0 49 26A14 14 0 0 0 23 23A11 11 0 0 0 18 46Z\"/></svg><text class=\"ckw\" y=\"-4\">«external»</text><text class=\"cnm\" y=\"12\">Servicio externo</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -74 226 138\" role=\"img\" aria-label=\"Servicio externo\"><g data-node=\"n\" data-icon=\"cloud\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><path class=\"nft\" d=\"M-70 -26l10 -10h140l-10 10Z\"/><path class=\"nfs\" d=\"M70 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-70\" y=\"-26\" width=\"140\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«external»</text><text class=\"cnm\" y=\"12\">Servicio externo</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -74 226 138\" role=\"img\" aria-label=\"Servicio externo\"><g data-node=\"n\" data-icon=\"cloud\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><path class=\"nft\" d=\"M-70 -26l10 -10h140l-10 10Z\"/><path class=\"nfs\" d=\"M70 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-70\" y=\"-26\" width=\"140\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Servicio externo</text></g></svg>"}},{"st":"channel","name":"Canal de mensajes","ext":"Interface","kind":"service","origin":"euml","ai":false,"desc":"WhatsApp, correo, Slack o SMS.","shape":"icon","icon":"<path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h30a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H18l-6 6v-6h-2a2 2 0 0 1-2-2Z\"/><g class=\"m-pop\"><path class=\"b\" d=\"M24 28a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-2v6l-6-6H26a2 2 0 0 1-2-2Z\"/><path d=\"M31 34H49M31 40H43\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 156.5\" role=\"img\" aria-label=\"Canal de mensajes\"><g data-node=\"n\" data-icon=\"chat\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h30a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H18l-6 6v-6h-2a2 2 0 0 1-2-2Z\"/><g class=\"m-pop\"><path class=\"b\" d=\"M24 28a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-2v6l-6-6H26a2 2 0 0 1-2-2Z\"/><path d=\"M31 34H49M31 40H43\"/></g></svg><text class=\"nm\" y=\"42\">Canal de mensajes</text><text class=\"st\" y=\"55\">«channel»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-136 -64 272 128\" role=\"img\" aria-label=\"Canal de mensajes\"><g data-node=\"n\" data-icon=\"chat\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"86.24\" ry=\"4\"/><rect class=\"cbox\" x=\"-98\" y=\"-26\" width=\"196\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"70\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h30a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2H18l-6 6v-6h-2a2 2 0 0 1-2-2Z\"/><g class=\"m-pop\"><path class=\"b\" d=\"M24 28a2 2 0 0 1 2-2h28a2 2 0 0 1 2 2v18a2 2 0 0 1-2 2h-2v6l-6-6H26a2 2 0 0 1-2-2Z\"/><path d=\"M31 34H49M31 40H43\"/></g></svg><text class=\"ckw\" y=\"-4\">«channel»</text><text class=\"cnm\" y=\"12\">Canal de mensajes</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-112 -64 224 128\" role=\"img\" aria-label=\"Canal de mensajes\"><g data-node=\"n\" data-icon=\"chat\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"65.12\" ry=\"4\"/><rect class=\"cbox\" x=\"-74\" y=\"-26\" width=\"148\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«channel»</text><text class=\"cnm\" y=\"12\">Canal de mensajes</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-112 -64 224 128\" role=\"img\" aria-label=\"Canal de mensajes\"><g data-node=\"n\" data-icon=\"chat\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"65.12\" ry=\"4\"/><rect class=\"cbox\" x=\"-74\" y=\"-26\" width=\"148\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«interface»</text><text class=\"cnm\" y=\"12\">Canal de mensajes</text></g></svg>"}},{"st":"scheduler","name":"Job programado","ext":"Component","kind":"service","origin":"euml","ai":false,"desc":"Crons y workers que corren solos.","shape":"icon","icon":"<circle class=\"a\" cx=\"32\" cy=\"32\" r=\"21\"/><path d=\"M32 11v3M32 50v3M11 32h3M50 32h3\"/><path class=\"m-hand\" d=\"M32 19V32L41 38\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-90.4 -62 180.8 156.5\" role=\"img\" aria-label=\"Job programado\"><g data-node=\"n\" data-icon=\"clock\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"32\" r=\"21\"/><path d=\"M32 11v3M32 50v3M11 32h3M50 32h3\"/><path class=\"m-hand\" d=\"M32 19V32L41 38\"/></svg><text class=\"nm\" y=\"42\">Job programado</text><text class=\"st\" y=\"55\">«scheduler»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -64 248 128\" role=\"img\" aria-label=\"Job programado\"><g data-node=\"n\" data-icon=\"clock\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"58\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"32\" r=\"21\"/><path d=\"M32 11v3M32 50v3M11 32h3M50 32h3\"/><path class=\"m-hand\" d=\"M32 19V32L41 38\"/></svg><text class=\"ckw\" y=\"-4\">«scheduler»</text><text class=\"cnm\" y=\"12\">Job programado</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -64 248 128\" role=\"img\" aria-label=\"Job programado\"><g data-node=\"n\" data-icon=\"clock\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"65\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"62\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"62\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«scheduler»</text><text class=\"cnm\" y=\"12\">Job programado</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -64 248 128\" role=\"img\" aria-label=\"Job programado\"><g data-node=\"n\" data-icon=\"clock\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"65\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"62\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"62\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Job programado</text></g></svg>"}},{"st":"ai:agent","name":"Agente","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Decide y actúa en un loop con modelo, tools y memoria.","shape":"icon","icon":"<rect class=\"b\" x=\"9\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"b\" x=\"49\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"a\" x=\"14\" y=\"18\" width=\"36\" height=\"31\" rx=\"8\"/><path d=\"M32 18V11\"/><circle class=\"i n m-ant\" cx=\"32\" cy=\"9\" r=\"3.2\"/><circle class=\"i n m-eye\" cx=\"25\" cy=\"31\" r=\"3.5\"/><circle class=\"i n m-eye\" cx=\"39\" cy=\"31\" r=\"3.5\"/><path d=\"M26 41H38\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-70.5 -62 141 156.5\" role=\"img\" aria-label=\"Agente\"><g data-node=\"n\" data-icon=\"agent\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"9\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"b\" x=\"49\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"a\" x=\"14\" y=\"18\" width=\"36\" height=\"31\" rx=\"8\"/><path d=\"M32 18V11\"/><circle class=\"i n m-ant\" cx=\"32\" cy=\"9\" r=\"3.2\"/><circle class=\"i n m-eye\" cx=\"25\" cy=\"31\" r=\"3.5\"/><circle class=\"i n m-eye\" cx=\"39\" cy=\"31\" r=\"3.5\"/><path d=\"M26 41H38\"/></svg><text class=\"nm\" y=\"42\">Agente</text><text class=\"st\" y=\"55\">«ai:agent»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Agente\"><g data-node=\"n\" data-icon=\"agent\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"9\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"b\" x=\"49\" y=\"28\" width=\"6\" height=\"11\" rx=\"1.5\"/><rect class=\"a\" x=\"14\" y=\"18\" width=\"36\" height=\"31\" rx=\"8\"/><path d=\"M32 18V11\"/><circle class=\"i n m-ant\" cx=\"32\" cy=\"9\" r=\"3.2\"/><circle class=\"i n m-eye\" cx=\"25\" cy=\"31\" r=\"3.5\"/><circle class=\"i n m-eye\" cx=\"39\" cy=\"31\" r=\"3.5\"/><path d=\"M26 41H38\"/></svg><text class=\"ckw\" y=\"-4\">«ai:agent»</text><text class=\"cnm\" y=\"12\">Agente</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Agente\"><g data-node=\"n\" data-icon=\"agent\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:agent»</text><text class=\"cnm\" y=\"12\">Agente</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Agente\"><g data-node=\"n\" data-icon=\"agent\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"45\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"42\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"42\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Agente</text></g></svg>"}},{"st":"ai:llm","name":"Modelo (LLM)","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Modelo de lenguaje o multimodal que genera la respuesta.","shape":"icon","icon":"<path class=\"m-pins\" d=\"M23 16V9M32 16V9M41 16V9M23 48V55M32 48V55M41 48V55M16 23H9M16 32H9M16 41H9M48 23H55M48 32H55M48 41H55\"/><rect class=\"a m-core\" x=\"16\" y=\"16\" width=\"32\" height=\"32\" rx=\"3\"/><text class=\"tx\" x=\"32\" y=\"36\" style=\"font-size:9.5px\">LLM</text>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-83.2 -62 166.4 156.5\" role=\"img\" aria-label=\"Modelo (LLM)\"><g data-node=\"n\" data-icon=\"llm\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"m-pins\" d=\"M23 16V9M32 16V9M41 16V9M23 48V55M32 48V55M41 48V55M16 23H9M16 32H9M16 41H9M48 23H55M48 32H55M48 41H55\"/><rect class=\"a m-core\" x=\"16\" y=\"16\" width=\"32\" height=\"32\" rx=\"3\"/><text class=\"tx\" x=\"32\" y=\"36\" style=\"font-size:9.5px\">LLM</text></svg><text class=\"nm\" y=\"42\">Modelo (LLM)</text><text class=\"st\" y=\"55\">«ai:llm»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Modelo (LLM)\"><g data-node=\"n\" data-icon=\"llm\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"52\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"m-pins\" d=\"M23 16V9M32 16V9M41 16V9M23 48V55M32 48V55M41 48V55M16 23H9M16 32H9M16 41H9M48 23H55M48 32H55M48 41H55\"/><rect class=\"a m-core\" x=\"16\" y=\"16\" width=\"32\" height=\"32\" rx=\"3\"/><text class=\"tx\" x=\"32\" y=\"36\" style=\"font-size:9.5px\">LLM</text></svg><text class=\"ckw\" y=\"-4\">«ai:llm»</text><text class=\"cnm\" y=\"12\">Modelo (LLM)</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Modelo (LLM)\"><g data-node=\"n\" data-icon=\"llm\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:llm»</text><text class=\"cnm\" y=\"12\">Modelo (LLM)</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Modelo (LLM)\"><g data-node=\"n\" data-icon=\"llm\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Modelo (LLM)</text></g></svg>"}},{"st":"ai:tool","name":"Tool","ext":"Interface","kind":"ai","origin":"ai","ai":true,"desc":"Función tipada que un agente puede invocar.","shape":"icon","icon":"<path class=\"a m-rot\" d=\"M46 11L40 17L47 24L53 18A13 13 0 0 1 36 34L18 52A5 5 0 0 1 11 45L29 27A13 13 0 0 1 46 11Z\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-67.45 -62 134.9 156.5\" role=\"img\" aria-label=\"Tool\"><g data-node=\"n\" data-icon=\"tool\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a m-rot\" d=\"M46 11L40 17L47 24L53 18A13 13 0 0 1 36 34L18 52A5 5 0 0 1 11 45L29 27A13 13 0 0 1 46 11Z\"/></svg><text class=\"nm\" y=\"42\">Tool</text><text class=\"st\" y=\"55\">«ai:tool»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Tool\"><g data-node=\"n\" data-icon=\"tool\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"38\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a m-rot\" d=\"M46 11L40 17L47 24L53 18A13 13 0 0 1 36 34L18 52A5 5 0 0 1 11 45L29 27A13 13 0 0 1 46 11Z\"/></svg><text class=\"ckw\" y=\"-4\">«ai:tool»</text><text class=\"cnm\" y=\"12\">Tool</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Tool\"><g data-node=\"n\" data-icon=\"tool\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«ai:tool»</text><text class=\"cnm\" y=\"12\">Tool</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Tool\"><g data-node=\"n\" data-icon=\"tool\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«interface»</text><text class=\"cnm\" y=\"12\">Tool</text></g></svg>"}},{"st":"ai:mcp","name":"Servidor MCP","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Expone tools y recursos por Model Context Protocol.","shape":"icon","icon":"<path class=\"m-plug\" d=\"M26 22V11M38 22V11\"/><rect class=\"a\" x=\"16\" y=\"21\" width=\"32\" height=\"21\" rx=\"3\"/><path class=\"m-cable\" d=\"M32 42V48Q32 54 38 54H54\"/><text class=\"tx\" x=\"32\" y=\"35\" style=\"font-size:9px\">MCP</text>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-83.2 -62 166.4 156.5\" role=\"img\" aria-label=\"Servidor MCP\"><g data-node=\"n\" data-icon=\"mcp\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"m-plug\" d=\"M26 22V11M38 22V11\"/><rect class=\"a\" x=\"16\" y=\"21\" width=\"32\" height=\"21\" rx=\"3\"/><path class=\"m-cable\" d=\"M32 42V48Q32 54 38 54H54\"/><text class=\"tx\" x=\"32\" y=\"35\" style=\"font-size:9px\">MCP</text></svg><text class=\"nm\" y=\"42\">Servidor MCP</text><text class=\"st\" y=\"55\">«ai:mcp»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Servidor MCP\"><g data-node=\"n\" data-icon=\"mcp\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"52\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"m-plug\" d=\"M26 22V11M38 22V11\"/><rect class=\"a\" x=\"16\" y=\"21\" width=\"32\" height=\"21\" rx=\"3\"/><path class=\"m-cable\" d=\"M32 42V48Q32 54 38 54H54\"/><text class=\"tx\" x=\"32\" y=\"35\" style=\"font-size:9px\">MCP</text></svg><text class=\"ckw\" y=\"-4\">«ai:mcp»</text><text class=\"cnm\" y=\"12\">Servidor MCP</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Servidor MCP\"><g data-node=\"n\" data-icon=\"mcp\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:mcp»</text><text class=\"cnm\" y=\"12\">Servidor MCP</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Servidor MCP\"><g data-node=\"n\" data-icon=\"mcp\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Servidor MCP</text></g></svg>"}},{"st":"ai:orchestrator","name":"Orquestador","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Enruta peticiones o reparte trabajo entre agentes.","shape":"icon","icon":"<path d=\"M27 32H37M37 32L45 17M37 32H45M37 32L45 47\"/><circle class=\"a\" cx=\"19\" cy=\"32\" r=\"8\"/><circle class=\"b m-b1\" cx=\"50\" cy=\"15\" r=\"5\"/><circle class=\"b m-b2\" cx=\"50\" cy=\"32\" r=\"5\"/><circle class=\"b m-b3\" cx=\"50\" cy=\"49\" r=\"5\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-91.85 -62 183.7 156.5\" role=\"img\" aria-label=\"Orquestador\"><g data-node=\"n\" data-icon=\"router\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path d=\"M27 32H37M37 32L45 17M37 32H45M37 32L45 47\"/><circle class=\"a\" cx=\"19\" cy=\"32\" r=\"8\"/><circle class=\"b m-b1\" cx=\"50\" cy=\"15\" r=\"5\"/><circle class=\"b m-b2\" cx=\"50\" cy=\"32\" r=\"5\"/><circle class=\"b m-b3\" cx=\"50\" cy=\"49\" r=\"5\"/></svg><text class=\"nm\" y=\"42\">Orquestador</text><text class=\"st\" y=\"55\">«ai:orchestrator»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -64 248 128\" role=\"img\" aria-label=\"Orquestador\"><g data-node=\"n\" data-icon=\"router\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"58\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path d=\"M27 32H37M37 32L45 17M37 32H45M37 32L45 47\"/><circle class=\"a\" cx=\"19\" cy=\"32\" r=\"8\"/><circle class=\"b m-b1\" cx=\"50\" cy=\"15\" r=\"5\"/><circle class=\"b m-b2\" cx=\"50\" cy=\"32\" r=\"5\"/><circle class=\"b m-b3\" cx=\"50\" cy=\"49\" r=\"5\"/></svg><text class=\"ckw\" y=\"-4\">«ai:orchestrator»</text><text class=\"cnm\" y=\"12\">Orquestador</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-124 -64 248 128\" role=\"img\" aria-label=\"Orquestador\"><g data-node=\"n\" data-icon=\"router\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"75.68\" ry=\"4\"/><rect class=\"cbox\" x=\"-86\" y=\"-26\" width=\"172\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"65\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"62\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"62\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:orchestrator»</text><text class=\"cnm\" y=\"12\">Orquestador</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-114 -64 228 128\" role=\"img\" aria-label=\"Orquestador\"><g data-node=\"n\" data-icon=\"router\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"66.88\" ry=\"4\"/><rect class=\"cbox\" x=\"-76\" y=\"-26\" width=\"152\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"55\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"52\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"52\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Orquestador</text></g></svg>"}},{"st":"ai:prompt","name":"Prompt","ext":"Artifact","kind":"ai","origin":"ai","ai":true,"desc":"Instrucción de sistema o plantilla, versionada.","shape":"icon","icon":"<path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h44a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H28l-9 8v-8h-9a2 2 0 0 1-2-2Z\"/><path d=\"M16 23l5 4-5 4\"/><path class=\"m-type\" d=\"M26 31H44\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-73.55 -62 147.1 156.5\" role=\"img\" aria-label=\"Prompt\"><g data-node=\"n\" data-icon=\"prompt\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h44a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H28l-9 8v-8h-9a2 2 0 0 1-2-2Z\"/><path d=\"M16 23l5 4-5 4\"/><path class=\"m-type\" d=\"M26 31H44\"/></svg><text class=\"nm\" y=\"42\">Prompt</text><text class=\"st\" y=\"55\">«ai:prompt»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Prompt\"><g data-node=\"n\" data-icon=\"prompt\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M8 14a2 2 0 0 1 2-2h44a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H28l-9 8v-8h-9a2 2 0 0 1-2-2Z\"/><path d=\"M16 23l5 4-5 4\"/><path class=\"m-type\" d=\"M26 31H44\"/></svg><text class=\"ckw\" y=\"-4\">«ai:prompt»</text><text class=\"cnm\" y=\"12\">Prompt</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Prompt\"><g data-node=\"n\" data-icon=\"prompt\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M47.5 -18H53L57 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H47.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M53 -18V-15a1 1 0 0 0 1 1H57\"/><text class=\"ckw\" y=\"-4\">«ai:prompt»</text><text class=\"cnm\" y=\"12\">Prompt</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Prompt\"><g data-node=\"n\" data-icon=\"prompt\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M45.5 -18H51L55 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H45.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M51 -18V-15a1 1 0 0 0 1 1H55\"/><text class=\"cnm\" y=\"4\">Prompt</text></g></svg>"}},{"st":"ai:memory","name":"Memoria","ext":"Node","kind":"data","origin":"ai","ai":true,"desc":"Contexto que persiste entre turnos o sesiones.","shape":"icon","icon":"<path class=\"b\" d=\"M10 40L32 51L54 40L32 29Z\"/><path class=\"b m-mid\" d=\"M10 32L32 43L54 32L32 21Z\"/><path class=\"a m-top\" d=\"M10 24L32 35L54 24L32 13Z\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-73.55 -62 147.1 156.5\" role=\"img\" aria-label=\"Memoria\"><g data-node=\"n\" data-icon=\"memory\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"b\" d=\"M10 40L32 51L54 40L32 29Z\"/><path class=\"b m-mid\" d=\"M10 32L32 43L54 32L32 21Z\"/><path class=\"a m-top\" d=\"M10 24L32 35L54 24L32 13Z\"/></svg><text class=\"nm\" y=\"42\">Memoria</text><text class=\"st\" y=\"55\">«ai:memory»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -74 222 138\" role=\"img\" aria-label=\"Memoria\"><g data-node=\"n\" data-icon=\"memory\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><path class=\"nft\" d=\"M-68 -26l10 -10h136l-10 10Z\"/><path class=\"nfs\" d=\"M68 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"b\" d=\"M10 40L32 51L54 40L32 29Z\"/><path class=\"b m-mid\" d=\"M10 32L32 43L54 32L32 21Z\"/><path class=\"a m-top\" d=\"M10 24L32 35L54 24L32 13Z\"/></svg><text class=\"ckw\" y=\"-4\">«ai:memory»</text><text class=\"cnm\" y=\"12\">Memoria</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Memoria\"><g data-node=\"n\" data-icon=\"memory\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«ai:memory»</text><text class=\"cnm\" y=\"12\">Memoria</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -74 218 138\" role=\"img\" aria-label=\"Memoria\"><g data-node=\"n\" data-icon=\"memory\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><path class=\"nft\" d=\"M-66 -26l10 -10h132l-10 10Z\"/><path class=\"nfs\" d=\"M66 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Memoria</text></g></svg>"}},{"st":"ai:rag","name":"Pipeline RAG","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Busca y arma contexto antes de generar.","shape":"icon","icon":"<rect class=\"b\" x=\"9\" y=\"15\" width=\"26\" height=\"34\" rx=\"2\"/><rect class=\"a\" x=\"16\" y=\"10\" width=\"26\" height=\"34\" rx=\"2\"/><path d=\"M22 19H36M22 25H36M22 31H30\"/><g class=\"m-scan\"><path d=\"M48 46L56 54\" style=\"stroke-width:3.2\"/><circle class=\"w\" cx=\"42\" cy=\"40\" r=\"9\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-83.2 -62 166.4 156.5\" role=\"img\" aria-label=\"Pipeline RAG\"><g data-node=\"n\" data-icon=\"rag\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"9\" y=\"15\" width=\"26\" height=\"34\" rx=\"2\"/><rect class=\"a\" x=\"16\" y=\"10\" width=\"26\" height=\"34\" rx=\"2\"/><path d=\"M22 19H36M22 25H36M22 31H30\"/><g class=\"m-scan\"><path d=\"M48 46L56 54\" style=\"stroke-width:3.2\"/><circle class=\"w\" cx=\"42\" cy=\"40\" r=\"9\"/></g></svg><text class=\"nm\" y=\"42\">Pipeline RAG</text><text class=\"st\" y=\"55\">«ai:rag»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Pipeline RAG\"><g data-node=\"n\" data-icon=\"rag\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"52\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"9\" y=\"15\" width=\"26\" height=\"34\" rx=\"2\"/><rect class=\"a\" x=\"16\" y=\"10\" width=\"26\" height=\"34\" rx=\"2\"/><path d=\"M22 19H36M22 25H36M22 31H30\"/><g class=\"m-scan\"><path d=\"M48 46L56 54\" style=\"stroke-width:3.2\"/><circle class=\"w\" cx=\"42\" cy=\"40\" r=\"9\"/></g></svg><text class=\"ckw\" y=\"-4\">«ai:rag»</text><text class=\"cnm\" y=\"12\">Pipeline RAG</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Pipeline RAG\"><g data-node=\"n\" data-icon=\"rag\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:rag»</text><text class=\"cnm\" y=\"12\">Pipeline RAG</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-118 -64 236 128\" role=\"img\" aria-label=\"Pipeline RAG\"><g data-node=\"n\" data-icon=\"rag\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"70.4\" ry=\"4\"/><rect class=\"cbox\" x=\"-80\" y=\"-26\" width=\"160\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"59\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"56\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"56\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Pipeline RAG</text></g></svg>"}},{"st":"ai:vector-store","name":"Índice vectorial","ext":"Node","kind":"data","origin":"ai","ai":true,"desc":"Guarda embeddings para búsqueda semántica.","shape":"icon","icon":"<path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><circle class=\"i n m-v\" cx=\"21\" cy=\"31\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"31\" cy=\"27\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"43\" cy=\"32\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"26\" cy=\"41\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"37\" cy=\"44\" r=\"2.3\"/><circle class=\"i n m-v\" cx=\"45\" cy=\"42\" r=\"2.3\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-97.6 -62 195.2 156.5\" role=\"img\" aria-label=\"Índice vectorial\"><g data-node=\"n\" data-icon=\"vector\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><circle class=\"i n m-v\" cx=\"21\" cy=\"31\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"31\" cy=\"27\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"43\" cy=\"32\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"26\" cy=\"41\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"37\" cy=\"44\" r=\"2.3\"/><circle class=\"i n m-v\" cx=\"45\" cy=\"42\" r=\"2.3\"/></svg><text class=\"nm\" y=\"42\">Índice vectorial</text><text class=\"st\" y=\"55\">«ai:vector-store»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-132 -74 274 138\" role=\"img\" aria-label=\"Índice vectorial\"><g data-node=\"n\" data-icon=\"vector\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"82.72\" ry=\"4\"/><path class=\"nft\" d=\"M-94 -26l10 -10h188l-10 10Z\"/><path class=\"nfs\" d=\"M94 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-94\" y=\"-26\" width=\"188\" height=\"52\" rx=\"1\"/><svg class=\"ic\" x=\"66\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M12 16v32a20 7 0 0 0 40 0V16\"/><ellipse class=\"b\" cx=\"32\" cy=\"16\" rx=\"20\" ry=\"7\"/><circle class=\"i n m-v\" cx=\"21\" cy=\"31\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"31\" cy=\"27\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"43\" cy=\"32\" r=\"2.3\"/><circle class=\"i n m-v m-v2\" cx=\"26\" cy=\"41\" r=\"2.3\"/><circle class=\"i n m-v m-v3\" cx=\"37\" cy=\"44\" r=\"2.3\"/><circle class=\"i n m-v\" cx=\"45\" cy=\"42\" r=\"2.3\"/></svg><text class=\"ckw\" y=\"-4\">«ai:vector-store»</text><text class=\"cnm\" y=\"12\">Índice vectorial</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -74 226 138\" role=\"img\" aria-label=\"Índice vectorial\"><g data-node=\"n\" data-icon=\"vector\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><path class=\"nft\" d=\"M-70 -26l10 -10h140l-10 10Z\"/><path class=\"nfs\" d=\"M70 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-70\" y=\"-26\" width=\"140\" height=\"52\" rx=\"1\"/><text class=\"ckw\" y=\"-4\">«ai:vector-store»</text><text class=\"cnm\" y=\"12\">Índice vectorial</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-108 -74 226 138\" role=\"img\" aria-label=\"Índice vectorial\"><g data-node=\"n\" data-icon=\"vector\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"5\" cy=\"29\" rx=\"61.6\" ry=\"4\"/><path class=\"nft\" d=\"M-70 -26l10 -10h140l-10 10Z\"/><path class=\"nfs\" d=\"M70 -26l10 -10v52l-10 10Z\"/><rect class=\"cbox\" x=\"-70\" y=\"-26\" width=\"140\" height=\"52\" rx=\"1\"/><text class=\"cnm\" y=\"4\">Índice vectorial</text></g></svg>"}},{"st":"ai:embedding","name":"Embeddings","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Convierte texto o imágenes en vectores.","shape":"icon","icon":"<path d=\"M16 12H10V52H16M48 12H54V52H48\"/><rect class=\"a m-c\" x=\"18\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"28.5\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c3\" x=\"39\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"18\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"28.5\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"39\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c2\" x=\"18\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"28.5\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"39\" y=\"39\" width=\"7\" height=\"7\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-82.69999999999999 -62 165.39999999999998 156.5\" role=\"img\" aria-label=\"Embeddings\"><g data-node=\"n\" data-icon=\"embed\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path d=\"M16 12H10V52H16M48 12H54V52H48\"/><rect class=\"a m-c\" x=\"18\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"28.5\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c3\" x=\"39\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"18\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"28.5\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"39\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c2\" x=\"18\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"28.5\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"39\" y=\"39\" width=\"7\" height=\"7\"/></svg><text class=\"nm\" y=\"42\">Embeddings</text><text class=\"st\" y=\"55\">«ai:embedding»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-116 -64 232 128\" role=\"img\" aria-label=\"Embeddings\"><g data-node=\"n\" data-icon=\"embed\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"68.64\" ry=\"4\"/><rect class=\"cbox\" x=\"-78\" y=\"-26\" width=\"156\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"50\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path d=\"M16 12H10V52H16M48 12H54V52H48\"/><rect class=\"a m-c\" x=\"18\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"28.5\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c3\" x=\"39\" y=\"18\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"18\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"28.5\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"c m-c m-c2\" x=\"39\" y=\"28.5\" width=\"7\" height=\"7\"/><rect class=\"b m-c m-c2\" x=\"18\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"i m-c m-c3\" x=\"28.5\" y=\"39\" width=\"7\" height=\"7\"/><rect class=\"a m-c\" x=\"39\" y=\"39\" width=\"7\" height=\"7\"/></svg><text class=\"ckw\" y=\"-4\">«ai:embedding»</text><text class=\"cnm\" y=\"12\">Embeddings</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-116 -64 232 128\" role=\"img\" aria-label=\"Embeddings\"><g data-node=\"n\" data-icon=\"embed\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"68.64\" ry=\"4\"/><rect class=\"cbox\" x=\"-78\" y=\"-26\" width=\"156\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"57\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"54\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"54\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:embedding»</text><text class=\"cnm\" y=\"12\">Embeddings</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-110 -64 220 128\" role=\"img\" aria-label=\"Embeddings\"><g data-node=\"n\" data-icon=\"embed\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"63.36\" ry=\"4\"/><rect class=\"cbox\" x=\"-72\" y=\"-26\" width=\"144\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"51\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"48\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"48\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Embeddings</text></g></svg>"}},{"st":"ai:knowledge","name":"Fuente de conocimiento","ext":"Artifact","kind":"ai","origin":"ai","ai":true,"desc":"Documentos que alimentan al RAG.","shape":"icon","icon":"<path class=\"a\" d=\"M32 16C26 12 16 12 9 14V50C16 48 26 48 32 52Z\"/><path d=\"M15 22C19 21 23 21 26 22M15 29C19 28 23 28 26 29\"/><g class=\"m-page\"><path class=\"b\" d=\"M32 16C38 12 48 12 55 14V50C48 48 38 48 32 52Z\"/><path d=\"M38 22C41 21 45 21 49 22M38 29C41 28 45 28 49 29\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-119.2 -62 238.4 156.5\" role=\"img\" aria-label=\"Fuente de conocimiento\"><g data-node=\"n\" data-icon=\"knowledge\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M32 16C26 12 16 12 9 14V50C16 48 26 48 32 52Z\"/><path d=\"M15 22C19 21 23 21 26 22M15 29C19 28 23 28 26 29\"/><g class=\"m-page\"><path class=\"b\" d=\"M32 16C38 12 48 12 55 14V50C48 48 38 48 32 52Z\"/><path d=\"M38 22C41 21 45 21 49 22M38 29C41 28 45 28 49 29\"/></g></svg><text class=\"nm\" y=\"42\">Fuente de conocimiento</text><text class=\"st\" y=\"55\">«ai:knowledge»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-154 -64 308 128\" role=\"img\" aria-label=\"Fuente de conocimiento\"><g data-node=\"n\" data-icon=\"knowledge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"102.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-116\" y=\"-26\" width=\"232\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"88\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><path class=\"a\" d=\"M32 16C26 12 16 12 9 14V50C16 48 26 48 32 52Z\"/><path d=\"M15 22C19 21 23 21 26 22M15 29C19 28 23 28 26 29\"/><g class=\"m-page\"><path class=\"b\" d=\"M32 16C38 12 48 12 55 14V50C48 48 38 48 32 52Z\"/><path d=\"M38 22C41 21 45 21 49 22M38 29C41 28 45 28 49 29\"/></g></svg><text class=\"ckw\" y=\"-4\">«ai:knowledge»</text><text class=\"cnm\" y=\"12\">Fuente de conocimiento</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-154 -64 308 128\" role=\"img\" aria-label=\"Fuente de conocimiento\"><g data-node=\"n\" data-icon=\"knowledge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"102.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-116\" y=\"-26\" width=\"232\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M95.5 -18H101L105 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H95.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M101 -18V-15a1 1 0 0 0 1 1H105\"/><text class=\"ckw\" y=\"-4\">«ai:knowledge»</text><text class=\"cnm\" y=\"12\">Fuente de conocimiento</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-154 -64 308 128\" role=\"img\" aria-label=\"Fuente de conocimiento\"><g data-node=\"n\" data-icon=\"knowledge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"102.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-116\" y=\"-26\" width=\"232\" height=\"52\" rx=\"3\"/><path class=\"cgl\" d=\"M95.5 -18H101L105 -14V-4.5a1.5 1.5 0 0 1-1.5 1.5H95.5a1.5 1.5 0 0 1-1.5-1.5V-16.5a1.5 1.5 0 0 1 1.5-1.5Z\"/><path class=\"cgl-l\" d=\"M101 -18V-15a1 1 0 0 0 1 1H105\"/><text class=\"cnm\" y=\"4\">Fuente de conocimiento</text></g></svg>"}},{"st":"ai:guardrail","name":"Guardrail","ext":"Constraint","kind":"ai","origin":"ai","ai":true,"desc":"Filtra entradas y salidas: PII, políticas, formato.","shape":"icon","icon":"<rect class=\"b\" x=\"13\" y=\"20\" width=\"6\" height=\"34\"/><rect class=\"b\" x=\"45\" y=\"20\" width=\"6\" height=\"34\"/><g class=\"m-boom\"><rect class=\"w\" x=\"8\" y=\"22\" width=\"48\" height=\"11\"/><path class=\"i n\" d=\"M14 22h6l-6 11H8ZM26 22h6l-6 11h-6ZM38 22h6l-6 11h-6ZM50 22h6l-6 11h-6Z\"/><rect x=\"8\" y=\"22\" width=\"48\" height=\"11\"/></g><path d=\"M10 54H54\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-82.69999999999999 -62 165.39999999999998 156.5\" role=\"img\" aria-label=\"Guardrail\"><g data-node=\"n\" data-icon=\"guard\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"13\" y=\"20\" width=\"6\" height=\"34\"/><rect class=\"b\" x=\"45\" y=\"20\" width=\"6\" height=\"34\"/><g class=\"m-boom\"><rect class=\"w\" x=\"8\" y=\"22\" width=\"48\" height=\"11\"/><path class=\"i n\" d=\"M14 22h6l-6 11H8ZM26 22h6l-6 11h-6ZM38 22h6l-6 11h-6ZM50 22h6l-6 11h-6Z\"/><rect x=\"8\" y=\"22\" width=\"48\" height=\"11\"/></g><path d=\"M10 54H54\"/></svg><text class=\"nm\" y=\"42\">Guardrail</text><text class=\"st\" y=\"55\">«ai:guardrail»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-116 -64 232 128\" role=\"img\" aria-label=\"Guardrail\"><g data-node=\"n\" data-icon=\"guard\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"68.64\" ry=\"4\"/><rect class=\"cbox\" x=\"-78\" y=\"-26\" width=\"156\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"50\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"b\" x=\"13\" y=\"20\" width=\"6\" height=\"34\"/><rect class=\"b\" x=\"45\" y=\"20\" width=\"6\" height=\"34\"/><g class=\"m-boom\"><rect class=\"w\" x=\"8\" y=\"22\" width=\"48\" height=\"11\"/><path class=\"i n\" d=\"M14 22h6l-6 11H8ZM26 22h6l-6 11h-6ZM38 22h6l-6 11h-6ZM50 22h6l-6 11h-6Z\"/><rect x=\"8\" y=\"22\" width=\"48\" height=\"11\"/></g><path d=\"M10 54H54\"/></svg><text class=\"ckw\" y=\"-4\">«ai:guardrail»</text><text class=\"cnm\" y=\"12\">Guardrail</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Guardrail\"><g data-node=\"n\" data-icon=\"guard\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"ckw\" y=\"-4\">«ai:guardrail»</text><text class=\"cnm\" y=\"12\">Guardrail</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-104 -64 208 128\" role=\"img\" aria-label=\"Guardrail\"><g data-node=\"n\" data-icon=\"guard\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"58.08\" ry=\"4\"/><rect class=\"cbox\" x=\"-66\" y=\"-26\" width=\"132\" height=\"52\" rx=\"3\"/><text class=\"cnm\" y=\"4\">Guardrail</text></g></svg>"}},{"st":"ai:judge","name":"Evaluador","ext":"Component","kind":"ai","origin":"ai","ai":true,"desc":"Mide la calidad con LLM-judge, tests y métricas.","shape":"icon","icon":"<rect class=\"a\" x=\"13\" y=\"12\" width=\"38\" height=\"44\" rx=\"3\"/><rect class=\"b\" x=\"24\" y=\"8\" width=\"16\" height=\"8\" rx=\"2\"/><path class=\"m-k1\" d=\"M20 28l3 3 6-6\"/><path d=\"M33 28H44\"/><path class=\"m-k2\" d=\"M20 41l3 3 6-6\"/><path d=\"M33 41H44\"/>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-72.4 -62 144.8 156.5\" role=\"img\" aria-label=\"Evaluador\"><g data-node=\"n\" data-icon=\"judge\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"13\" y=\"12\" width=\"38\" height=\"44\" rx=\"3\"/><rect class=\"b\" x=\"24\" y=\"8\" width=\"16\" height=\"8\" rx=\"2\"/><path class=\"m-k1\" d=\"M20 28l3 3 6-6\"/><path d=\"M33 28H44\"/><path class=\"m-k2\" d=\"M20 41l3 3 6-6\"/><path d=\"M33 41H44\"/></svg><text class=\"nm\" y=\"42\">Evaluador</text><text class=\"st\" y=\"55\">«ai:judge»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Evaluador\"><g data-node=\"n\" data-icon=\"judge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><svg class=\"ic\" x=\"40\" y=\"-21\" width=\"19\" height=\"19\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"13\" y=\"12\" width=\"38\" height=\"44\" rx=\"3\"/><rect class=\"b\" x=\"24\" y=\"8\" width=\"16\" height=\"8\" rx=\"2\"/><path class=\"m-k1\" d=\"M20 28l3 3 6-6\"/><path d=\"M33 28H44\"/><path class=\"m-k2\" d=\"M20 41l3 3 6-6\"/><path d=\"M33 41H44\"/></svg><text class=\"ckw\" y=\"-4\">«ai:judge»</text><text class=\"cnm\" y=\"12\">Evaluador</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Evaluador\"><g data-node=\"n\" data-icon=\"judge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"47\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"44\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"44\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"ckw\" y=\"-4\">«ai:judge»</text><text class=\"cnm\" y=\"12\">Evaluador</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-106 -64 212 128\" role=\"img\" aria-label=\"Evaluador\"><g data-node=\"n\" data-icon=\"judge\" transform=\"translate(0 0)\"><ellipse class=\"sh-e\" cx=\"0\" cy=\"29\" rx=\"59.84\" ry=\"4\"/><rect class=\"cbox\" x=\"-68\" y=\"-26\" width=\"136\" height=\"52\" rx=\"3\"/><rect class=\"cgl\" x=\"47\" y=\"-18\" width=\"11\" height=\"14\" rx=\"1.5\"/><rect class=\"cgl\" x=\"44\" y=\"-15.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><rect class=\"cgl\" x=\"44\" y=\"-9.5\" width=\"6\" height=\"3\" rx=\"0.8\"/><text class=\"cnm\" y=\"4\">Evaluador</text></g></svg>"}},{"st":"ai:hitl","name":"Humano en el loop","ext":"Actor","kind":"ai","origin":"ai","ai":true,"desc":"Una persona aprueba o corrige un paso.","shape":"icon","icon":"<circle class=\"a\" cx=\"25\" cy=\"19\" r=\"8\"/><path class=\"a\" d=\"M10 52C10 40 16 33 25 33S40 40 40 52Z\"/><g class=\"m-badge\"><circle class=\"w\" cx=\"46\" cy=\"42\" r=\"9\"/><path d=\"M41.5 42l3.5 3.5 6-6.5\"/></g>","pres":{"icon":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 156.5\" role=\"img\" aria-label=\"Humano en el loop\"><g data-node=\"n\" data-icon=\"human\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"25\" cy=\"19\" r=\"8\"/><path class=\"a\" d=\"M10 52C10 40 16 33 25 33S40 40 40 52Z\"/><g class=\"m-badge\"><circle class=\"w\" cx=\"46\" cy=\"42\" r=\"9\"/><path d=\"M41.5 42l3.5 3.5 6-6.5\"/></g></svg><text class=\"nm\" y=\"42\">Humano en el loop</text><text class=\"st\" y=\"55\">«ai:hitl»</text></g></svg>","decoration":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 156.5\" role=\"img\" aria-label=\"Humano en el loop\"><g data-node=\"n\" data-icon=\"human\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Humano en el loop</text><text class=\"st\" y=\"55\">«ai:hitl»</text></g></svg>","label":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 156.5\" role=\"img\" aria-label=\"Humano en el loop\"><g data-node=\"n\" data-icon=\"human\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Humano en el loop</text><text class=\"st\" y=\"55\">«ai:hitl»</text></g></svg>","none":"<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-101.2 -62 202.4 144\" role=\"img\" aria-label=\"Humano en el loop\"><g data-node=\"n\" data-icon=\"human\" transform=\"translate(0 0)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><circle class=\"a\" cx=\"32\" cy=\"13\" r=\"8\"/><path d=\"M32 21V41M18 28H46M32 41L22 58M32 41L42 58\"/></svg><text class=\"nm\" y=\"42\">Humano en el loop</text></g></svg>"}}];
const REPO_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"euml\" viewBox=\"-130.4 -12 580.9 576.5\" role=\"img\" aria-label=\"Monorepo eUML\"><g data-edge=\"c1\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M60 123 L 60 144 L 152 144 L 152 163\"/><path class=\"hdo\" transform=\"translate(152 164) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"60\" cy=\"144\" r=\"3.4\"/></g><g data-edge=\"c2\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M260 123 L 260 144 L 168 144 L 168 163\"/><path class=\"hdo\" transform=\"translate(168 164) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c3\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M60 123 L 60 144 L -40 144 L -40 303\"/><path class=\"hdo\" transform=\"translate(-40 304) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/><circle class=\"hd\" cx=\"60\" cy=\"144\" r=\"3.4\"/></g><g data-edge=\"c4\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M160 250.5 L 160 303\"/><path class=\"hdo\" transform=\"translate(160 304) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c5\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M160 390.5 L 160 417 L 68 417 L 68 443\"/><path class=\"hdo\" transform=\"translate(68 444) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c6\" data-type=\"dependency\"><path class=\"e e-dash\" d=\"M-40 390.5 L -40 417 L 52 417 L 52 443\"/><path class=\"hdo\" transform=\"translate(52 444) rotate(90)\" d=\"M-8 -4.8L0 0L-8 4.8\"/></g><g data-edge=\"c7\" data-type=\"publish\"><path class=\"e e-publish\" d=\"M186 190 L 347 190\"/><path class=\"hd\" transform=\"translate(354 190) rotate(0)\" d=\"M0 0L-9 -4.2L-9 4.2Z\"/></g><g data-label=\"c7\"><text class=\"lt\" x=\"270\" y=\"182\">publica</text></g><g data-node=\"web\" data-icon=\"web\" transform=\"translate(60 50)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text></svg><text class=\"nm\" y=\"42\">sitio</text><text class=\"st\" y=\"55\">«client:web»</text><text class=\"mt\" y=\"67\">euml.dev</text></g><g data-node=\"editor\" data-icon=\"web\" transform=\"translate(260 50)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"a\" x=\"8\" y=\"12\" width=\"48\" height=\"40\" rx=\"3\"/><path d=\"M8 21H56\"/><circle class=\"i n m-d1\" cx=\"13.5\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d2\" cx=\"18\" cy=\"16.5\" r=\"1.4\"/><circle class=\"i n m-d3\" cx=\"22.5\" cy=\"16.5\" r=\"1.4\"/><text class=\"tx\" x=\"32\" y=\"41\">&lt;/&gt;</text></svg><text class=\"nm\" y=\"42\">editor</text><text class=\"st\" y=\"55\">«client:web»</text><text class=\"mt\" y=\"67\">app.euml.dev</text></g><g data-node=\"react\" data-icon=\"package\" transform=\"translate(160 190)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"nm\" y=\"42\">@euml/react</text><text class=\"st\" y=\"55\">«package»</text></g><g data-node=\"patterns\" data-icon=\"package\" transform=\"translate(-40 330)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"nm\" y=\"42\">@euml/patterns</text><text class=\"st\" y=\"55\">«package»</text></g><g data-node=\"svg\" data-icon=\"package\" transform=\"translate(160 330)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"nm\" y=\"42\">@euml/svg</text><text class=\"st\" y=\"55\">«package»</text></g><g data-node=\"core\" data-icon=\"package\" transform=\"translate(60 470)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><rect class=\"b m-tab2\" x=\"8\" y=\"14\" width=\"20\" height=\"8\"/><rect class=\"a\" x=\"8\" y=\"22\" width=\"48\" height=\"30\"/></svg><text class=\"nm\" y=\"42\">@euml/core</text><text class=\"st\" y=\"55\">«package»</text></g><g data-node=\"npm\" data-icon=\"cloud\" transform=\"translate(380 190)\"><rect class=\"hit-box\" x=\"-28\" y=\"-28\" width=\"56\" height=\"56\"/><ellipse class=\"sh-e\" cx=\"0\" cy=\"21\" rx=\"20.240000000000002\" ry=\"4.4\"/><svg class=\"ic mi\" x=\"-22\" y=\"-22\" width=\"44\" height=\"44\" viewBox=\"0 0 64 64\"><path class=\"a m-drift\" d=\"M18 46H48A10 10 0 0 0 49 26A14 14 0 0 0 23 23A11 11 0 0 0 18 46Z\"/></svg><text class=\"nm\" y=\"42\">npm</text><text class=\"st\" y=\"55\">«external»</text><text class=\"sb\" y=\"67\">registro</text></g></svg>";
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const svgIcon = (body, cls = '') => `<svg class="euml ${cls}" viewBox="0 0 64 64" aria-hidden="true"><svg class="ic" viewBox="0 0 64 64">${body}</svg></svg>`;
const onView = (node, fn, t = .35) => { const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { fn(); io.disconnect(); } }, { threshold: t }); io.observe(node); };

// 01 Contexto: cada capa aparece primero en UML 2.5 y se transforma en eUML, pieza por pieza.
const CAPAS = [
  ['infra', 'Infraestructura', 'dónde corre cada pieza', 'En UML, el CDN, la base de datos y el bucket son el mismo nodo 3D y solo el texto los distingue. En eUML cada uno tiene su símbolo y se lee de un vistazo.'],
  ['serv', 'Servicios', 'cómo se hablan', 'UML dibuja igual una llamada REST, un evento en cola y un webhook entrante: una flecha de dependencia. eUML los separa por el tipo de trazo.'],
  ['ia', 'Agentes e IA', 'cómo deciden', 'UML no tiene cómo decir agente, modelo, tool, MCP o RAG: todo termina en «component». eUML los nombra y distingue el stream, la llamada a tool y la recuperación.'],
  ['code', 'Código', 'lo de siempre, igual', 'Clases, interfaces y relaciones se quedan exactamente como en UML 2.5. eUML no cambia lo que ya funciona.'],
];
function contexto2() {
  const list = document.querySelector('.lvls'), stage = document.querySelector('.mstage'), fig = document.querySelector('.morph');
  const mu = stage.querySelector('.mu'), me = stage.querySelector('.me');
  list.innerHTML = CAPAS.map(([id, n, d], k) => `<li><button type="button" data-k="${k}"><small>0${k + 1}</small><b>${n}</b><span>${d}</span><span class="bar"><i></i></span></button></li>`).join('');
  let cur = -1, timers = [], auto = true;
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function show(k, manual) {
    clear(); cur = k; if (manual) auto = false;
    const [id, n, , txt] = CAPAS[k];
    list.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k));
    fig.querySelector('.mlayer').textContent = `0${k + 1} ${n}`;
    fig.querySelector('.mcap').textContent = txt;
    mu.innerHTML = LAYERS[`${id}-uml`]; me.innerHTML = LAYERS[id];
    // Cada pieza se transforma con un pequeño desfase, en el orden en que aparece en el modelo.
    me.querySelectorAll('[data-node],[data-edge],[data-label],[data-edge-loop]').forEach((n2, i) => n2.style.setProperty('--d', `${(i % 9) * .09}s`));
    mu.querySelectorAll('[data-node],[data-edge],[data-label]').forEach((n2, i) => n2.style.setProperty('--d', `${(i % 9) * .09}s`));
    stage.classList.remove('to-e'); fig.classList.remove('morphing', 'done');
    fig.querySelector('.mu-l').classList.add('on'); fig.querySelector('.me-l').classList.remove('on');
    const bar = list.querySelector('.on .bar i'); bar.style.transition = 'none'; bar.style.width = '0';
    if (reducedMotion()) { stage.classList.add('to-e'); fig.classList.add('done'); return; }
    stage.getBoundingClientRect();
    bar.style.transition = 'width 7.6s linear'; bar.style.width = '100%';
    later(() => { stage.classList.add('to-e'); fig.classList.add('morphing'); fig.querySelector('.me-l').classList.add('on'); fig.querySelector('.mu-l').classList.remove('on'); }, 1800);
    if (auto) later(() => show((k + 1) % CAPAS.length), 7600);
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(+b.dataset.k, true); });
  // Un clic sobre el diagrama alterna entre las dos notaciones.
  stage.addEventListener('click', () => { clear(); stage.classList.toggle('to-e'); const e2 = stage.classList.contains('to-e'); fig.querySelector('.me-l').classList.toggle('on', e2); fig.querySelector('.mu-l').classList.toggle('on', !e2); });
  show(0);
}

// 02 Catálogo: pestañas por grupo, búsqueda, cuadrícula con nombre y una ficha con su código.
const GROUPS = [['all', 'Todos'], ['ai', 'Agentes e IA'], ['people', 'Personas'], ['service', 'Servicios'], ['data', 'Datos'], ['uml', 'UML clásico']];
const GNAME = { ai: 'Agentes e IA', people: 'Personas y clientes', service: 'Servicios e infraestructura', data: 'Datos', uml: 'UML clásico' };
const PRES = [['icon', 'ícono'], ['decoration', 'decoración'], ['label', 'etiqueta'], ['none', 'caja']];
function catalogo2() {
  const tabs = document.querySelector('.inv-tabs'), grid = document.querySelector('.inv-grid'), q = document.querySelector('.inv-search input');
  let group = 'ai', list = [], idx = 0;
  tabs.innerHTML = GROUPS.map(([k, n]) => `<button type="button" data-g="${k}">${n}<small>${k === 'all' ? CATALOG.length : CATALOG.filter((s) => s.kind === k).length}</small></button>`).join('');
  const $ = (s) => document.querySelector(s);
  function render() {
    const term = q.value.trim().toLowerCase();
    list = CATALOG.filter((s) => (group === 'all' || s.kind === group) && (!term || s.name.toLowerCase().includes(term) || s.st.includes(term)));
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.g === group));
    grid.innerHTML = list.map((s, i) => `<button type="button" class="card" data-i="${i}">${svgIcon(s.icon)}<b>${s.name}</b><span>«${s.st}»</span></button>`).join('');
    select(Math.min(idx, Math.max(0, list.length - 1)));
  }
  function select(i) {
    idx = i; const s = list[i]; if (!s) return;
    grid.querySelectorAll('.card').forEach((c, j) => c.classList.toggle('on', j === i));
    $('.ic-k').textContent = GNAME[s.kind]; $('.ic-n').textContent = s.name; $('.ic-st').textContent = `«${s.st}»`;
    $('.ic-d').textContent = s.desc; $('.ic-ext').textContent = s.ext; $('.ic-g').textContent = s.kind;
    $('.ic-or').textContent = { uml: 'UML 2.5', euml: 'eUML', ai: 'eUML, IA', ext: 'extendido' }[s.origin] ?? s.origin;
    $('.ic-fig').innerHTML = s.pres.icon;
    const same = s.shape && s.shape !== 'icon';
    $('.ic-pres').innerHTML = same ? '<p class="only">Forma de UML 2.5: se dibuja igual en las cuatro presentaciones.</p>'
      : PRES.map(([p, t]) => `<figure><div class="pv">${s.pres[p]}</div><figcaption>${t}</figcaption></figure>`).join('');
    const id = s.name.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
    $('.cd-f').textContent = `simbolos/${id}.euml`;
    $('.cd-b').innerHTML = `<span class="c">// «${s.st}» extiende ${s.ext}</span>\n<span class="k">${s.st}</span> ${id}\n\n<span class="c">// en el documento</span>\n{ <span class="k">"stereotype"</span>: "${s.st}", <span class="k">"name"</span>: "${s.name}" }`;
    grid.querySelector('.card.on')?.scrollIntoView({ block: 'nearest' });
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { group = b.dataset.g; idx = 0; render(); } });
  grid.addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c) select(+c.dataset.i); });
  q.addEventListener('input', () => { idx = 0; render(); });
  $('.nb.prev').addEventListener('click', () => select((idx - 1 + list.length) % list.length));
  $('.nb.next').addEventListener('click', () => select((idx + 1) % list.length));
  render();
}

// 03 Patrones
const PATTERNS = [['P-01', 'Agente con tools', 'agentes', 'ready'], ['P-02', 'RAG básico', 'recuperación'], ['P-03', 'Supervisor multi-agente', 'multi-agente'], ['P-04', 'Aprobación humana', 'control'],
  ['P-05', 'Router de intención', 'agentes'], ['P-06', 'Memoria a largo plazo', 'memoria'], ['P-07', 'Evaluación con LLM-judge', 'calidad'], ['P-08', 'Guardrails de entrada y salida', 'control'],
  ['', 'Cola de trabajos', 'clásico, por venir', 'next'], ['', 'API gateway', 'clásico, por venir', 'next'], ['', 'CQRS', 'clásico, por venir', 'next'], ['', 'Event sourcing', 'clásico, por venir', 'next']];

// 03 Patrones: cada patrón como lámina. Escena al centro, propósito a la izquierda, pasos y notación a la derecha.
const PAT = [
  { c: 'P-01', k: 'agentes', t: 'Agente con tools', s: 'sceneTools', f: 'agente-con-tools.euml',
    d: 'Una tarea grande se resuelve por partes: en cada paso el agente toma la herramienta justa.',
    st: ['Recibe una tarea demasiado grande para un solo paso.', 'En cada paso el modelo elige la tool que hace falta.', 'Junta los resultados y entrega la tarea resuelta.'],
    n: 'patrón "Agente con tools" {\n  ai:agent agente\n  ai:llm modelo\n  ai:tool buscar, calcular, escribir\n  modelo -stream-> agente : "tokens"\n  agente -tool-> buscar : "tool_use"\n}' },
  { c: 'P-02', k: 'recuperación', t: 'RAG básico', s: 'sceneRag', f: 'rag-basico.euml',
    d: 'Recupera los fragmentos más relevantes y los pasa como contexto antes de generar.',
    st: ['Los documentos se parten en fragmentos y se indexan.', 'La pregunta trae solo los fragmentos más cercanos.', 'El modelo responde con ese contexto delante.'],
    n: 'patrón "RAG básico" {\n  ai:agent agente\n  ai:knowledge documentos\n  ai:embedding embeddings\n  ai:vector-store índice\n  documentos -data-> embeddings : "chunks"\n  índice -retrieve-> agente : "top-k"\n}' },
  { c: 'P-03', k: 'multi-agente', t: 'Supervisor multi-agente', s: 'sceneSupervisor', f: 'supervisor.euml',
    d: 'Un orquestador reparte subtareas entre agentes especialistas y une sus resultados.',
    st: ['El supervisor divide el trabajo en partes.', 'Cada especialista resuelve la suya en paralelo.', 'El supervisor revisa y une los resultados.'],
    n: 'patrón "Supervisor multi-agente" {\n  ai:orchestrator supervisor\n  ai:agent investigador, redactor\n  supervisor -delegate-> investigador\n  supervisor -delegate-> redactor\n  redactor -sync-> supervisor : "borrador"\n}' },
  { c: 'P-04', k: 'control', t: 'Aprobación humana', s: 'sceneApproval', f: 'aprobacion-humana.euml',
    d: 'Una persona revisa y aprueba las acciones sensibles antes de ejecutarlas.',
    st: ['El agente propone una acción sensible.', 'Una persona la revisa y decide.', 'Solo lo aprobado se ejecuta.'],
    n: 'patrón "Aprobación humana" {\n  ai:agent agente\n  ai:hitl revisor\n  ai:tool pagos\n  agente -sync-> revisor : "propuesta"\n  revisor -tool-> pagos : "aprobado"\n}' },
];
function patrones3() {
  const art = PAT.map((p) => KIT.sk(KIT[p.s]()));
  // Recorte común a las cuatro escenas: quita el aire de arriba sin cortar ninguna.
  const VB = '0 24 320 540';
  const box = document.querySelector('.pcards'), fig = document.querySelector('.pt-fig'), $p = (q) => document.querySelector(`.pt ${q}`);
  // Lo que todavía no existe: los patrones clásicos. P-05 a P-08 ya están publicados (sin escena ilustrada), así que no van aquí.
  const next = PATTERNS.filter(([, , , st]) => st === 'next');
  box.innerHTML = PAT.map((p, k) => `<button class="pc" type="button" data-k="${k}"><svg viewBox="0 40 320 380" aria-hidden="true">${art[k]}</svg><span class="tx"><small>${p.c}</small><b>${p.t}</b><span class="pd">${p.d}</span><span class="bar"><i></i></span></span></button>`).join('')
    ;
  document.querySelector('.pnext').innerHTML = `<span class="pnk">Por venir</span>${next.map(([, t]) => `<span><small>clásico</small>${t}</span>`).join('')}`;
  const cards = [...box.querySelectorAll('.pc[data-k]')];
  let cur = -1, timer;
  const show = (k, manual) => {
    if (k === cur) return;
    cur = k; const p = PAT[k];
    cards.forEach((c, i) => c.classList.toggle('on', i === k));
    const fill = () => {
      fig.innerHTML = `<svg viewBox="${VB}" role="img" aria-label="${p.t}">${art[k]}</svg>`;
      $p('.pt-k').textContent = `${p.c} / ${p.k}`; $p('h3').textContent = p.t; $p('.pt-l p').textContent = p.d;
      $p('.pt-steps').innerHTML = p.st.map((s, i) => `<li><i class="kn">${i + 1}</i><span>${s}</span></li>`).join('');
      $p('.pt-file').textContent = `patrones/${p.f}`; document.querySelector('.pt-open')?.setAttribute('href', `${EUML.editor}/?pattern=${p.c.toLowerCase()}`); $p('.pt-nb pre').textContent = p.n;
      fig.classList.remove('out');
    };
    if (fig.firstChild && !reducedMotion()) { fig.classList.add('out'); setTimeout(fill, 300); } else fill();
    const bar = cards[k].querySelector('.bar i'); bar.style.animation = 'none'; bar.getBoundingClientRect(); bar.style.animation = '';
    clearTimeout(timer);
    if (manual) box.classList.add('manual');
    else if (!reducedMotion()) timer = setTimeout(() => show((k + 1) % PAT.length), 8000);
  };
  cards.forEach((c, i) => c.addEventListener('click', () => show(i, true)));
  document.querySelector('.pt-copy').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(PAT[cur].n); b.textContent = 'Copiado'; } catch { b.textContent = 'No se pudo copiar'; }
    setTimeout(() => (b.textContent = 'Copiar para IA'), 1600);
  });
  show(0);
}

function patrones2() {
  document.querySelector('.pidx').innerHTML = PATTERNS.map(([c, t, k, st]) => `<a class="pi ${st ?? ''}" href="#"><small>${c || '&nbsp;'}</small><b>${t}</b><span>${k}</span></a>`).join('');
  const svg = document.getElementById('lam'), L = lamina(svg);
  onView(svg, () => L.play(), .3);
  requestAnimationFrame(L.tick);
}

// 04 Herramienta: lo que Claude va haciendo aparece en el diagrama, con una línea de flujo entre los dos.
const SCRIPT = [
  ['u', 'diagrama la arquitectura de este repo'],
  ['a', 'Leo el repositorio para encontrar las apps y los paquetes.'],
  ['tool', 'euml.leer_repo', '(apps/, packages/)', '2 apps encontradas: sitio y editor', ['web', 'editor']],
  ['tool', 'euml.inferir', '(package.json)', '4 paquetes y sus dependencias', ['react', 'patterns', 'svg', 'core'], ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']],
  ['tool', 'euml.diagramar', '(arquitectura.euml)', 'publica @euml/react en npm', ['npm'], ['c7']],
  ['a', 'Listo: arquitectura.euml tiene 7 nodos y 7 conectores. Ábrelo en el editor.'],
];
function herramienta2() {
  const dg = document.querySelector('.dev-dg'), log = document.querySelector('.cc-log'), flow = document.querySelector('.flow'), dev = document.querySelector('.dev2');
  const typed = document.querySelector('.cc-typed'), st = document.querySelector('.dev-st');
  dg.innerHTML = REPO_SVG;
  const svg = dg.querySelector('svg');
  const hideAll = () => svg.querySelectorAll('[data-node],[data-edge],[data-label]').forEach((n) => n.classList.add('off'));
  const reveal = (nodes = [], edges = []) => {
    nodes.forEach((id, i) => setTimeout(() => svg.querySelector(`[data-node="${id}"]`)?.classList.remove('off'), i * 160));
    edges.forEach((id, i) => setTimeout(() => svg.querySelectorAll(`[data-edge="${id}"],[data-label="${id}"]`).forEach((n) => n.classList.remove('off')), 300 + i * 120));
  };
  // Línea de flujo: sale del renglón de la tool, cruza el hueco y llega al primer nodo que agrega.
  function link(row, target) {
    flow.replaceChildren();
    const R = dev.getBoundingClientRect(), a = row.getBoundingClientRect(), t = svg.querySelector(`[data-node="${target}"]`)?.getBoundingClientRect();
    if (!t) return;
    // Llega al borde del panel del diagrama, a la altura del nodo, sin cruzar el dibujo.
    const fig = dev.querySelector('.dev-fig').getBoundingClientRect();
    const x0 = a.right - R.left + 8, y0 = a.top + a.height / 2 - R.top, x1 = fig.left - R.left - 4, y1 = t.top + t.height / 2 - R.top, mx = (dev.querySelector('.cc').getBoundingClientRect().right - R.left) + 32;
    const d = `M${x0} ${y0}H${mx}V${y1}H${x1}`;
    const p = el('path', { class: 'fl', d }, flow);
    el('circle', { class: 'fd', cx: x0, cy: y0, r: 3 }, flow);
    el('path', { class: 'fd', d: `M${x1} ${y1}l-8 -4.5v9z` }, flow);
    const pk = el('rect', { class: 'fp', x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 }, flow), len = p.getTotalLength(), t0 = performance.now();
    const step = (now) => { const u = Math.min(1, (now - t0) / 900), q = p.getPointAtLength(u * len); pk.setAttribute('transform', `translate(${q.x} ${q.y})`); if (u < 1 && pk.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const line = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; log.appendChild(d); return d; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function type(text) { typed.textContent = ''; for (const ch of text) { typed.textContent += ch; await wait(32); } await wait(350); typed.textContent = ''; }
  async function run() {
    for (;;) {
      log.replaceChildren(); flow.replaceChildren(); hideAll(); st.textContent = 'esperando';
      await wait(600);
      for (const s of SCRIPT) {
        if (s[0] === 'u') { await type(s[1]); line('u', `&gt; ${s[1]}`); await wait(500); }
        else if (s[0] === 'a') { line('a', s[1]); await wait(900); }
        else {
          const [, name, args, res, nodes, edges] = s;
          const row = line('a tool', `<span><b>${name}</b>${args}</span>`); row.classList.add('on'); st.textContent = name;
          await wait(500); line('r', res);
          link(row, nodes[0]); await wait(700); reveal(nodes, edges); await wait(1500); row.classList.remove('on');
        }
      }
      st.textContent = 'listo'; flow.replaceChildren();
      await wait(7000);
    }
  }
  if (reducedMotion()) { SCRIPT.forEach((s) => s[0] === 'u' ? line('u', `&gt; ${s[1]}`) : s[0] === 'a' ? line('a', s[1]) : (line('a tool', `<b>${s[1]}</b>${s[2]}`), line('r', s[3]))); st.textContent = 'listo'; }
  else { hideAll(); onView(dev, run, .4); }
  // Una extensión: cuatro estereotipos con su metaclase.
  document.querySelector('.map').innerHTML = ['ai:agent', 'ai:llm', 'ai:tool', 'ai:guardrail'].map((x) => CATALOG.find((s) => s.st === x))
    .map((s) => `<li>${svgIcon(s.icon)}<b>«${s.st}»</b><span>extiende ${s.ext}</span></li>`).join('');
  // Hoja de ruta como máquina de estados.
  const sm = document.querySelector('.sm');
  const ST = [['Kit y notación 0.3', 'hecho', 'hecho'], ['Editor', 'en curso', 'curso'], ['Sitio y patrones', 'en curso', 'curso'], ['Librerías npm', 'core, svg, react', ''], ['MCP para Claude', 'por venir', ''], ['Perfiles propios', 'por venir', '']];
  el('circle', { class: 'ini', cx: 10, cy: 40, r: 7 }, sm);
  ST.forEach(([n, s, c], k) => {
    const col = k % 3, row = Math.floor(k / 3), x = 40 + col * 200, y = 14 + row * 110, w = 160;
    if (k === 0) { el('path', { class: 'tr', d: `M17 40H${x - 8}` }, sm); el('path', { class: 'th', d: `M${x} 40l-9 -4.5v9z` }, sm); }
    el('rect', { class: `s ${c}`, x, y, width: w, height: 52, rx: 14 }, sm);
    el('text', { class: `sn${c === 'hecho' ? ' hecho-t' : ''}`, x: x + w / 2, y: y + 23 }, sm).textContent = n;
    el('text', { class: `ss${c === 'hecho' ? ' hecho-t' : ''}`, x: x + w / 2, y: y + 39 }, sm).textContent = s;
    if (k < ST.length - 1) {
      const nx = k === 2 ? 40 + 160 / 2 : 40 + (col + 1) * 200;
      if (k === 2) { el('path', { class: 'tr', d: `M${x + w / 2} ${y + 52}V${y + 70}H${nx}V${y + 102}` }, sm); el('path', { class: 'th', d: `M${nx} ${y + 110}l-4.5 -9h9z` }, sm); }
      else { el('path', { class: 'tr', d: `M${x + w} ${y + 26}H${nx - 8}` }, sm); el('path', { class: 'th', d: `M${nx} ${y + 26}l-9 -4.5v9z` }, sm); }
    }
  });
}


// 05 Planes: tres clases. Arriba de cada una su escena: un plano propio, un equipo alrededor del plano, la empresa con su servidor.
const PLANS3 = [
  // Planes. Sin opción anual.
  { n: 'Gratis', tag: '', price: '$0', per: 'para siempre', own: ['+ editor: completo', '+ descripciones: en cada pieza', '+ guardar: .euml en tu equipo', '+ nube: 3 diagramas', '+ exportar: solo .euml', '+ MCP: con tus diagramas en la nube'], inh: [], op: ['+ empezar()', 'btn ghost'] },
  { n: 'Pro Personal', tag: '{recomendado}', price: '$8', per: 'USD al mes', own: ['+ nube: ilimitada', '+ exportar: PNG, SVG, PDF', '+ documentación: MD, HTML, PDF', '+ MCP: sin límite'], inh: ['^ todo lo de Gratis'], op: ['+ suscribirse()', 'btn'], rec: true },
  { n: 'Team', tag: '', price: '$12', per: 'USD por usuario al mes', own: ['+ usuarios: desde 2', '+ compartir: diagramas', '+ edición: en tiempo real', '+ comentarios: en el diagrama', '+ documentación: publicada y viva'], inh: ['^ todo lo de Pro Personal'], op: ['+ crearEquipo()', 'btn ghost'] },
];
function planScene(k) {
  const { Iso, sh, g, person, rprism, tube, sk } = KIT;
  const I = Iso(150, k === 2 ? 118 : 104), P = I.P;
  const tile = (x, y, top) => I.shadow(x, y, 26, 26, 2) + I.box(x, y, 8, 26, 26, 9, 'w', 'l', 'm') + (top ? top(x, y, 17) : '');
  const wire = (x, y, w, d) => I.box(x, y, 8, w, d, 2, 'd', 'm', 'x');
  const who = (x, y, o, flip) => { const [px, py] = P(x, y); return sh(px, py + 2, 14, 4) + g(px, py, person(o), .78, flip); };
  const dot = (x, y, z) => I.cyl(x + 13, y + 13, z, 6, 6, 'l', 'w');
  const chip = (x, y, z) => I.box(x + 7, y + 7, z, 12, 12, 4, 'd', 'l', 'm');
  const head = (x, y, z) => rprism(I, x + 13, y + 13, z, 15, 15, 9, 4, 'w', 'l', 'm');
  let s = '';
  if (k === 0) {
    s += rprism(I, 0, 0, 0, 120, 96, 8, 12, 'w', 'l', 'm');
    s += I.faceT(-46, -36, 8, '<rect class="dash" x="0" y="0" width="30" height="30" rx="5"/>');
    s += wire(-16, -10, 30, 3) + tile(-42, -24, dot) + tile(14, -24, head);
    s += who(84, 46, { armF: [110, 30], armB: [-10, 10] }, true);
  } else if (k === 1) {
    s += rprism(I, 0, 0, 0, 160, 124, 8, 14, 'w', 'l', 'm');
    s += wire(-40, -38, 64, 3) + wire(-53, -25, 3, 58) + wire(-40, 27, 64, 3) + wire(38, -25, 3, 58);
    s += tile(-66, -50, head) + tile(24, -50, chip) + tile(-66, 14, dot) + tile(24, 14, dot);
    s += who(104, 30, { armF: [140, 20], armB: [-10, 10] }, true);
  } else {
    s += rprism(I, 0, 0, 0, 172, 136, 8, 14, 'w', 'l', 'm');
    s += I.shadow(-82, -64, 30, 26, 3) + I.box(-82, -64, 8, 30, 26, 40, 'w', 'l', 'm');
    for (let j = 0; j < 2; j++) s += I.recR(-52, -38, 8, 4, 12 + j * 14, 18, 4, 1.2, 'k', 'd');
    s += I.faceT(-6, -10, 8, '<rect class="dash" x="0" y="0" width="74" height="74" rx="10"/>');
    s += wire(-24, -40, 64, 3) + wire(13, -27, 3, 50) + wire(-24, 37, 30, 3);
    s += tile(-46, -52, head) + tile(42, -52, chip) + tile(2, 2, dot) + tile(42, 26, dot) + tile(-46, 22, chip);
    const [lx, ly] = P(66, -60, 8);
    s += tube(`M${lx - 7},${ly - 10} V${ly - 18} A7,7 0 0 1 ${lx + 7},${ly - 18} V${ly - 10}`, 6, 'm') + I.box(58, -66, 8, 16, 12, 14, 'd', 'l', 'm');
    s += who(-42, 94, { armF: [100, 30], armB: [-20, 10] }, false) + who(118, 32, { armF: [140, 20], armB: [-10, 10] }, true);
  }
  return sk(s);
}
function planes3() {
  const box = document.querySelector('.plans3');
  box.innerHTML = PLANS3.map((p, k) => `<article class="plan${p.rec ? ' rec' : ''}"><div class="pl-art isox"><svg viewBox="0 0 300 200" role="img" aria-label="Plan ${p.n}">${planScene(k)}</svg></div>
      <div class="pl-h"><small>«plan»</small><b>${p.n}</b><em>${p.tag || '&nbsp;'}</em></div>
      <div class="pl-p"><b>${p.price}</b><span>${p.per}</span></div>
      <ul class="pl-a">${p.inh.map((a) => `<li class="inh">${a}</li>`).join('')}${p.own.map((a) => `<li>${a.replace(/^(\+ [^:]+:)/, '<b>$1</b>')}</li>`).join('')}</ul>
      <div class="pl-o"><code>operaciones</code><a class="${p.op[1]}" href="${k === 0 ? EUML.editor : `${EUML.editor}/?upgrade=${k === 1 ? 'pro' : 'team'}`}">${p.op[0]}</a></div></article>`).join('')
    + '<div class="plnote">Todos los planes usan el mismo formato: un archivo .euml guardado en tu equipo se abre en cualquiera de ellos.</div><svg class="plinks" aria-hidden="true"></svg>';
  const links = box.querySelector('.plinks');
  const draw = () => {
    links.replaceChildren();
    const R = box.getBoundingClientRect(), cs = [...box.querySelectorAll('.plan')].map((c) => c.getBoundingClientRect());
    if (cs[1].left - cs[0].right < 30) return;
    for (let k = 1; k < cs.length; k++) {
      const a = cs[k], b = cs[k - 1], y = a.top + 120 - R.top, x0 = a.left - R.left, x1 = b.right - R.left;
      el('path', { class: 'gl', d: `M${x0} ${y}H${x1 + 15}` }, links);
      el('path', { class: 'gen', d: `M${x1} ${y}l15 -8v16z` }, links);
      el('text', { class: 'gt', x: (x0 + x1) / 2 + 7, y: y - 12 }, links).textContent = 'hereda de';
    }
    const n = box.querySelector('.plnote').getBoundingClientRect(), e = cs[2];
    el('path', { class: 'an', d: `M${n.left - R.left + 40} ${n.top - R.top}V${e.bottom - R.top}` }, links);
  };
  draw(); addEventListener('resize', draw);
}

// Cierre: la plataforma del plano con huecos punteados; una pieza ya puesta, otra a punto de bajar y el cajetín en la esquina.
function cierre4() {
  const { Iso, sh, g, person, rprism, tube, sk } = KIT;
  const I = Iso(0, 0), P = I.P;
  const tile = (x, y, z = 10) => (z === 10 ? I.shadow(x, y, 34, 34, 2) : '') + I.box(x, y, z, 34, 34, 11, 'w', 'l', 'm');
  const slot = (x, y) => I.faceT(x, y, 10, '<rect class="dash" x="0" y="0" width="34" height="34" rx="6"/>');
  const ghost = (d) => I.faceT(0, 0, 10, `<path class="dash" d="${d}"/>`);
  let s = rprism(I, 120, 90, 0, 300, 240, 10, 20, 'w', 'l', 'm');
  s += ghost('M54 32H146M163 49V137M146 154H54M37 137V49M180 32H230');
  [[0, 0], [126, 0], [126, 122], [0, 122], [210, 0]].forEach(([x, y]) => { s += slot(x + 20, y + 15); });
  s += tile(20, 15) + I.extT(28, 23, 21, '<rect x="0" y="0" width="18" height="18" rx="5"/>', 4, 'w', 'm');
  s += `<g class="bob">${tile(146, 15, 56)}${I.cyl(163, 32, 67, 8, 8, 'l', 'w')}</g>`;
  const [ax, ay] = P(163, 32, 12);
  s += `<path class="t" d="M${ax - 14},${ay - 22} v10 M${ax},${ay - 26} v12 M${ax + 14},${ay - 22} v10"/>`;
  // Cajetín en relieve sobre la esquina de la hoja
  s += I.box(196, 168, 10, 64, 40, 4, 'w', 'l', 'm') + I.faceT(196, 168, 14, '<path class="t" d="M0 16H64M30 0V40M30 28H64" style="stroke-width:1.4"/>');
  const [px, py] = P(296, 150);
  const pencil = (F) => `<g transform="translate(${F[0].toFixed(1)},${F[1].toFixed(1)}) rotate(-40)">${tube('M0,0 V-34', 7, 'l')}<path class="o d" d="M-3.5,0 L0,9 L3.5,0Z" style="stroke-width:2"/></g>`;
  s += sh(px, py + 2, 18, 6) + g(px, py, person({ armF: [130, 30], armB: [-10, 10], held: pencil }), 1.15, true);
  const host = document.querySelector('.cl4-art');
  host.innerHTML = `<svg viewBox="0 0 10 10" role="img" aria-label="Una hoja en blanco lista para tu primer diagrama"><g class="scene">${sk(s)}</g></svg>`;
  const svg = host.querySelector('svg'), b = svg.querySelector('.scene').getBBox(), pad = 12;
  svg.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + pad * 2} ${b.height + pad * 2}`);
}

// 05 Planes: tres clases UML; Pro y Enterprise heredan, y muestran lo heredado con ^ como en UML.
const PLANS = [
  { n: 'Gratis', ic: 'actor', tag: '', price: '$0', per: 'para siempre', own: ['+ editor: completo', '+ exportar: SVG, PNG', '+ patrones: todos', '+ proyectos: 3'], inh: [], op: ['+ empezar()', 'btn ghost'] },
  { n: 'Pro', ic: 'actor:users', tag: '{recomendado}', price: 'por definir', per: 'al mes', own: ['+ proyectos: ilimitados', '+ colaboración: sí', '+ exportar: SVG animado'], inh: ['^ editor, patrones'], op: ['+ suscribirse()', 'btn'] },
  { n: 'Enterprise', ic: 'component', tag: '', price: 'a la medida', per: 'anual', own: ['+ perfiles: propios', '+ MCP: privado', '+ SSO y soporte'], inh: ['^ todo lo de Pro'], op: ['+ hablarConVentas()', 'btn ghost'] },
];
function planes2() {
  const box = document.querySelector('.plans2');
  box.innerHTML = PLANS.map((p) => {
    const ic = CATALOG.find((s) => s.st === p.ic)?.icon ?? '';
    return `<article class="pc"><div class="pc-h">${svgIcon(ic)}<small>«plan»</small><b>${p.n}</b><em>${p.tag || '&nbsp;'}</em></div>
      <div class="pc-p"><b>${p.price}</b><span>${p.per}</span></div>
      <ul>${p.inh.map((a) => `<li class="inh">${a}</li>`).join('')}${p.own.map((a) => `<li>${a.replace(/^(\+ [^:]+:)/, '<b>$1</b>')}</li>`).join('')}</ul>
      <div class="pc-o"><code>operaciones</code><a class="${p.op[1]}" href="#">${p.op[0]}</a></div></article>`;
  }).join('') + '<div class="pnote">Hablemos: perfiles propios, servidor MCP privado y SSO para tu equipo.</div><svg class="plinks" aria-hidden="true"></svg>';
  const links = box.querySelector('.plinks');
  const draw = () => {
    links.replaceChildren();
    const R = box.getBoundingClientRect(), cs = [...box.querySelectorAll('.pc')].map((c) => c.getBoundingClientRect());
    for (let k = 1; k < cs.length; k++) {
      const a = cs[k], b = cs[k - 1], y = a.top + a.height * .36 - R.top, x0 = a.left - R.left, x1 = b.right - R.left;
      el('path', { class: 'gl', d: `M${x0} ${y}H${x1 + 15}` }, links);
      el('path', { class: 'gen', d: `M${x1} ${y}l15 -8v16z` }, links);
      el('text', { class: 'gt', x: (x0 + x1) / 2 + 7, y: y - 12 }, links).textContent = 'hereda de';
    }
    const n = box.querySelector('.pnote').getBoundingClientRect(), e = cs[2];
    el('path', { class: 'an', d: `M${n.left - R.left + 40} ${n.top - R.top}V${e.bottom - R.top}` }, links);
  };
  draw(); addEventListener('resize', draw);
}

// Cierre: una secuencia UML; los mensajes son las acciones de la página.
function cierre() {
  const svg = document.querySelector('.seq-s'), btns = document.querySelector('.seq-b');
  const PX = [150, 450, 750], heads = [['tú', '«actor»', 'actor'], ['editor', '«client:web»', 'client:web'], ['tu IA', '«ai:llm»', 'ai:llm']];
  heads.forEach(([n, s, st], k) => {
    const x = PX[k], g = el('g', {}, svg);
    el('rect', { class: 'ph', x: x - 80, y: 0, width: 160, height: 64, rx: 4 }, g);
    const ic = el('svg', { class: 'ic', x: x - 70, y: 14, width: 34, height: 34, viewBox: '0 0 64 64' }, g); ic.innerHTML = CATALOG.find((c) => c.st === st)?.icon ?? '';
    el('text', { class: 'pn', x: x + 14, y: 30 }, g).textContent = n;
    el('text', { class: 'ps', x: x + 14, y: 46 }, g).textContent = s;
    el('line', { class: 'll', x1: x, x2: x, y1: 64, y2: 392 }, g);
  });
  el('rect', { class: 'act', x: 444, y: 112, width: 12, height: 86 }, svg);
  el('rect', { class: 'act', x: 744, y: 240, width: 12, height: 86 }, svg);
  const M = [
    [0, 1, 120, false, 'Abrir el editor', 'btn'], [1, 0, 190, true, 'diagrama.euml'],
    [0, 2, 250, false, 'Ver patrones', 'btn ghost'], [2, 0, 320, true, 'entiende tu arquitectura'],
  ];
  const parts = M.map(([a, b, y, r, label, btn], k) => {
    const x0 = PX[a] + (a < b ? 6 : -6), x1 = PX[b] + (a < b ? -6 : 6), dir = x1 > x0 ? 1 : -1;
    const g = el('g', { class: 'fo', style: `--d:${.3 + k * .5}s` }, svg);
    const p = el('path', { class: `m${r ? ' r' : ''}`, d: `M${x0} ${y}H${x1}` }, g);
    if (r) el('path', { class: 'mho', d: `M${x1 - dir * 10} ${y - 5}L${x1} ${y}L${x1 - dir * 10} ${y + 5}` }, g);
    else el('path', { class: 'mh', d: `M${x1} ${y}l${-dir * 10} -5v10z` }, g);
    el('text', { class: 'num', x: Math.min(x0, x1) + 4, y: y - 26 }, g).textContent = `${k + 1}:`;
    if (btn) { const a2 = document.createElement('a'); a2.className = btn; a2.href = '#'; a2.textContent = label; a2.style.left = `${((x0 + x1) / 2 / 900) * 100}%`; a2.style.top = `${((y - 22) / 400) * 100}%`; btns.appendChild(a2); }
    else el('text', { class: 'ml', x: (x0 + x1) / 2, y: y - 8 }, g).textContent = label;
    return { p, g };
  });
  svg.classList.add('anim');
  // Un paquete recorre cada mensaje, en orden, una y otra vez.
  const pk = el('rect', { class: 'mh', x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 }, svg);
  onView(svg, () => {
    svg.classList.add('play');
    if (reducedMotion()) { pk.remove(); return; }
    const t0 = performance.now();
    const step = (now) => { const t = ((now - t0) / 1100) % parts.length, k = Math.floor(t), u = t - k, p = parts[k].p, L = p.getTotalLength(), q = p.getPointAtLength(u * L); pk.setAttribute('transform', `translate(${q.x} ${q.y})`); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}

function copiar() {
  document.querySelectorAll('.npm button').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('pnpm add @euml/react'); b.textContent = 'copiado'; } catch { b.textContent = 'no se pudo'; }
    setTimeout(() => (b.textContent = 'copiar'), 1600);
  }));
}

// 01 Contexto: los tres problemas que eUML resuelve, cada uno de UML 2.5 a eUML, y los estándares nuevos con símbolo.
const ICON = (st) => CATALOG.find((s) => s.st === st)?.icon ?? '';
const mini = (st, x, y, s = 40) => `<svg class="ic" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" viewBox="0 0 64 64">${ICON(st)}</svg>`;
const ubox = (x, y, name, w = 96) => `<g><rect class="ub" x="${x - w / 2}" y="${y - 22}" width="${w}" height="44" rx="3"/><text class="us" x="${x}" y="${y - 6}">«component»</text><text class="un" x="${x}" y="${y + 11}">${name}</text></g>`;
const nm = (x, y, t, s) => `<text class="un" x="${x}" y="${y}">${t}</text>${s ? `<text class="us" x="${x}" y="${y + 13}">«${s}»</text>` : ''}`;
const PROBS = [
  ['No se podía dibujar', 'UML no tiene agente, modelo, tool, MCP ni RAG. Todo termina en una caja «component» con un nombre.',
    `${ubox(70, 70, 'agente')}${ubox(190, 70, 'modelo')}${ubox(310, 70, 'tools')}${ubox(130, 150, 'servidor MCP', 120)}${ubox(260, 150, 'índice')}`,
    `${mini('ai:agent', 70, 62)}${nm(70, 98, 'agente', 'ai:agent')}${mini('ai:llm', 190, 62)}${nm(190, 98, 'modelo', 'ai:llm')}${mini('ai:tool', 310, 62)}${nm(310, 98, 'tool', 'ai:tool')}${mini('ai:mcp', 130, 140)}${nm(130, 176, 'MCP', 'ai:mcp')}${mini('ai:vector-store', 260, 140)}${nm(260, 176, 'índice', 'ai:vector-store')}`],
  ['No quedaba claro', 'Una llamada REST, un evento en cola y un webhook se dibujaban con la misma flecha. En eUML el trazo dice cómo se hablan.',
    `${[['REST', 50], ['evento', 105], ['webhook', 160]].map(([t, y]) => `<path class="ue" d="M60 ${y}H320"/><path class="uh" d="M310 ${y - 5}L320 ${y}L310 ${y + 5}"/><text class="ul" x="190" y="${y - 8}">${t}</text>`).join('')}`,
    `${[['REST', 50, 'sync'], ['evento', 105, 'event'], ['webhook', 160, 'webhook']].map(([t, y, k]) => `<path class="ee ${k}" d="M60 ${y}H318"/><path class="eh" d="M320 ${y}l-10 -5v10z"/><text class="ul" x="190" y="${y - 8}">${t}</text><rect class="epk ${k}" y="${y - 4}" width="8" height="8" rx="1"/>`).join('')}`],
  ['Estaba restringido', 'UML separa la infraestructura, los componentes y las clases en diagramas distintos. eUML los junta en una sola vista por capas.',
    `${[['despliegue', 20, 'nodo'], ['componentes', 140, 'componente'], ['clases', 260, 'Clase']].map(([t, x, b]) => `<rect class="uf" x="${x}" y="30" width="110" height="150" rx="2"/><path class="uft" d="M${x} 30h70v14l-8 8h-62z"/><text class="ufl" x="${x + 6}" y="44">${t}</text><rect class="ub" x="${x + 15}" y="92" width="80" height="40" rx="3"/><text class="un" x="${x + 55}" y="116">${b}</text>`).join('')}`,
    `<rect class="uf" x="20" y="20" width="350" height="168" rx="2"/>${[['infraestructura', 34, ['cdn', 'datastore']], ['servicios', 86, ['component', 'queue']], ['IA', 138, ['ai:agent', 'ai:llm']]].map(([t, y, ics]) => `<rect class="band" x="28" y="${y}" width="334" height="44" rx="2"/><text class="ufl" x="38" y="${y + 26}">${t}</text>${ics.map((st, i) => mini(st, 220 + i * 70, y + 22, 30)).join('')}`).join('')}<path class="ee sync" d="M255 64V96M255 116V148"/>`],
];
const STANDARDS = [['ai:mcp', 'MCP'], ['ai:rag', 'RAG'], ['ai:tool', 'Tool use'], ['ai:llm', 'Stream de tokens'], ['ai:guardrail', 'Guardrails'], ['ai:hitl', 'Humano en el loop'], ['ai:embedding', 'Embeddings'], ['ai:memory', 'Memoria']];
// Kit de ilustración isométrica, encapsulado para no chocar con los nombres de esta página.
const KIT = (() => {
// Kit de ilustración eUML: isométrico, contorno grueso limpio y rellenos planos.
// Regla: el detalle tiene volumen. Lo hundido se dibuja como hueco con paredes, lo que sobresale como caja
// y las figuras planas se extruyen; nada se pega encima de una cara como calcomanía.
const C=0.8660254,S=0.5;
const f=v=>(+v).toFixed(1);
const pts=a=>a.map(p=>f(p[0])+','+f(p[1])).join(' ');
// Todo grosor de trazo se multiplica por --sk: en oscuro baja, porque la línea clara sobre fondo oscuro se ve más gruesa
const sk=svg=>svg.replace(/stroke-width:\s*([\d.]+)/g,'stroke-width:calc($1px*var(--sk,1)*var(--sl,1))');
let _uid=0;const uid=()=>'k'+(++_uid);
// Grosor según la medida intermedia de la pieza: 3 en objetos, hasta 1.4 en teclas, pines y cajones
const swFor=(...m)=>{const v=m.slice().sort((a,b)=>a-b)[1];return v>=18?0:Math.max(1.4,Math.min(3,v/6)).toFixed(2)};
// Silueta unida: trazo doble debajo y relleno encima, así solo queda el contorno exterior
const union=(shapes,fill='w',sw=3,dash=false)=>`<g style="fill:none;stroke:var(--ink);stroke-width:${sw*2};stroke-linejoin:round${dash?';stroke-dasharray:6 6':''}">${shapes}</g><g class="${fill}" style="stroke:none">${shapes}</g>`;

// Proyección isométrica con origen en pantalla
function Iso(ox,oy){
  const P=(x,y,z=0)=>[ox+(x-y)*C, oy+(x+y)*S-z];
  const poly=(a,c,sw)=>`<polygon class="o ${c}" points="${pts(a)}"${sw?` style="stroke-width:${sw}"`:''}/>`;
  const box=(x,y,z,w,d,h,t='w',l='l',r='m')=>{const sw=swFor(w,d,h);return poly([P(x,y,z+h),P(x+w,y,z+h),P(x+w,y+d,z+h),P(x,y+d,z+h)],t,sw)+
    poly([P(x,y+d,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x,y+d,z+h)],l,sw)+
    poly([P(x+w,y,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x+w,y,z+h)],r,sw)};
  // caras: coordenadas locales u (a lo ancho) y -v (hacia arriba); el trazo no se deforma
  const FX=(x,y,z,m,inner)=>{const[X,Y]=P(x,y,z);return `<g class="fx" transform="matrix(${m},${f(X)},${f(Y)})">${inner}</g>`};
  const faceL=(x,y,z,inner)=>FX(x,y,z,`${C},${S},0,1`,inner);   // plano y constante, u a lo largo de x
  const faceR=(x,y,z,inner)=>FX(x,y,z,`${C},${-S},0,1`,inner);  // plano x constante, u hacia y menor
  const faceT=(x,y,z,inner)=>FX(x,y,z,`${C},${S},${-C},${S}`,inner); // plano z constante
  // Extrusión de una figura plana (en coordenadas de la cara) con grosor dep
  const ext=(face,step)=>(x,y,z,shape,dep,front='w',side='m')=>{let c='';for(let t=dep;t>=1;t-=1){const[a,b,cc]=step(x,y,z,t);c+=face(a,b,cc,shape)}return union(c,side)+face(x,y,z,union(shape,front))};
  const extL=ext(faceL,(x,y,z,t)=>[x,y-t,z]);
  const extR=ext(faceR,(x,y,z,t)=>[x-t,y,z]);
  const extT=ext(faceT,(x,y,z,t)=>[x,y,z-t]);
  // Huecos rectangulares: paredes visibles y fondo desplazado según la vista
  const recL=(x,y,z,u,v,w,h,dep,floor='k',wall='d',inner='')=>faceL(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${-v-h}" width="${w}" height="${h}"/><rect class="${floor}" x="${u+dep}" y="${-v-h}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+dep},${-v-h} V${-v-dep} H${u+w}"/><rect class="o2 n" x="${u}" y="${-v-h}" width="${w}" height="${h}"/>`);
  const recR=(x,y,z,u,v,w,h,dep,floor='k',wall='d',inner='')=>faceR(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${-v-h}" width="${w}" height="${h}"/><rect class="${floor}" x="${u}" y="${-v-h}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+w-dep},${-v-h} V${-v-dep} H${u}"/><rect class="o2 n" x="${u}" y="${-v-h}" width="${w}" height="${h}"/>`);
  const recT=(x,y,z,u,v,w,h,dep,floor='d',wall='m',inner='')=>faceT(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${v}" width="${w}" height="${h}"/><rect class="${floor}" x="${u+dep}" y="${v+dep}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+dep},${v+h} V${v+dep} H${u+w}"/><rect class="o2 n" x="${u}" y="${v}" width="${w}" height="${h}"/>`);
  // Hueco circular: fondo recortado por la boca del hueco
  const recCirc=(face,off)=>(x,y,z,cu,cv,r,dep,floor='k',wall='d',inner='')=>{const id=uid();const[du,dv]=off(dep);
    return face(x,y,z,`<clipPath id="${id}"><circle cx="${cu}" cy="${cv}" r="${r}"/></clipPath><circle class="${wall}" cx="${cu}" cy="${cv}" r="${r}"/><g clip-path="url(#${id})"><circle class="${floor}" cx="${cu+du}" cy="${cv+dv}" r="${r}"/>${inner}</g><circle class="o2 n" cx="${cu}" cy="${cv}" r="${r}"/>`)};
  const recCircL=recCirc(faceL,d=>[d,-d]);
  const recCircT=recCirc(faceT,d=>[d,d]);
  const recCircR=recCirc(faceR,d=>[-d,-d]);
  const cyl=(x,y,z,r,h,body='m',top='w')=>{const[cx,cy]=P(x,y,z),rx=r*1.2247,ry=r*.7071;
    return `<path class="o ${body}" d="M${f(cx-rx)},${f(cy-h)}V${f(cy)}A${f(rx)},${f(ry)} 0 0 0 ${f(cx+rx)},${f(cy)}V${f(cy-h)}Z"/><ellipse class="o ${top}" cx="${f(cx)}" cy="${f(cy-h)}" rx="${f(rx)}" ry="${f(ry)}"/>`};
  const shadow=(x,y,w,d,pad=8)=>{const[cx,cy]=P(x+w/2,y+d/2,0);return `<ellipse class="sh" cx="${f(cx)}" cy="${f(cy)}" rx="${f((w+d)*C/2+pad)}" ry="${f((w+d)*S/2+pad*.55)}"/>`};
  return {P,poly,box,faceL,faceR,faceT,extL,extR,extT,recL,recR,recT,recCircL,recCircT,recCircR,cyl,shadow};
}
// Tubo con contorno: trazo de tinta ancho y relleno encima (inner: w, l, m, d, k)
// El ancho del tubo no cambia con el tema; solo su contorno se adelgaza con --sk y --sl
const tube=(d,w=7,inner='w')=>`<path class="tbo" d="${d}" style="stroke-width:calc(${w}px)"/><path class="tbi" d="${d}" style="stroke-width:calc(${w}px - 5px*var(--sk,1)*var(--sl,1));stroke:var(--${inner})"/>`;
const sh=(cx,cy,rx,ry)=>`<ellipse class="sh" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
const g=(x,y,inner,s=1,flip=false)=>`<g transform="translate(${x},${y}) scale(${flip?-s:s},${s})">${inner}</g>`;
const sphere=(cx,cy,r,fill='w')=>`<circle class="o ${fill}" cx="${f(cx)}" cy="${f(cy)}" r="${r}"/>`+(fill==='w'||fill==='l'?'':`<path d="M${f(cx-r*.5)},${f(cy-r*.1)} A${f(r*.55)},${f(r*.55)} 0 0 1 ${f(cx-r*.05)},${f(cy-r*.55)}" style="fill:none;stroke:var(--w);stroke-width:${f(Math.max(1.4,r*.22))};stroke-linecap:round"/>`);

/* ---------- articulaciones ---------- */
// Ángulos en grados: 0 cuelga hacia abajo, 90 apunta al frente, 180 hacia arriba.
// Brazo: el codo solo dobla hacia el frente. Pierna: la rodilla solo dobla hacia atrás.
const rad=a=>a*Math.PI/180;
const seg=(p,a,L)=>[p[0]+L*Math.sin(rad(a)),p[1]+L*Math.cos(rad(a))];
function chain(S0,a1,a2,L1,L2,knee){const E=seg(S0,a1,L1);const a=knee?a1-a2:a1+a2;return [E,seg(E,a,L2),a]}
const pth=(...p)=>'M'+p.map(q=>f(q[0])+','+f(q[1])).join(' L');

/* ---------- personajes ---------- */
// Línea simple: cabeza redonda con cara, torso sencillo y extremidades de un solo trazo.
// Las articulaciones siguen ahí para que doblen bien, pero no se dibujan.
const line=(d,w=3.4)=>`<path d="${d}" style="fill:none;stroke:var(--ink);stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"/>`;
// Persona: origen en los pies, mira a la derecha (para la izquierda usar g(...,flip)).
// Poses: armF/armB = [hombro, codo], legF/legB = [cadera, rodilla]. held: svg o función (manoFrente, manoAtrás) => svg.
function person(o={}){
  const {armF=[12,14],armB=[-10,10],legF=[6,4],legB=[-6,4],held='',lean=0,mood='ok'}=o;
  const SH=[1,-49],HP=[0,-29];
  const arm=p=>{const[E,W]=chain(SH,p[0],p[1],12.5,11.5);return {W,svg:line(pth(SH,E,W))}};
  const leg=p=>{const[K,A,a]=chain(HP,p[0],p[1],14.5,14.5,true);const T=seg(A,a+90,5);return line(pth(HP,K,A,T))};
  const aB=arm(armB),aF=arm(armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  const mouth=mood==='ok'?'<path class="t" d="M5,-58.5 q2.6,2.2 5.2,0" style="stroke-width:1.8"/>':'<path class="t" d="M5.5,-57 h4.5" style="stroke-width:1.8"/>';
  return `<g transform="rotate(${lean} 0 -8)">`+aB.svg+leg(legB)+leg(legF)+
    `<path class="o w" d="M-5,-50 Q0,-53 6,-50 L5,-29 Q0,-27 -4.5,-29 Z"/>`+
    `<circle class="o w" cx="2" cy="-63" r="10.5"/>`+
    `<circle class="kk" cx="5.5" cy="-64.5" r="1.6"/><circle class="kk" cx="10" cy="-64.5" r="1.6"/>`+mouth+
    h+aF.svg+`</g>`;
}
// Prisma de esquinas redondeadas (base de la lámina): laterales extruidos, cara plana derecha más oscura
// y aristas verticales finas donde empiezan las curvas. Huella w x d centrada en (cx,cy) del plano.
function rprism(I,cx,cy,z,w,d,h,r,top='w',left='l',right='m'){
  const x=cx-w/2,y=cy-d/2;const rr=`<rect x="0" y="0" width="${w}" height="${d}" rx="${r}"/>`;
  let c='';for(let t=0;t<h;t+=1)c+=I.faceT(x,y,z+t,rr);
  const [a,b]=[I.P(x+w,y+r,z),I.P(x+w,y+d-r,z)];
  const rightFace=I.faceR(x+w,y+d-r,z,`<rect class="${right}" x="0" y="${-h}" width="${d-2*r}" height="${h}"/>`);
  const edges=I.faceL(x,y+d,z,`<path class="o2 n" d="M${r},0 V${-h} M${w-r},0 V${-h}"/>`)+I.faceR(x+w,y+d,z,`<path class="o2 n" d="M${r},0 V${-h}"/>`);
  return union(c,left)+rightFace+edges+I.faceT(x,y,z+h,union(rr,top));
}
// Robot de la lámina técnica (descartado como personaje, se conserva como referencia): pedestal, eje, torso con bocina, cuello, cabeza con visor en relieve,
// oreja de anillos y antena. Origen en el centro del pedestal, sobre el suelo.
function robotLamina(o={}){
  const {armF=[30,60],armB=[-10,10],held='',dark=false}=o;
  const I=Iso(0,0);
  const ped=I.cyl(0,0,0,20,8,'m','l')+I.cyl(0,0,8,5,5,'d','m');
  const torso=rprism(I,0,0,13,28,24,30,7,'w','l','m');
  let slots='';for(let i=0;i<4;i++)slots+=`<path class="t" d="M${7+i*4},-23 V-11" style="stroke-width:1.4"/>`;
  const grill=I.extL(-14,12,13,'<rect x="5" y="-26" width="17" height="18" rx="3"/>',2,dark?'x':'l','d')+I.faceL(-14,14,13,slots)+I.faceL(-14,12,13,'<circle class="kk" cx="22" cy="-4.5" r="1.3"/>');
  const neck=I.cyl(0,0,43,6,5,'m','m');
  const head=rprism(I,0,0,48,30,26,26,8,'w','l','m');
  const visor=I.extL(-15,13,48,'<rect x="5" y="-21" width="21" height="13" rx="5"/>',2.5,'w','m')+I.faceL(-15,15.5,48,'<circle class="kk" cx="11.5" cy="-14.5" r="2.4"/><circle class="kk" cx="19.5" cy="-14.5" r="2.4"/><path class="t" d="M13,-4.5 q2.5,2 5,0" style="stroke-width:1.6"/>');
  const ear=I.extR(15,0,48,'<circle cx="0" cy="-13" r="5"/>',2,'l','m')+I.faceR(17,0,48,'<circle class="o2 n" cx="0" cy="-13" r="2.2"/>');
  const [ax,ay]=I.P(0,0,74);
  const ant=`<path class="t" d="M${f(ax)},${f(ay)} V${f(ay-12)}" style="stroke-width:2.2"/>`+sphere(ax,ay-15,3.6,dark?'x':'w');
  const SF=I.P(14,4,34),SB=I.P(-6,-12,34);
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],11,10);return {W,svg:tube(pth(S0,E,W),7.5,'l')+`<circle class="o2 w" cx="${f(E[0])}" cy="${f(E[1])}" r="2.4"/><circle class="o2 w" cx="${f(W[0])}" cy="${f(W[1])}" r="3.4"/>`}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  return `<g style="--sl:.72">`+aB.svg+ped+torso+grill+neck+head+visor+ear+ant+`<circle class="o2 m" cx="${f(SF[0])}" cy="${f(SF[1])}" r="3.6"/>`+h+aF.svg+`</g>`;
}

// Robot agente: el primero. Caja sencilla, brazos y piernas de tubo sin articulaciones visibles.
// Los brazos siguen el mismo esqueleto (armF/armB = [hombro, codo]) para poder posarlos.
function robot(o={}){
  const {armF=[14,16],armB=[-12,12],held='',dark=false}=o;
  const I=Iso(-3,-48);
  const SB=[-16,-60],SF=[10,-54];
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],13,12);return {W,svg:tube(pth(S0,E,W),6.5)}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  const body=I.box(0,0,0,24,18,28,'w','l','m');
  const chest=I.box(6,18,8,12,2,9,dark?'x':'w',dark?'x':'w','m');
  const head=I.box(-4,-3,36,30,24,25,'w','l','m');
  const visor=I.recL(-4,21,36,4,6,22,13,2.5,'x','d','<circle class="kk" cx="12" cy="-12.5" r="2.4"/><circle class="kk" cx="19.5" cy="-12.5" r="2.4"/>');
  const [ax,ay]=I.P(11,9,61);
  const ant=`<path class="t" d="M${f(ax)},${f(ay)} V${f(ay-11)}" style="stroke-width:3"/><circle class="o ${dark?'x':'w'}" cx="${f(ax)}" cy="${f(ay-14)}" r="4"/>`;
  return aB.svg+tube('M-11,-38 L-11,-2 L-16,0',7)+tube('M-1,-32 L0,0 L-5,2',7)+body+chest+head+visor+ant+h+aF.svg;
}

/* ---------- herramientas ---------- */
const hammer=(x,y,k='m')=>`<g transform="translate(${x},${y})">${union(`<rect x="-4" y="0" width="8" height="66" rx="3"/>`,'l')}${union(`<rect x="-19" y="-12" width="38" height="15" rx="3"/>`,k)}</g>`;
const wrenchShape=`<circle cx="0" cy="0" r="12"/><rect x="-5" y="4" width="10" height="56" rx="3"/><circle cx="0" cy="64" r="9"/>`;
const wrenchCut=`<rect x="-4" y="-14" width="8" height="12" class="cut"/>`;
const wrench=(x,y,k='k',dash=false)=>`<g transform="translate(${x},${y})">${union(wrenchShape,k,dash?1.6:3,dash)}${dash?'':`<rect x="-4" y="-14" width="8" height="11" rx="1" style="fill:var(--bg,var(--w))"/>`}</g>`;
const lens=(x,y,k='m')=>`<g transform="translate(${x},${y})">${union(`<rect x="-4" y="10" width="8" height="40" rx="3"/>`,k)}<circle class="o w" cx="0" cy="0" r="14"/><path class="t" d="M-6,-5 Q-4,-8 0,-9"/></g>`;


/* ---------- piezas generales ---------- */
// Iso centrado: la huella w x d queda centrada en (cx,cy) del suelo
const isoC=(w,d,cx=100,cy=150)=>Iso(cx-(w-d)/2*C, cy-(w+d)/2*S);
// Engrane plano
function gear(cx,cy,r,teeth=10,depth=5,fill='m',hole=true){
  let d='';const n=teeth*4;
  for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2;const rr=(i%4<2)?r:r-depth;d+=(i?'L':'M')+f(cx+rr*Math.cos(a))+','+f(cy+rr*Math.sin(a));}
  return `<path class="o ${fill}" d="${d}Z"/>`+(hole?`<circle class="o w" cx="${cx}" cy="${cy}" r="${f(r*.32)}"/>`:'');
}
const cloud=(x,y,s=1,fill='w')=>`<g transform="translate(${x},${y}) scale(${s})">${union('<circle cx="-20" cy="0" r="15"/><circle cx="1" cy="-10" r="21"/><circle cx="23" cy="-1" r="15"/><rect x="-35" y="-2" width="73" height="16" rx="8"/>',fill)}</g>`;
const bubble=(x,y,w,h,fill='w',tail='left')=>{const tx=tail==='left'?12:w-12,dir=tail==='left'?-1:1;
  return `<g transform="translate(${x},${y})">${union(`<rect x="0" y="0" width="${w}" height="${h}" rx="10"/><path d="M${tx-6},${h-4} L${tx+dir*10},${h+12} L${tx+6},${h-4}Z"/>`,fill)}</g>`};
function tree(x,y,s=1){return `<g transform="translate(${x},${y}) scale(${s})">`+sh(0,0,26,7)+tube('M0,0 V-30 M0,-18 L9,-27',9,'d')+
  union('<circle cx="-12" cy="-44" r="15"/><circle cx="10" cy="-48" r="17"/><circle cx="0" cy="-64" r="16"/><circle cx="16" cy="-32" r="10"/><circle cx="-16" cy="-30" r="9"/>','m')+
  `<path class="t" d="M-8,-58 q6,-6 12,-2 M6,-40 q6,4 10,0 M-14,-38 q4,4 8,2"/></g>`}
function pine(x,y,s=1){return `<g transform="translate(${x},${y}) scale(${s})">`+sh(0,0,20,6)+tube('M0,0 V-16',9,'d')+
  union('<path d="M0,-86 L16,-60 L8,-60 L22,-38 L12,-38 L26,-16 L-26,-16 L-12,-38 L-22,-38 L-8,-60 L-16,-60Z" stroke-linejoin="round"/>','m')+`</g>`}
const bush=(x,y,s=1)=>`<g transform="translate(${x},${y}) scale(${s})">${sh(0,0,30,7)}${union('<circle cx="-16" cy="-10" r="12"/><circle cx="2" cy="-16" r="15"/><circle cx="18" cy="-9" r="11"/><rect x="-26" y="-12" width="54" height="12" rx="4"/>','m')}<path class="t" d="M-4,-20 q5,-4 10,0"/></g>`;
// Banda transportadora: L de largo sobre el eje x
function conveyorAt(I,L,Wd=34,hgt=26){
  let rollers='';for(let u=9;u<L;u+=16)rollers+=`<circle class="o w" cx="${u}" cy="-6" r="3.5"/>`;
  let belt='';for(let u=12;u<L;u+=20)belt+=`<path class="t" d="M${u},2 V${Wd-2}" style="stroke:var(--d)"/>`;
  return [14,L-14].map(u=>{const[sx,sy]=I.P(u,Wd-4,0);return sh(f(sx),f(sy),14,4)+tube('M'+f(sx)+','+f(sy)+' V'+f(sy-hgt),7)}).join('')+
    I.box(0,0,hgt,L,Wd,12,'l','w','m')+I.faceL(0,Wd,hgt,rollers)+I.faceT(0,0,hgt+12,belt);
}

/* ---------- identidad: símbolos personificados ---------- */
// Los conceptos de eUML cobran vida: documento, acción (caja) y mensaje (sobre) con cara, brazos y piernas de línea.
// Origen en los pies, mira a la derecha. mood: ok, feliz, preocupado, enojado.
function critter(o={}){
  const {kind='doc',mood='ok',armF=[40,20],armB=[-30,10],legF=[10,6],legB=[-10,6],held='',fill='w'}=o;
  const D={doc:[24,4,34],box:[22,20,20],msg:[28,4,20]}[kind];
  const [w,d,h]=D;const I=Iso(-(w-d)/2*C,-11-(w+d)/2*S);
  const HB=[-4,-12],HF=[4,-12];
  const leg=(H,p)=>{const[K,A,a]=chain(H,p[0],p[1],6.5,6.5,true);return line(pth(H,K,A,seg(A,a+90,3.5)),2.8)};
  const SB=I.P(1,d,h*.55),SF=I.P(w,d*.5,h*.55);
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],8,7);return {W,svg:line(pth(S0,E,W),2.8)}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const hh=typeof held==='function'?held(aF.W,aB.W):held;
  const ex=w*.36,ex2=w*.66,ey=-h*.74,my=-h*.56;
  const brows={worry:`<path class="t" d="M${ex-3},${ey-5} l5,-2 M${ex2+3},${ey-5} l-5,-2" style="stroke-width:1.6"/>`,angry:`<path class="t" d="M${ex-3},${ey-6} l5,2.5 M${ex2+3},${ey-6} l-5,2.5" style="stroke-width:1.8"/>`}[mood]||'';
  const mouth={ok:`<path class="t" d="M${ex+1},${my} q${(ex2-ex)/2-1},3 ${ex2-ex-2},0" style="stroke-width:1.6"/>`,
    feliz:`<path class="o2 kk" d="M${ex},${my-1} h${ex2-ex} q0,5 ${-(ex2-ex)/2},5 q${-(ex2-ex)/2},0 ${-(ex2-ex)/2},-5Z" style="stroke-width:1.2"/>`,
    worry:`<path class="t" d="M${ex},${my+1} q2,-2.5 4,0 t4,0 t4,0" style="stroke-width:1.6"/>`,
    angry:`<path class="t" d="M${ex+1},${my+1} h${ex2-ex-2}" style="stroke-width:1.8"/>`}[mood];
  const face=I.faceL(0,d,0,`<circle class="kk" cx="${ex}" cy="${ey}" r="1.9"/><circle class="kk" cx="${ex2}" cy="${ey}" r="1.9"/>${brows}${mouth}`);
  const print=kind==='doc'?I.faceL(0,d,0,`<path class="t" d="M5,${-h*.36} h${w-10} M5,${-h*.24} h${w-14} M5,${-h*.12} h${w-12}" style="stroke-width:1.3"/>`)
    :kind==='msg'?I.faceL(0,d,0,`<path class="t" d="M1,${-h+1} L${w/2},${-h*.55} L${w-1},${-h+1}" style="stroke-width:1.4"/>`):'';
  const sweat=mood==='worry'?`<path class="o2 w" d="M${f(SF[0]+4)},${f(SF[1]-h*.9)} q3,4 0,6 q-3,-2 0,-6Z" style="stroke-width:1.2"/>`:'';
  return aB.svg+leg(HB,legB)+leg(HF,legF)+I.box(0,0,0,w,d,h,fill,fill==='w'?'w':fill,'m')+print+face+sweat+hh+aF.svg;
}

/* ---------- movimiento y textura ---------- */
// Generador con semilla: la misma escena siempre dibuja igual
const rng=seed=>()=>((seed=Math.imul(seed^seed>>>15,seed|1)^(seed+Math.imul(seed^seed>>>7,seed|61)))>>>0)/4294967296;
// Líneas de velocidad detrás de algo que se mueve en el ángulo dado (grados, 0 a la derecha)
function speed(x,y,ang,len=18,n=3,gap=6){const a=rad(ang),dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;let s='';
  for(let i=0;i<n;i++){const o=(i-(n-1)/2)*gap,l=len*(i===(n-1)/2?1:.7),sx=x+px*o-dx*6,sy=y+py*o-dy*6;s+=`M${f(sx)},${f(sy)} l${f(-dx*l)},${f(-dy*l)} `}
  return `<path class="t" d="${s}" style="stroke-width:2"/>`}
// Bocanada: nubecitas que salen de un golpe o una caída
const puff=(x,y,s=1,fill='l')=>`<g transform="translate(${x},${y}) scale(${s})">${union('<circle cx="-9" cy="0" r="6"/><circle cx="0" cy="-5" r="8"/><circle cx="10" cy="-1" r="6"/><circle cx="3" cy="4" r="5"/>',fill,2.2)}</g>`;
// Ondas de señal hacia un lado
const waves=(x,y,dir=1,n=2)=>{let d='';for(let i=1;i<=n;i++){const r=6+i*6;d+=`M${x+dir*r*.5},${y-r} q${dir*r*.6},${r} 0,${r*2} `}return `<path class="t" d="${d}" style="stroke-width:2"/>`};
// Ruta punteada con punta de flecha al final
function route(d,ex,ey,ang){const a=rad(ang),h=7;return `<path class="dash" d="${d}"/><path class="t" d="M${f(ex-Math.cos(a-0.5)*h)},${f(ey-Math.sin(a-0.5)*h)} L${ex},${ey} L${f(ex-Math.cos(a+0.5)*h)},${f(ey-Math.sin(a+0.5)*h)}" style="stroke-width:2.2"/>`}
// Grava o escombro: piedritas al azar dentro de un óvalo
function gravel(cx,cy,rx,ry,n=14,seed=7){const R=rng(seed);let s='';for(let i=0;i<n;i++){const a=R()*Math.PI*2,r=Math.sqrt(R());const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,z=2+R()*2.6;
  s+=`<polygon class="o2 ${R()>.5?'m':'l'}" points="${f(x-z)},${f(y)} ${f(x-z*.3)},${f(y-z*.8)} ${f(x+z)},${f(y-z*.3)} ${f(x+z*.5)},${f(y+z*.5)}" style="stroke-width:1.3"/>`}return s}
// Palomita y tache en relieve, para aprobar o rechazar
const checkMark=(I,x,y,z,s=1)=>I.extL(x,y,z,`<path transform="scale(${s})" d="M-2,-7 L4,-1 L18,-15 L22,-11 L4,7 L-6,-3Z"/>`,2,'w','m');
const crossMark=(I,x,y,z,s=1)=>I.extL(x,y,z,`<path transform="scale(${s})" d="M0,-14 L4,-18 L9,-13 L14,-18 L18,-14 L13,-9 L18,-4 L14,0 L9,-5 L4,0 L0,-4 L5,-9Z"/>`,2,'w','m');

// Grupo escalado que conserva el grosor de trazo del resto de la escena
const big=(x,y,inner,s,flip=false)=>`<g transform="translate(${x},${y}) scale(${flip?-s:s},${s})" style="--sl:${f(1/s)}">${inner}</g>`;

// Escenas de patrones (320 x 560). Requiere ilus/kit.js.
/* ---------- escenas (320 x 560): cada una cuenta una historia ---------- */
const mascot=(x,y,o,s=1,flip=false)=>g(x,y,sh(-4,2,34,10)+robot(o),s,flip);

// P-01: una tarea gigante amenaza; el agente toma la herramienta justa y la tarea sale en pedazos resueltos
function sceneTools(){
  const giant=big(92,304,sh(0,3,22,5)+critter({kind:'doc',mood:'angry',armF:[150,40],armB:[-150,-20],legF:[20,10],legB:[-18,4]}),3.3);
  const B=Iso(178,150);
  let holes='';for(let u=10;u<106;u+=12)for(let v=10;v<90;v+=12)holes+=`<circle cx="${u}" cy="${-v}" r="1.2" class="d"/>`;
  const board=B.box(0,0,0,110,6,96,'w','w','m')+B.faceL(0,6,0,holes+`<g transform="translate(24,-84) scale(.8)">${hammer(0,0)}</g><g style="--bg:var(--w)" transform="translate(58,-84) scale(.8)">${wrench(0,0,'w',true)}</g><g transform="translate(90,-80) scale(.7)" style="opacity:.0">${lens(0,0)}</g><path class="dash" d="M84,-86 a8,8 0 1 0 12,0 M90,-70 v26" style="stroke-width:1.6"/>`);
  const flyLens=`<g transform="translate(206,262) rotate(-30) scale(.85)">${lens(0,0)}</g>`+speed(214,246,125,22,3,7);
  const held=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(-28) scale(.6)"><g transform="translate(0,-40)" style="--bg:var(--w)">${wrench(0,0,'k')}</g></g>`;
  const bot=mascot(240,428,{armF:[150,20],held},1.2);
  const walk=(x,y,i)=>g(x,y,sh(0,2,12,4)+critter({kind:'doc',mood:'feliz',armF:[i%2?60:-30,30],armB:[i%2?-30:50,20],legF:[i%2?24:-16,10],legB:[i%2?-20:18,20]}),.95,true);
  const trail=route('M206,446 Q170,470 128,486 T40,532',36,534,170);
  return giant+board+flyLens+trail+walk(176,478,0)+walk(124,500,1)+walk(74,522,2)+bot;
}

// P-02: el agente usa un imán: solo los fragmentos relevantes salen volando del archivo y se forman hacia el contexto
function sceneRag(){
  const A=Iso(52,176);const W=150,D=36,H=136;
  let spines='';[0,46,92].forEach((z0,si)=>{let u=7,k=0;while(u<W-12){const w=9+((k*7+si*3)%3)*3,h=32+((k*5+si)%3)*4;
    if(!((si===1&&k===6)||(si===2&&k===3)||(si===0&&k===9)))spines+=`<rect class="o ${(k+si)%4===1?'m':'w'}" x="${u}" y="${-z0-h-6}" width="${w}" height="${h}" rx="1.5" style="stroke-width:2"/>`;u+=w+3;k++}});
  let frame='';[0,46,92,H-2].forEach(z=>frame+=`<rect class="o m" x="0" y="${-z-6}" width="${W}" height="6" style="stroke-width:2"/>`);
  const shelf=A.box(0,0,0,W,D,H,'w','l','m')+A.faceL(0,D,0,`<rect class="d" x="0" y="${-H}" width="${W}" height="${H}"/>`+spines+frame);
  const magnet=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(-145)">${tube('M-11,0 V14 A11,11 0 0 0 11,14 V0',9,'m')}<rect class="o x" x="-16" y="-8" width="10" height="9" rx="1.5" style="stroke-width:2"/><rect class="o x" x="6" y="-8" width="10" height="9" rx="1.5" style="stroke-width:2"/></g>`;
  const bot=mascot(258,336,{armF:[146,18],held:magnet},1.15);
  const page=(x,y,a)=>`<g transform="translate(${x},${y}) rotate(${a})"><rect class="o w" x="-9" y="-12" width="18" height="24" rx="2" style="stroke-width:2.2"/><path class="t" d="M-5,-6 h10 M-5,-1 h10 M-5,4 h6" style="stroke-width:1.2"/></g>`;
  const flying=page(178,214,-18)+speed(170,206,40,16,3,6)+page(208,236,-8)+speed(200,228,30,16,3,6)+page(190,268,12)+speed(182,262,20,14,3,6);
  const crate=Iso(64,498);
  const box=crate.shadow(0,0,70,46,4)+crate.box(0,0,0,70,46,30,'w','l','m')+crate.recT(0,0,30,4,4,62,38,6,'d','m');
  const chunk=(x,y,m,o={})=>g(x,y,sh(0,2,12,4)+critter({kind:'doc',mood:m,...o}),.9,true);
  const trail=route('M232,376 Q200,410 160,420 T120,450',116,454,160);
  const jumper=chunk(100,450,'feliz',{armF:[160,10],armB:[-160,0],legF:[40,40],legB:[-40,40]})+puff(112,474,.8);
  return shelf+flying+trail+chunk(206,402,'ok',{legF:[22,8],legB:[-20,26]})+chunk(160,420,'ok',{legF:[-14,16],legB:[16,4]})+chunk(120,438,'feliz',{legF:[22,8],legB:[-20,26]})+box+jumper+bot;
}

// P-03: la obra: el supervisor dirige desde la torre y cada cuadrilla construye su parte
function sceneSupervisor(){
  const I=Iso(160,244);const s0=22,s1=9,H=96;
  const at=(sx,sy,t)=>{const k=s0+(s1-s0)*t;return I.P(sx*k,sy*k,H*t)};
  const leg=(sx,sy)=>{const a=at(sx,sy,0),b=at(sx,sy,1);return tube(`M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])}`,6,'d')};
  const brace=(ax,ay,bx,by)=>[0,.34,.67].map(t=>{const t2=t+.33;const a=at(ax,ay,t),b=at(bx,by,t2),c=at(bx,by,t),d=at(ax,ay,t2);return `<path class="t" d="M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])} M${f(c[0])},${f(c[1])} L${f(d[0])},${f(d[1])} M${f(a[0])},${f(a[1])} L${f(c[0])},${f(c[1])}" style="stroke-width:1.6"/>`}).join('');
  const tower=I.shadow(-22,-22,44,44,4)+leg(-1,-1)+brace(-1,-1,1,-1)+brace(-1,-1,-1,1)+leg(1,-1)+leg(-1,1)+brace(-1,1,1,1)+brace(1,-1,1,1)+leg(1,1)+I.box(-14,-14,H,28,28,6,'w','l','m');
  const [tx,ty]=I.P(0,0,H+6);
  const mega=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(8)"><path class="o x" d="M0,-5 L22,-15 L22,15 L0,5Z"/><rect class="o w" x="-7" y="-5" width="9" height="10" rx="2"/></g>`+waves(W[0]+30,W[1]-2,1,2);
  const boss=mascot(tx,ty,{armF:[96,18],held:mega,dark:true},.95);
  const zone=(cx,cy)=>`<ellipse class="dash" cx="${cx}" cy="${cy}" rx="60" ry="38"/>`;
  const bricks=(x,y,n,seed)=>{const Z=Iso(x,y);let s='';const R=rng(seed);for(let r=0;r<n;r++)for(let c=0;c<3-r;c++)s+=Z.box(c*12+r*6,0,r*7,11,9,7,R()>.7?'m':'w','l','m');return s};
  const crew=(cx,cy,flip,seed)=>zone(cx,cy)+gravel(cx+(flip?-24:24),cy+16,16,6,9,seed)+bricks(cx+(flip?-40:8),cy-4,3,seed)+g(cx+(flip?22:-16),cy+18,sh(-4,2,26,8)+robot({armF:[70,40]}),.62,flip)+g(cx+(flip?-8:8),cy+22,sh(0,2,10,3)+critter({kind:'box',mood:'feliz',armF:[160,10],armB:[-160,0]}),.7,flip);
  const links=`<path class="dash" d="M132,266 L100,290 M188,266 L220,290 M160,274 L160,366"/>`;
  const R=Iso(132,488);const result=R.shadow(0,0,56,40,4)+R.box(0,0,0,56,40,30,'x','l','m')+checkMark(R,18,40,6,.9);
  const arrows=route('M70,374 Q80,450 124,474',124,474,30)+route('M250,374 Q240,450 198,474',198,474,150);
  return tower+boss+links+crew(72,334,false,3)+crew(248,334,true,5)+crew(160,412,false,9)+arrows+result;
}

// P-04: la aduana: las acciones esperan en fila, una persona sella; lo aprobado sale, lo rechazado cae al bote
function sceneApproval(){
  const Bt=Iso(40,214);const L=210,Wd=36;
  const belt=conveyorAt(Bt,L,Wd,26);
  const rider=(u,m,o={})=>{const[x,y]=Bt.P(u,Wd/2,38);return g(x,y,critter({kind:'box',mood:m,...o}),.95)};
  const loader=mascot(...Bt.P(6,-22,0),{armF:[84,12],armB:[72,22]},.85);
  const K=Iso(186,330);
  const booth=K.shadow(-26,-58,40,40,4)+K.box(-26,-58,0,40,40,62,'w','l','m')+K.recL(-26,-18,0,8,30,24,22,3,'d','m')+K.box(-30,-62,62,48,48,7,'m','l','m');
  const stamp=W=>`<g transform="translate(${f(W[0])},${f(W[1]+17)})"><rect class="o x" x="-8" y="0" width="16" height="9" rx="2"/><rect class="o w" x="-3" y="-14" width="6" height="14" rx="2"/><circle class="o w" cx="0" cy="-17" r="5"/></g>`;
  const human=g(204,396,sh(0,0,22,7)+person({armF:[150,28],held:stamp}),1);
  const G=Iso(262,380);const[gx,gy]=G.P(8,8,40);
  let stripes='';for(let i=0;i<5;i++)stripes+=`<rect class="${i%2?'w':'x'}" x="${i*16}" y="-4" width="16" height="8"/>`;
  const gate=G.box(0,0,0,16,16,44,'w','l','m')+`<g transform="translate(${f(gx)},${f(gy)}) rotate(-70)">${stripes}<rect class="o n" x="0" y="-4" width="80" height="8" rx="2" style="stroke-width:2.4"/></g>`;
  const out=g(276,470,sh(0,2,12,4)+critter({kind:'box',mood:'feliz',armF:[160,10],armB:[-150,10],legF:[30,40],legB:[-30,30],held:W=>checkMark(Iso(W[0]-4,W[1]+6),0,0,0,.7)}),.95)+speed(262,450,50,16,3,6);
  const trail=route('M286,494 Q300,520 268,540',262,544,150);
  const chute=`<path class="o l" d="M90,262 L112,272 L84,446 L62,438 Z"/><path class="o2 n" d="M96,265 L68,440 M106,269 L78,443"/>`;
  const fall=g(92,360,critter({kind:'box',mood:'angry',armF:[160,30],armB:[-160,-10],legF:[40,30],legB:[-40,30]}),.9)+speed(100,340,100,14,3,6);
  const Bn=Iso(48,468);const bin=Bn.shadow(0,0,62,44,4)+Bn.box(0,0,0,62,44,32,'m','l','d')+Bn.recT(0,0,32,4,4,54,36,6,'x','d')+crossMark(Bn,20,44,8,.8)+puff(86,440,.9);
  return belt+loader+chute+rider(30,'worry',{legF:[4,2],legB:[-4,2]})+rider(78,'worry',{legF:[4,2],legB:[-4,2]})+rider(126,'ok',{legF:[4,2],legB:[-4,2]})+booth+human+fall+bin+gate+out+trail;
}


return { Iso, tube, sh, g, cloud, robot, person, rprism, conveyorAt, sk, sceneTools, sceneRag, sceneSupervisor, sceneApproval };
})();
const STD = [['ai:mcp', 'MCP'], ['ai:rag', 'RAG'], ['ai:tool', 'Tool use'], ['ai:llm', 'Stream de tokens'], ['ai:guardrail', 'Guardrails'], ['ai:hitl', 'Humano en el loop'],
  ['ai:embedding', 'Embeddings'], ['ai:memory', 'Memoria'], ['ai:orchestrator', 'Orquestadores'], ['ai:prompt', 'Prompts'], ['ai:judge', 'Evals'], ['ai:vector-store', 'Índices vectoriales'],
  ['ai:knowledge', 'Fuentes de conocimiento'], ['ai:agent', 'Agentes']];
function strips() {
  const items = (hide) => STD.map(([st, n]) => `<li${hide ? ' aria-hidden="true"' : ''} title="Ver el símbolo ${n}">${svgIcon(ICON(st))}<span>${n}</span></li>`).join('');
  document.querySelectorAll('.strip').forEach((s) => {
    s.innerHTML = `<span class="sk">Estándares que ya tienen símbolo</span><div class="mq"><ul>${items(false)}${items(true)}</ul></div><p class="se">Y siguen llegando: cada estándar nuevo gana su símbolo.</p>`;
  });
}

// D: escena isométrica en V, como una lámina explicativa. El sistema enredado entra por la izquierda,
// pasa por la máquina de la notación abajo al centro y sale ordenado hacia el plano de la derecha.
// La escena se dibuja en un marco fijo (VB) para que los textos se coloquen en sus huecos sin encimarse.
const VB = [-150, -198, 1340, 690];
function escena() {
  const { Iso, tube, sh, g, cloud, robot, person, rprism, conveyorAt, sk } = KIT;
  const I = Iso(0, 0), P = I.P;
  const at = (x, y, z = 0) => P(x, y, z).map((v) => +v.toFixed(1));
  const Ib = (x, y) => Iso(...P(x, y, 0));
  const pt = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const server = (x, y, h) => {
    let s = I.shadow(x, y, 40, 36, 6) + I.box(x, y, 0, 40, 36, h, 'w', 'l', 'm');
    for (let j = 0; j < Math.floor((h - 18) / 15); j++) s += I.recR(x + 40, y + 36, 0, 5, 14 + j * 15, 26, 4, 1.5, 'k', 'd');
    for (let i = 0; i < Math.floor((h - 8) / 17); i++) { const z = 6 + i * 17; s += I.box(x + 3, y + 36, z, 34, 2.5, 13, 'w', 'w', 'm') + I.box(x + 8, y + 38.5, z + 5, 12, 1.5, 3, 'm', 'm', 'd'); }
    return s;
  };
  const dbStack = (x, y) => { const [cx, cy] = P(x, y); let s = sh(cx, cy + 4, 40, 13); [0, 20, 40].forEach((z, i) => { s += I.cyl(x, y, z, 24, 17, i === 1 ? 'm' : 'l', 'w'); }); return s; };
  // Banda a lo largo de y (hacia arriba a la derecha): misma pieza que conveyorAt, girada sobre el otro eje.
  const beltY = (x0, y0, L, Wd = 34, hgt = 26) => {
    let rollers = ''; for (let u = 9; u < L; u += 16) rollers += `<circle class="o w" cx="${u}" cy="-6" r="3.5"/>`;
    let stripes = ''; for (let u = 12; u < L; u += 20) stripes += `<path class="t" d="M2,${u} H${Wd - 2}" style="stroke:var(--d)"/>`;
    const legs = [14, L - 14].map((u) => { const [sx, sy] = P(x0 + Wd - 4, y0 + u, 0); return sh(sx.toFixed(1), sy.toFixed(1), 14, 4) + tube(`M${sx.toFixed(1)},${sy.toFixed(1)} V${(sy - hgt).toFixed(1)}`, 7); }).join('');
    return legs + I.box(x0, y0, hgt, Wd, L, 12, 'l', 'w', 'm') + I.faceR(x0 + Wd, y0 + L, hgt, rollers) + I.faceT(x0, y0, hgt + 12, stripes);
  };
  let s = '';

  // 1. Tu sistema, arriba a la izquierda: servidores, base de datos, nube, el agente y cables enredados
  s += server(0, -120, 104) + server(62, -130, 76);
  s += dbStack(150, -50);
  const [cx0, cy0] = at(40, -110, 190);
  s += cloud(cx0 + 30, cy0, 1.05, 'w');
  const a = at(30, -84, 40), b = at(92, -94, 30), c = at(150, -50, 20), d = at(100, 40, 14), e = at(170, 10, 6);
  s += tube(`M${pt(a)} C${a[0] - 60},${a[1] + 90} ${c[0] - 10},${c[1] + 80} ${pt(d)} S${e[0] + 40},${e[1] - 70} ${pt(c)}`, 6, 'l');
  s += tube(`M${pt(b)} C${b[0] + 20},${b[1] + 70} ${d[0] - 80},${d[1] + 10} ${d[0] - 30},${d[1] + 40} S${e[0]},${e[1] + 30} ${pt(e)}`, 6, 'm');
  s += tube(`M${cx0 + 20},${cy0 + 12} C${cx0 + 10},${cy0 + 60} ${c[0] + 40},${c[1] - 40} ${c[0] + 22},${c[1] - 52}`, 5, 'w');
  const [rx, ry] = at(40, 110);
  s += sh(rx - 3, ry + 2, 34, 10) + g(rx, ry, robot({ armF: [40, 30], armB: [-20, 20] }));

  // 3. El plano, arriba a la derecha: una hoja gruesa con el diagrama ordenado en volumen
  const PX = 345, PY = -700;
  s += rprism(I, PX + 135, PY + 120, 0, 270, 240, 10, 18, 'w', 'l', 'm');
  s += I.faceT(PX + 170, PY + 98, 10, '<rect class="dash" x="0" y="0" width="76" height="132" rx="10"/>');
  const node = (x, y, top) => I.shadow(x, y, 36, 36, 2) + I.box(x, y, 10, 36, 36, 12, 'w', 'l', 'm') + top(x, y, 22);
  const wire = (x, y, w, dd) => I.box(x, y, 10, w, dd, 3, 'd', 'm', 'x');
  s += wire(PX + 66, PY + 48, 124, 4) + wire(PX + 46, PY + 66, 4, 66) + wire(PX + 66, PY + 150, 124, 4) + wire(PX + 206, PY + 66, 4, 66);
  s += node(PX + 30, PY + 30, (x, y, z) => rprism(I, x + 18, y + 18, z, 22, 22, 13, 6, 'w', 'l', 'm') + I.cyl(x + 18, y + 18, z + 13, 2.5, 8, 'm', 'w'));
  s += node(PX + 190, PY + 30, (x, y, z) => I.box(x + 8, y + 8, z, 20, 20, 6, 'd', 'l', 'm') + I.box(x + 12, y + 12, z + 6, 12, 12, 3, 'w', 'l', 'm'));
  s += node(PX + 30, PY + 132, (x, y, z) => I.extT(x + 10, y + 10, z, '<path d="M0,8 L8,0 L16,8 L8,16Z"/>', 4, 'l', 'm'));
  s += node(PX + 190, PY + 110, (x, y, z) => I.cyl(x + 18, y + 18, z, 9, 8, 'l', 'w') + I.cyl(x + 18, y + 18, z + 8, 9, 8, 'l', 'w'));
  s += node(PX + 190, PY + 180, (x, y, z) => I.cyl(x + 18, y + 18, z, 10, 6, 'm', 'w'));
  // 2. La notación, abajo al centro: la banda entra a la máquina y otra sale hacia el plano
  const MX = 400, MY = -40, MS = 80;
  const L2 = 420, B2y = MY - L2;
  // Detrás de la banda de salida: una consola con su monitor hundido y alguien que la revisa
  s += I.shadow(270, -330, 34, 44, 4) + I.box(270, -330, 0, 34, 44, 30, 'w', 'l', 'm') + I.box(276, -324, 30, 8, 32, 26, 'w', 'l', 'm');
  s += I.recR(284, -292, 30, 4, 4, 24, 18, 2, 'k', 'd');
  s += I.box(288, -322, 30, 12, 28, 3, 'd', 'l', 'm');
  { const [hx, hy] = at(342, -288); s += sh(hx, hy + 2, 16, 5) + g(hx, hy, person({ armF: [100, 20], armB: [-10, 10] }), 1, true); }
  s += beltY(MX + 23, B2y, L2);
  const tile = (J, x, y, k) => J.box(x + 5, y + 6, 38, 24, 24, 7, 'w', 'l', 'm') + [
    J.extT(x + 10, y + 11, 45, '<rect x="0" y="0" width="14" height="14" rx="4"/>', 4, 'w', 'm'),
    J.cyl(x + 17, y + 18, 45, 7, 10, 'm', 'w'),
    J.extT(x + 9, y + 10, 45, '<path d="M0,8 L8,0 L16,8 L8,16Z"/>', 4, 'l', 'm'),
  ][k % 3];
  const d2 = L2 - 40, dx2 = (d2 * 0.866).toFixed(1), dy2 = (-d2 * 0.5).toFixed(1);
  [0, 1, 2, 3].forEach((k) => { s += `<g class="belt" style="--dx:${dx2}px;--dy:${dy2}px;--bt:10s;--bd:${-k * 2.5}s">${tile(I, MX + 23, MY - 34, k)}</g>`; });
  const L1 = 230, B1 = Ib(MX - L1, -17);
  s += conveyorAt(B1, L1);
  const messy = [(J) => J.box(8, 6, 38, 22, 22, 22, 'l', 'w', 'm'), (J) => J.box(8, 8, 38, 18, 18, 30, 'm', 'l', 'd'), (J) => J.cyl(18, 17, 38, 11, 16, 'd', 'l'), (J) => J.box(6, 7, 38, 26, 20, 12, 'w', 'l', 'm')];
  const d1 = L1 - 30, dx1 = (d1 * 0.866).toFixed(1), dy1 = (d1 * 0.5).toFixed(1);
  messy.forEach((fn, k) => { s += `<g class="belt" style="--dx:${dx1}px;--dy:${dy1}px;--bt:8s;--bd:${-k * 2}s">${fn(B1)}</g>`; });
  // La máquina: un bloque con el sello de nodos en relieve y una ventana hundida
  s += I.shadow(MX, MY, MS, MS, 10) + I.box(MX, MY, 0, MS, MS, 132, 'w', 'l', 'm') + I.box(MX - 6, MY - 6, 132, MS + 12, MS + 12, 14, 'w', 'l', 'm');
  const seal = '<rect x="10" y="-30" width="16" height="16" rx="4"/><rect x="32" y="-30" width="16" height="16" rx="4"/><rect x="54" y="-30" width="16" height="16" rx="4"/><rect x="25" y="-23.5" width="8" height="3.5"/><rect x="47" y="-23.5" width="8" height="3.5"/>';
  s += I.recL(MX, MY + MS, 60, 6, 0, 68, 46, 3, 'd', 'm') + I.extL(MX, MY + MS + 3, 60, seal, 3, 'w', 'm');
  s += I.recR(MX + MS, MY + MS, 60, 12, 6, 56, 34, 3, 'k', 'd');
  s += I.recL(MX, MY + MS, 0, 22, 0, 36, 40, 3, 'k', 'd');
  // Delante de la banda: una tarima con piezas ya ordenadas y alguien que lleva una al plano
  s += I.shadow(540, -230, 62, 54, 4) + I.box(540, -230, 0, 62, 54, 6, 'd', 'l', 'm');
  [[546, -224, 6], [574, -224, 6], [546, -196, 6], [574, -196, 6], [560, -210, 13]].forEach(([x, y, z]) => { s += I.box(x, y, z, 24, 24, 7, 'w', 'l', 'm'); });
  s += I.extT(566, -205, 20, '<rect x="0" y="0" width="12" height="12" rx="3"/>', 3, 'w', 'm');
  { const [hx, hy] = at(640, -262); const held = (F) => Iso(F[0] - 9, F[1] - 6).box(0, 0, 0, 16, 16, 5, 'w', 'l', 'm');
    s += sh(hx, hy + 2, 16, 5) + g(hx, hy, person({ armF: [80, 40], armB: [60, 40], legF: [20, 8], legB: [-20, 8], held }), 1); }

  const [qx, qy] = at(PX + 300, PY + 250);
  s += sh(qx, qy + 2, 18, 6) + g(qx, qy, person({ armF: [150, 30], armB: [-10, 10] }), 1, true);

  // Números que enlazan la escena con los textos
  const mark = (x, y, z, n) => { const [mx, my] = at(x, y, z); return `<g class="mk"><circle cx="${mx}" cy="${my}" r="15"/><text x="${mx}" y="${my + 0.5}">${n}</text></g>`; };
  s += mark(-90, -40, 150, 1) + mark(MX - 10, MY + 120, 20, 2) + mark(PX + 20, PY + 20, 70, 3);

  const host = document.querySelector('.iso-fig');
  host.insertAdjacentHTML('afterbegin', `<svg viewBox="${VB.join(' ')}" role="img" aria-label="Del sistema enredado, por la notación de eUML, al plano ordenado"><g class="scene" transform="translate(0 60)">${sk(s)}</g></svg>`);
  // En teléfonos la escena completa queda diminuta: cada texto lleva arriba su parte de la misma escena, ampliada.
  // Los recortes se crean solo si hacen falta (landing.css decide cuál se ve).
  const phone = matchMedia('(max-width: 700px)');
  const cuts = () => {
    if (!alive() || !phone.matches || host.querySelector('.iso-cut')) return;
    const scene = host.querySelector('.scene');
    ['-160 -205 420 390', '100 -45 420 390', '690 -205 510 362'].forEach((vb, i) => {
      const cut = el('svg', { class: 'iso-cut', viewBox: vb, 'aria-hidden': 'true' });
      cut.append(scene.cloneNode(true));
      host.querySelectorAll('.blk')[i]?.prepend(cut);
    });
  };
  cuts(); phone.addEventListener('change', cuts);
  // Cada texto se coloca en su hueco con coordenadas del marco de la escena.
  host.querySelectorAll('[data-at]').forEach((n) => {
    const [x, y, w] = n.dataset.at.split(',').map(Number);
    n.style.left = `${((x - VB[0]) / VB[2]) * 100}%`; n.style.top = `${((y - VB[1]) / VB[3]) * 100}%`; n.style.width = `${(w / VB[2]) * 100}%`;
  });
}


function contexto3() {
  const box = document.querySelector('.probs');
  box.innerHTML = PROBS.map(([t, d, u, e], k) => `<article class="prob"><header><small>0${k + 1}</small><h3>${t}</h3></header>
    <div class="pv2"><div class="pv-tag"><span class="t-u on">UML 2.5</span><span class="t-e">eUML</span></div>
      <svg class="euml pu" viewBox="0 0 390 200">${u}</svg><svg class="euml pe" viewBox="0 0 390 200">${e}</svg></div>
    <p>${d}</p></article>`).join('');
  document.querySelector('.stds').innerHTML = STANDARDS.map(([st, n]) => `<li>${svgIcon(ICON(st))}<span>${n}</span></li>`).join('');
  // Cada tarjeta pasa de UML 2.5 a eUML por su cuenta, desfasadas, una y otra vez.
  const cards = [...box.querySelectorAll('.prob')];
  const flip = (c, on) => { c.classList.toggle('to-e', on); c.querySelector('.t-u').classList.toggle('on', !on); c.querySelector('.t-e').classList.toggle('on', on); };
  if (reducedMotion()) { cards.forEach((c) => flip(c, true)); return; }
  onView(box, () => cards.forEach((c, k) => { let on = false; setTimeout(() => { flip(c, (on = true)); setInterval(() => flip(c, (on = !on)), 4200); }, 900 + k * 700); }));
  cards.forEach((c) => c.addEventListener('mouseenter', () => flip(c, true)));
  // Los paquetes de la tarjeta de conectores.
  const pks = box.querySelectorAll('.epk');
  const t0 = performance.now();
  const step = (now) => { pks.forEach((p, i) => { const u = (((now - t0) / (1600 + i * 500)) + i * .3) % 1; p.setAttribute('x', 60 + u * 250); }); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// 02 Catálogo: cuadrícula limpia sin cajas, visor con el símbolo grande y una terminal con su descripción y notación.
const EXAMPLE = {
  ai: (id) => [`claude -stream-> ${id} : "tokens"`, `${id} -tool-> buscar : "tool_use"`],
  people: (id) => [`${id} -> app : "HTTPS"`],
  service: (id) => [`app -> ${id} : "REST"`, `${id} ..> jobs : "eventos"`],
  data: (id) => [`api -- ${id} : "SQL"`],
  uml: (id) => [`${id} --|> Base`],
};
function catalogo3() {
  const tabs = document.querySelector('.inv-tabs'), grid = document.querySelector('.inv-grid'), q = document.querySelector('.inv-search input');
  let group = 'all', list = [], idx = 0;
  tabs.innerHTML = GROUPS.map(([k, n]) => `<button type="button" data-g="${k}">${n}<small>${k === 'all' ? CATALOG.length : CATALOG.filter((s) => s.kind === k).length}</small></button>`).join('');
  const $ = (s) => document.querySelector(s);
  function render() {
    const term = q.value.trim().toLowerCase();
    list = CATALOG.filter((s) => (group === 'all' || s.kind === group) && (!term || s.name.toLowerCase().includes(term) || s.st.includes(term)));
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.g === group));
    grid.innerHTML = list.map((s, i) => `<button type="button" class="it" data-i="${i}"><i class="hdl"></i>${svgIcon(s.icon)}<b>${s.name}</b></button>`).join('');
    select(Math.min(idx, Math.max(0, list.length - 1)));
  }
  function select(i) {
    idx = i; const s = list[i]; if (!s) return;
    grid.querySelectorAll('.it').forEach((c, j) => c.classList.toggle('on', j === i));
    $('.vw-k').textContent = GNAME[s.kind]; $('.vw-n').textContent = s.name; $('.vw-st').textContent = `«${s.st}»`;
    $('.vw-fig').innerHTML = svgIcon(s.icon, 'big');
    $('.vw-ext').textContent = s.ext; $('.vw-or').textContent = { uml: 'UML 2.5', euml: 'eUML', ai: 'eUML, IA', ext: 'extendido' }[s.origin] ?? s.origin;
    const id = s.name.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').split('-')[0];
    $('.cd-f').textContent = `simbolos/${id}.euml`;
    const words = s.desc.split(' '), lines = ['']; words.forEach((w) => { if ((lines[lines.length - 1] + ' ' + w).trim().length > 46) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); });
    $('.cd-b').innerHTML = [
      `<span class="c">// ${s.name}  «${s.st}»</span>`, ...lines.map((l) => `<span class="c">// ${l}</span>`), `<span class="c">// extiende ${s.ext} de UML 2.5</span>`, '',
      `<span class="k">${s.st}</span> ${id}`, ...(EXAMPLE[s.kind]?.(id) ?? []).map((l) => l.replace(/("[^"]*")/g, '<span class="s">$1</span>')),
    ].join('\n');
    // Solo se desplaza la cuadrícula; scrollIntoView movía la página entera hasta el catálogo al cargar.
    const on = grid.querySelector('.it.on');
    if (on) {
      const top = on.offsetTop - grid.offsetTop, bottom = top + on.offsetHeight;
      if (top < grid.scrollTop) grid.scrollTop = top;
      else if (bottom > grid.scrollTop + grid.clientHeight) grid.scrollTop = bottom - grid.clientHeight;
      // En teléfonos la cuadrícula es una tira que corre a lo ancho.
      const left = on.offsetLeft - grid.offsetLeft, right = left + on.offsetWidth;
      if (left < grid.scrollLeft) grid.scrollLeft = left;
      else if (right > grid.scrollLeft + grid.clientWidth) grid.scrollLeft = right - grid.clientWidth;
    }
  }
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { group = b.dataset.g; idx = 0; render(); } });
  grid.addEventListener('click', (e) => { const c = e.target.closest('.it'); if (c) select(+c.dataset.i); });
  q.addEventListener('input', () => { idx = 0; render(); });
  $('.nb.prev').addEventListener('click', () => select((idx - 1 + list.length) % list.length));
  $('.nb.next').addEventListener('click', () => select((idx + 1) % list.length));
  render();
}

// 04 Herramienta: Claude Code actualiza un diagrama que ya existe; lo nuevo entra marcado.
const SCRIPT2 = [
  ['u', 'actualiza el diagrama de arquitectura con lo que hay hoy en el repo'],
  ['a', 'Reviso arquitectura.euml contra el repositorio.'],
  ['tool', 'euml - leer_repo (MCP)', '(path: "apps/, packages/")', 'Encontré una app nueva: editor', ['editor'], ['c2']],
  ['tool', 'euml - inferir (MCP)', '(from: "package.json")', 'Un paquete nuevo: @euml/patterns', ['patterns'], ['c3', 'c6']],
  ['tool', 'euml - diagramar (MCP)', '(file: "arquitectura.euml")', 'Agregué la publicación de @euml/react en npm', ['npm'], ['c7']],
  ['a', 'Listo. El diagrama pasó de 4 a 7 nodos; lo nuevo quedó marcado.'],
];
const BASE = { nodes: ['web', 'react', 'svg', 'core'], edges: ['c1', 'c4', 'c5'] };
function herramienta3() {
  const dg = document.querySelector('.dev-dg'), log = document.querySelector('.cc-log'), flow = document.querySelector('.flow'), dev = document.querySelector('.dev2');
  const typed = document.querySelector('.cc-typed'), st = document.querySelector('.dev-st'), ph = document.querySelector('.cc-ph');
  dg.innerHTML = REPO_SVG;
  const svg = dg.querySelector('svg');
  const halo = el('g', { class: 'news' }, svg);
  // Estado inicial: el diagrama de hace unas semanas, ya dibujado.
  const reset = () => {
    halo.replaceChildren();
    svg.querySelectorAll('[data-node]').forEach((n) => n.classList.toggle('off', !BASE.nodes.includes(n.dataset.node)));
    svg.querySelectorAll('[data-edge],[data-label]').forEach((n) => n.classList.toggle('off', !BASE.edges.includes(n.dataset.edge ?? n.dataset.label)));
    st.textContent = 'v1, hace 3 semanas';
  };
  const mark = (id) => {
    const n = svg.querySelector(`[data-node="${id}"]`); if (!n) return;
    const b = n.getBBox(), m = n.transform.baseVal.consolidate()?.matrix, x = b.x + (m ? m.e : 0), y = b.y + (m ? m.f : 0);
    el('rect', { class: 'nh', x: x - 8, y: y - 8, width: b.width + 16, height: b.height + 16, rx: 6 }, halo);
    el('text', { class: 'nt', x: x + b.width + 12, y: y + 4 }, halo).textContent = 'nuevo';
  };
  const reveal = (nodes = [], edges = []) => {
    nodes.forEach((id, i) => setTimeout(() => { svg.querySelector(`[data-node="${id}"]`)?.classList.remove('off'); mark(id); }, i * 160));
    edges.forEach((id, i) => setTimeout(() => svg.querySelectorAll(`[data-edge="${id}"],[data-label="${id}"]`).forEach((n) => n.classList.remove('off')), 350 + i * 140));
  };
  function link(row, target) {
    flow.replaceChildren();
    const R = dev.getBoundingClientRect(), a = row.getBoundingClientRect(), t = svg.querySelector(`[data-node="${target}"]`)?.getBoundingClientRect(), fig = dev.querySelector('.dev-fig').getBoundingClientRect();
    if (!t) return;
    const x0 = a.right - R.left + 8, y0 = a.top + a.height / 2 - R.top, x1 = fig.left - R.left - 4, y1 = t.top + t.height / 2 - R.top, mx = (dev.querySelector('.cc').getBoundingClientRect().right - R.left) + 30;
    const p = el('path', { class: 'fl', d: `M${x0} ${y0}H${mx}V${y1}H${x1}` }, flow);
    el('circle', { class: 'fd', cx: x0, cy: y0, r: 3 }, flow); el('path', { class: 'fd', d: `M${x1} ${y1}l-8 -4.5v9z` }, flow);
    const pk = el('rect', { class: 'fp', x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 }, flow), len = p.getTotalLength(), t0 = performance.now();
    const step = (now) => { const u = Math.min(1, (now - t0) / 900), qq = p.getPointAtLength(u * len); pk.setAttribute('transform', `translate(${qq.x} ${qq.y})`); if (u < 1 && pk.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  const line = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function type(text) { ph.hidden = true; typed.textContent = ''; for (const ch of text) { typed.textContent += ch; await wait(28); } await wait(400); typed.textContent = ''; ph.hidden = false; }
  async function run() {
    for (;;) {
      log.replaceChildren(); flow.replaceChildren(); reset();
      await wait(1400);
      for (const s of SCRIPT2) {
        if (s[0] === 'u') { await type(s[1]); line('u', `&gt; ${s[1]}`); st.textContent = 'actualizando'; await wait(500); }
        else if (s[0] === 'a') { line('a', s[1]); await wait(900); }
        else {
          const [, name, args, res, nodes, edges] = s;
          const row = line('a tool on', `<span><b>${name}</b>${args}</span>`);
          await wait(500); line('r', res);
          link(row, nodes[0]); await wait(700); reveal(nodes, edges); await wait(1600); row.classList.remove('on');
        }
      }
      st.textContent = 'v2, 7 nodos'; flow.replaceChildren();
      await wait(7000);
    }
  }
  reset();
  if (!reducedMotion()) onView(dev, run, .4);
  document.querySelector('.map').innerHTML = ['ai:agent', 'ai:llm', 'ai:tool', 'ai:guardrail'].map((x) => CATALOG.find((s) => s.st === x)).map((s) => `<li>${svgIcon(s.icon)}<b>«${s.st}»</b><span>extiende ${s.ext}</span></li>`).join('');
}


// 04 Herramienta: Claude lee el repo y el diagrama se arma por partes, como en el editor.
const SCRIPT3 = [
  ['u', 'actualiza el diagrama de arquitectura con lo que hay hoy en el repo'],
  ['tool', 'euml.comparar', '(arquitectura.euml)', 'faltan 7 piezas: pagos, memoria y RAG', [], []],
  // Una sola llamada que infiere las tres carpetas; cada resultado aparece en su línea y se dibuja en el diagrama.
  ['tool', 'euml.inferir', '(mcp/pagos, memory/, rag/)', [
    ['MCP que cobra en Stripe y guarda en Postgres', ['mcp', 'stripe', 'postgres'], ['c7', 'c8', 'c9'], true],
    ['memoria de hilos y perfil del cliente', ['memoria'], ['c6']],
    ['pipeline de RAG con el centro de ayuda', ['indice', 'embeddings', 'ayuda'], ['c10', 'c11', 'c12']],
  ]],
  ['a', 'Listo: de 6 a 13 nodos. Ábrelo en el editor para revisarlo.'],
];
const BASE3 = { nodes: ['clientes', 'web', 'api', 'guardrail', 'agente', 'claude'], edges: ['c1', 'c2', 'c3', 'c4', 'c5'] };
function herramienta4() {
  const dg = document.querySelector('.dev-dg'), log = document.querySelector('.cc-log'), flow = document.querySelector('#tools .flow'), dev = document.querySelector('.dev2');
  const typed = document.querySelector('.cc-typed'), st = document.querySelector('.dev-st'), ph = document.querySelector('.cc-ph');
  dg.innerHTML = document.getElementById('repo-dg').innerHTML;
  const svg = dg.querySelector('svg');
  const zone = el('g', { 'data-zone': 'pagos' });
  el('rect', { class: 'z z-loop', x: 597, y: 142, width: 126, height: 278, rx: 14 }, zone);
  el('text', { class: 'zt', x: 610, y: 162 }, zone).textContent = 'pagos';
  svg.insertBefore(zone, svg.firstChild);
  const bb = svg.getBBox();
  svg.setAttribute('viewBox', `${bb.x - 14} ${bb.y - 30} ${bb.width + 28} ${bb.height + 40}`);
  svg.querySelectorAll('[data-edge] .e').forEach((e) => { if (!e.matches('.e-stream,.e-event,.e-external')) { e.classList.add('drw'); e.setAttribute('pathLength', 1); } });
  const sel = el('g', { class: 'selx out' }, svg);
  const Q = (q) => svg.querySelectorAll(q);
  const all = '[data-node],[data-edge],[data-label],[data-edge-loop],[data-zone]';
  // Estado inicial: la v1 del diagrama, ya dibujada hace unas semanas.
  const reset = () => {
    Q(all).forEach((n) => { n.classList.add('off'); n.classList.remove('npop', 'drawn'); });
    BASE3.nodes.forEach((id) => svg.querySelector(`[data-node="${id}"]`).classList.remove('off'));
    svg.querySelector('[data-edge-loop]')?.classList.remove('off');
    BASE3.edges.forEach((id) => { const g = svg.querySelector(`[data-edge="${id}"]`); g?.classList.remove('off'); g?.classList.add('drawn'); svg.querySelector(`[data-label="${id}"]`)?.classList.remove('off'); });
    sel.classList.add('out'); st.textContent = 'v1, hace 3 semanas';
  };
  const finish = () => { Q(all).forEach((n) => n.classList.remove('off')); Q('[data-edge]').forEach((n) => n.classList.add('drawn')); st.textContent = '13 nodos, 12 conectores'; };
  const box = (ids) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ids.forEach((id) => { const n = svg.querySelector(`[data-node="${id}"]`); const b = n.getBBox(), m = n.transform.baseVal.consolidate()?.matrix; const x = b.x + (m ? m.e : 0), y = b.y + (m ? m.f : 0); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + b.width); y1 = Math.max(y1, y + b.height); });
    return [x0 - 10, y0 - 10, x1 + 10, y1 + 10];
  };
  // Recuadro de selección del editor con manijas y la cuenta de lo que se agregó.
  const select = (ids) => {
    const [x0, y0, x1, y1] = box(ids); sel.replaceChildren();
    el('rect', { class: 'fr', x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 6 }, sel);
    [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y]) => el('rect', { class: 'hn', x: x - 4.5, y: y - 4.5, width: 9, height: 9, rx: 1.5 }, sel));
    const t = `+${ids.length} ${ids.length === 1 ? 'nodo' : 'nodos'}`, w = t.length * 7.4 + 14;
    el('rect', { class: 'tg', x: x0 - 4.5, y: y0 - 26, width: w, height: 19, rx: 3 }, sel);
    el('text', { class: 'tgt', x: x0 + 2.5, y: y0 - 12.5 }, sel).textContent = t;
    sel.classList.remove('out');
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function reveal(nodes, edges, withZone) {
    select(nodes);
    for (const id of nodes) { const n = svg.querySelector(`[data-node="${id}"]`); n.classList.remove('off'); n.classList.add('npop'); if (id === 'agente') svg.querySelector('[data-edge-loop]')?.classList.remove('off'); await wait(90); }
    if (withZone) svg.querySelector('[data-zone]').classList.remove('off');
    await wait(120);
    for (const id of edges) {
      const g = svg.querySelector(`[data-edge="${id}"]`); g.classList.remove('off'); g.getBoundingClientRect(); g.classList.add('drawn');
      svg.querySelector(`[data-label="${id}"]`)?.classList.remove('off'); await wait(90);
    }
    await wait(650); sel.classList.add('out');
  }
  // Un solo conector fijo entre la terminal y el diagrama, de tipo stream: siempre fluye, y con más paquetes mientras trabaja una tool.
  // Un solo conector fijo de envío a un tercero, dibujado y animado igual que en el resto de la notación.
  let fe = null, busy = false;
  const drawFlow = () => {
    flow.replaceChildren(); fe = null;
    const R = dev.getBoundingClientRect(), a = dev.querySelector('.cc').getBoundingClientRect(), b = dev.querySelector('.dev-fig').getBoundingClientRect();
    if (b.left - a.right < 30) return;
    const y = Math.round(a.top + a.height * .52 - R.top), x0 = a.right - R.left + 6, x1 = b.left - R.left - 7;
    const g = el('g', { 'data-edge': 'flujo', 'data-type': 'external' }, flow);
    const path = el('path', { class: 'e e-external', d: `M${x0} ${y}H${x1 - 6}` }, g);
    el('path', { class: 'hd', transform: `translate(${x1} ${y})`, d: 'M0 0L-9 -4.2L-9 4.2Z' }, g);
    // Conector de envío a un tercero, con su paquete en rombo.
    const node = packetShape('external', el('g', {}, flow)); node.style.display = '';
    fe = { path, len: path.getTotalLength(), node };
  };
  const flowTick = (now) => {
    if (fe && fe.path.isConnected) {
      const u = (now / (busy ? 1100 : 2200)) % 1, lo = 10 / fe.len;
      place(fe, lo + u * (1 - lo)); fe.node.style.opacity = Math.min(1, (1 - u) * 6, u * 6);
    }
    if (!reducedMotion()) requestAnimationFrame(flowTick);
  };
  addEventListener('resize', drawFlow);
  const line = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; };
  async function type(text) { ph.hidden = true; typed.textContent = ''; for (const ch of text) { typed.textContent += ch; await wait(14); } await wait(220); typed.textContent = ''; ph.hidden = false; }
  async function run() {
    for (;;) {
      log.replaceChildren(); reset();
      await wait(700);
      for (const s of SCRIPT3) {
        if (s[0] === 'u') { await type(s[1]); line('u', `&gt; ${s[1]}`); st.textContent = 'actualizando'; await wait(250); }
        else if (s[0] === 'a') { line('a', s[1]); await wait(450); }
        else {
          const [, name, args, res, nodes, edges, z] = s;
          const row = line('a tool on', `<span><b>${name}</b>${args}</span>`); busy = true;
          // Un resultado o varios: cada uno se escribe y luego se dibuja lo que agrega.
          const parts = Array.isArray(res) ? res : [[res, nodes, edges, z]];
          for (const [txt, ns, es, zz] of parts) { await wait(300); line('r', txt); if (ns.length) await reveal(ns, es, zz); else await wait(450); }
          busy = false; row.classList.remove('on'); await wait(150);
        }
      }
      st.textContent = 'v2, 13 nodos';
      await wait(7000);
    }
  }
  drawFlow();
  if (reducedMotion()) { SCRIPT3.forEach((s) => s[0] === 'u' ? line('u', `&gt; ${s[1]}`) : s[0] === 'a' ? line('a', s[1]) : (line('a tool', `<span><b>${s[1]}</b>${s[2]}</span>`), line('r', s[3]))); finish(); }
  else { reset(); onView(dev, run, .4); requestAnimationFrame(flowTick); }
  document.querySelector('.map').innerHTML = ['ai:agent', 'ai:llm', 'ai:tool', 'ai:guardrail'].map((x) => CATALOG.find((s) => s.st === x)).map((s) => `<li>${svgIcon(s.icon)}<b>«${s.st}»</b><span>extiende ${s.ext}</span></li>`).join('');
  const ROAD = [['Kit y notación 0.3', 'hecho', 'hecho'], ['Editor', 'en curso', 'curso'], ['Sitio y patrones', 'en curso', 'curso'], ['Librerías npm', 'core, svg, react', 'curso'], ['MCP para Claude', 'por venir', '']];
  document.querySelector('.road').innerHTML = ROAD.map(([n, s, c]) => `<li class="${c}"><b><i></i>${n}</b><span>${s}</span></li>`).join('');
}

// Cierre: el cajetín de un plano en blanco; el siguiente diagrama lo dibujas tú.
function cierre3() {
  const sheet = document.querySelector('.sheet-s');
  // Líneas de construcción que se trazan solas sobre la hoja, como el boceto de un primer diagrama.
  const C = [['M60 120H260', 0], ['M260 120V220', .3], ['M260 220H520', .6], ['M520 220V120', .9], ['M520 120H700', 1.2], ['M700 120V260', 1.5]];
  C.forEach(([d, t]) => el('path', { class: 'cl dr', d, pathLength: 1, style: `--d:${t}s` }, sheet));
  [[60, 120, 'actor'], [260, 220, 'client:web'], [520, 120, 'ai:agent'], [700, 260, 'ai:llm']].forEach(([x, y, s2], k) => {
    const g = el('g', { class: 'fo', style: `--d:${1.8 + k * .25}s` }, sheet);
    el('circle', { class: 'cn', cx: x, cy: y, r: 26 }, g);
    const ic = el('svg', { class: 'ic', x: x - 16, y: y - 16, width: 32, height: 32, viewBox: '0 0 64 64' }, g); ic.innerHTML = ICON(s2);
  });
  const now = new Date(), f = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
  document.querySelector('.cj-date').textContent = f;
  onView(sheet, () => sheet.classList.add('play'));
}

// Objetos isométricos dibujados, no cubos con ícono: cada símbolo tiene su objeto con detalles en sus caras.
// Todo en los tonos del sistema (hoja, f1, f2, f3) con trazo de tinta, así el modo oscuro sale solo.
function isoKit(P, el) {
  const C = Math.cos(Math.PI / 6), S = 0.5, R2 = Math.SQRT2;
  const pts = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const poly = (g, cls, a) => el('polygon', { class: cls, points: pts(a) }, g);
  // Matrices para dibujar en 2D sobre una cara: tapa (x, y), cara izquierda (x, z) y cara derecha (y, z).
  const onTop = (x, y, z) => { const [e, f] = P(x, y, z); return `matrix(${C} ${S} ${-C} ${S} ${e} ${f})`; };
  const onLeft = (x, y, z) => { const [e, f] = P(x, y, z); return `matrix(${C} ${S} 0 1 ${e} ${f})`; };
  const onRight = (x, y, z) => { const [e, f] = P(x, y, z); return `matrix(${C} ${-S} 0 1 ${e} ${f})`; };
  const shadow = (g, x0, y0, x1, y1) => poly(g, 'shd', [P(x0 + 4, y0 + 4), P(x1 + 6, y0 + 4), P(x1 + 6, y1 + 8), P(x0 + 4, y1 + 8)]);
  // Caja: caras izquierda, derecha y tapa.
  function box(g, x0, y0, z0, w, d, h, c = {}) {
    const x1 = x0 + w, y1 = y0 + d, z1 = z0 + h;
    poly(g, c.l ?? 'fl', [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)]);
    poly(g, c.r ?? 'fr', [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)]);
    poly(g, c.t ?? 'ft', [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]);
  }
  // Cilindro vertical: elipse de tapa, cuerpo y bandas.
  function cyl(g, cx, cy, z0, r, h, bands = 0, cls = {}) {
    const [bx, by] = P(cx, cy, z0), [tx, ty] = P(cx, cy, z0 + h), rx = r * C * R2, ry = r * S * R2;
    el('path', { class: cls.body ?? 'fr', d: `M${bx - rx} ${by}A${rx} ${ry} 0 0 0 ${bx + rx} ${by}V${ty}H${tx - rx}Z` }, g);
    for (let i = 1; i <= bands; i++) { const yy = by - (h * i) / (bands + 1); el('path', { class: 'ln', d: `M${bx - rx} ${yy}A${rx} ${ry} 0 0 0 ${bx + rx} ${yy}` }, g); }
    el('ellipse', { class: cls.top ?? 'ft', cx: tx, cy: ty, rx, ry }, g);
    return [tx, ty, rx, ry];
  }
  const kit = {
    shadow,
    // Servidor: caja con bahías, ranuras de ventilación y luces en el frente.
    server(g, x, y, w = 56, d = 56, h = 46, label) {
      shadow(g, x, y, x + w, y + d); box(g, x, y, 0, w, d, h);
      const f = el('g', { transform: onLeft(x, y + d, h) }, g);
      for (let i = 0; i < 3; i++) { el('rect', { class: 'bay', x: 6, y: 7 + i * 12, width: w - 12, height: 8, rx: 1 }, f); el('circle', { class: 'led' + (i === 0 ? ' on' : ''), cx: w - 12, cy: 11 + i * 12, r: 1.6 }, f); }
      const s = el('g', { transform: onRight(x + w, y + d, h) }, g);
      for (let i = 0; i < 5; i++) el('line', { class: 'ln', x1: 8, x2: d - 8, y1: 8 + i * 6, y2: 8 + i * 6 }, s);
      if (label) { const t = el('text', { class: 'flbl', x: 6, y: h - 5, transform: onLeft(x, y + d, h) }, g); t.textContent = label; }
    },
    // Base de datos: cilindro con bandas; con puntos si es un índice vectorial.
    db(g, cx, cy, r = 26, h = 44, vec = false) {
      shadow(g, cx - r, cy - r, cx + r, cy + r);
      const [tx, ty, rx, ry] = cyl(g, cx, cy, 0, r, h, 2);
      if (vec) [[-.45, -.1], [-.1, -.45], [.3, -.15], [-.2, .3], [.25, .35], [.5, .1]].forEach(([u, v]) => el('circle', { class: 'dotf', cx: tx + u * rx, cy: ty + v * ry * 1.3, r: 2.2 }, g));
    },
    // Modelo: un chip, losa delgada con patas y el dado al centro.
    chip(g, x, y, w = 60, h = 10) {
      shadow(g, x, y, x + w, y + w);
      box(g, x, y, 0, w, w, h, { t: 'ft2' });
      const pins = el('g', {}, g);
      for (let i = 1; i < 6; i++) {
        const u = (w * i) / 6;
        let [a, b] = P(x + u, y + w, 3); el('line', { class: 'pin', x1: a, y1: b, x2: a - 6 * C, y2: b + 6 * S }, pins);
        [a, b] = P(x + w, y + u, 3); el('line', { class: 'pin', x1: a, y1: b, x2: a + 6 * C, y2: b + 6 * S }, pins);
      }
      box(g, x + w * .22, y + w * .22, h, w * .56, w * .56, 5, { t: 'ft' });
      const t = el('text', { class: 'tlbl', x: w * .5 - 1, y: w * .5 + 3, transform: onTop(x, y, h + 5) }, g); t.textContent = 'LLM';
    },
    // Agente: un robot de cajas, con cabeza, antena, ojos y brazos.
    robot(g, x, y) {
      shadow(g, x - 4, y - 4, x + 52, y + 46);
      box(g, x, y, 0, 48, 40, 34);
      const ch = el('g', { transform: onLeft(x, y + 40, 34) }, g);
      el('rect', { class: 'bay', x: 12, y: 10, width: 24, height: 12, rx: 2 }, ch);
      el('circle', { class: 'led on', cx: 18, cy: 16, r: 1.8 }, ch); el('line', { class: 'ln', x1: 23, x2: 31, y1: 16, y2: 16 }, ch);
      box(g, x - 7, y + 12, 18, 7, 14, 12); box(g, x + 48, y + 12, 18, 7, 14, 12);
      box(g, x + 4, y + 2, 34, 40, 36, 30);
      const face = el('g', { transform: onLeft(x + 4, y + 38, 64) }, g);
      el('rect', { class: 'visor', x: 5, y: 6, width: 30, height: 16, rx: 4 }, face);
      el('circle', { class: 'eye', cx: 14, cy: 14, r: 3 }, face); el('circle', { class: 'eye', cx: 26, cy: 14, r: 3 }, face);
      el('line', { class: 'ln', x1: 15, x2: 25, y1: 26, y2: 26 }, face);
      const [ax, ay] = P(x + 24, y + 20, 64);
      el('line', { class: 'ink', x1: ax, y1: ay, x2: ax, y2: ay - 14 }, g); el('circle', { class: 'eye', cx: ax, cy: ay - 17, r: 3.4 }, g);
    },
    // Persona: cuerpo redondeado y cabeza.
    person(g, cx, cy) {
      shadow(g, cx - 14, cy - 14, cx + 14, cy + 14);
      cyl(g, cx, cy, 0, 12, 30, 0, { body: 'fl', top: 'ft' });
      const [hx, hy] = P(cx, cy, 44);
      el('circle', { class: 'head', cx: hx, cy: hy, r: 10 }, g);
      el('path', { class: 'ln', d: `M${hx - 4} ${hy - 5}a6 6 0 0 1 8 0` }, g);
    },
    // Caja de herramientas: caja, tapa y asa; una llave encima.
    toolbox(g, x, y, w = 52, d = 34) {
      shadow(g, x, y, x + w, y + d); box(g, x, y, 0, w, d, 22); box(g, x - 2, y - 2, 22, w + 4, d + 4, 6, { t: 'ft2' });
      const [a, b] = P(x + w * .3, y + d / 2, 28), [c2, e] = P(x + w * .7, y + d / 2, 28);
      el('path', { class: 'ink', d: `M${a} ${b}V${b - 10}Q${(a + c2) / 2} ${(b + e) / 2 - 22} ${c2} ${e - 10}V${e}` }, g);
      const lk = el('g', { transform: onLeft(x, y + d, 22) }, g); el('rect', { class: 'bay', x: w / 2 - 5, y: 4, width: 10, height: 6, rx: 1 }, lk);
    },
    // Servidor MCP: servidor bajo con un enchufe y su cable.
    mcp(g, x, y) {
      kit.server(g, x, y, 54, 54, 28);
      // El enchufe: un bloque sobre el servidor con sus dos patas.
      box(g, x + 15, y + 15, 28, 24, 24, 9, { t: 'ft2' });
      const t = el('text', { class: 'tlbl', x: 12, y: 15, transform: onTop(x + 15, y + 15, 37) }, g); t.textContent = 'MCP';
      [[x + 21, y + 21], [x + 33, y + 21]].forEach(([px, py]) => { const [a, b2] = P(px, py, 37); el('line', { class: 'ink', x1: a, y1: b2, x2: a, y2: b2 - 9 }, g); });
    },
    // Servicio externo: nube de varios lóbulos sobre una base.
    cloud(g, cx, cy) {
      shadow(g, cx - 22, cy - 14, cx + 22, cy + 14);
      box(g, cx - 20, cy - 12, 0, 40, 24, 6);
      const [bx, by] = P(cx, cy, 6);
      el('path', { class: 'cloud', d: `M${bx - 30} ${by - 4}a12 12 0 0 1 6 -22a17 17 0 0 1 30 -8a13 13 0 0 1 22 10a10 10 0 0 1 2 20Z` }, g);
      el('path', { class: 'ln', d: `M${bx - 14} ${by - 16}a9 9 0 0 1 9 -6` }, g);
    },
    // Documentos: una pila de hojas desfasadas.
    docs(g, x, y) {
      shadow(g, x, y, x + 44, y + 54);
      for (let i = 0; i < 4; i++) box(g, x + i * 2, y - i * 2, i * 5, 40, 50, 4, { t: i === 3 ? 'ft' : 'ft2' });
      const pg = el('g', { transform: onTop(x + 6, y - 6, 20) }, g);
      for (let i = 0; i < 5; i++) el('line', { class: 'ln', x1: 6, x2: 32 - (i % 2) * 8, y1: 8 + i * 7, y2: 8 + i * 7 }, pg);
    },
    cyl, box, onTop, onLeft, onRight,
  };
  return kit;
}

// Lámina P-01: el patrón con objetos isométricos dibujados, cables de eUML sobre la losa y notas de plano.
function lamina(svg) {
  const C = Math.cos(Math.PI / 6), S = 0.5, O = [420, 112];
  const P = (x, y, z = 0) => [O[0] + (x - y) * C, O[1] + (x + y) * S - z];
  const pts = (a) => a.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const K = isoKit(P, el);
  // Cada pieza: objeto, su huella en el piso para recortar cables, nombre y estereotipo.
  const N = {
    usuario: { f: [11, 231, 39, 259], draw: (g) => K.person(g, 25, 245), nm: 'Usuario', st: '«actor»' },
    indice: { f: [24, 104, 76, 156], draw: (g) => K.db(g, 50, 130, 26, 40, true), nm: 'índice', st: '«ai:vector-store»', side: 'top', top: 40 },
    claude: { f: [210, 25, 270, 85], draw: (g) => K.chip(g, 210, 25), nm: 'Claude', st: '«ai:llm»' },
    agente: { f: [194, 222, 256, 268], draw: (g) => K.robot(g, 201, 225), nm: 'agente', st: '«ai:agent»' },
    buscar: { f: [199, 368, 251, 402], draw: (g) => K.toolbox(g, 199, 368), nm: 'buscar', st: '«ai:tool»' },
    mcp: { f: [363, 225, 417, 279], draw: (g) => K.mcp(g, 363, 225), nm: 'mcp-crm', st: '«ai:mcp»' },
    stripe: { f: [470, 240, 510, 264], draw: (g) => K.cloud(g, 490, 252), nm: 'Stripe', st: '«external»' },
  };
  const ORDER = ['usuario', 'agente', 'claude', 'indice', 'buscar', 'mcp', 'stripe'];
  const E = [
    ['usuario', 'agente', 'sync', 'pregunta', [[25, 245], [225, 245]], 1],
    ['claude', 'agente', 'stream', 'tokens', [[240, 55], [240, 245]], 2],
    ['indice', 'agente', 'retr', 'top-k', [[50, 130], [205, 130], [205, 245]], 3],
    ['agente', 'buscar', 'tool', '', [[225, 245], [225, 385]], 0],
    ['agente', 'mcp', 'tool', 'tool_use', [[225, 250], [390, 250]], 4],
    ['mcp', 'stripe', 'ext', 'cobra', [[390, 252], [490, 252]], 5],
  ];
  const clip = (a, b, p0) => {
    const p = p0.map((q) => q.slice()), A = N[a].f, B = N[b].f;
    const cut = ([x, y], [tx, ty], f, g) => (tx > x ? [f[2] + g, y] : tx < x ? [f[0] - g, y] : ty > y ? [x, f[3] + g] : [x, f[1] - g]);
    p[0] = cut(p[0], p[1], A, 2); p[p.length - 1] = cut(p[p.length - 1], p[p.length - 2], B, 9);
    return p;
  };
  const proj = (p) => p.map(([x, y]) => P(x, y));
  const dpath = (p) => 'M' + proj(p).map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L');

  // Losa
  const slab = el('g', { class: 'fo', style: '--d:0s' }, svg);
  const [sx0, sy0, sx1, sy1, sh] = [-20, -20, 540, 440, 12];
  el('polygon', { class: 'slab-l', points: pts([P(sx0, sy1, 0), P(sx1, sy1, 0), P(sx1, sy1, sh), P(sx0, sy1, sh)].map(([x, y]) => [x, y + sh])) }, slab);
  el('polygon', { class: 'slab-r', points: pts([P(sx1, sy0, 0), P(sx1, sy1, 0), P(sx1, sy1, sh), P(sx1, sy0, sh)].map(([x, y]) => [x, y + sh])) }, slab);
  el('polygon', { class: 'slab-t', points: pts([P(sx0, sy0), P(sx1, sy0), P(sx1, sy1), P(sx0, sy1)]) }, slab);

  // Cables y marcadores
  const wires = el('g', {}, svg), marksG = el('g', {}), packets = [];
  E.forEach(([a, b, kind, lab, p0, num], k) => {
    const p = clip(a, b, p0), d = dpath(p), t = 1.9 + k * .16, g = el('g', {}, wires);
    if (kind === 'retr') { el('path', { class: 'wr retr dr', d, pathLength: 1, style: `--d:${t}s` }, g); el('path', { class: 'wr retr-in fo', d, style: `--d:${t + .5}s` }, g); }
    else el('path', { class: `wr ${kind === 'stream' ? 'stream fo' : kind === 'ext' ? 'ext fo' : 'dr'}`, d, ...(kind === 'stream' || kind === 'ext' ? {} : { pathLength: 1 }), style: `--d:${t}s` }, g);
    const q = proj(p), [x1, y1] = q[q.length - 1], [x0, y0] = q[q.length - 2], ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
    if (kind === 'tool') { el('path', { class: 'aho fo', transform: `translate(${x1} ${y1}) rotate(${ang})`, d: 'M-9 -5L0 0L-9 5', style: `--d:${t + .5}s` }, g); el('circle', { class: 'dot fo', cx: q[0][0], cy: q[0][1], r: 3, style: `--d:${t}s` }, g); }
    else el('path', { class: 'ah fo', transform: `translate(${x1} ${y1}) rotate(${ang})`, d: 'M0 0L-10 -4.6L-10 4.6Z', style: `--d:${t + .5}s` }, g);
    let best = 1, bl = 0; for (let i = 1; i < q.length; i++) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (l > bl) { bl = l; best = i; } }
    const at = (u) => [q[best - 1][0] + (q[best][0] - q[best - 1][0]) * u, q[best - 1][1] + (q[best][1] - q[best - 1][1]) * u];
    if (lab) { const [mx, my] = at(.62); el('text', { class: 'el fo', x: mx + 8, y: my - 8, style: `--d:${t + .4}s` }, g).textContent = lab; }
    if (num) { const [mx, my] = at(.28), mk = el('g', { class: 'mk fo', style: `--d:${3.2 + num * .12}s` }, marksG); el('circle', { cx: mx - 12, cy: my + 6, r: 10 }, mk); el('text', { x: mx - 12, y: my + 10 }, mk).textContent = num; }
    packets.push({ path: g.querySelector('path'), kind, len: g.querySelector('path').getTotalLength() });
  });

  // Objetos de atrás hacia adelante
  const objs = el('g', {}, svg);
  Object.entries(N).sort((a, b) => (a[1].f[2] + a[1].f[3]) - (b[1].f[2] + b[1].f[3])).forEach(([id, n]) => {
    const g = el('g', { class: 'rise', style: `--d:${.5 + ORDER.indexOf(id) * .18}s` }, objs);
    n.draw(g);
    const [x0, y0, x1, y1] = n.f, top = n.side === 'top', [lx, ly] = top ? P(x0 + (x1 - x0) / 2, y0, n.top) : P(x1, y1, 0);
    el('text', { class: 'nm', x: lx, y: top ? ly - 34 : ly + 26 }, g).textContent = n.nm;
    el('text', { class: 'st', x: lx, y: top ? ly - 20 : ly + 40 }, g).textContent = n.st;
  });
  // El loop del agente gira sobre su cabeza.
  const [hx, hy] = P(225, 245, 98);
  el('path', { class: 'wr loop-arc', d: `M${hx - 30} ${hy + 6}a16 16 0 1 1 8 15` }, objs);
  svg.appendChild(marksG);

  // Lupa de detalle
  const lens = el('g', { class: 'fo', style: '--d:3.6s' }, svg), LX = 150, LY = 548;
  el('circle', { class: 'lens-c', cx: hx - 14, cy: hy + 14, r: 26 }, lens);
  el('path', { class: 'lead-l', d: `M${hx - 30} ${hy + 34}L${LX + 44} ${LY - 46}` }, lens);
  el('circle', { class: 'lens', cx: LX, cy: LY, r: 64 }, lens);
  const lk = isoKit((x, y, z = 0) => [LX + (x - y) * C * .9 + 2, LY + 30 + (x + y) * S * .9 - z * .9], el);
  lk.robot(el('g', {}, lens), -24, -20);
  el('text', { class: 'cap', x: LX, y: LY + 84, 'text-anchor': 'middle' }, lens).textContent = 'detalle A: el loop';
  el('text', { class: 'cap', x: LX, y: LY + 100, 'text-anchor': 'middle' }, lens).textContent = 'pensar, actuar, observar';

  // Cota
  const [c0x, c0y] = P(sx0, sy1, 0), [c1x, c1y] = P(sx1, sy1, 0), dimg = el('g', { class: 'fo', style: '--d:3.4s' }, svg);
  el('path', { class: 'dim', d: `M${c0x} ${c0y + 34}L${c1x} ${c1y + 34}M${c0x} ${c0y + 26}V${c0y + 42}M${c1x} ${c1y + 26}V${c1y + 42}` }, dimg);
  el('text', { class: 'dimt', x: c1x - 230, y: c1y + 62 }, dimg).textContent = 'un solo proceso, siempre encendido';

  // Notas
  const notes = el('g', { class: 'fo', style: '--d:2.8s' }, svg), NX = 905;
  el('text', { class: 'nk', x: NX, y: 64 }, notes).textContent = 'patrón P-01, agentes';
  el('text', { class: 'nh', x: NX, y: 94 }, notes).textContent = 'Agente con tools';
  el('line', { class: 'lrule', x1: NX, x2: 1200, y1: 112, y2: 112 }, notes);
  const steps = ['El usuario hace una pregunta.', 'Claude razona y responde en tokens.', 'Si falta contexto, el agente lo trae del índice.', 'Elige una tool; las propias y las de un servidor MCP se invocan igual.', 'El servidor MCP cobra en Stripe y el loop sigue hasta responder.'];
  let ny = 142;
  steps.forEach((t, k) => {
    el('circle', { cx: NX + 9, cy: ny - 4, r: 9, style: 'fill:var(--ink)' }, notes);
    el('text', { class: 'nn', x: NX + 9, y: ny }, notes).textContent = k + 1;
    const lines = ['']; t.split(' ').forEach((w) => { if ((lines[lines.length - 1] + ' ' + w).trim().length > 36) lines.push(w); else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim(); });
    lines.forEach((ln, j) => { el('text', { class: 'nt', x: NX + 28, y: ny + j * 19 }, notes).textContent = ln; });
    ny += lines.length * 19 + 14;
    el('line', { class: 'lrule2', x1: NX, x2: 1200, y1: ny - 12, y2: ny - 12 }, notes);
  });
  const cj = el('g', { class: 'fo', style: '--d:3s' }, svg), X0 = 905, Y0 = 568, W = 295;
  el('rect', { class: 'cj', x: X0, y: Y0, width: W, height: 104 }, cj);
  el('path', { class: 'cjl', d: `M${X0} ${Y0 + 52}H${X0 + W}M${X0 + 120} ${Y0 + 52}V${Y0 + 104}M${X0 + 200} ${Y0 + 52}V${Y0 + 104}` }, cj);
  el('text', { class: 'cjs', x: X0 + 12, y: Y0 + 18 }, cj).textContent = 'eUML, catálogo de patrones';
  el('text', { class: 'cjb', x: X0 + 12, y: Y0 + 41 }, cj).textContent = 'Agente con tools';
  [['lámina', 'P-01', 12], ['notación', '0.3', 132], ['fecha', '10.2026', 212]].forEach(([a, b, dx]) => { el('text', { class: 'cjs', x: X0 + dx, y: Y0 + 70 }, cj).textContent = a; el('text', { class: 'cjv', x: X0 + dx, y: Y0 + 92 }, cj).textContent = b; });

  // Paquetes
  const pkg = el('g', {}, svg);
  packets.forEach((a) => {
    const g = el('g', { style: 'display:none' }, pkg);
    if (a.kind === 'stream') for (let j = 0; j < 4; j++) el('rect', { class: 'pk', x: -j * 11 - 3, y: -2.3, width: 6, height: 4.6, rx: 1 }, g);
    else if (a.kind === 'tool') el('path', { class: 'pko', d: 'M-4 -5.5L2 0L-4 5.5', style: 'fill:none' }, g);
    else if (a.kind === 'retr') { el('rect', { class: 'pkw', x: -6, y: -7.5, width: 12, height: 15, rx: 1 }, g); el('path', { class: 'pko', d: 'M-3.5 -3H3.5M-3.5 0H3.5M-3.5 3H1.5', style: 'stroke-width:1' }, g); }
    else if (a.kind === 'ext') el('path', { class: 'pk', d: 'M0 -6L6 0L0 6L-6 0Z' }, g);
    else el('rect', { class: 'pk', x: -4.5, y: -4.5, width: 9, height: 9, rx: 1 }, g);
    a.n = g;
  });
  let start = Infinity;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now) {
    const live = !reduced && now > start;
    packets.forEach((a, k) => {
      a.n.style.display = live ? '' : 'none';
      if (!live) return;
      const u = ((now - start) / 2600 + k * .21) % 1, d = u * a.len, p = a.path.getPointAtLength(d), q = a.path.getPointAtLength(Math.min(a.len, d + 1)), r = a.path.getPointAtLength(Math.max(0, d - 1));
      a.n.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - r.y, q.x - r.x) * 180 / Math.PI})`);
    });
    requestAnimationFrame(tick);
  }
  function play() { svg.classList.remove('play'); svg.getBoundingClientRect(); svg.classList.add('play'); start = performance.now() + 3400; }
  return { play, tick };
}

// Demo del editor en pantallas chicas: se ve completa y se acerca con dos dedos o con los botones; ya acercada, un dedo la mueve.
// Sin acercar, el dedo desplaza la página como siempre. Un toque abre la demo en el editor.
function demoZoom() {
  const pane = document.querySelector('.ed-mock .pw-dg'), svg = pane?.querySelector(':scope > svg'), bar = document.querySelector('.em-zoomer');
  if (!svg || !bar) return;
  const V = svg.viewBox.baseVal, B = { x: V.x, y: V.y, w: V.width, h: V.height }, small = matchMedia('(max-width: 1000px)');
  let z = 1, cx = B.x + B.w / 2, cy = B.y + B.h / 2, dragged = false, start = null;
  const pts = new Map(), label = bar.querySelector('b');
  const unit = () => { const r = svg.getBoundingClientRect(); return Math.min(r.width / B.w, r.height / B.h) * z; };
  const draw = () => {
    z = Math.min(5, Math.max(1, z));
    const w = B.w / z, h = B.h / z;
    cx = Math.min(B.x + B.w - w / 2, Math.max(B.x + w / 2, cx)); cy = Math.min(B.y + B.h - h / 2, Math.max(B.y + h / 2, cy));
    svg.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
    pane.classList.toggle('zoomed', z > 1.01);
    label.textContent = `${Math.round(unit() * 100)}%`;
  };
  const begin = () => { const [a, b] = [...pts.values()]; start = a && { x: b ? (a.x + b.x) / 2 : a.x, y: b ? (a.y + b.y) / 2 : a.y, d: b ? Math.hypot(a.x - b.x, a.y - b.y) || 1 : 0, z, cx, cy, u: unit() }; };
  pane.addEventListener('pointerdown', (e) => { if (!small.matches) return; if (!pts.size) dragged = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); begin(); });
  pane.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...pts.values()], x = b ? (a.x + b.x) / 2 : a.x, y = b ? (a.y + b.y) / 2 : a.y;
    if (!b && (start.z <= 1.01 || (!dragged && Math.hypot(x - start.x, y - start.y) < 8))) return;
    dragged = true;
    if (b) z = Math.min(5, Math.max(1, start.z * Math.hypot(a.x - b.x, a.y - b.y) / start.d));
    // El punto que quedó bajo los dedos sigue bajo ellos.
    const r = svg.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2, u = unit();
    cx = start.cx + (start.x - mx) / start.u - (x - mx) / u; cy = start.cy + (start.y - my) / start.u - (y - my) / u;
    draw();
  });
  const end = (e) => { if (pts.delete(e.pointerId)) begin(); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  pane.addEventListener('dragstart', (e) => { if (small.matches) e.preventDefault(); });
  pane.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); dragged = false; } });
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { z *= b.dataset.z === '+' ? 1.5 : 1 / 1.5; draw(); } });
  // En escritorio el recuadro mantiene su encuadre original.
  addEventListener('resize', () => { if (!small.matches) z = 1; draw(); });
  draw();
}

// La regla: su línea base corta la cuadrícula; las marcas siguen la misma cuadrícula (cada 24 px, número cada 120)
// y leen las coordenadas del diagrama. Se desvanece antes del borde derecho, así no es una línea a todo lo ancho.
function rule() {
  const svg = document.querySelector('.rule'), W = svg.clientWidth, ox = W / 2 - 720, end = Math.min(W, W / 2 + 250);
  svg.replaceChildren();
  // Los números no se dibujan debajo de la etiqueta de la sección.
  const sr = svg.getBoundingClientRect(), fr = document.querySelector('.ftag')?.getBoundingClientRect();
  const tag = fr ? { l: fr.left - sr.left - 6, r: fr.right - sr.left + 6 } : { l: -1, r: -1 };
  const defs = el('defs', {}, svg), g = el('linearGradient', { id: 'rulefade', x1: 0, x2: W, y1: 0, y2: 0, gradientUnits: 'userSpaceOnUse' }, defs);
  el('stop', { offset: 0, 'stop-color': '#fff' }, g); el('stop', { offset: (end * .62) / W, 'stop-color': '#fff' }, g); el('stop', { offset: end / W, 'stop-color': '#fff', 'stop-opacity': 0 }, g);
  const m = el('mask', { id: 'rulem', maskUnits: 'userSpaceOnUse', x: 0, y: -40, width: W, height: 120 }, defs);
  el('rect', { x: 0, y: -40, width: W, height: 120, fill: 'url(#rulefade)' }, m);
  const r = el('g', { mask: 'url(#rulem)' }, svg);
  el('line', { class: 'base', x1: 0, x2: end, y1: 0.7, y2: 0.7 }, r);
  for (let x = ((ox % 24) + 24) % 24; x <= end; x += 24) {
    const k = Math.round((x - ox) / 24), major = k % 5 === 0;
    el('line', { class: `tk${major ? ' mj' : ''}`, x1: x, x2: x, y1: 0, y2: major ? 12 : 6 }, r);
    if (major && x - ox >= 0 && !(x + 30 > tag.l && x < tag.r)) { const t = el('text', { class: 'num', x: x + 3, y: 24 }, r); t.textContent = Math.round(x - ox); }
  }
}
// Producto: un ejemplo visual pequeño para cada función, hecho con piezas reales (íconos del catálogo, muestras de la leyenda y diagramas del motor).
function producto() {
  const box = document.querySelector('.prod-feats'); if (!box) return;
  // En el lienzo de la demo, agente-soporte aparece seleccionado como en el editor: recuadro punteado con sus manijas.
  const dgEl = document.querySelector('.ed-mock .pw-dg > svg'), nd = dgEl?.querySelector('[data-node="agente"]');
  if (nd) {
    const b = nd.getBBox(), m = nd.transform.baseVal.consolidate()?.matrix, x = b.x + (m ? m.e : 0) - 8, y = b.y + (m ? m.f : 0) - 8, w = b.width + 16, h = b.height + 16;
    const g = el('g', { class: 'ed-sel' }, dgEl);
    el('rect', { class: 'fr', x, y, width: w, height: h, rx: 4 }, g);
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([px, py]) => el('rect', { class: 'hn', x: px - 4, y: py - 4, width: 8, height: 8, rx: 1.5 }, g));
  }
  const ic = (st) => svgIcon(CATALOG.find((c) => c.st === st)?.icon ?? '');
  const dg = document.querySelector('.pw-dg > svg');
  // Muestra de un conector tomada de la leyenda real del diagrama (misma línea y punta que dibuja el motor).
  const sample = (k) => { const row = dg.querySelectorAll('[data-legend] > g')[k]; return row ? `<svg class="euml smp" viewBox="0 4 48 16">${[...row.children].filter((c) => c.tagName !== 'text').map((c) => c.outerHTML).join('')}</svg>` : ''; };
  const paper = document.getElementById('paper-dg')?.innerHTML ?? '';
  const art = {
    editor: `<div class="ed"><div class="ed-lib">${['ai:agent', 'ai:llm', 'ai:tool', 'datastore', 'client:web', 'ai:mcp'].map((st) => `<span>${ic(st)}</span>`).join('')}</div>
      <div class="ed-cv"><span class="nd a">${ic('client:web')}<b>chat</b></span><svg class="ln" viewBox="0 0 60 10"><path d="M0 5H52" /><path d="M60 5l-9 -4.5v9z" /></svg><span class="nd b sel">${ic('ai:agent')}<b>agente</b><i></i><i></i><i></i><i></i></span></div></div>`,
    // Cada archivo deja ver lo que lleva dentro: el modelo en JSON, la imagen en pixeles, los trazos vectoriales con sus nodos y la página.
    exportar: `<div class="fl">
      <span class="f todos"><i></i><span class="fc json">{<br>&nbsp;"euml": "0.3",<br>&nbsp;"model": {<br>&nbsp;&nbsp;"agente": …<br>}</span><b>.euml</b><em>12 KB</em></span>
      <span class="f"><i></i><span class="fc px">${ic('ai:agent')}</span><b>.png</b><em>2x</em></span>
      <span class="f"><i></i><span class="fc vec">${ic('ai:agent')}<u></u><u></u><u></u><u></u></span><b>.svg</b><em>vector</em></span>
      <span class="f"><i></i><span class="fc pg"><s></s><s></s><span class="fig"></span><s></s><s class="h"></s></span><b>.pdf</b><em>A4</em></span></div>`,
    // Documentación como un sitio de docs: índice lateral, ruta, la pieza con su estereotipo y la tabla de sus conectores (datos reales del diagrama).
    docs: `<div class="dz"><nav><small>Arquitectura</small><span>Vercel</span><span class="on">Runtime de agentes</span><span class="sub cur">agente-soporte</span><span class="sub">router</span><span class="sub">guardrails</span><span>Supabase</span></nav>
      <article><small class="bc">runtime / agente-soporte</small><h5>${ic('ai:agent')}agente-soporte<code>«ai:agent»</code></h5><p>Decide y actúa en un loop ReAct con modelo, tools y memoria.</p>
      <table><thead><tr><th>conector</th><th>con</th><th>etiqueta</th></tr></thead><tbody><tr><td>delegate</td><td>router</td><td>delega</td></tr><tr><td>tool</td><td>reembolsar</td><td>tool_use</td></tr><tr><td>data</td><td>memoria</td><td>lee y escribe</td></tr></tbody></table></article></div>`,
    // Los símbolos como componentes: cada ícono con el id que se le pasa a <Icon />.
    componentes: `<div class="cmp"><code class="use">&lt;<b>Icon</b> id="agent" /&gt;</code><div class="icg">${[['ai:agent', 'agent'], ['ai:llm', 'llm'], ['ai:tool', 'tool'], ['ai:mcp', 'mcp'], ['ai:memory', 'memory'], ['ai:vector-store', 'vector'], ['datastore', 'db'], ['client:web', 'web'], ['queue', 'queue'], ['external', 'cloud']].map(([st, id], k) => `<span class="${k ? '' : 'on'}">${ic(st)}<code>${id}</code></span>`).join('')}</div></div>`,
    // Diagrama de perfil UML: el estereotipo con su ícono extiende a la metaclase (línea con punta rellena).
    spec: `<div class="spc2"><div class="cl st"><header><small>«stereotype»</small><b>ai:agent</b><span class="si">${ic('ai:agent')}</span></header><ul><li>+ icono: agent</li><li>+ categoría: IA</li></ul></div>
      <svg class="ext" viewBox="0 0 70 20" aria-hidden="true"><path d="M2 10H56" /><path class="hd" d="M68 10L55 4V16Z" /></svg>
      <div class="cl mt"><header><small>«metaclass»</small><b>Component</b></header><ul><li>UML 2.5</li></ul></div></div>`,
    // Fragmento legible de un artículo: encabezado, resumen y dos columnas justificadas con la figura exportada; la página sigue más allá del cuadro.
    research: `<div class="ppr3" lang="es"><b class="tt">Diagramas de sistemas agénticos con eUML</b><span class="au">A. Autor<sup>1</sup>, B. Autora<sup>2</sup></span><span class="af"><sup>1</sup>Universidad Ejemplo, <sup>2</sup>Laboratorio de IA</span>
      <p class="abs"><b>Resumen.</b> Presentamos un perfil de UML 2.5 para documentar sistemas con agentes, modelos y herramientas. La notación distingue llamadas, streams y recuperación, y se imprime en blanco y negro sin perder lectura.</p>
      <div class="cols"><div><h6>1. Introducción</h6><p>Las arquitecturas con IA reúnen servicios, modelos y agentes en un mismo plano. eUML los representa como estereotipos que extienden metaclases de UML, de modo que cada pieza conserva su semántica.</p></div>
      <div><figure>${paper}<figcaption><b>Figura 1.</b> Agente con tools.</figcaption></figure><p>El agente elige la tool que hace falta en cada paso.</p></div></div></div>`,
  };
  const tags = { editor: '01 / dibujar', exportar: '02 / exportar', docs: '03 / documentar', componentes: '04 / usar', spec: '05 / definir', research: '06 / publicar' };
  box.querySelectorAll('.pf-art').forEach((el) => { el.innerHTML = (art[el.dataset.art] ?? '') + `<span class="sb-tag">${tags[el.dataset.art] ?? ''}</span>`; });
  // Flechas entre cuadros: el diagrama pasa de un paso al siguiente (se redibujan al cambiar el ancho).
  const links = [['exporta', 0, 1], ['describe', 1, 2], ['define', 3, 4], ['se cita', 4, 5]];
  const sb = el('svg', { class: 'sb-links', 'aria-hidden': 'true' }, box);
  const drawLinks = () => {
    sb.replaceChildren();
    const R = box.getBoundingClientRect(), arts = [...box.querySelectorAll('.pf-art')].map((a) => a.getBoundingClientRect());
    links.forEach(([t, a, b]) => {
      const A = arts[a], B = arts[b];
      if (!A || !B || Math.abs(A.top - B.top) > 4 || B.left - A.right < 24) return;
      const y = A.top + A.height / 2 - R.top, x0 = A.right - R.left + 4, x1 = B.left - R.left - 4;
      el('path', { class: 'sl', d: `M${x0} ${y}H${x1 - 7}` }, sb);
      el('path', { class: 'sh', d: `M${x1} ${y}l-8 -4.5v9z` }, sb);
      el('text', { class: 'st', x: (x0 + x1) / 2, y: y - 7 }, sb).textContent = t;
    });
  };
  drawLinks(); addEventListener('resize', drawLinks);
  // La figura del paper se encuadra a su dibujo, sin el margen del motor, para que arranque arriba de su columna.
  const fig = box.querySelector('.ppr3 figure > svg');
  if (fig) { const b = fig.getBBox(); fig.setAttribute('viewBox', `${b.x - 4} ${b.y - 4} ${b.width + 8} ${b.height + 8}`); }
}

addEventListener('resize', () => { if (document.querySelector('.rule')) rule(); });
// Este script sirve a la landing y al hub /patterns: cada parte arranca solo si su sección está en la página.
document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))).then(() => {
  if (document.querySelector('.screen')) {
    // El hero va primero: es lo que se ve al cargar.
    build(document.querySelector('.screen'));
    producto();
    demoZoom();
    rule();
    strips();
    escena();
    catalogo3();
    herramienta4();
    planes3();
    cierre4();
    copiar();
    setMotion(motion);
    requestAnimationFrame(tick);
  }
  if (document.querySelector('.pcards')) patrones3();
  if (document.querySelector('.plans3') && !document.querySelector('.screen')) planes3();
});
})();
