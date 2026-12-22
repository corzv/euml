// Herramientas de eUML: los datos de cada página viven en src/reference/tools.mjs, con los dos idiomas en cada texto.
import { TOOL_PAGES } from '../reference/tools.mjs';
import type { Lang } from '../i18n';

export type ToolStatus = 'ready' | 'soon';
export type ToolVisual = 'editor' | 'diagram' | 'icons' | 'terminal' | 'cli' | 'files' | 'doc';

export interface Tool {
  slug: string;
  name: string;
  kind: string;
  tag: string;
  status: ToolStatus;
  plan: string;
  visual: ToolVisual;
}

export const TOOLS = TOOL_PAGES as unknown as Tool[];
/** Un texto «español | english» en el idioma pedido; sin separador es igual en los dos. */
export const say = (pair: string, lang: Lang) => pair.split(' | ')[lang === 'es' ? 0 : 1] ?? pair;
export const statusName = (s: ToolStatus, lang: Lang) => say(s === 'ready' ? 'Disponible | Available' : 'Pronto | Coming soon', lang);
export const toolHref = (t: Pick<Tool, 'slug'>) => `/tools/${t.slug}`;
