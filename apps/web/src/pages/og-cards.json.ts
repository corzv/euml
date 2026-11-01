// Lista de páginas con imagen para compartir; la lee scripts/og.mjs para saber qué capturar.
import type { APIRoute } from 'astro';
import { OG_CARDS, ogFile } from '../lib/og';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(OG_CARDS.map((c) => ({ page: c.path === '/' ? '/og/index' : `/og${c.path}`, file: ogFile(c.path) }))), { headers: { 'Content-Type': 'application/json' } });
