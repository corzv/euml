// Servidor MCP de eUML (Streamable HTTP, sin estado): app.euml.dev/mcp. Claude lo agrega como conector con solo la URL:
// la primera llamada sin token responde 401 con la dirección de los metadatos (RFC 9728), que apuntan al servidor OAuth 2.1
// de Supabase Auth; Claude se registra solo (registro dinámico), la persona entra y aprueba en /oauth/consent, y el token
// que recibe es una sesión de Supabase de esa persona. También acepta las llaves de API (euml_...) de Configuración.
// Responde siempre JSON (sin SSE): cada herramienta termina en una sola respuesta.
import type { EumlDocument } from '@euml/core';
import { parseDocument } from '@euml/core';
import { supabaseAdmin } from '../clients.js';
import { env, HttpError } from '../env.js';
import { isUuid, suspended } from '../http.js';
import { hashKey } from './keys.js';
import { INSTRUCTIONS, notationReference } from '../mcp/guide.js';
import { fromDocument, readSpec, SpecError, statsOf, toDocument } from '../mcp/spec.js';
import { lintLayout, reportText } from '../mcp/lint.js';
import { noteCaller, noteEvent } from '../track.js';

/** Cómo quedó un diagrama que mandó Claude: solo cuántas cosas hay por corregir y de qué tipo. */
function noteLayout(w: Who, diagram: string, tool: 'create' | 'update', layout: ReturnType<typeof lintLayout>) {
  const kinds: Record<string, number> = {};
  for (const i of layout.issues) kinds[i.kind] = (kinds[i.kind] ?? 0) + 1;
  noteEvent('mcp_diagram', w.userId, { diagram, tool, issues: layout.issues.length, kinds });
}

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const EDITORS = ['owner', 'admin', 'editor'];
const MAX_BODY = 1024 * 1024;

/** Lo que el MCP responde a cualquiera: CORS abierto (el token va en la cabecera, no en cookies). */
const OPEN = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id, mcp-protocol-version',
};
const reply = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(data === null ? null : JSON.stringify(data), { status, headers: { ...(data === null ? {} : { 'content-type': 'application/json; charset=utf-8' }), 'cache-control': 'no-store', ...OPEN, ...headers } });

const origin = (req: Request) => {
  // La URL pública: detrás de Vercel llega reescrita (/api/handler?__path=...), así que se arma con el host.
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const proto = req.headers.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https');
  return host ? `${proto}://${host}` : env.appUrl;
};
const resourceUrl = (req: Request) => `${origin(req)}/mcp`;
const metadataUrl = (req: Request) => `${origin(req)}/.well-known/oauth-protected-resource/mcp`;

/** GET /.well-known/oauth-protected-resource(/mcp): dónde se consigue el token (RFC 9728). */
export function protectedResource(req: Request) {
  return reply({
    resource: resourceUrl(req),
    authorization_servers: [`${env.supabaseUrl.replace(/\/$/, '')}/auth/v1`],
    bearer_methods_supported: ['header'],
    resource_name: 'eUML',
    resource_documentation: 'https://euml.dev/specification',
  });
}

// ---------------------------------------------------------------- quién llama

interface Who { userId: string; /** El correo de la cuenta de eUML: Claude lo dice al guardar, para que se note a qué cuenta va. */ email: string; /** Con una llave de API, solo su espacio. */ workspaceId?: string; via: 'oauth' | 'key' }

