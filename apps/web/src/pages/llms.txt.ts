// /llms.txt: índice del sitio para asistentes de IA (formato de llmstxt.org), con enlaces a las versiones Markdown.
import type { APIRoute } from 'astro';
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { PATTERNS } from '@euml/patterns';
import { connectorHref, symbolHref } from '../lib/spec';
import { TOOLS, toolHref } from '../lib/tools';
import { SITE } from '../lib/seo';

export const GET: APIRoute = () => {
  const md = (name: string, path: string, note: string) => `- [${name}](${SITE}${path}.md): ${note}`;
  const body = [
    '# eUML', '',
    '> eUML (Extended Unified Modeling Language) es un perfil de UML 2.5 para dibujar sistemas por capas y arquitecturas de IA: agentes, modelos, tools, MCP y RAG junto a los símbolos de UML de siempre. Cada símbolo es un estereotipo que extiende una metaclase de UML.', '',
    'Un diagrama eUML es un archivo .euml (JSON con el modelo y sus vistas). Existe una notación textual para leerlo y escribirlo, y un editor online en https://app.euml.dev.', '',
    '## Especificación', '',
    `- [Especificación completa](${SITE}/specification): fundamentos, anatomía de un nodo, presentaciones, nodos clásicos y de IA, elementos de UML 2.5, zonas, conectores y relaciones de UML, leyenda, tipos de diagrama, el archivo .euml, notación textual, movimiento y la tabla de metaclases del perfil.`,
    '', '### Símbolos', '',
    ...SYMBOLS.map((s) => md(`${s.name} («${s.stereotype}»)`, symbolHref(s), s.description)),
    '', '### Conectores', '',
    ...CONNECTORS.map((c) => md(`${c.name} (${c.op})`, connectorHref(c), c.description)),
    '', '## Patrones', '',
    ...PATTERNS.map((p) => md(`${p.id.toUpperCase()} ${p.title}`, `/patterns/${p.id}`, `patrón de ${p.category}; el diagrama en JSON está en ${SITE}/patterns/${p.id}.json`)),
    '', '## Herramientas', '',
    ...TOOLS.map((t) => md(`${t.name} (${t.status})`, toolHref(t), t.tagline)),
    '', '## Opcional', '',
    `- [Precios](${SITE}/pricing): Gratis, Pro Personal ($8 USD al mes) y Team ($12 USD por usuario al mes).`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
