// Datos estructurados (JSON-LD) y Markdown para buscadores e IA. Las páginas los pasan a Base.astro.
import type { ConnectorDef, SymbolDef } from '@euml/core';
import { connectorNotation, diagramNames, KIND_NAMES, ORIGIN_NAMES, symbolNotation } from './spec';
import { say, statusName, type Tool } from './tools';
import { tx } from '../i18n/html';
import { pathIn } from '../i18n';
import { PUBLISHED } from '../library/meta.mjs';
import { lastmod } from './updated';
import { guideMarkdown, toolGuideMarkdown } from '../reference/render.mjs';
import { ogImageFor } from './og';

export const SITE = 'https://euml.dev';
export type JsonLd = Record<string, unknown>;

/** Ruta de navegación: [['Especificación', '/specification'], ['Símbolos', '/specification/symbols'], ...]. */
export const breadcrumbs = (items: [string, string][]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
});

export const techArticle = (headline: string, description: string, path: string): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'TechArticle',
  headline,
  description,
  url: SITE + path,
  inLanguage: 'es',
  mainEntityOfPage: SITE + path,
  dateModified: lastmod(path),
  author: { '@type': 'Organization', name: 'eUML', url: SITE },
  publisher: { '@type': 'Organization', name: 'eUML', url: SITE },
  isPartOf: { '@type': 'WebSite', name: 'eUML', url: SITE },
});

/** Una ficha del catálogo (/library). Los textos ya vienen en el idioma de la página. */
export const libraryArticle = (a: { title: string; description: string; path: string; section: string; minutes: number; lang: 'en' | 'es' }): JsonLd => ({
  ...techArticle(a.title, a.description, a.path),
  mainEntityOfPage: SITE + a.path,
  image: SITE + ogImageFor(a.path, a.lang),
  articleSection: a.section,
  timeRequired: `PT${a.minutes}M`,
  datePublished: PUBLISHED,
  dateModified: lastmod(a.path),
  isAccessibleForFree: true,
  author: { '@type': 'Organization', name: 'eUML', url: SITE },
  publisher: { '@type': 'Organization', name: 'eUML', url: SITE },
});

/** Una portada que reúne otras páginas: el catálogo y sus áreas. */
export const collectionPage = (name: string, description: string, path: string, items: { name: string; path: string }[]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name,
  description,
  url: SITE + path,
  inLanguage: 'es',
  isPartOf: { '@type': 'WebSite', name: 'eUML', url: SITE },
  mainEntity: { '@type': 'ItemList', itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.name, url: SITE + x.path })) },
});

/** Los datos se escriben en español y con rutas sin idioma: aquí toman el idioma y la dirección de la página. */
export function localizeJsonLd<T>(v: T, lang: 'en' | 'es', key = ''): T {
  if (Array.isArray(v)) return v.map((x) => localizeJsonLd(x, lang, key)) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, localizeJsonLd(x, lang, k)])) as T;
  if (typeof v !== 'string') return v;
  if (key === 'inLanguage') return lang as T;
  if (lang === 'es' && ['url', 'item', 'mainEntityOfPage'].includes(key) && v.startsWith(`${SITE}/`)) return (SITE + pathIn('es', v.slice(SITE.length))) as T;
  return (lang === 'en' && ['name', 'headline', 'description', 'text'].includes(key) ? tx(v) : v) as T;
}

/** El programa de una página de herramienta: el editor como aplicación y las librerías como código. Lo que aún no existe no lleva. */
export const toolApp = (t: Tool, name: string, description: string): JsonLd[] => {
  const base = { '@context': 'https://schema.org', name, description, url: `${SITE}/tools/${t.slug}` };
  if (['react', 'svg', 'icons'].includes(t.slug)) return [{ ...base, '@type': 'SoftwareSourceCode', codeRepository: `https://www.npmjs.com/package/@euml/${t.slug}`, programmingLanguage: 'TypeScript', license: 'https://opensource.org/licenses/MIT' }];
  return [];
};

export const editorApp = (editorUrl: string): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Editor eUML',
  applicationCategory: 'DesignApplication',
  operatingSystem: 'Web',
  url: editorUrl,
  description: 'Editor online para dibujar sistemas por capas y arquitecturas de IA con la notación eUML, una extensión de UML 2.5.',
  offers: [
    { '@type': 'Offer', name: 'Gratis', price: '0', priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Pro Personal', price: '8', priceCurrency: 'USD' },
    { '@type': 'Offer', name: 'Team', price: '12', priceCurrency: 'USD' },
  ],
});

export const website = (): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'eUML',
  url: SITE,
  inLanguage: 'es',
  description: 'Notación visual que extiende UML para sistemas por capas y arquitecturas de IA.',
});

/** Preguntas frecuentes de /pricing. */
export const faqPage = (faq: [string, string][]): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

// ---------------------------------------------------------------- Markdown para asistentes de IA

// Los Markdown se sirven en inglés (el catálogo de @euml/core ya está en inglés en esas rutas).
export const symbolMarkdown = (s: SymbolDef, path: string) => [
  `# ${s.name} («${s.stereotype}»)`, '',
  `> ${s.description}`, '',
  `- Stereotype: «${s.stereotype}»`,
  `- Extends: ${s.extends} (UML 2.5 metaclass)`,
  `- Origin: ${ORIGIN_NAMES[s.origin]}`,
  `- Group: ${KIND_NAMES[s.kind]}`,
  `- Diagrams: ${diagramNames(s).join(', ')}`,
  `- Source: ${SITE}${path}`, '',
  '## eUML notation', '', '```euml', symbolNotation(s), '```', '',
  guideMarkdown('symbol', s.stereotype),
  '## In the file', '', '```json', JSON.stringify({ stereotype: s.stereotype, name: 'name' }, null, 2), '```', '',
].join('\n');

export const connectorMarkdown = (c: ConnectorDef, path: string) => [
  `# ${c.name}`, '',
  `> ${c.description}`, '',
  `- Type: ${c.type}`,
  `- Operator: ${c.op}`,
  `- Group: ${c.uml ? 'UML 2.5 relationship' : c.ai ? 'AI connector' : 'Flow connector'}`,
  `- Source: ${SITE}${path}`, '',
  '## eUML notation', '', '```euml', connectorNotation(c), '```', '',
  guideMarkdown('connector', c.type),
].join('\n');

export const toolMarkdown = (t: Tool, path: string) => [
  `# ${say(t.name, 'en')}`, '',
  `> ${say(t.tag, 'en')}`, '',
  `- Status: ${statusName(t.status, 'en')}`,
  `- Plan: ${say(t.plan, 'en')}`,
  `- Source: ${SITE}${path}`, '',
  toolGuideMarkdown(t.slug),
].join('\n');
