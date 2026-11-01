// Cada conector como Markdown plano: /specification/connectors/stream.md, para asistentes de IA.
import type { APIRoute } from 'astro';
import { CONNECTORS, type ConnectorDef } from '@euml/core';
import { connectorHref } from '../../../lib/spec';
import { connectorMarkdown } from '../../../lib/seo';

export const getStaticPaths = () => CONNECTORS.map((c) => ({ params: { type: c.type }, props: { c } }));
export const GET: APIRoute = ({ props }) => {
  const { c } = props as { c: ConnectorDef };
  return new Response(connectorMarkdown(c, connectorHref(c)), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