const unauthorized = (req: Request, error = 'invalid_token') => reply(
  { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Authentication required: connect your eUML account.' } }, 401,
  { 'www-authenticate': `Bearer realm="eUML", error="${error}", resource_metadata="${metadataUrl(req)}"` },
);

async function who(req: Request): Promise<Who | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return null;
  const db = supabaseAdmin();
  if (token.startsWith('euml_')) {
    const { data } = await db.from('api_keys').select('id,user_id,workspace_id').eq('hash', await hashKey(token)).is('revoked_at', null).maybeSingle();
    if (!data) return null;
    // Una llave de una cuenta suspendida no sirve mientras dure la suspensión.
    const { data: owner } = await db.auth.admin.getUserById(data.user_id);
    if (!owner.user || suspended(owner.user)) return null;
    void db.from('api_keys').update({ last_used_at: new Date().toISOString() }).eq('id', data.id).then(() => {}, () => {});
    noteCaller(req, { userId: data.user_id, keyId: data.id });
    return { userId: data.user_id, email: owner.user.email ?? '', workspaceId: data.workspace_id, via: 'key' };
  }
  // Token de OAuth emitido por Supabase Auth (o una sesión normal): Supabase lo valida y dice de quién es.
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user || suspended(data.user)) return null;
  // El registro de la API guarda de quién es cada llamada al MCP (antes quedaba sin cuenta).
  noteCaller(req, { userId: data.user.id });
  return { userId: data.user.id, email: data.user.email ?? '', via: 'oauth' };
}

// ---------------------------------------------------------------- datos

interface Space { id: string; name: string; kind: string; plan: string; role: string }

async function spaces(w: Who): Promise<Space[]> {
  let q = supabaseAdmin().from('workspace_members').select('role, workspaces(id,name,kind,plan)').eq('user_id', w.userId);
  if (w.workspaceId) q = q.eq('workspace_id', w.workspaceId);
  const { data, error } = await q;
  if (error) throw new HttpError(500, 'db_error', error.message);
  return (data ?? []).flatMap((r) => {
    const ws = (Array.isArray(r.workspaces) ? r.workspaces[0] : r.workspaces) as { id: string; name: string; kind: string; plan: string } | null;
    return ws ? [{ ...ws, role: r.role as string }] : [];
  }).sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'personal' ? -1 : 1));
}

/** El espacio pedido, o el Personal si no se pidió ninguno. */
async function spaceFor(w: Who, id: unknown, edit: boolean): Promise<Space> {
  const list = await spaces(w);
  const s = id === undefined || id === null || id === '' ? list[0] : list.find((x) => x.id === id || x.name.toLowerCase() === String(id).toLowerCase());
  if (!s) throw new ToolError(id ? `No workspace "${String(id)}" for this account. Use list_workspaces.` : 'This account has no workspace yet: open app.euml.dev once to create it.');
  if (edit && !EDITORS.includes(s.role)) throw new ToolError(`Your role in "${s.name}" is ${s.role}: it cannot create or edit diagrams.`);
  return s;
}

interface Row { id: string; workspace_id: string; title: string; doc: unknown; version: number; deleted_at: string | null; project_id: string | null; updated_at: string }

async function diagramFor(w: Who, id: unknown, edit: boolean): Promise<{ row: Row; space: Space }> {
  const raw = String(id ?? '').trim();
  // Acepta el id o el link del editor (app.euml.dev/?d=<id>).
  const did = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
  if (!isUuid(did)) throw new ToolError('diagram_id must be the diagram id or its editor link (app.euml.dev/?d=<id>).');
  const { data } = await supabaseAdmin().from('diagrams').select('id,workspace_id,title,doc,version,deleted_at,project_id,updated_at').eq('id', did).maybeSingle();
  const space = data ? (await spaces(w)).find((s) => s.id === data.workspace_id) : undefined;
  if (!data || !space) throw new ToolError('Diagram not found, or it belongs to a workspace this account cannot open.');
  if (edit && !EDITORS.includes(space.role)) throw new ToolError(`Your role in "${space.name}" is ${space.role}: it cannot edit diagrams.`);
  if (data.deleted_at) throw new ToolError('That diagram is in the trash. Restore it in app.euml.dev first.');
  return { row: data as Row, space };
}

class ToolError extends Error {}

const link = (req: Request, id: string) => `${origin(req)}/?d=${id}`;
const dbError = (e: { message?: string } | null) => {
  if (e?.message?.includes('free_limit')) return new ToolError('The Free plan keeps up to 3 diagrams in the cloud and this workspace is full. Ask the user to delete one or upgrade at app.euml.dev, or update an existing diagram instead.');
  return new HttpError(500, 'db_error', e?.message);
};

