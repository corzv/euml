// Links para compartir un diagrama (app.euml.dev/s/<id>) y la página que leen las redes para mostrarlo: el título del
// diagrama en og:title y una misma imagen para todos, en español (euml.dev/og/shared.png; no se genera una por diagrama).
// La tabla diagram_shares solo la toca este servidor.
import { supabaseAdmin } from '../clients.js';
import { HttpError } from '../env.js';
import { caller, isUuid, json, readJson, requireUser, roleIn } from '../http.js';

type Access = 'view' | 'edit';
const EDITORS = ['owner', 'admin', 'editor'];
const SITE_URL = (process.env.VITE_SITE_URL ?? 'https://euml.dev').replace(/\/$/, '');
/** La imagen de todos los links (showcase/anatomia/og-compartir.mjs la dibuja). Subir v al cambiarla: las redes la guardan. */
const SHARE_IMAGE = `${SITE_URL}/og/shared.png?v=1`;

const isAccess = (v: unknown): v is Access => v === 'view' || v === 'edit';
const isShareId = (v: unknown): v is string => typeof v === 'string' && /^[0-9A-Za-z]{10}$/.test(v);

/** 10 caracteres base62 al azar (sin sesgo: se descartan los bytes que no caben parejo). */
function newShareId() {
  const abc = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let out = '';
  while (out.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && out.length < 10) out += abc[b % 62];
    }
  }
  return out;
}

/** El diagrama y si quien llama puede compartirlo (dueño, admin o editor de su espacio). */
async function editableDiagram(userId: string, diagramId: unknown) {
  if (!isUuid(diagramId)) throw new HttpError(400, 'invalid_diagram');
  const { data } = await supabaseAdmin().from('diagrams').select('id,workspace_id,deleted_at').eq('id', diagramId).maybeSingle();
  if (!data || data.deleted_at) throw new HttpError(404, 'diagram_not_found');
  const role = await roleIn(data.workspace_id, userId);
  if (!role) throw new HttpError(403, 'not_member');
  if (!EDITORS.includes(role)) throw new HttpError(403, 'share_not_allowed');
  return data as { id: string; workspace_id: string };
}

/** Un link activo con su diagrama (que no esté en la papelera). */
async function activeShare(id: unknown) {
  if (!isShareId(id)) throw new HttpError(404, 'share_not_found');
  const { data } = await supabaseAdmin().from('diagram_shares')
    .select('id,access,diagram_id,created_by,diagrams(title,doc,version,deleted_at)')
    .eq('id', id).is('revoked_at', null).maybeSingle();
  const d = data?.diagrams as unknown as { title: string; doc: unknown; version: number; deleted_at: string | null } | null | undefined;
  if (!data || !d || d.deleted_at) throw new HttpError(404, 'share_not_found');
  return { id: data.id as string, access: data.access as Access, diagramId: data.diagram_id as string, createdBy: data.created_by as string | null, diagram: d };
}

/** Quien llama si trae sesión; sin ella (o con el segundo paso pendiente), nadie: los links de ver no piden cuenta. */
async function maybeUser(req: Request) {
  if (!req.headers.get('authorization')) return null;
  try { return (await caller(req)).user; } catch { return null; }
}

/** POST /api/share/links { diagramId } → { view, edit }: los links activos del diagrama (null si no hay). */
export async function shareLinks(req: Request) {
  const user = await requireUser(req);
  const { diagramId } = await readJson<{ diagramId?: string }>(req);
  const d = await editableDiagram(user.id, diagramId);
  const { data } = await supabaseAdmin().from('diagram_shares').select('id,access').eq('diagram_id', d.id).is('revoked_at', null);
  const of = (a: Access) => data?.find((r) => r.access === a)?.id ?? null;
  return json({ view: of('view'), edit: of('edit') });
}

/** POST /api/share/create { diagramId, access } → { id }: el link activo de ese tipo, o uno nuevo. */
export async function createShare(req: Request) {
  const user = await requireUser(req);
  const { diagramId, access } = await readJson<{ diagramId?: string; access?: string }>(req);
  if (!isAccess(access)) throw new HttpError(400, 'invalid_access');
  const d = await editableDiagram(user.id, diagramId);
  const db = supabaseAdmin();
  const { data: found } = await db.from('diagram_shares').select('id').eq('diagram_id', d.id).eq('access', access).is('revoked_at', null).maybeSingle();
  if (found) return json({ id: found.id });
  for (let i = 0; i < 3; i++) {
    const id = newShareId();
    const { error } = await db.from('diagram_shares').insert({ id, diagram_id: d.id, workspace_id: d.workspace_id, access, created_by: user.id });
    if (!error) return json({ id }, 201);
    // Otra pestaña lo creó al mismo tiempo: se devuelve ese.
    const { data: again } = await db.from('diagram_shares').select('id').eq('diagram_id', d.id).eq('access', access).is('revoked_at', null).maybeSingle();
    if (again) return json({ id: again.id });
  }
  throw new HttpError(500, 'share_create_failed');
}

