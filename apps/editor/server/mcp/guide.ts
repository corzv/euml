// Lo que Claude necesita saber para dibujar en eUML: las instrucciones del servidor (van en initialize) y la referencia
// completa de la notación (la herramienta get_notation), generada del catálogo para que nunca se desfase.
import { CONNECTORS, DIAGRAM_TYPES, SYMBOLS, ZONE_INFO, ZONE_KINDS, ZONES, setCatalogLang } from '@euml/core';

// El catálogo vive en español; para Claude va en inglés (nombres y descripciones). Las claves son las mismas.
setCatalogLang('en');

export const INSTRUCTIONS = `eUML is a UML 2.5 profile for drawing software systems and AI architectures (agents, LLMs, tools, MCP servers, RAG) next to classic UML. These tools read and write the diagrams of the signed-in user at app.euml.dev.

The connector is tied to the one eUML account that approved it (list_workspaces says which). Everyone using this Claude account saves to that same eUML account: always tell the user the account and workspace a diagram went to. If they expected another eUML account, they must disconnect the eUML connector in Claude's settings and connect again, choosing "Use another account".

How to work:
1. Call get_notation once before drawing: it lists every valid stereotype, connector type and zone kind.
2. If the user gave you a diagram link or id (app.euml.dev/?d=<id>), use get_diagram first and then update_diagram on that same id. Otherwise call create_diagram.
3. update_diagram replaces the whole diagram with what you send: always send every element, connector and zone you want to keep. Elements you send with the same id keep their position if you omit x and y.
4. Give x and y to every element for a clean layout: the flow runs left to right, about 230 px between columns and 150 px between rows, coordinates are the center of each node. Zones are fitted around what they contain unless you give x, y, w, h. Without coordinates, elements are placed in columns by connector direction.
5. Reply with the diagram link the tool returns, so the user can open it in the editor. If the editor is already open on that diagram, it refreshes by itself.`;

const ARCH_HINT = 'Typical architecture: actor or client -> web app -> service(s) -> datastore/queue/external; AI: agent -tool-> tool, agent -> ai:llm, ai:rag => ai:vector-store.';

export function notationReference(): string {
  const lines: string[] = [];
  lines.push('# eUML notation reference', '');
  lines.push('A diagram is: title, canvas ("free" or "sequence"), elements, connectors, zones.', '');
  lines.push('## Element fields', '- id: letters, numbers, - or _ (unique across elements, connectors and zones)', '- stereotype: one of the list below', '- name: the visible label',
    '- x, y: center of the node in px (optional but recommended)', '- host: where it runs, shown under the name (e.g. "Vercel")', '- notes: up to 2 short lines',
    '- loop: true draws the reasoning loop on an agent', '- attributes / operations / literals: string lists for UML boxes, one member per line, e.g. "+ name: String", "+ total(): Money"',
    '- abstract: true for abstract classes', '- activities: for states, e.g. "entry / validate"', '- destroy: true ends a sequence lifeline with an X',
    '- presentation: icon (default), decoration, label or none', '');
  lines.push('## Stereotypes (stereotype: name — description [diagram types])');
  for (const s of SYMBOLS) lines.push(`- ${s.stereotype}: ${s.name} — ${s.description} [${s.diagrams.join(', ')}]`);
  lines.push('', '## Connector types (type: name — description)');
  for (const c of CONNECTORS) lines.push(`- ${c.type}: ${c.name}${c.ai ? ' (AI)' : c.uml ? ' (UML)' : ''} — ${c.description}${c.ends ? ' Supports fromEnd/toEnd (multiplicity or role).' : ''}${c.sample ? ` Example label: "${c.sample}".` : ''}`);
  lines.push('Connector fields: type, from, to (element ids), label (optional), id (optional), order (sequence messages, top to bottom), fromEnd, toEnd.', '');
  lines.push('## Zone kinds (kind: name — description)');
  for (const k of ZONE_KINDS) lines.push(`- ${k}: ${ZONES[k]} — ${ZONE_INFO[k].description}`);
  lines.push('Zone fields: id, kind, title, subtitle, contains (ids of elements and nested zones), optional x, y, w, h (top-left corner and size).', '');
  lines.push('## Diagram types', `${DIAGRAM_TYPES.join(', ')}. Use the stereotypes whose list includes the type you are drawing; do not mix sequence-only pieces into architecture diagrams.`, '');
  lines.push('## Tips', `- ${ARCH_HINT}`,
    '- Sequence diagrams: canvas "sequence"; participants only need x (y is ignored); messages use sync, async, reply, create with "order" 1, 2, 3...',
    '- Class diagrams: class, interface, enumeration with attributes/operations and association, navigation, aggregation, composition, generalization, realization, dependency.',
    '- Use case diagrams: actor outside a "subject" zone, usecase inside, include/extend between use cases.',
    '- Activity diagrams: initial, action, decision, fork, final with "flow" connectors; "partition" zones for swimlanes.',
    '- State machines: initial, state, final with "transition" connectors labeled "event [guard] / action".',
    '- Keep names short (1 to 3 words); put details in host or notes.',
  );
  return lines.join('\n');
}
