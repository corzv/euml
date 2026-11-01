// Cada símbolo como Markdown plano: /specification/symbols/ai-agent.md, para asistentes de IA.
import type { APIRoute } from 'astro';
import { SYMBOLS, type SymbolDef } from '@euml/core';
import { symbolHref, symbolSlug } from '../../../lib/spec';
import { symbolMarkdown } from '../../../lib/seo';

export const getStaticPaths = () => SYMBOLS.map((s) => ({ params: { slug: symbolSlug(s) }, props: { s } }));
export const GET: APIRoute = ({ props }) => {
  const { s } = props as { s: SymbolDef };
  return new Response(symbolMarkdown(s, symbolHref(s)), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
