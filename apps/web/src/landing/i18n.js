// Portada en inglés: traduce lo que public/landing/landing.js dibuja en el navegador (tarjetas, consola, planes, láminas).
// Recorre los textos y los atributos legibles de la página, y con un MutationObserver los que el script agrega después.
// El diccionario llega en window.EUML_EN (src/i18n/landing.pairs.txt y el catálogo de @euml/core).
(() => {
  if (document.documentElement.lang !== 'en' || !window.EUML_EN) return;
  const D = window.EUML_EN;
  // Palabras de los ids en la notación de ejemplo (patrón "…" { … }).
  const CODE = { patrón: 'pattern', agente: 'agent', modelo: 'model', buscar: 'search', calcular: 'calculate', escribir: 'write', documentos: 'documents', índice: 'index', investigador: 'researcher', redactor: 'writer', borrador: 'draft', revisor: 'reviewer', pagos: 'payments', propuesta: 'proposal', aprobado: 'approved' };
  const CATS = { agentes: 'agents', recuperación: 'retrieval', 'multi-agente': 'multi-agent', control: 'control', memoria: 'memory', calidad: 'quality' };
  const RULES = [
    [/^(P-\d+ \/ )(.+)$/, (m) => { const c = CATS[m[2].toLowerCase()] ?? m[2]; return m[1] + (m[2] === m[2].toUpperCase() ? c.toUpperCase() : c); }],
    [/^(.*?)extiende (\S+?)( de UML 2\.5)?$/, (m) => `${tr1(m[1].trim()) ?? m[1].trim()}${m[1] ? ' ' : ''}extends ${m[2]}${m[3] ? ' from UML 2.5' : ''}`],
    [/^Ver el símbolo (.+)$/, (m) => `See the ${D[m[1]] ?? m[1]} symbol`],
    [/^Plan (.+)$/, (m) => `${D[m[1]] ?? m[1]} plan`],
    [/^patrones\/(.+\.euml)$/, (m) => `patterns/${D[m[1]] ?? m[1]}`],
    [/^patrón "([^"]+)"([\s\S]*)$/, (m) => `pattern "${D[m[1]] ?? m[1]}"${m[2].replace(/[A-Za-zÁÉÍÓÚáéíóúñ]+/g, (w) => CODE[w] ?? w)}`],
  ];
  const tr1 = (k) => {
    if (D[k] !== undefined) return D[k];
    for (const [re, fn] of RULES) { const m = k.match(re); if (m) return fn(m); }
    return undefined;
  };
  const text = (n) => {
    const s = n.nodeValue;
    if (!s || !/[A-Za-zÁÉÍÓÚáéíóúñ]/.test(s)) return;
    const k = s.replace(/\s+/g, ' ').trim();
    // la notación conserva sus saltos de línea
    const v = tr1(/^patrón "/.test(k) ? s.trim() : k);
    if (v !== undefined && v !== k) n.nodeValue = s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0];
  };
  const ATTRS = ['aria-label', 'title', 'placeholder'];
  const attrs = (el) => {
    for (const a of ATTRS) {
      const v = el.getAttribute?.(a);
      if (!v) continue;
      const t = tr1(v.replace(/\s+/g, ' ').trim());
      if (t !== undefined && t !== v) el.setAttribute(a, t);
    }
  };
  // Un elemento cuyo contenido completo (con sus etiquetas en línea, como un renglón de plan "<b>+ nube:</b> ilimitada")
  // está en el diccionario se traduce entero; si no, se baja a sus hijos.
  const INLINE = /^(B|STRONG|EM|I|SMALL|SPAN|CODE|A|KBD|TSPAN)$/;
  const whole = (el) => {
    if (!el.firstElementChild || [...el.children].some((c) => !INLINE.test(c.tagName.toUpperCase()) || c.firstElementChild)) return false;
    const k = el.innerHTML.replace(/\s+/g, ' ').trim();
    let v = D[k];
    const m = v === undefined && k.match(/^<b>(\+ [^:<]+:)<\/b>\s*(.*)$/);
    if (m) { const t = D[`${m[1]} ${m[2]}`]; if (t) { const i = t.indexOf(':') + 1; v = `<b>${t.slice(0, i)}</b> ${t.slice(i).trim()}`; } }
    if (v === undefined || v === k) return false;
    el.innerHTML = v;
    return true;
  };
  const walk = (root) => {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1 || /^(SCRIPT|STYLE)$/i.test(root.tagName)) return;
    attrs(root);
    if (whole(root)) return;
    for (const c of [...root.childNodes]) walk(c);
  };
  const main = document.querySelector('main.lp') ?? document.body;
  walk(main);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attrs(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(main, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})();
