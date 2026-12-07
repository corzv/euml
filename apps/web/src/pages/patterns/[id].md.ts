// La documentación de cada patrón como Markdown plano: /patterns/p-01.md, para dárselo a un asistente de IA. En inglés,
// como los demás endpoints (la página en español tiene su propio Markdown en "Copiar para IA").
import type { APIRoute, GetStaticPaths } from 'astro';
import { PATTERNS, localizeDoc } from '@euml/patterns';
import { allPatterns, toMarkdown } from '../../lib/patterns';

export const getStaticPaths = (() => PATTERNS.map((p) => ({ params: { id: p.id } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params, site }) => {
  const p = (await allPatterns()).find((x) => x.id === params.id)!;
  return new Response(toMarkdown({ ...p, doc: localizeDoc(p.doc, 'en') }, site?.origin ?? '', 'en'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
