// Cada herramienta como Markdown plano: /tools/mcp.md, para asistentes de IA.
import type { APIRoute } from 'astro';
import { TOOLS, toolHref, type Tool } from '../../lib/tools';
import { toolMarkdown } from '../../lib/seo';

export const getStaticPaths = () => TOOLS.map((t) => ({ params: { slug: t.slug }, props: { t } }));
export const GET: APIRoute = ({ props }) => {
  const { t } = props as { t: Tool };
  return new Response(toolMarkdown(t, toolHref(t)), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
