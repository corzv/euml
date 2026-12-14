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
5. Read the "Layout check" at the end of every create/update result and fix what it lists (overlapping nodes, lines over nodes, lines on top of each other, lines with too many crossings or long detours, labels on nodes) with another update_diagram, until it is clean. Lines go around nodes by themselves; when they cross too much, move the nodes. get_notation explains how lines are drawn and the layout rules.
6. Reply with the diagram link the tool returns, so the user can open it in the editor. If the editor is already open on that diagram, it refreshes by itself.`;

/**
 * Cómo traza el editor las líneas y cómo acomodar para que no se crucen ni se encimen. Sale tal cual en get_notation y
 * en la skill (scripts/skill.mjs la escribe en skills/euml-diagrams/SKILL.md): una sola fuente para las dos.
 */
export const LAYOUT_RULES = `## How the editor draws lines

Connectors with route "auto" (the default):
- Leave the source by the side that faces the target: left or right when the horizontal distance is at least 1.2 times the vertical one, otherwise top or bottom. They enter the target by the opposite side.
- If both ends line up within 24 px, the line is straight. Otherwise it bends twice, exactly halfway between the two nodes (a Z or S shape).
- If that straight line or Z would pass over another node (icon or its text) or a zone title, or run on top of another line, the editor reroutes it by itself: it may leave by another side and goes around through the free lanes between nodes, keeping 10 px or more from other lines and crossing them only where it has to. Lines that were already clear keep their straight line or Z.
- Connectors of the same type that leave one node by the same side share a trunk with a junction dot and split halfway to the nearest target.
- Several connectors on one side of a node get separate ports, 16 px apart, ordered by where their other end is.
- With waypoints, the line passes through each point in order, only with horizontal and vertical segments. Each end leaves toward its nearest waypoint. Lines with waypoints are never rerouted: they are drawn exactly as given, even over a node.
- route "direct" draws straight (diagonal) segments from edge to edge, through the waypoints if any. Use it only for notes or a single long diagonal.
- The label sits on the longest segment: above it if horizontal, to its right if vertical. If that spot covers a node, a zone title or another label, it moves to the longest free segment. labelAt fixes it at [x, y].

## When lines may cross

- Never over a node, its text or a zone title, and never on top of another line. Automatic lines already guarantee this; only waypoints can break it.
- Crossing another line is fine when it is a clean right angle, away from nodes and labels. One crossing is better than a detour around half the diagram.
- Crossing a zone border is fine: it shows a call leaving the zone. Running along a zone border is not.
- Too many crossings mean the layout is wrong, not the lines: a connector that crosses 3 or more others, or whose path is much longer than the distance between its ends, joins nodes that are far apart. Move those nodes next to each other instead of adding waypoints.

## Layout rules (few crossings, no overlaps)

1. Use a grid. Columns every 230 to 260 px, rows every 150 to 170 px. Nodes in the same row share exactly the same y; nodes in the same column share exactly the same x. Coordinates are node centers.
2. Put the main flow in one straight row (actor -> client -> API -> service -> data, left to right) so those lines are straight.
3. Connect neighbors. A connector should join nodes in adjacent columns or rows. If it has to skip a column, the node in between is on its way and the line will detour around it: move the skipping pair to another row so the line stays short.
4. Keep the side below a hub free. Nodes stacked right under a node with many connectors (for example a policy under the bridge it serves) block its bottom side, and every line that leaves downward has to squeeze around them. Put them beside the hub, or leave a free row.
5. Hubs in the middle. A node with many connectors (API, agent, database) goes in the center, with what it calls on different sides (calls to the right, data below, auth and externals above) so the lines leave from different sides.
6. Actors on the left, datastores below the service that uses them, external services on the right or on top.
7. One connector per relationship. Do not draw a request and its reply between the same pair on a free canvas; put the direction in the label. If you need both, give one of them waypoints on a parallel lane 20 px away.
8. Zones: keep a zone's members in a compact block, leave 60 px above its first row for the title and 40 px between zones, and never place a node of another zone inside its rectangle. Nested zones must be fully inside their parent.
9. Labels of 1 to 3 words. The longest segment of the line needs about 7 px per character.
10. Do not add waypoints just to go around a node: automatic lines already do it. Use waypoints only to force one specific path, and check the result, because they are kept as given.
11. Respect manual edits. get_diagram returns the positions, waypoints and labelAt the user set in the editor. Keep them unless the user asks you to redo the layout: omit x and y (and waypoints) to keep what is there; send waypoints: [] only to remove bends.
12. Check. Every create_diagram and update_diagram result ends with a "Layout check" measured with the editor's own geometry. Fix every issue it lists, by moving nodes first, and update again until it says clean. check_layout re-checks a diagram without changing it.`;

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
  lines.push('Connector fields: type, from, to (element ids), label (optional), id (optional), order (sequence messages, top to bottom), fromEnd, toEnd, route ("auto" or "direct"), waypoints ([[x, y], ...] bends in order from the source; [] removes them), labelAt ([x, y] fixed label position; null removes it).', '');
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
  lines.push('', LAYOUT_RULES);
  return lines.join('\n');
}

/**
 * La skill de eUML para Claude (claude.ai o Claude Code): cómo trabajar con el conector y las reglas de las líneas.
 * Vive en skills/euml-diagrams/SKILL.md; la prueba guide.test.ts avisa si se desfasa (UPDATE_SKILL=1 la reescribe).
 */
export function skillMarkdown(): string {
  return `---
name: euml-diagrams
description: Draw and fix eUML diagrams (architecture, AI agents, UML) through the eUML MCP connector without crossed or overlapping lines. Use it whenever you create, edit, tidy up or re-layout a diagram in eUML (app.euml.dev), or when the user complains that lines cross, overlap or go over nodes.
---

# eUML diagrams

eUML diagrams are edited through the eUML MCP tools: get_notation, list_diagrams, get_diagram, create_diagram, update_diagram and check_layout. The editor at app.euml.dev refreshes by itself when you save, so the user watches the diagram change.

## Workflow

1. Call get_notation once: it lists every stereotype, connector type and zone kind.
2. If the user gave a link or id (app.euml.dev/?d=<id>), call get_diagram and work on that diagram with update_diagram. Never create a new one in that case.
3. Plan the layout on a grid before writing coordinates (rules below): main flow in one row, hubs in the middle, data below, externals to the right.
4. Send the whole diagram on every update_diagram: everything you omit is removed.
5. Read the "Layout check" at the end of the result. Fix every issue and update again until it says clean. Two or three rounds are normal.
6. Reply with the link the tool returns.

${LAYOUT_RULES}

## Fix recipes for the layout check

- node_overlap: move one node a full column (230 px) or row (150 px) away.
- edge_through_node: only happens with waypoints. Remove them (waypoints: []) so the line routes itself around, or move them off the node.
- edges_overlap: only happens with waypoints or when there is no free lane. Remove the waypoints, or move one pair to its own row. A request and its reply between the same pair: keep one connector.
- many_crossings / long_detour: the connector joins nodes that are far apart. Move one end next to the other (same row or adjacent column), or swap nodes inside a column so each one sits level with what it connects to.
- label_over_node / labels_overlap: shorten the label, give the line a longer straight segment, or set labelAt to a free spot 10 px beside the line.
- zones_overlap / node_in_wrong_zone: separate the zone rectangles (omit x, y, w, h and they fit their contents), and list every member in contains.
`;
}
