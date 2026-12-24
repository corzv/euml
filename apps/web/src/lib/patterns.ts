// Une cada diagrama de @euml/patterns con su texto, y arma lo que la página necesita:
// la notación resaltada y el Markdown de "Copiar para IA".
import { getCollection, type CollectionEntry } from 'astro:content';
import { toNotation } from '@euml/core';
import { CATEGORY_NAMES, PATTERNS, type Pattern } from '@euml/patterns';
import type { Lang } from '../i18n';
import { tx } from '../i18n/html';
import { patternPath } from '../library/meta.mjs';

export type PatternText = CollectionEntry<'patrones'>['data'];
export interface FullPattern extends Pattern {
  text: PatternText;
}

export const LEVEL = ['', 'Baja', 'Media', 'Alta'] as const;
const LEVEL_EN = ['', 'Low', 'Medium', 'High'] as const;

export const categoryLabel = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

export const formatDate = (d: Date, lang: Lang = 'es') =>
  lang === 'es'
    ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('.', '')
    : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export async function allPatterns(): Promise<FullPattern[]> {
  const texts = new Map((await getCollection('patrones')).map((e) => [e.id, e.data]));
  return PATTERNS.map((p) => {
    const text = texts.get(p.id);
    if (!text) throw new Error(`Falta la documentación de ${p.id} en src/content/patterns`);
    return { ...p, text };
  });
}

export const notation = (p: Pattern, lang: Lang = 'es') => toNotation(p.doc, CATEGORY_NAMES[lang][p.category] ?? p.category);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Notación con números de línea y resaltado tipográfico (sin color: peso, cursiva y opacidad). */
export function highlightNotation(code: string): string {
  return code
    .split('\n')
    .map((line) => {
      let h = esc(line);
      h = h.replace(/(&quot;[^&]*&quot;)/g, '<span class="q">$1</span>');
      h = h.replace(/^(\s*)(patrón|categoría:|notación:|pattern|category:|notation:)/, '$1<span class="k">$2</span>');
      h = h.replace(
        /^(\s*)((?:ai|client|actor):?[\w-]*|component|datastore|queue|storage|package|auth|cdn|external|channel|scheduler)(\s+)/,
        '$1<span class="s">$2</span>$3',
      );
      h = h.replace(/(\s)(-tool-&gt;|-stream-&gt;|-webhook-&gt;|-ext-&gt;|-pub-&gt;|-&gt;&gt;|\.\.&gt;|=&gt;|-&gt;|--)(\s)/, '$1<span class="a">$2</span>$3');
      return `<span class="ln">${h || ' '}</span>`;
    })
    .join('');
}

/** La página completa como Markdown, lista para pegar en un asistente de IA. Con lang 'en', el diagrama ya debe venir
 *  traducido (localizeDoc) y el catálogo en inglés; los textos del patrón se traducen con el diccionario del sitio. */
export function toMarkdown(p: FullPattern, site: string, lang: Lang = 'es'): string {
  const t = p.text;
  const els = p.doc.model.elements;
  const es = lang === 'es';
  const w = (a: string, b: string) => (es ? a : b);
  const x = (s: string) => (es ? s : tx(s));
  const level = (n: number) => (es ? LEVEL : LEVEL_EN)[n];
  const path = (es ? '/es' : '') + patternPath(p.id);
  return [
    `# ${x(p.title)}`, '',
    `> ${x(t.summary)}`, '',
    `- ${w('Código', 'Code')}: ${p.id.toUpperCase()}`,
    `- ${w('Categoría', 'Category')}: ${x(categoryLabel(p.category))}`,
    `- ${w('Complejidad', 'Complexity')}: ${level(t.complexity)}`,
    `- ${w('Costo', 'Cost')}: ${level(t.cost)}`,
    `- ${w('Latencia', 'Latency')}: ${level(t.latency)}`,
    `- ${w('Notación', 'Notation')}: eUML ${p.doc.euml}`,
    `- ${w('Publicado', 'Published')}: ${formatDate(t.date, lang)}`,
    `- ${w('Fuente', 'Source')}: ${site}${path}`, '',
    `## ${w('Problema', 'Problem')}`, '', x(t.problem), '',
    `## ${w('Solución', 'Solution')}`, '', x(t.solution), '',
    `> ${w('Consejo', 'Tip')}: ${x(t.tip)}`, '',
    `## ${w('Cuándo usarlo', 'When to use it')}`, '', ...t.when.map((s) => `- ${x(s)}`), '',
    `## ${w('Cuándo evitarlo', 'When to avoid it')}`, '', ...t.avoid.map((s) => `- ${x(s)}`), '',
    `## ${w('Componentes', 'Components')}`, '',
    w('| Nombre | Estereotipo | Rol |', '| Name | Stereotype | Role |'),
    '| --- | --- | --- |',
    ...Object.entries(els).map(([id, el]) => `| ${el.name} | «${el.stereotype}» | ${x(t.roles[id] ?? '')} |`), '',
    `## ${w('Flujo', 'Flow')}`, '', ...t.steps.map((s, k) => `${k + 1}. ${x(s.text)}`), '',
    `## ${w('Notación eUML', 'eUML notation')}`, '', '```euml', notation(p, lang), '```', '',
  ].join('\n');
}
