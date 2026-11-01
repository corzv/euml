// Marcos de vistas para organizar un proyecto (doc/decisiones.md, sección 25). Las vistas son las carpetas de primer
// nivel; cada una sugiere sus tipos de diagrama, sin impedir otros.
import type { DiagramType } from '@euml/core';

export interface ViewDef {
  /** Clave estable dentro del marco. */
  key: string;
  name: string;
  /** Etiqueta corta de la barra lateral y de la huella del proyecto. */
  short: string;
  /** La pregunta que responde la vista. */
  question: string;
  diagrams: readonly DiagramType[];
}

export interface Framework {
  id: 'kruchten' | 'c4' | 'arc42' | 'rup' | 'own';
  name: string;
  summary: string;
  note: string;
  views: readonly ViewDef[];
}

export const AI_VIEW: ViewDef = { key: 'ai', name: 'Vista de IA', short: 'IA', question: '¿Qué agentes y modelos hay y cómo se evalúan?', diagrams: ['ai'] };

export const FRAMEWORKS: readonly Framework[] = [
  {
    id: 'kruchten', name: '4+1', summary: 'Escenarios, lógica, desarrollo, procesos, física', note: 'Recomendado, el más común con UML',
    views: [
      { key: 'scenarios', name: 'Escenarios', short: '+1', question: '¿Qué hace el sistema para quién?', diagrams: ['usecase', 'activity', 'robustness'] },
      { key: 'logical', name: 'Vista lógica', short: 'L', question: '¿Qué funcionalidad ofrece?', diagrams: ['class', 'state', 'sequence'] },
      { key: 'development', name: 'Vista de desarrollo', short: 'D', question: '¿Cómo se organiza el código?', diagrams: ['component', 'architecture'] },
      { key: 'process', name: 'Vista de procesos', short: 'P', question: '¿Cómo se comporta al correr?', diagrams: ['activity', 'sequence', 'state', 'ai'] },
      { key: 'physical', name: 'Vista física', short: 'F', question: '¿Dónde corre?', diagrams: ['deployment'] },
    ],
  },
  {
    id: 'c4', name: 'C4', summary: 'Contexto, contenedores, componentes, código', note: 'Para arquitectura de software',
    views: [
      { key: 'context', name: 'Contexto', short: 'Ctx', question: '¿Con quién y con qué habla el sistema?', diagrams: ['architecture'] },
      { key: 'containers', name: 'Contenedores', short: 'Cont', question: '¿Qué aplicaciones y almacenes lo forman?', diagrams: ['architecture', 'ai'] },
      { key: 'components', name: 'Componentes', short: 'Comp', question: '¿Qué hay dentro de cada contenedor?', diagrams: ['component'] },
      { key: 'code', name: 'Código', short: 'Cód', question: '¿Cómo está hecho un componente?', diagrams: ['class'] },
      { key: 'deployment', name: 'Despliegue', short: 'Desp', question: '¿Dónde corre?', diagrams: ['deployment'] },
    ],
  },
  {
    id: 'arc42', name: 'arc42', summary: 'Contexto, bloques, tiempo de ejecución, despliegue', note: 'Si vas a publicar documentación',
    views: [
      { key: 'context', name: 'Contexto y alcance', short: 'Ctx', question: '¿Qué queda dentro y qué fuera?', diagrams: ['architecture', 'usecase'] },
      { key: 'blocks', name: 'Bloques de construcción', short: 'Bloq', question: '¿De qué piezas se compone?', diagrams: ['component', 'class', 'architecture'] },
      { key: 'runtime', name: 'Tiempo de ejecución', short: 'Ejec', question: '¿Cómo colaboran al correr?', diagrams: ['sequence', 'activity', 'ai'] },
      { key: 'deployment', name: 'Despliegue', short: 'Desp', question: '¿Dónde corre?', diagrams: ['deployment'] },
    ],
  },
  {
    id: 'rup', name: 'Proceso Unificado', summary: 'Requisitos, análisis y diseño, implementación, despliegue', note: 'Como en los libros de UML',
    views: [
      { key: 'requirements', name: 'Requisitos', short: 'Req', question: '¿Qué se pide?', diagrams: ['usecase', 'activity'] },
      { key: 'design', name: 'Análisis y diseño', short: 'AyD', question: '¿Cómo se resuelve?', diagrams: ['class', 'sequence', 'state', 'robustness'] },
      { key: 'implementation', name: 'Implementación', short: 'Impl', question: '¿Cómo se construye?', diagrams: ['component', 'architecture', 'ai'] },
      { key: 'deployment', name: 'Despliegue', short: 'Desp', question: '¿Dónde corre?', diagrams: ['deployment'] },
    ],
  },
  {
    id: 'own', name: 'Propio', summary: 'Empiezas con una carpeta y armas las tuyas', note: 'Para tu propia convención',
    views: [{ key: 'general', name: 'General', short: 'Gen', question: 'Todo lo del proyecto', diagrams: [] }],
  },
];

export const frameworkOf = (id: string) => FRAMEWORKS.find((f) => f.id === id) ?? FRAMEWORKS[0]!;
