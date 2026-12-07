// Marcos de vistas para organizar un proyecto. Las vistas son las carpetas de primer nivel;
// cada una sugiere sus tipos de diagrama, sin impedir otros.
import type { DiagramType } from '@euml/core';
import { t } from '../i18n';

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

export const AI_VIEW: ViewDef = { key: 'ai', name: t('Vista de IA'), short: t('IA'), question: t('¿Qué agentes y modelos hay y cómo se evalúan?'), diagrams: ['ai'] };

export const FRAMEWORKS: readonly Framework[] = [
  {
    id: 'kruchten', name: '4+1', summary: t('Escenarios, lógica, desarrollo, procesos, física'), note: t('Recomendado, el más común con UML'),
    views: [
      { key: 'scenarios', name: t('Escenarios'), short: '+1', question: t('¿Qué hace el sistema para quién?'), diagrams: ['usecase', 'activity', 'robustness'] },
      { key: 'logical', name: t('Vista lógica'), short: 'L', question: t('¿Qué funcionalidad ofrece?'), diagrams: ['class', 'state', 'sequence'] },
      { key: 'development', name: t('Vista de desarrollo'), short: 'D', question: t('¿Cómo se organiza el código?'), diagrams: ['component', 'architecture'] },
      { key: 'process', name: t('Vista de procesos'), short: 'P', question: t('¿Cómo se comporta al correr?'), diagrams: ['activity', 'sequence', 'state', 'ai'] },
      { key: 'physical', name: t('Vista física'), short: 'F', question: t('¿Dónde corre?'), diagrams: ['deployment'] },
    ],
  },
  {
    id: 'c4', name: 'C4', summary: t('Contexto, contenedores, componentes, código'), note: t('Para arquitectura de software'),
    views: [
      { key: 'context', name: t('Contexto'), short: t('Ctx'), question: t('¿Con quién y con qué habla el sistema?'), diagrams: ['architecture'] },
      { key: 'containers', name: t('Contenedores'), short: t('Cont'), question: t('¿Qué aplicaciones y almacenes lo forman?'), diagrams: ['architecture', 'ai'] },
      { key: 'components', name: t('Componentes'), short: t('Comp'), question: t('¿Qué hay dentro de cada contenedor?'), diagrams: ['component'] },
      { key: 'code', name: t('Código'), short: t('Cód'), question: t('¿Cómo está hecho un componente?'), diagrams: ['class'] },
      { key: 'deployment', name: t('Despliegue'), short: t('Desp'), question: t('¿Dónde corre?'), diagrams: ['deployment'] },
    ],
  },
  {
    id: 'arc42', name: 'arc42', summary: t('Contexto, bloques, tiempo de ejecución, despliegue'), note: t('Si vas a publicar documentación'),
    views: [
      { key: 'context', name: t('Contexto y alcance'), short: t('Ctx'), question: t('¿Qué queda dentro y qué fuera?'), diagrams: ['architecture', 'usecase'] },
      { key: 'blocks', name: t('Bloques de construcción'), short: t('Bloq'), question: t('¿De qué piezas se compone?'), diagrams: ['component', 'class', 'architecture'] },
      { key: 'runtime', name: t('Tiempo de ejecución'), short: t('Ejec'), question: t('¿Cómo colaboran al correr?'), diagrams: ['sequence', 'activity', 'ai'] },
      { key: 'deployment', name: t('Despliegue'), short: t('Desp'), question: t('¿Dónde corre?'), diagrams: ['deployment'] },
    ],
  },
  {
    id: 'rup', name: t('Proceso Unificado'), summary: t('Requisitos, análisis y diseño, implementación, despliegue'), note: t('Como en los libros de UML'),
    views: [
      { key: 'requirements', name: t('Requisitos'), short: t('Req'), question: t('¿Qué se pide?'), diagrams: ['usecase', 'activity'] },
      { key: 'design', name: t('Análisis y diseño'), short: t('AyD'), question: t('¿Cómo se resuelve?'), diagrams: ['class', 'sequence', 'state', 'robustness'] },
      { key: 'implementation', name: t('Implementación'), short: t('Impl'), question: t('¿Cómo se construye?'), diagrams: ['component', 'architecture', 'ai'] },
      { key: 'deployment', name: t('Despliegue'), short: t('Desp'), question: t('¿Dónde corre?'), diagrams: ['deployment'] },
    ],
  },
  {
    id: 'own', name: t('Propio'), summary: t('Empiezas con una carpeta y armas las tuyas'), note: t('Para tu propia convención'),
    views: [{ key: 'general', name: t('General'), short: t('Gen'), question: t('Todo lo del proyecto'), diagrams: [] }],
  },
];

export const frameworkOf = (id: string) => FRAMEWORKS.find((f) => f.id === id) ?? FRAMEWORKS[0]!;
