// Datos estructurados (JSON-LD) y Markdown para buscadores e IA. Las páginas los pasan a Base.astro.
import type { ConnectorDef, SymbolDef } from '@euml/core';
import { connectorNotation, diagramNames, KIND_NAMES, ORIGIN_NAMES, symbolNotation } from './spec';
import type { Tool } from './tools';
import { tx } from '../i18n/html';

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
  isPartOf: { '@type': 'WebSite', name: 'eUML', url: SITE },
});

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
].join('\n');

export const toolMarkdown = (t: Tool, path: string) => [
  `# ${tx(t.name)}`, '',
  `> ${tx(t.tagline)}`, '',
  `- Status: ${tx(t.status)}`,
  `- Plan: ${tx(t.plan)}`,
  `- Source: ${SITE}${path}`, '',
  ...t.intro.flatMap((p) => [tx(p), '']),
  "## What's included", '', ...t.features.map(([k, v]) => `- **${tx(k)}**: ${tx(v)}`), '',
  ...(t.code ? ['## Example', '', '```', t.code.text, '```', ''] : []),
].join('\n');
