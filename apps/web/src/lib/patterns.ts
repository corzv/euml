// Une cada diagrama de @euml/patterns con su texto, y arma lo que la página necesita:
// la notación resaltada y el Markdown de "Copiar para IA".
import { getCollection, type CollectionEntry } from 'astro:content';
import { toNotation } from '@euml/core';
import { PATTERNS, type Pattern } from '@euml/patterns';

export type PatternText = CollectionEntry<'patrones'>['data'];
export interface FullPattern extends Pattern {
  text: PatternText;
}

export const LEVEL = ['', 'Baja', 'Media', 'Alta'] as const;

export const categoryLabel = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

export const formatDate = (d: Date) =>
  d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '');

export async function allPatterns(): Promise<FullPattern[]> {
  const texts = new Map((await getCollection('patrones')).map((e) => [e.id, e.data]));
  return PATTERNS.map((p) => {
    const text = texts.get(p.id);
    if (!text) throw new Error(`Falta la documentación de ${p.id} en src/content/patterns`);
    return { ...p, text };
  });
}

export const notation = (p: Pattern) => toNotation(p.doc, p.category);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Notación con números de línea y resaltado tipográfico (sin color: peso, cursiva y opacidad). */
export function highlightNotation(code: string): string {
  return code
    .split('\n')
    .map((line) => {
      let h = esc(line);
      h = h.replace(/(&quot;[^&]*&quot;)/g, '<span class="q">$1</span>');
      h = h.replace(/^(\s*)(patrón|categoría:|notación:)/, '$1<span class="k">$2</span>');
      h = h.replace(
        /^(\s*)((?:ai|client|actor):?[\w-]*|component|datastore|queue|storage|package|auth|cdn|external|channel|scheduler)(\s+)/,
        '$1<span class="s">$2</span>$3',
      );
      h = h.replace(/(\s)(-tool-&gt;|-stream-&gt;|-webhook-&gt;|-ext-&gt;|-pub-&gt;|-&gt;&gt;|\.\.&gt;|=&gt;|-&gt;|--)(\s)/, '$1<span class="a">$2</span>$3');
      return `<span class="ln">${h || ' '}</span>`;
    })
    .join('');
}

/** La página completa como Markdown, lista para pegar en un asistente de IA. */
export function toMarkdown(p: FullPattern, site: string): string {
  const t = p.text;
  const els = p.doc.model.elements;
  return [
    `# ${p.title}`, '',
    `> ${t.summary}`, '',
    `- Código: ${p.id.toUpperCase()}`,
    `- Categoría: ${categoryLabel(p.category)}`,
    `- Complejidad: ${LEVEL[t.complexity]}`,
    `- Costo: ${LEVEL[t.cost]}`,
    `- Latencia: ${LEVEL[t.latency]}`,
    `- Notación: eUML ${p.doc.euml}`,
    `- Publicado: ${formatDate(t.date)}`,
    `- Fuente: ${site}/patterns/${p.id}`, '',
    '## Problema', '', t.problem, '',
    '## Solución', '', t.solution, '',
    `> Consejo: ${t.tip}`, '',
    '## Cuándo usarlo', '', ...t.when.map((x) => `- ${x}`), '',
    '## Cuándo evitarlo', '', ...t.avoid.map((x) => `- ${x}`), '',
    '## Componentes', '',
    '| Nombre | Estereotipo | Rol |',
    '| --- | --- | --- |',
    ...Object.entries(els).map(([id, el]) => `| ${el.name} | «${el.stereotype}» | ${t.roles[id] ?? ''} |`), '',
    '## Flujo', '', ...t.steps.map((s, k) => `${k + 1}. ${s.text}`), '',
    '## Notación eUML', '', '```euml', notation(p), '```', '',
  ].join('\n');
}
