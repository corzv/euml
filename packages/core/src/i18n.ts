// Idioma del catálogo. Los datos de catalog.ts están en español; aquí vive su versión en inglés. setCatalogLang() cambia
// en su lugar los nombres y descripciones que leen el editor, el sitio y @euml/svg (leyendas, títulos de zona), así
// cada app elige el idioma una vez (el editor al arrancar; el sitio al generar cada página, que se genera en orden).
import {
  COMPARTMENT_NAMES, CONNECTORS, DIAGRAM_NAMES, KIND_NAMES, ORIGIN_NAMES, PRESENTATION_NAMES, SYMBOLS, ZONE_INFO, ZONES,
  type Compartment, type ConnectorType, type DiagramType, type Kind, type Origin, type ZoneKind,
} from './catalog';
import { VISIBILITY_NAMES, type Visibility } from './members';

export const LANGS = ['en', 'es'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';
export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'es';

type SymbolText = { name: string; description: string };
const SYMBOLS_EN: Record<string, SymbolText> = {
  class: { name: 'Class', description: 'Name, attributes and operations, with visibility + - # ~.' },
  interface: { name: 'Interface', description: 'Operations another class commits to provide.' },
  enumeration: { name: 'Enumeration', description: 'A fixed set of values.' },
  datatype: { name: 'Data type', description: 'A value with no identity of its own, like Money or Date.' },
  object: { name: 'Object', description: 'A concrete instance with its values.' },
  boundary: { name: 'Boundary', description: 'What the actor touches: screens, APIs, forms.' },
  control: { name: 'Control', description: 'The logic that coordinates a use case.' },
  entity: { name: 'Entity', description: 'The data the system keeps.' },
  usecase: { name: 'Use case', description: 'What an actor wants to achieve with the system.' },
  action: { name: 'Action', description: 'A step of an activity, named with a verb.' },
  objectnode: { name: 'Object node', description: 'An object passed between actions, with its state in brackets.' },
  state: { name: 'State', description: 'A situation of the object, with its entry, do and exit activities.' },
  initial: { name: 'Initial', description: 'Where the activity or the state machine starts.' },
  final: { name: 'Final', description: 'Where everything ends.' },
  flowfinal: { name: 'Flow final', description: 'Ends only that path; the others keep going.' },
  decision: { name: 'Decision', description: 'Picks a path by its guard; it also merges paths.' },
  fork: { name: 'Fork or join', description: 'Opens or joins paths that run in parallel.' },
  history: { name: 'History', description: 'Returns to the last inner state it was in.' },
  note: { name: 'Note', description: 'A free comment, linked with a dotted line to what it explains.' },
  actor: { name: 'Actor', description: 'A person or system that starts an interaction.' },
  'actor:users': { name: 'Users', description: 'A group of users of an app, with their role.' },
  'client:cli': { name: 'CLI or API client', description: 'Terminal, SDK or programmatic client.' },
  'client:web': { name: 'Web app', description: 'Frontend served from a host or CDN.' },
  'client:mobile': { name: 'Mobile app', description: 'Native or hybrid app on the device.' },
  'client:storefront': { name: 'Storefront', description: 'Store front or e-commerce site.' },
  component: { name: 'Service', description: 'A deployable process with its own responsibility.' },
  datastore: { name: 'Database', description: 'Relational or document store.' },
  queue: { name: 'Queue', description: 'Messages, jobs or pub/sub.' },
  storage: { name: 'Storage', description: 'Buckets, files and signed URLs.' },
  package: { name: 'Package', description: 'A shared library or module.' },
  auth: { name: 'Identity', description: 'Login, tokens and JWT verification.' },
  cdn: { name: 'CDN or network', description: 'Edge distribution or public network.' },
  external: { name: 'External service', description: 'A third-party API outside your control.' },
  channel: { name: 'Messaging channel', description: 'WhatsApp, email, Slack or SMS.' },
  scheduler: { name: 'Scheduled job', description: 'Crons and workers that run on their own.' },
  'ai:agent': { name: 'Agent', description: 'Decides and acts in a loop with a model, tools and memory.' },
  'ai:llm': { name: 'Model (LLM)', description: 'Language or multimodal model that generates the answer.' },
  'ai:tool': { name: 'Tool', description: 'A typed function an agent can call.' },
  'ai:mcp': { name: 'MCP server', description: 'Exposes tools and resources over the Model Context Protocol.' },
  'ai:orchestrator': { name: 'Orchestrator', description: 'Routes requests or splits work across agents.' },
  'ai:prompt': { name: 'Prompt', description: 'A versioned system instruction or template.' },
  'ai:memory': { name: 'Memory', description: 'Context that persists across turns or sessions.' },
  'ai:rag': { name: 'RAG pipeline', description: 'Retrieves and assembles context before generating.' },
  'ai:vector-store': { name: 'Vector index', description: 'Stores embeddings for semantic search.' },
  'ai:embedding': { name: 'Embeddings', description: 'Turns text or images into vectors.' },
  'ai:knowledge': { name: 'Knowledge source', description: 'Documents that feed the RAG.' },
  'ai:guardrail': { name: 'Guardrail', description: 'Filters inputs and outputs: PII, policies, format.' },
  'ai:judge': { name: 'Evaluator', description: 'Measures quality with LLM-as-judge, tests and metrics.' },
  'ai:hitl': { name: 'Human in the loop', description: 'A person approves or corrects a step.' },
};

type ConnectorText = { name: string; description: string; sample: string };
const CONNECTORS_EN: Record<ConnectorType, ConnectorText> = {
  sync: { name: 'Synchronous call', description: 'HTTPS, RPC or REST.', sample: 'HTTPS' },
  webhook: { name: 'Webhook', description: 'An incoming call that a third party starts.', sample: 'webhook' },
  data: { name: 'Data access', description: 'Direct reads and writes. No arrowhead: it goes both ways.', sample: 'SQL' },
  event: { name: 'Async event', description: 'Queues, pub/sub and jobs.', sample: 'events' },
  external: { name: 'To third parties', description: 'An outbound call to an external API.', sample: 'third party' },
  publish: { name: 'Publish', description: 'Build, deploy or publishing a package.', sample: 'publishes' },
  tool: { name: 'Tool call', description: 'The dot marks whoever decides the call.', sample: 'tool_use' },
  retrieve: { name: 'Retrieval', description: 'Context that comes up from an index or memory.', sample: 'top-k' },
  stream: { name: 'Token stream', description: 'A response that arrives in chunks.', sample: 'stream' },
  delegate: { name: 'Delegation', description: 'An agent hands a subtask to another.', sample: 'delegates' },
  association: { name: 'Association', description: 'Two classes that know each other, with multiplicity and role at each end.', sample: 'has' },
  navigation: { name: 'Directed association', description: 'Only the source knows the target.', sample: 'uses' },
  aggregation: { name: 'Aggregation', description: 'The target groups parts that can exist on their own.', sample: '' },
  composition: { name: 'Composition', description: 'The parts live and die with the target.', sample: '' },
  generalization: { name: 'Generalization', description: 'Inheritance: the source is a kind of the target.', sample: '' },
  realization: { name: 'Realization', description: 'The source implements the interface of the target.', sample: '' },
  assembly: { name: 'Assembly', description: 'The source requires the interface the target provides: ball and socket, with a port at each end. The label names the interface.', sample: 'Payment' },
  include: { name: 'Include', description: 'The source use case always includes the target one.', sample: '' },
  extend: { name: 'Extend', description: 'The source use case extends the target one in some cases.', sample: '' },
  anchor: { name: 'Note link', description: 'Links a note to what it explains. Dotted, no arrowhead.', sample: '' },
  async: { name: 'Async message', description: 'A message that does not wait for a reply. Open arrowhead.', sample: 'notify' },
  reply: { name: 'Reply', description: 'What comes back from a synchronous message. Dashed.', sample: 'receipt' },
  create: { name: 'Create', description: 'Creates the target participant in the middle of the sequence.', sample: '' },
  flow: { name: 'Control flow', description: 'The next step of an activity; the guard goes in the label, like [yes].', sample: '[yes]' },
  transition: { name: 'Transition', description: 'A state change: event [guard] / action in the label.', sample: 'pay / charge' },
  dependency: { name: 'Dependency', description: 'The source needs the target; the stereotype goes in the label, like «use».', sample: '«use»' },
};

const ZONES_EN: Record<ZoneKind, string> = {
  platform: 'Platform', provider: 'Provider or environment', repo: 'Repository', private: 'Private network', trust: 'Trust boundary',
  loop: 'Agent loop', subject: 'System boundary', partition: 'Swimlane', composite: 'Composite state', fragment: 'Fragment',
};
const ZONE_INFO_EN: Record<ZoneKind, { description: string; title: string; subtitle: string }> = {
  platform: { description: 'The system you describe. Solid background, large title and domain.', title: 'Acme', subtitle: 'acme.ai' },
  provider: { description: 'Where something runs: Vercel, Railway, AWS, on-prem.', title: 'Railway', subtitle: 'always on' },
  repo: { description: 'Code that is versioned and deployed together.', title: 'api-acme', subtitle: 'Turborepo monorepo' },
  private: { description: 'Services with no public access.', title: 'private network', subtitle: 'internal traffic only' },
  trust: { description: 'A security frontier: whatever crosses it gets validated.', title: 'trust boundary', subtitle: 'untrusted input' },
  loop: { description: 'What an agent controls inside its cycle.', title: 'agent loop', subtitle: 'think, act, observe' },
  subject: { description: 'The system of a use case diagram: its use cases go inside and the actors outside.', title: 'System', subtitle: '' },
  partition: { description: 'A lane of the activity: who does each action. Its name goes in the header.', title: 'Customer', subtitle: '' },
  composite: { description: 'A state that contains its own state machine.', title: 'Active', subtitle: '' },
  fragment: { description: 'A sequence frame: alt, opt, loop or par in the title and the guard in the subtitle.', title: 'alt', subtitle: '[paid]' },
};
const KIND_NAMES_EN: Record<Kind, string> = { people: 'People and clients', service: 'Services and infrastructure', data: 'Data', ai: 'Agents and AI', uml: 'UML', zone: 'Zones' };
const DIAGRAM_NAMES_EN: Record<DiagramType, string> = {
  architecture: 'Architecture', deployment: 'Deployment', component: 'Components', usecase: 'Use cases', ai: 'Agents and AI',
  class: 'Classes', sequence: 'Sequence', activity: 'Activity', state: 'States', robustness: 'Robustness',
};
const ORIGIN_NAMES_EN: Record<Origin, string> = { uml: 'UML', euml: 'eUML', ai: 'AI', ext: 'Extended' };
const PRESENTATION_NAMES_EN = { icon: 'Icon', decoration: 'Decoration', label: 'Label', none: 'No mark' };
const COMPARTMENT_NAMES_EN: Record<Compartment, string> = { attributes: 'Attributes', operations: 'Operations', literals: 'Literals', activities: 'Internal activities' };
const VISIBILITY_NAMES_EN: Record<Visibility, string> = { '+': 'public', '-': 'private', '#': 'protected', '~': 'package' };

/** Palabras sueltas que dibujan las leyendas y la notación textual. */
export const TERMS = { zone: 'zona', junction: 'unión', pattern: 'patrón', category: 'categoría', notation: 'notación' };
const TERMS_EN = { zone: 'zone', junction: 'junction', pattern: 'pattern', category: 'category', notation: 'notation' };

// Copia del español tal como viene en catalog.ts, para poder volver a él.
const snap = <T>(v: T): T => structuredClone(v);
const ES = {
  symbols: Object.fromEntries(SYMBOLS.map((s) => [s.stereotype, { name: s.name, description: s.description }])) as Record<string, SymbolText>,
  connectors: Object.fromEntries(CONNECTORS.map((c) => [c.type, { name: c.name, description: c.description, sample: c.sample }])) as Record<ConnectorType, ConnectorText>,
  zones: snap(ZONES), zoneInfo: snap(ZONE_INFO), kinds: snap(KIND_NAMES), diagrams: snap(DIAGRAM_NAMES), origins: snap(ORIGIN_NAMES),
  presentations: snap({ ...PRESENTATION_NAMES }), compartments: snap(COMPARTMENT_NAMES), visibilities: snap(VISIBILITY_NAMES), terms: snap(TERMS),
};
const EN = {
  symbols: SYMBOLS_EN, connectors: CONNECTORS_EN, zones: ZONES_EN, zoneInfo: ZONE_INFO_EN, kinds: KIND_NAMES_EN, diagrams: DIAGRAM_NAMES_EN,
  origins: ORIGIN_NAMES_EN, presentations: PRESENTATION_NAMES_EN, compartments: COMPARTMENT_NAMES_EN, visibilities: VISIBILITY_NAMES_EN, terms: TERMS_EN,
};

let current: Lang = 'es';
/** El idioma en que están ahora los textos del catálogo. */
export const catalogLang = () => current;

/** Pasa los nombres y descripciones del catálogo al idioma pedido (en su lugar: los objetos exportados cambian). */
export function setCatalogLang(lang: Lang) {
  if (lang === current) return;
  const t = lang === 'en' ? EN : ES;
  for (const s of SYMBOLS) {
    const x = t.symbols[s.stereotype];
    if (x) Object.assign(s, x);
  }
  for (const c of CONNECTORS) Object.assign(c, t.connectors[c.type]);
  Object.assign(ZONES, t.zones);
  for (const k of Object.keys(ZONE_INFO) as ZoneKind[]) Object.assign(ZONE_INFO[k], t.zoneInfo[k]);
  Object.assign(KIND_NAMES, t.kinds);
  Object.assign(DIAGRAM_NAMES, t.diagrams);
  Object.assign(ORIGIN_NAMES, t.origins);
  Object.assign(PRESENTATION_NAMES as Record<string, string>, t.presentations);
  Object.assign(COMPARTMENT_NAMES, t.compartments);
  Object.assign(VISIBILITY_NAMES, t.visibilities);
  Object.assign(TERMS, t.terms);
  current = lang;
}
