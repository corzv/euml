// /llms.txt: índice del sitio para asistentes de IA (formato de llmstxt.org), con enlaces a las versiones Markdown.
// Va en inglés, como el resto de los endpoints: el catálogo de @euml/core ya está en inglés y los textos de patrones y
// herramientas pasan por el diccionario del sitio (src/i18n).
import type { APIRoute } from 'astro';
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { PATTERNS } from '@euml/patterns';
import { connectorHref, symbolHref } from '../lib/spec';
import { TOOLS, toolHref } from '../lib/tools';
import { SITE } from '../lib/seo';
import { tx } from '../i18n/html';

export const GET: APIRoute = () => {
  const md = (name: string, path: string, note: string) => `- [${name}](${SITE}${path}.md): ${note}`;
  const body = [
    '# eUML', '',
    '> eUML (Extended Unified Modeling Language) is a UML 2.5 profile for drawing layered systems and AI architectures: agents, models, tools, MCP and RAG alongside the usual UML symbols. Each symbol is a stereotype that extends a UML metaclass.', '',
    'An eUML diagram is a .euml file (JSON with the model and its views). There is a text notation to read and write it, and an online editor at https://app.euml.dev.', '',
    `The site is also available in Spanish at ${SITE}/es.`, '',
    '## Specification', '',
    `- [Full specification](${SITE}/specification): foundations, node anatomy, presentations, classic and AI nodes, UML 2.5 elements, zones, connectors and UML relationships, legend, diagram types, the .euml file, text notation, motion and the profile's metaclass table.`,
    '', '### Symbols', '',
    ...SYMBOLS.map((s) => md(`${s.name} («${s.stereotype}»)`, symbolHref(s), s.description)),
    '', '### Connectors', '',
    ...CONNECTORS.map((c) => md(`${c.name} (${c.op})`, connectorHref(c), c.description)),
    '', '## Patterns', '',
    ...PATTERNS.map((p) => md(`${p.id.toUpperCase()} ${tx(p.title)}`, `/patterns/${p.id}`, `${tx(p.category)} pattern; the diagram as JSON is at ${SITE}/patterns/${p.id}.json`)),
    '', '## Tools', '',
    ...TOOLS.map((t) => md(`${tx(t.name)} (${tx(t.status)})`, toolHref(t), tx(t.tagline))),
    '', '## Optional', '',
    `- [Pricing](${SITE}/pricing): Free, Pro Personal ($8 USD a month) and Team ($12 USD per user a month).`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