// ---------------------------------------------------------------- herramientas

const DIAGRAM_PROPS = {
  title: { type: 'string', description: 'Diagram title.' },
  canvas: { type: 'string', enum: ['free', 'sequence'], description: 'free (default) for architecture, class, use case, activity and state diagrams; sequence for sequence diagrams.' },
  presentation: { type: 'string', enum: ['icon', 'decoration', 'label', 'none'], description: 'How symbols are drawn in the whole diagram (default icon).' },
  elements: {
    type: 'array', description: 'Nodes of the diagram. See get_notation for every field and stereotype.',
    items: {
      type: 'object', required: ['id', 'stereotype', 'name'],
      properties: {
        id: { type: 'string' }, stereotype: { type: 'string' }, name: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' },
        host: { type: 'string' }, notes: { type: 'array', items: { type: 'string' } }, loop: { type: 'boolean' },
        attributes: { type: 'array', items: { type: 'string' } }, operations: { type: 'array', items: { type: 'string' } }, literals: { type: 'array', items: { type: 'string' } },
        abstract: { type: 'boolean' }, activities: { type: 'array', items: { type: 'string' } }, destroy: { type: 'boolean' },
        presentation: { type: 'string', enum: ['icon', 'decoration', 'label', 'none'] },
      },
    },
  },
  connectors: {
    type: 'array', description: 'Lines between elements.',
    items: {
      type: 'object', required: ['type', 'from', 'to'],
      properties: {
        id: { type: 'string' }, type: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' }, order: { type: 'number' }, fromEnd: { type: 'string' }, toEnd: { type: 'string' },
        route: { type: 'string', enum: ['auto', 'direct'], description: 'auto (default): horizontal and vertical segments; direct: straight line.' },
        waypoints: { type: 'array', items: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 }, description: 'Bends [[x, y], ...] in order from the source. Omit to keep the current ones; [] removes them.' },
        labelAt: { type: ['array', 'null'], items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'Fixed label position [x, y]; null removes it.' },
      },
    },
  },
  zones: {
    type: 'array', description: 'Groups drawn as frames around elements (layers, providers, boundaries, swimlanes...).',
    items: {
      type: 'object', required: ['id', 'kind', 'title'],
      properties: { id: { type: 'string' }, kind: { type: 'string' }, title: { type: 'string' }, subtitle: { type: 'string' }, contains: { type: 'array', items: { type: 'string' } }, x: { type: 'number' }, y: { type: 'number' }, w: { type: 'number' }, h: { type: 'number' } },
    },
  },
} as const;

