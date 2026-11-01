// Documento eUML: el modelo (qué existe y cómo se relaciona) separado de las vistas (dónde se dibuja).
// Mismo enfoque que StarUML; la notación textual se genera desde `model` y no guarda posiciones.
import { z } from 'zod';
import { CONNECTOR_TYPES, ZONE_KINDS } from './catalog';

export const EUML_VERSION = '0.3';

const Id = z.string().regex(/^[\w-]+$/, 'ids con letras, números, guiones o guion bajo');

export const ElementSchema = z.object({
  stereotype: z.string(),
  name: z.string(),
  host: z.string().optional(),
  notes: z.array(z.string()).max(2).optional(),
  /** Bucle de razonamiento: arco sobre el ícono (agentes que piensan, actúan y observan). */
  loop: z.boolean().optional(),
  /** Compartimentos de las cajas UML: un renglón por miembro, como se escribe en UML. */
  attributes: z.array(z.string()).optional(),
  operations: z.array(z.string()).optional(),
  literals: z.array(z.string()).optional(),
  /** Clase o interfaz abstracta: el nombre va en cursiva. */
  abstract: z.boolean().optional(),
  /** Actividades internas de un estado: entry / ..., do / ..., exit / .... */
  activities: z.array(z.string()).optional(),
  /** En una secuencia, la línea de vida termina con una X después de su último mensaje. */
  destroy: z.boolean().optional(),
});

export const ConnectorSchema = z.object({
  type: z.enum(CONNECTOR_TYPES),
  from: Id,
  to: Id,
  label: z.string().optional(),
  /** Lugar del mensaje en una secuencia, de arriba hacia abajo; sin valor, va en el orden en que se creó. */
  order: z.number().optional(),
  /** Multiplicidad o rol junto a cada extremo, como 1, 0..* o +pedidos. */
  fromEnd: z.string().optional(),
  toEnd: z.string().optional(),
});

export const ZoneSchema = z.object({
  kind: z.enum(ZONE_KINDS),
  title: z.string(),
  subtitle: z.string().optional(),
  /** Elementos y zonas que contiene; las zonas se anidan como la infraestructura. */
  contains: z.array(Id).default([]),
});

export const ModelSchema = z.object({
  elements: z.record(Id, ElementSchema),
  connectors: z.record(Id, ConnectorSchema).default({}),
  zones: z.record(Id, ZoneSchema).default({}),
});

const Point = z.tuple([z.number(), z.number()]);

/**
 * Cómo se muestra un símbolo del perfil, como permite UML para los estereotipos: su ícono, la caja de su metaclase
 * con el ícono pequeño (decoración), la caja con el estereotipo escrito (etiqueta) o la caja sola (sin marca).
 */
export const PRESENTATIONS = ['icon', 'decoration', 'label', 'none'] as const;
export const Presentation = z.enum(PRESENTATIONS);
export type Presentation = z.infer<typeof Presentation>;

export const ViewSchema = z.object({
  name: z.string(),
  /**
   * Tipo de lienzo. free: cada nodo donde se deje y los conectores buscan su ruta. sequence: los participantes van en una
   * fila con su línea de vida y los conectores son mensajes ordenados de arriba hacia abajo.
   */
  kind: z.enum(['free', 'sequence']).optional(),
  /** Presentación de los símbolos en esta vista; cada nodo puede cambiarla. Sin valor, ícono. */
  presentation: Presentation.optional(),
  nodes: z.record(Id, z.object({ x: z.number(), y: z.number(), size: z.number().optional(), presentation: Presentation.optional() })),
  edges: z
    /** Por conector: puntos de paso (dobleces), posición fija de la etiqueta y tipo de trazo. auto: tramos horizontales y
     * verticales con su ruta calculada; direct: línea recta hacia el elemento (con dobleces, recta entre ellos). Sin valor, auto. */
    .record(Id, z.object({ waypoints: z.array(Point).optional(), label: Point.optional(), route: z.enum(['auto', 'direct']).optional() }))
    .default({}),
  zones: z.record(Id, z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() })).default({}),
  /**
   * Orden de capas elegido a mano, de atrás hacia adelante, dentro de cada grupo (zonas, conectores, nodos).
   * Sin valor, el orden es el automático: el de creación. Lo que no aparece en la lista va al frente.
   */
  order: z.object({ zones: z.array(Id).optional(), edges: z.array(Id).optional(), nodes: z.array(Id).optional() }).optional(),
});

export const DocumentSchema = z.object({
  euml: z.string(),
  title: z.string(),
  model: ModelSchema,
  /** Por ahora un documento tiene una sola vista; el esquema ya admite varias. */
  views: z.record(Id, ViewSchema),
});

export type Element = z.infer<typeof ElementSchema>;
export type Connector = z.infer<typeof ConnectorSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type Model = z.infer<typeof ModelSchema>;
export type View = z.infer<typeof ViewSchema>;
export type EumlDocument = z.infer<typeof DocumentSchema>;

/** Valida y completa valores por defecto; lanza si el documento no es eUML válido. */
export const parseDocument = (data: unknown): EumlDocument => DocumentSchema.parse(data);

export const emptyDocument = (title = 'Sin título'): EumlDocument => ({
  euml: EUML_VERSION,
  title,
  model: { elements: {}, connectors: {}, zones: {} },
  views: { main: { name: 'Principal', nodes: {}, edges: {}, zones: {} } },
});

/** Ids en orden de capas, de atrás hacia adelante: primero los de la lista manual, luego los demás en su orden natural. */
export const layerOrder = (ids: readonly string[], order?: readonly string[]): string[] => {
  if (!order?.length) return [...ids];
  const known = new Set(ids);
  const listed = order.filter((id) => known.has(id));
  const seen = new Set(listed);
  return [...listed, ...ids.filter((id) => !seen.has(id))];
};

/** La vista que se abre por defecto. */
export const mainView = (doc: EumlDocument): View => {
  const view = doc.views.main ?? Object.values(doc.views)[0];
  if (!view) throw new Error('El documento no tiene vistas');
  return view;
};
