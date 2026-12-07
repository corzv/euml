// Catálogo de patrones de IA. Aquí vive el diagrama de cada uno; solo lo importa la web,
// que lo publica como /patterns/p-01.json para el editor. El texto vive en apps/web/src/content/patterns.
import { parseDocument, type EumlDocument } from '@euml/core';
import hero from './examples/hero.euml.json';
import soporte from './examples/soporte.euml.json';
import p01 from './p-01.euml.json';
import p02 from './p-02.euml.json';
import p03 from './p-03.euml.json';
import p04 from './p-04.euml.json';
import p05 from './p-05.euml.json';
import p06 from './p-06.euml.json';
import p07 from './p-07.euml.json';
import p08 from './p-08.euml.json';

export const CATEGORIES = ['agentes', 'recuperación', 'multi-agente', 'control', 'memoria', 'calidad'] as const;

export interface Pattern {
  /** Código estable que se usa en los links: `/patterns/p-01`, `?pattern=p-01`. */
  id: string;
  title: string;
  category: (typeof CATEGORIES)[number];
  doc: EumlDocument;
}

export const PATTERNS: readonly Pattern[] = [
  { id: 'p-01', title: 'Agente con tools', category: 'agentes', doc: parseDocument(p01) },
  { id: 'p-02', title: 'RAG básico', category: 'recuperación', doc: parseDocument(p02) },
  { id: 'p-03', title: 'Supervisor multi-agente', category: 'multi-agente', doc: parseDocument(p03) },
  { id: 'p-04', title: 'Aprobación humana', category: 'control', doc: parseDocument(p04) },
  { id: 'p-05', title: 'Router de intención', category: 'agentes', doc: parseDocument(p05) },
  { id: 'p-06', title: 'Memoria a largo plazo', category: 'memoria', doc: parseDocument(p06) },
  { id: 'p-07', title: 'Evaluación con LLM-judge', category: 'calidad', doc: parseDocument(p07) },
  { id: 'p-08', title: 'Guardrails de entrada y salida', category: 'control', doc: parseDocument(p08) },
];

export const patternById = (id: string) => PATTERNS.find((p) => p.id === id);

/** Diagramas de ejemplo del sitio (portada y especificación); no son patrones del catálogo. */
export const EXAMPLES = {
  hero: parseDocument(hero),
  soporte: parseDocument(soporte),
};

export * from './i18n';