const TOOLS = [
  {
    name: 'get_notation',
    title: 'eUML notation reference',
    description: 'Returns every valid stereotype, connector type and zone kind of eUML, with the fields of each piece. Call it once before creating or editing a diagram.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_workspaces',
    title: 'List workspaces',
    description: 'Lists the workspaces of the signed-in user (Personal and teams), with plan and role.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_diagrams',
    title: 'List diagrams',
    description: 'Lists the diagrams of a workspace (Personal by default), most recently changed first.',
    inputSchema: { type: 'object', properties: { workspace: { type: 'string', description: 'Workspace id or name. Default: Personal.' }, query: { type: 'string', description: 'Filter by title.' } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_diagram',
    title: 'Read a diagram',
    description: 'Reads a diagram with its elements, connectors, zones and positions, in the same format update_diagram takes.',
    inputSchema: { type: 'object', required: ['diagram_id'], properties: { diagram_id: { type: 'string', description: 'Diagram id or its editor link (app.euml.dev/?d=<id>).' } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'check_layout',
    title: 'Check a diagram layout',
    description: 'Measures a saved diagram with the same geometry as the editor and lists overlapping nodes, lines over nodes, lines drawn on top of each other, lines with too many crossings or long detours, labels on nodes and badly nested zones, each with how to fix it. Changes nothing.',
    inputSchema: { type: 'object', required: ['diagram_id'], properties: { diagram_id: { type: 'string', description: 'Diagram id or its editor link.' } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'create_diagram',
    title: 'Create a diagram',
    description: 'Creates a new diagram in the user\'s workspace and returns its editor link. Call get_notation first.',
    inputSchema: { type: 'object', required: ['title', 'elements'], properties: { workspace: { type: 'string', description: 'Workspace id or name. Default: Personal.' }, ...DIAGRAM_PROPS } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: 'update_diagram',
    title: 'Update a diagram',
    description: 'Replaces the content of an existing diagram with what you send (send everything you want to keep; omitted x/y keep their position). The editor refreshes by itself if it is open.',
    inputSchema: { type: 'object', required: ['diagram_id', 'title', 'elements'], properties: { diagram_id: { type: 'string', description: 'Diagram id or its editor link.' }, ...DIAGRAM_PROPS } },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
];

const text = (t: string) => ({ content: [{ type: 'text', text: t }] });
const data = (summary: string, value: unknown) => ({ content: [{ type: 'text', text: `${summary}\n\n${JSON.stringify(value, null, 2)}` }], structuredContent: value });

async function callTool(req: Request, w: Who, name: string, args: Record<string, unknown>) {
  const db = supabaseAdmin();
  switch (name) {
    case 'get_notation':
      return text(notationReference());

    case 'list_workspaces': {
      const list = await spaces(w);
      return data(`${list.length} workspace(s) of the eUML account ${w.email}.`, { account: w.email, workspaces: list.map((s) => ({ id: s.id, name: s.name, kind: s.kind, plan: s.plan, role: s.role })) });
    }

    case 'list_diagrams': {
      const s = await spaceFor(w, args.workspace, false);
      let q = db.from('diagrams').select('id,title,stats,updated_at,project_id').eq('workspace_id', s.id).is('deleted_at', null).order('updated_at', { ascending: false }).limit(100);
      if (typeof args.query === 'string' && args.query.trim()) q = q.ilike('title', `%${args.query.trim().replace(/[%_]/g, '')}%`);
      const { data: rows, error } = await q;
      if (error) throw dbError(error);
      const diagrams = (rows ?? []).map((r) => ({ id: r.id, title: r.title, link: link(req, r.id), stats: r.stats, updated_at: r.updated_at }));
      return data(`${diagrams.length} diagram(s) in "${s.name}".`, { workspace: s.name, diagrams });
    }

    case 'get_diagram': {
      const { row } = await diagramFor(w, args.diagram_id, false);
      const doc = parseDocument(row.doc);
      return data(`"${row.title}" (version ${row.version}). Link: ${link(req, row.id)}`, { id: row.id, link: link(req, row.id), version: row.version, diagram: fromDocument(doc) });
    }

    case 'check_layout': {
      const { row } = await diagramFor(w, args.diagram_id, false);
      const layout = lintLayout(parseDocument(row.doc));
      return data(reportText(layout), { id: row.id, layout });
    }

    case 'create_diagram': {
      const s = await spaceFor(w, args.workspace, true);
      const doc = toDocument(readSpec(args));
      const { data: row, error } = await db.from('diagrams')
        .insert({ workspace_id: s.id, title: doc.title, doc, stats: statsOf(doc), created_by: w.userId, updated_by: w.userId, opened_at: new Date().toISOString() })
        .select('id').single();
      if (error || !row) throw dbError(error);
      void db.from('activity').insert({ workspace_id: s.id, user_id: w.userId, text: `Claude creó «${doc.title}»`.slice(0, 300), diagram_id: row.id }).then(() => {}, () => {});
      const layout = lintLayout(doc);
      noteLayout(w, row.id, 'create', layout);
      return data(`Created "${doc.title}" in the workspace "${s.name}" of the eUML account ${w.email}. Tell the user which account and workspace it went to. Open it: ${link(req, row.id)}

${reportText(layout)}`, { id: row.id, link: link(req, row.id), account: w.email, workspace: s.name, stats: statsOf(doc), layout });
    }

    case 'update_diagram': {
      const { row, space } = await diagramFor(w, args.diagram_id, true);
      let previous: EumlDocument | undefined;
      try { previous = parseDocument(row.doc); } catch { previous = undefined; }
      const doc = toDocument(readSpec(args), previous);
      const { data: out, error } = await db.from('diagrams').update({ doc, title: doc.title, stats: statsOf(doc) }).eq('id', row.id).select('version').single();
      if (error || !out) throw dbError(error);
      void db.from('activity').insert({ workspace_id: space.id, user_id: w.userId, text: `Claude editó «${doc.title}»`.slice(0, 300), diagram_id: row.id }).then(() => {}, () => {});
      const layout = lintLayout(doc);
      noteLayout(w, row.id, 'update', layout);
      return data(`Updated "${doc.title}" (version ${out.version}). Link: ${link(req, row.id)}

${reportText(layout)}`, { id: row.id, link: link(req, row.id), version: out.version, stats: statsOf(doc), layout });
    }
  }
  throw new RpcError(-32602, `Unknown tool: ${name}`);
}

// ---------------------------------------------------------------- JSON-RPC

class RpcError extends Error { constructor(public code: number, message: string) { super(message); } }
interface Rpc { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> }

async function dispatch(req: Request, w: Who, m: Rpc) {
  switch (m.method) {
    case 'initialize': {
      const asked = String(m.params?.protocolVersion ?? '');
      return {
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'euml', title: 'eUML', version: '1.0.0', websiteUrl: 'https://euml.dev' },
        instructions: INSTRUCTIONS,
      };
    }
    case 'ping': return {};
    case 'tools/list': return { tools: TOOLS };
    case 'tools/call': {
      const name = String(m.params?.name ?? '');
      const args = (m.params?.arguments ?? {}) as Record<string, unknown>;
      if (!TOOLS.some((t) => t.name === name)) throw new RpcError(-32602, `Unknown tool: ${name}`);
      try {
        return await callTool(req, w, name, args);
      } catch (e) {
        // Los errores de uso vuelven como resultado con isError: así Claude los lee y corrige.
        if (e instanceof ToolError || e instanceof SpecError) return { ...text(e.message), isError: true };
        if (e instanceof Error && e.name === 'ZodError') return { ...text(`The diagram is not valid eUML: ${e.message}`), isError: true };
        throw e;
      }
    }
    case 'resources/list': return { resources: [] };
    case 'prompts/list': return { prompts: [] };
  }
  throw new RpcError(-32601, `Method not found: ${m.method}`);
}

/** POST /mcp: un mensaje JSON-RPC (o una lista). */
export async function mcp(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return reply(null, 204);
  if (req.method !== 'POST') return reply({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Use POST: this server does not open SSE streams.' } }, 405, { allow: 'POST, OPTIONS' });
  const caller = await who(req);
  if (!caller) return unauthorized(req, req.headers.get('authorization') ? 'invalid_token' : 'invalid_request');

  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large.' } }, 413);
  let body: Rpc | Rpc[];
  try { body = JSON.parse(raw); } catch { return reply({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }

  const one = async (m: Rpc) => {
    // Notificaciones y respuestas del cliente: no llevan respuesta.
    if (m.id === undefined || m.id === null || !m.method) return null;
    try {
      return { jsonrpc: '2.0', id: m.id, result: await dispatch(req, caller, m) };
    } catch (e) {
      if (e instanceof RpcError) return { jsonrpc: '2.0', id: m.id, error: { code: e.code, message: e.message } };
      console.error('[mcp]', m.method, e);
      return { jsonrpc: '2.0', id: m.id, error: { code: -32603, message: e instanceof HttpError ? e.code : 'Internal error' } };
    }
  };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(one))).filter(Boolean);
    return out.length ? reply(out) : reply(null, 202);
  }
  const out = await one(body);
  return out ? reply(out) : reply(null, 202);
}