/** POST /api/share/revoke { diagramId, access }: apaga el link; quien lo tenga ya no entra. */
export async function revokeShare(req: Request) {
  const user = await requireUser(req);
  const { diagramId, access } = await readJson<{ diagramId?: string; access?: string }>(req);
  if (!isAccess(access)) throw new HttpError(400, 'invalid_access');
  const d = await editableDiagram(user.id, diagramId);
  const { error } = await supabaseAdmin().from('diagram_shares').update({ revoked_at: new Date().toISOString() })
    .eq('diagram_id', d.id).eq('access', access).is('revoked_at', null);
  if (error) throw new HttpError(500, 'share_revoke_failed', error.message);
  return json({ ok: true });
}

/** POST /api/share/open { id } → el diagrama del link y si quien lo abre puede editarlo. */
export async function openShare(req: Request) {
  const { id } = await readJson<{ id?: string }>(req);
  const s = await activeShare(id);
  const user = s.access === 'edit' ? await maybeUser(req) : null;
  return json({
    access: s.access, diagramId: s.diagramId, title: s.diagram.title, doc: s.diagram.doc, version: s.diagram.version,
    canEdit: s.access === 'edit' && !!user,
  });
}

const countKeys = (v: unknown) => (v && typeof v === 'object' ? Object.keys(v).length : 0);

/** POST /api/share/save { id, doc } → { version }: guarda en el original desde un link de editar (con sesión). */
export async function saveShared(req: Request) {
  const user = await requireUser(req);
  const { id, doc } = await readJson<{ id?: string; doc?: { title?: unknown; model?: Record<string, unknown>; views?: unknown } }>(req, 2.5 * 1024 * 1024);
  const s = await activeShare(id);
  if (s.access !== 'edit') throw new HttpError(403, 'share_read_only');
  if (!doc || typeof doc !== 'object' || !doc.model || typeof doc.model !== 'object' || !doc.views || typeof doc.views !== 'object') throw new HttpError(400, 'invalid_document');
  const title = (typeof doc.title === 'string' && doc.title.trim() ? doc.title : s.diagram.title).slice(0, 200);
  const stats = { nodes: countKeys(doc.model.elements), edges: countKeys(doc.model.connectors), zones: countKeys(doc.model.zones) };
  const { data, error } = await supabaseAdmin().from('diagrams').update({ doc, stats, title }).eq('id', s.diagramId).select('version').single();
  if (error || !data) throw new HttpError(500, 'share_save_failed', error?.message);
  return json({ version: data.version });
}

// ---------------------------------------------------------------- la página /s/<id>

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const COPY = {
  en: {
    view: 'eUML diagram. Open it to explore it; no account needed.',
    edit: 'You were invited to edit this eUML diagram. Sign in to make changes.',
    missing: 'This link is no longer active.',
    untitled: 'eUML diagram',
  },
  es: {
    view: 'Diagrama eUML. Ábrelo para explorarlo; no necesitas cuenta.',
    edit: 'Te invitaron a editar este diagrama eUML. Entra con tu cuenta para hacer cambios.',
    missing: 'Este link ya no está activo.',
    untitled: 'Diagrama eUML',
  },
} as const;

// El index.html del editor (con los nombres de sus archivos de esta versión), leído una vez por instancia.
let shell: Promise<string> | null = null;
const loadShell = (origin: string) =>
  (shell ??= fetch(`${origin}/index.html`).then((r) => { if (!r.ok) throw new Error(`index ${r.status}`); return r.text(); })
    .catch((e) => { shell = null; throw e; }));

/** GET /api/share/page?id= (vercel.json reescribe /s/<id> aquí): el editor con los metadatos del diagrama para las redes. */
export async function sharePage(req: Request) {
  const url = new URL(req.url);
  const host = req.headers.get('x-forwarded-host') ?? url.host;
  const origin = `${req.headers.get('x-forwarded-proto') ?? url.protocol.replace(':', '')}://${host}`;
  const id = url.searchParams.get('id') ?? '';

  let lang: 'en' | 'es' = /^es\b/i.test(req.headers.get('accept-language') ?? '') ? 'es' : 'en';
  let title: string, description: string;
  const image = SHARE_IMAGE;
  try {
    const s = await activeShare(id);
    // El idioma de quien compartió: es quien escribe el mensaje donde aparece la tarjeta.
    if (s.createdBy) {
      const { data: p } = await supabaseAdmin().from('profiles').select('locale').eq('id', s.createdBy).maybeSingle();
      if (p?.locale === 'es' || p?.locale === 'en') lang = p.locale;
    }
    title = s.diagram.title || COPY[lang].untitled;
    description = COPY[lang][s.access];
  } catch {
    title = COPY[lang].untitled;
    description = COPY[lang].missing;
  }

  const meta = [
    `<title>${esc(title)} | eUML</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="eUML" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(`${origin}/s/${id}`)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ].join('\n    ');

  let html: string;
  try {
    // Se quitan del index.html los metadatos genéricos del editor y van los del diagrama.
    html = (await loadShell(origin))
      .replace(/<title>[\s\S]*?<\/title>/, '')
      .replace(/\s*<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g, '')
      .replace('</head>', `    ${meta}\n  </head>`);
  } catch {
    // Sin el index.html no hay editor que servir; al menos las redes ven la tarjeta y la persona llega al editor.
    html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8" /><meta name="robots" content="noindex" />${meta}<meta http-equiv="refresh" content="0;url=/" /></head><body></body></html>`;
  }
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=60' } });
}
