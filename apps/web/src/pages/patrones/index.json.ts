// Índice de patrones publicados, para que el editor los liste sin conocerlos de antemano.
import type { APIRoute } from 'astro';
import { allPatterns } from '../../lib/patterns';

export const GET: APIRoute = async () => {
  const index = (await allPatterns()).map((p) => ({ id: p.id, title: p.title, category: p.category, summary: p.text.summary }));
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
};
