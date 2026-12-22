// Cada ficha como Markdown, para dársela a un asistente de IA: /library/tcp.md y /es/library/tcp.md.
import type { APIRoute } from 'astro';
import { langOf, withLangs } from '../../../i18n';
import { library } from '../../../library/engine.mjs';

export const getStaticPaths = () => withLangs(library('es').topics.map((t) => ({ params: { slug: t.slug } })));
export const GET: APIRoute = ({ params, url }) =>
  new Response(library(langOf(url.pathname)).topics.find((t) => t.slug === params.slug)!.md, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
