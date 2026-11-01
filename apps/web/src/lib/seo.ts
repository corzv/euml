// Datos estructurados (JSON-LD) y Markdown para buscadores e IA. Las páginas los pasan a Base.astro.
import type { ConnectorDef, SymbolDef } from '@euml/core';
import { connectorNotation, diagramNames, KIND_NAMES, ORIGIN_NAMES, symbolNotation } from './spec';
import type { Tool } from './tools';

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

export const symbolMarkdown = (s: SymbolDef, path: string) => [
  `# ${s.name} («${s.stereotype}»)`, '',
  `> ${s.description}`, '',
  `- Estereotipo: «${s.stereotype}»`,
  `- Extiende: ${s.extends} (metaclase de UML 2.5)`,
  `- Origen: ${ORIGIN_NAMES[s.origin]}`,
  `- Grupo: ${KIND_NAMES[s.kind]}`,
  `- Diagramas: ${diagramNames(s).join(', ')}`,
  `- Fuente: ${SITE}${path}`, '',
  '## Notación eUML', '', '```euml', symbolNotation(s), '```', '',
  '## En el archivo', '', '```json', JSON.stringify({ stereotype: s.stereotype, name: 'nombre' }, null, 2), '```', '',
].join('\n');

export const connectorMarkdown = (c: ConnectorDef, path: string) => [
  `# ${c.name}`, '',
  `> ${c.description}`, '',
  `- Tipo: ${c.type}`,
  `- Operador: ${c.op}`,
  `- Grupo: ${c.uml ? 'Relación de UML 2.5' : c.ai ? 'Conector de IA' : 'Conector de flujo'}`,
  `- Fuente: ${SITE}${path}`, '',
  '## Notación eUML', '', '```euml', connectorNotation(c), '```', '',
].join('\n');

export const toolMarkdown = (t: Tool, path: string) => [
  `# ${t.name}`, '',
  `> ${t.tagline}`, '',
  `- Estado: ${t.status}`,
  `- Plan: ${t.plan}`,
  `- Fuente: ${SITE}${path}`, '',
  ...t.intro.flatMap((p) => [p, '']),
  '## Qué incluye', '', ...t.features.map(([k, v]) => `- **${k}**: ${v}`), '',
  ...(t.code ? ['## Ejemplo', '', '```', t.code.text, '```', ''] : []),
].join('\n');
