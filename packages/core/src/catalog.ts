// Catálogo del perfil eUML 0.3: cada símbolo es un estereotipo que extiende una metaclase de UML.
// Fuente: doc/decisiones.md secciones 4 a 6.

export type Metaclass =
  | 'Actor' | 'Node' | 'Artifact' | 'Component' | 'Package' | 'Interface' | 'Constraint'
  | 'Class' | 'Enumeration' | 'DataType' | 'InstanceSpecification' | 'UseCase' | 'Comment'
  | 'Action' | 'ObjectNode' | 'InitialNode' | 'ActivityFinalNode' | 'FlowFinalNode' | 'DecisionNode' | 'ForkNode' | 'State' | 'Pseudostate';

/** De dónde viene un elemento: el estándar UML, el perfil eUML, su parte de IA o un perfil que agrega el usuario. */
export const ORIGINS = ['uml', 'euml', 'ai', 'ext'] as const;
export type Origin = (typeof ORIGINS)[number];
export const ORIGIN_NAMES: Record<Origin, string> = { uml: 'UML', euml: 'eUML', ai: 'IA', ext: 'Extendidos' };

/** Tipo de elemento, para agrupar la biblioteca: pocos grupos amplios para que se recorra rápido. */
export const KINDS = ['people', 'service', 'data', 'ai', 'uml', 'zone'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = {
  people: 'Personas y clientes', service: 'Servicios e infraestructura', data: 'Datos', ai: 'Agentes e IA', uml: 'UML', zone: 'Zonas',
};

/**
 * Tipos de diagrama. Sirven solo para filtrar la biblioteca: el lienzo acepta cualquier elemento en cualquier diagrama.
 * Los que todavía no tienen elementos propios llegan con las fases de doc/decisiones.md, sección 18.
 */
export const DIAGRAM_TYPES = ['architecture', 'deployment', 'component', 'usecase', 'ai', 'class', 'sequence', 'activity', 'state', 'robustness'] as const;
export type DiagramType = (typeof DIAGRAM_TYPES)[number];
export const DIAGRAM_NAMES: Record<DiagramType, string> = {
  architecture: 'Arquitectura', deployment: 'Despliegue', component: 'Componentes', usecase: 'Casos de uso', ai: 'Agentes e IA',
  class: 'Clases', sequence: 'Secuencia', activity: 'Actividad', state: 'Estados', robustness: 'Robustez',
};

export interface SymbolDef {
  stereotype: string;
  icon: string;
  name: string;
  extends: Metaclass;
  ai: boolean;
  description: string;
  origin: Origin;
  kind: Kind;
  diagrams: readonly DiagramType[];
  /**
   * Cómo se dibuja fuera del ícono. icon: la caja de su metaclase. classifier: caja con compartimentos.
   * usecase: óvalo que crece con el texto. note: nota con la esquina doblada, también en la presentación de ícono.
   */
  shape: 'icon' | 'classifier' | 'usecase' | 'note' | 'pseudo';
  /** Radio de las esquinas de la caja (acciones y estados son más redondos). */
  rounded?: number;
  /** Palabra clave que la caja muestra sobre el nombre, como «interface». */
  keyword?: string;
  /** Compartimentos que muestra la caja, en orden. */
  compartments?: readonly Compartment[];
  /** El nombre va subrayado (instancias). */
  underline?: boolean;
}

export type Compartment = 'attributes' | 'operations' | 'literals' | 'activities';
export const PRESENTATION_NAMES = { icon: 'Ícono', decoration: 'Decoración', label: 'Etiqueta', none: 'Sin marca' } as const;

export const COMPARTMENT_NAMES: Record<Compartment, string> = { attributes: 'Atributos', operations: 'Operaciones', literals: 'Literales', activities: 'Actividades internas' };

type Facets = [kind: Kind, diagrams: readonly DiagramType[], uml?: boolean];

const sym = (stereotype: string, icon: string, name: string, ext: Metaclass, description: string, [kind, diagrams, uml]: Facets): SymbolDef => ({
  stereotype,
  icon,
  name,
  extends: ext,
  ai: stereotype.startsWith('ai:'),
  description,
  origin: uml ? 'uml' : stereotype.startsWith('ai:') ? 'ai' : 'euml',
  kind,
  diagrams,
  shape: 'icon',
});

/** Elemento del estándar UML que se dibuja como caja de clasificador. */
const classifier = (stereotype: string, name: string, ext: Metaclass, description: string, compartments: Compartment[], more: Partial<SymbolDef> = {}): SymbolDef => ({
  stereotype, icon: `uml-${stereotype}`, name, extends: ext, ai: false, description, origin: 'uml', kind: 'uml',
  diagrams: ['class'], shape: 'classifier', compartments, ...more,
});

const ARCH: DiagramType[] = ['architecture'];
export const SYMBOLS: readonly SymbolDef[] = [
  classifier('class', 'Clase', 'Class', 'Nombre, atributos y operaciones, con visibilidad + - # ~.', ['attributes', 'operations']),
  classifier('interface', 'Interfaz', 'Interface', 'Operaciones que otra clase se compromete a ofrecer.', ['operations'], { keyword: 'interface' }),
  classifier('enumeration', 'Enumeración', 'Enumeration', 'Un conjunto fijo de valores.', ['literals'], { keyword: 'enumeration' }),
  classifier('datatype', 'Tipo de dato', 'DataType', 'Valor sin identidad propia, como Money o Fecha.', ['attributes'], { keyword: 'dataType' }),
  classifier('object', 'Objeto', 'InstanceSpecification', 'Una instancia concreta con sus valores.', ['attributes'], { underline: true, diagrams: ['class', 'sequence'] }),
  ...(['boundary', 'control', 'entity'] as const).map((k): SymbolDef => ({
    stereotype: k, icon: `uml-${k}`, name: { boundary: 'Boundary', control: 'Control', entity: 'Entity' }[k], extends: 'Class', ai: false,
    description: { boundary: 'Lo que toca al actor: pantallas, APIs, formularios.', control: 'La lógica que coordina un caso de uso.', entity: 'Los datos que el sistema guarda.' }[k],
    origin: 'uml', kind: 'uml', diagrams: ['robustness', 'sequence'], shape: 'icon',
  })),
  { stereotype: 'usecase', icon: 'uml-usecase', name: 'Caso de uso', extends: 'UseCase', ai: false, description: 'Lo que un actor quiere lograr con el sistema.', origin: 'uml', kind: 'uml', diagrams: ['usecase'], shape: 'usecase' },
  classifier('action', 'Acción', 'Action', 'Un paso de una actividad, con un verbo.', [], { diagrams: ['activity'], rounded: 12 }),
  classifier('objectnode', 'Nodo de objeto', 'ObjectNode', 'Un objeto que pasa entre acciones, con su estado entre corchetes.', [], { diagrams: ['activity'] }),
  classifier('state', 'Estado', 'State', 'Una situación del objeto, con sus actividades entry, do y exit.', ['activities'], { diagrams: ['state'], rounded: 10 }),
  ...([
    ['initial', 'Inicio', 'InitialNode', 'Donde empieza la actividad o la máquina de estados.', ['activity', 'state']],
    ['final', 'Fin', 'ActivityFinalNode', 'Donde termina todo.', ['activity', 'state']],
    ['flowfinal', 'Fin de flujo', 'FlowFinalNode', 'Termina solo ese camino; los demás siguen.', ['activity']],
    ['decision', 'Decisión', 'DecisionNode', 'Elige un camino según su guarda; también une caminos.', ['activity', 'state']],
    ['fork', 'Fork o join', 'ForkNode', 'Abre o junta caminos que corren en paralelo.', ['activity', 'state']],
    ['history', 'Historial', 'Pseudostate', 'Vuelve al último estado interno en que se estaba.', ['state']],
  ] as const).map(([stereotype, name, ext, description, diagrams]): SymbolDef => ({
    stereotype, icon: `uml-${stereotype}`, name, extends: ext, ai: false, description, origin: 'uml', kind: 'uml', diagrams, shape: 'pseudo',
  })),
  { stereotype: 'note', icon: 'uml-note', name: 'Nota', extends: 'Comment', ai: false, description: 'Un comentario libre, unido con línea punteada a lo que explica.', origin: 'uml', kind: 'uml', diagrams: [...DIAGRAM_TYPES], shape: 'note' },
  sym('actor', 'actor', 'Actor', 'Actor', 'Persona o sistema que inicia una interacción.', ['people', [...ARCH, 'usecase', 'ai', 'sequence', 'robustness'], true]),
  sym('actor:users', 'user', 'Usuarios', 'Actor', 'Un grupo de usuarios de una app, con su rol.', ['people', [...ARCH, 'usecase']]),
  sym('client:cli', 'terminal', 'CLI o cliente API', 'Node', 'Terminal, SDK o cliente programático.', ['people', [...ARCH, 'deployment', 'sequence']]),
  sym('client:web', 'web', 'App web', 'Artifact', 'Frontend servido desde un host o CDN.', ['people', [...ARCH, 'deployment', 'sequence']]),
  sym('client:mobile', 'mobile', 'App móvil', 'Artifact', 'App nativa o híbrida en el dispositivo.', ['people', [...ARCH, 'deployment', 'sequence']]),
  sym('client:storefront', 'store', 'Tienda', 'Artifact', 'Frente de tienda o sitio de e-commerce.', ['people', ARCH]),
  sym('component', 'component', 'Servicio', 'Component', 'Proceso desplegable con una responsabilidad propia.', ['service', [...ARCH, 'component', 'deployment', 'ai', 'sequence']]),
  sym('datastore', 'db', 'Base de datos', 'Node', 'Almacén relacional o documental.', ['data', [...ARCH, 'component', 'deployment', 'sequence']]),
  sym('queue', 'queue', 'Cola', 'Node', 'Mensajes, jobs o pub/sub.', ['service', [...ARCH, 'component', 'deployment', 'sequence']]),
  sym('storage', 'storage', 'Almacenamiento', 'Node', 'Buckets, archivos y URLs firmadas.', ['data', [...ARCH, 'deployment']]),
  sym('package', 'package', 'Paquete', 'Package', 'Librería o módulo compartido.', ['uml', [...ARCH, 'component', 'class'], true]),
  sym('auth', 'auth', 'Identidad', 'Component', 'Login, tokens y verificación de JWT.', ['service', [...ARCH, 'component', 'sequence']]),
  sym('cdn', 'cdn', 'CDN o red', 'Node', 'Distribución en el borde o red pública.', ['service', [...ARCH, 'deployment']]),
  sym('external', 'cloud', 'Servicio externo', 'Node', 'API de un tercero fuera de tu control.', ['service', [...ARCH, 'deployment', 'ai', 'sequence']]),
  sym('channel', 'chat', 'Canal de mensajes', 'Interface', 'WhatsApp, correo, Slack o SMS.', ['service', [...ARCH, 'ai']]),
  sym('scheduler', 'clock', 'Job programado', 'Component', 'Crons y workers que corren solos.', ['service', [...ARCH, 'deployment']]),
  sym('ai:agent', 'agent', 'Agente', 'Component', 'Decide y actúa en un loop con modelo, tools y memoria.', ['ai', [...ARCH, 'ai', 'sequence']]),
  sym('ai:llm', 'llm', 'Modelo (LLM)', 'Component', 'Modelo de lenguaje o multimodal que genera la respuesta.', ['ai', [...ARCH, 'ai', 'sequence']]),
  sym('ai:tool', 'tool', 'Tool', 'Interface', 'Función tipada que un agente puede invocar.', ['ai', ['ai', 'sequence']]),
  sym('ai:mcp', 'mcp', 'Servidor MCP', 'Component', 'Expone tools y recursos por Model Context Protocol.', ['ai', [...ARCH, 'ai', 'sequence']]),
  sym('ai:orchestrator', 'router', 'Orquestador', 'Component', 'Enruta peticiones o reparte trabajo entre agentes.', ['ai', [...ARCH, 'ai', 'sequence']]),
  sym('ai:prompt', 'prompt', 'Prompt', 'Artifact', 'Instrucción de sistema o plantilla, versionada.', ['ai', ['ai']]),
  sym('ai:memory', 'memory', 'Memoria', 'Node', 'Contexto que persiste entre turnos o sesiones.', ['data', ['ai']]),
  sym('ai:rag', 'rag', 'Pipeline RAG', 'Component', 'Busca y arma contexto antes de generar.', ['ai', [...ARCH, 'ai', 'sequence']]),
  sym('ai:vector-store', 'vector', 'Índice vectorial', 'Node', 'Guarda embeddings para búsqueda semántica.', ['data', [...ARCH, 'ai', 'sequence']]),
  sym('ai:embedding', 'embed', 'Embeddings', 'Component', 'Convierte texto o imágenes en vectores.', ['ai', ['ai']]),
  sym('ai:knowledge', 'knowledge', 'Fuente de conocimiento', 'Artifact', 'Documentos que alimentan al RAG.', ['ai', ['ai']]),
  sym('ai:guardrail', 'guard', 'Guardrail', 'Constraint', 'Filtra entradas y salidas: PII, políticas, formato.', ['ai', ['ai', 'sequence']]),
  sym('ai:judge', 'judge', 'Evaluador', 'Component', 'Mide la calidad con LLM-judge, tests y métricas.', ['ai', ['ai']]),
  sym('ai:hitl', 'human', 'Humano en el loop', 'Actor', 'Una persona aprueba o corrige un paso.', ['ai', ['ai']]),
];

export const symbolOf = (stereotype: string) => SYMBOLS.find((s) => s.stereotype === stereotype);

export const CONNECTOR_TYPES = [
  'sync', 'webhook', 'data', 'event', 'external', 'publish', 'tool', 'retrieve', 'stream', 'delegate',
  'association', 'navigation', 'aggregation', 'composition', 'generalization', 'realization', 'dependency', 'assembly', 'include', 'extend', 'anchor', 'async', 'reply', 'create', 'flow', 'transition',
] as const;
export type ConnectorType = (typeof CONNECTOR_TYPES)[number];

export interface ConnectorDef {
  type: ConnectorType;
  name: string;
  /** Operador en la notación textual eUML. */
  op: string;
  ai: boolean;
  description: string;
  /** Etiqueta de ejemplo. */
  sample: string;
  /** Relación del estándar UML; las demás son del perfil eUML. */
  uml?: boolean;
  /** Admite multiplicidad o rol en cada extremo. */
  ends?: boolean;
  /** Texto que el conector muestra si no tiene etiqueta propia, como «include». */
  keyword?: string;
}

export const CONNECTORS: readonly ConnectorDef[] = [
  { type: 'sync', name: 'Llamada síncrona', op: '->', ai: false, description: 'HTTPS, RPC o REST.', sample: 'HTTPS' },
  { type: 'webhook', name: 'Webhook', op: '-webhook->', ai: false, description: 'Llamada entrante que inicia un tercero.', sample: 'webhook' },
  { type: 'data', name: 'Acceso a datos', op: '--', ai: false, description: 'Lectura y escritura directa. Sin flecha: va en ambos sentidos.', sample: 'SQL' },
  { type: 'event', name: 'Evento asíncrono', op: '..>', ai: false, description: 'Colas, pub/sub y jobs.', sample: 'eventos' },
  { type: 'external', name: 'Hacia terceros', op: '-ext->', ai: false, description: 'Salida a una API externa.', sample: 'terceros' },
  { type: 'publish', name: 'Publicación', op: '-pub->', ai: false, description: 'Build, deploy o publicación de un paquete.', sample: 'publica' },
  { type: 'tool', name: 'Llamada a tool', op: '-tool->', ai: true, description: 'El punto marca a quien decide la llamada.', sample: 'tool_use' },
  { type: 'retrieve', name: 'Recuperación', op: '=>', ai: true, description: 'Contexto que sube desde un índice o memoria.', sample: 'top-k' },
  { type: 'stream', name: 'Stream de tokens', op: '-stream->', ai: true, description: 'Respuesta que llega en fragmentos.', sample: 'stream' },
  { type: 'delegate', name: 'Delegación', op: '->>', ai: true, description: 'Un agente entrega una subtarea a otro.', sample: 'delega' },
  { type: 'association', name: 'Asociación', op: '-assoc-', ai: false, uml: true, ends: true, description: 'Dos clases que se conocen, con multiplicidad y rol en cada punta.', sample: 'tiene' },
  { type: 'navigation', name: 'Asociación dirigida', op: '-->', ai: false, uml: true, ends: true, description: 'Solo el origen conoce al destino.', sample: 'usa' },
  { type: 'aggregation', name: 'Agregación', op: '--o', ai: false, uml: true, ends: true, description: 'El destino agrupa partes que pueden existir solas.', sample: '' },
  { type: 'composition', name: 'Composición', op: '--*', ai: false, uml: true, ends: true, description: 'Las partes viven y mueren con el destino.', sample: '' },
  { type: 'generalization', name: 'Generalización', op: '--|>', ai: false, uml: true, description: 'Herencia: el origen es un caso del destino.', sample: '' },
  { type: 'realization', name: 'Realización', op: '..|>', ai: false, uml: true, description: 'El origen implementa la interfaz del destino.', sample: '' },
  { type: 'assembly', name: 'Ensamble', op: '-()-', ai: false, uml: true, description: 'El origen requiere la interfaz que el destino ofrece: bola y enchufe, con un puerto en cada extremo. La etiqueta nombra la interfaz.', sample: 'Pago' },
  { type: 'include', name: 'Include', op: '-include->', ai: false, uml: true, keyword: '«include»', description: 'El caso de uso de origen siempre incluye al de destino.', sample: '' },
  { type: 'extend', name: 'Extend', op: '-extend->', ai: false, uml: true, keyword: '«extend»', description: 'El caso de uso de origen extiende al de destino en algunos casos.', sample: '' },
  { type: 'anchor', name: 'Enlace de nota', op: '..', ai: false, uml: true, description: 'Une una nota con lo que explica. Punteado y sin flecha.', sample: '' },
  { type: 'async', name: 'Mensaje asíncrono', op: '->)', ai: false, uml: true, description: 'Mensaje que no espera respuesta. Punta abierta.', sample: 'notificar' },
  { type: 'reply', name: 'Respuesta', op: '<--', ai: false, uml: true, description: 'Lo que regresa de un mensaje síncrono. Punteada.', sample: 'recibo' },
  { type: 'create', name: 'Creación', op: '-create->', ai: false, uml: true, keyword: '«create»', description: 'Crea al participante de destino a media secuencia.', sample: '' },
  { type: 'flow', name: 'Flujo de control', op: '-flow->', ai: false, uml: true, description: 'El paso siguiente de una actividad; la guarda va en la etiqueta, como [sí].', sample: '[sí]' },
  { type: 'transition', name: 'Transición', op: '-tr->', ai: false, uml: true, description: 'Cambio de estado: evento [guarda] / acción en la etiqueta.', sample: 'pagar / cobrar' },
  { type: 'dependency', name: 'Dependencia', op: '-dep->', ai: false, uml: true, description: 'El origen necesita al destino; el estereotipo va en la etiqueta, como «use».', sample: '«use»' },
];

export const connectorOf = (type: ConnectorType) => CONNECTORS.find((c) => c.type === type);

export const ZONE_KINDS = ['platform', 'provider', 'repo', 'private', 'trust', 'loop', 'subject', 'partition', 'composite', 'fragment'] as const;
export type ZoneKind = (typeof ZONE_KINDS)[number];

export const ZONES: Record<ZoneKind, string> = {
  platform: 'Plataforma',
  provider: 'Proveedor o entorno',
  repo: 'Repositorio',
  private: 'Red privada',
  trust: 'Límite de confianza',
  loop: 'Loop de agente',
  subject: 'Límite del sistema',
  partition: 'Carril',
  composite: 'Estado compuesto',
  fragment: 'Fragmento',
};

/** Facetas de las zonas, con las mismas reglas que los símbolos. */
export const ZONE_FACETS: Record<ZoneKind, { origin: Origin; diagrams: readonly DiagramType[] }> = {
  platform: { origin: 'euml', diagrams: [...ARCH, 'deployment', 'ai'] },
  provider: { origin: 'euml', diagrams: [...ARCH, 'deployment', 'ai'] },
  repo: { origin: 'euml', diagrams: [...ARCH, 'component', 'deployment'] },
  private: { origin: 'euml', diagrams: [...ARCH, 'deployment'] },
  trust: { origin: 'euml', diagrams: [...ARCH, 'deployment', 'ai', 'robustness'] },
  loop: { origin: 'ai', diagrams: ['ai'] },
  subject: { origin: 'uml', diagrams: ['usecase'] },
  partition: { origin: 'uml', diagrams: ['activity'] },
  composite: { origin: 'uml', diagrams: ['state'] },
  fragment: { origin: 'uml', diagrams: ['sequence'] },
};

export const ZONE_INFO: Record<ZoneKind, { description: string; title: string; subtitle: string }> = {
  platform: { description: 'El sistema que describes. Fondo sólido, título grande y dominio.', title: 'Acme', subtitle: 'acme.ai' },
  provider: { description: 'Dónde corre algo: Vercel, Railway, AWS, on-prem.', title: 'Railway', subtitle: 'siempre encendido' },
  repo: { description: 'Código que se versiona y despliega junto.', title: 'api-acme', subtitle: 'monorepo Turborepo' },
  private: { description: 'Servicios sin acceso público.', title: 'red privada', subtitle: 'solo tráfico interno' },
  trust: { description: 'Frontera de seguridad: lo que la cruza se valida.', title: 'límite de confianza', subtitle: 'entrada no confiable' },
  loop: { description: 'Lo que un agente controla dentro de su ciclo.', title: 'agent loop', subtitle: 'pensar, actuar, observar' },
  subject: { description: 'El sistema de un diagrama de casos de uso: sus casos van adentro y los actores afuera.', title: 'Sistema', subtitle: '' },
  partition: { description: 'Un carril de la actividad: quién hace cada acción. El nombre va en su encabezado.', title: 'Cliente', subtitle: '' },
  composite: { description: 'Un estado que contiene su propia máquina de estados.', title: 'Activo', subtitle: '' },
  fragment: { description: 'Marco de una secuencia: alt, opt, loop o par en el título y la guarda en el subtítulo.', title: 'alt', subtitle: '[pagado]' },
};
