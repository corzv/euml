// Cada patrón publicado como documento eUML: /patterns/p-01.json.
// El editor (app.euml.dev) lo descarga al abrir `?pattern=p-01`; así publicar un patrón solo despliega la web.
import type { APIRoute, GetStaticPaths } from 'astro';
import { PATTERNS, type Pattern } from '@euml/patterns';

export const getStaticPaths = (() =>
  PATTERNS.map((pattern) => ({ params: { id: pattern.id }, props: { pattern } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { pattern } = props as { pattern: Pattern };
  return new Response(JSON.stringify(pattern.doc), { headers: { 'Content-Type': 'application/json' } });
};
