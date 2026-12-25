// Todas las rutas de /api en una sola función de Vercel: en el plan gratuito cuenta cada función, y así la API pública
// y el MCP se agregan como rutas nuevas sin crear funciones. Los manejadores usan Request y Response de la API web,
// así que corren igual en Vercel, en el dev server de Vite (vite.config.ts) o en otro proveedor.
// Sentry va primero: se inicia antes de que carguen las rutas.
import { Sentry, withSentry } from './sentry.js';
import { HttpError } from './env.js';
import { corsHeaders, json } from './http.js';
import { checkout, portal, seats } from './routes/billing.js';
import { emailInvitation } from './routes/invitations.js';
import { createKey } from './routes/keys.js';
import { disableEmailMfa, mfaStatus, removeTotp, sendEmailCode, verifyEmailCode } from './routes/mfa.js';
import { createShare, openShare, revokeShare, saveShared, shareLinks, sharePage } from './routes/share.js';
import { stripeWebhook } from './routes/stripe-webhook.js';
import { resendWebhook } from './routes/resend-webhook.js';
import * as admin from './routes/admin.js';
import * as sections from './routes/admin-sections.js';
import { ingest, logRequest, noteRelease } from './track.js';
import { mcp, protectedResource } from './routes/mcp.js';

type Handler = (req: Request) => Promise<Response> | Response;
const routes: Record<string, Partial<Record<string, Handler>>> = {
  '/api/health': { GET: () => json({ ok: true, service: 'euml-api' }) },
  '/api/billing/checkout': { POST: checkout },
  '/api/billing/portal': { POST: portal },
  '/api/billing/seats': { POST: seats },
  '/api/stripe/webhook': { POST: stripeWebhook },
  '/api/keys': { POST: createKey },
  '/api/invitations/email': { POST: emailInvitation },
  '/api/mfa/status': { POST: mfaStatus },
  '/api/mfa/email/send': { POST: sendEmailCode },
  '/api/mfa/email/verify': { POST: verifyEmailCode },
  '/api/mfa/email/disable': { POST: disableEmailMfa },
  '/api/mfa/totp/remove': { POST: removeTotp },
  // Links para compartir: /s/<id> llega a share/page (vercel.json), que sirve el editor con los metadatos para las redes.
  '/api/share/links': { POST: shareLinks },
  '/api/share/create': { POST: createShare },
  '/api/share/revoke': { POST: revokeShare },
  '/api/share/open': { POST: openShare },
  '/api/share/save': { POST: saveShared },
  '/api/share/page': { GET: sharePage },
  // Analítica propia: la landing (por su api/e.ts) y el editor mandan aquí sus visitas y eventos.
  '/api/e': { POST: ingest },
  '/api/resend/webhook': { POST: resendWebhook },
  // Super admin (admin.euml.dev).
  '/api/admin/me': { POST: admin.adminMe },
  '/api/admin/overview': { POST: admin.adminOverview },
  '/api/admin/traffic': { POST: admin.adminTraffic },
  '/api/admin/editor': { POST: admin.adminEditor },
  '/api/admin/api': { POST: admin.adminApi },
  '/api/admin/emails': { POST: admin.adminEmails },
  '/api/admin/users': { POST: admin.adminUsers },
  '/api/admin/user': { POST: admin.adminUser },
  '/api/admin/list': { POST: admin.adminList },
  '/api/admin/visitor': { POST: admin.adminVisitor },
  '/api/admin/person': { POST: admin.adminPerson },
  '/api/admin/faces': { POST: admin.adminFaces },
  '/api/admin/note': { POST: admin.saveNote },
  '/api/admin/crowd': { POST: sections.adminCrowd },
  '/api/admin/product': { POST: sections.adminProduct },
  '/api/admin/search': { POST: sections.adminSearch },
  '/api/admin/revenue': { POST: sections.adminRevenue },
  '/api/admin/health': { POST: sections.adminHealth },
  '/api/admin/issue': { POST: sections.adminIssue },
  '/api/admin/mailbox': { POST: sections.adminMailbox },
  '/api/admin/mail': { POST: sections.adminMail },
  '/api/admin/mail/resend': { POST: sections.resendMail },
  '/api/admin/templates': { POST: sections.adminTemplates },
  '/api/admin/user/ban': { POST: admin.banUser },
  '/api/admin/user/delete': { POST: admin.deleteUser },
  '/api/admin/user/signout': { POST: admin.signOutUser },
  '/api/admin/grant': { POST: admin.grantPlan },
  '/api/admin/grant/revoke': { POST: admin.revokeGrant },
  '/api/admin/keys/revoke': { POST: admin.revokeKey },
  '/api/admin/admins': { POST: admin.admins },
  '/api/admin/alerts': { POST: admin.alerts },
  '/api/admin/settings': { POST: admin.settings },
  '/api/admin/audit': { POST: admin.auditLog },
  // Servidor MCP (app.euml.dev/mcp, el conector de Claude) y sus metadatos de OAuth (RFC 9728), en
  // app.euml.dev/.well-known/oauth-protected-resource; vercel.json reescribe las dos rutas públicas hasta aquí.
  '/api/mcp': { POST: mcp, GET: mcp, DELETE: mcp },
  '/api/well-known/oauth-protected-resource': { GET: protectedResource },
};
/** Rutas que llaman clientes de cualquier origen (Claude y otros clientes MCP): CORS abierto, sin cookies. */
const OPEN_PATHS = new Set(['/api/mcp', '/api/well-known/oauth-protected-resource']);

export async function handle(req: Request): Promise<Response> {
  // En Vercel la ruta llega en ?__path (vercel.json); en el dev server de Vite, tal cual en la URL.
  const url = new URL(req.url);
  const rewritten = url.searchParams.get('__path');
  const path = (rewritten !== null ? `/api/${rewritten}` : url.pathname).replace(/\/+$/, '') || '/';
  const open = OPEN_PATHS.has(path);
  const cors = open ? {} : corsHeaders(req);
  if (req.method === 'OPTIONS') return open ? mcp(req) : new Response(null, { status: 204, headers: cors });
  const route = routes[path];
  const fn = route?.[req.method];
  noteRelease();
  const t0 = performance.now();
  // Cada llamada queda en el registro del panel (menos la analítica y el chequeo de salud), después de responder.
  const log = (status: number, error?: string) => {
    if (path !== '/api/e' && path !== '/api/health') logRequest(req, route ? path : '/api/(unknown)', status, performance.now() - t0, error);
  };
  return withSentry(req, route ? path : '/api/(unknown)', async () => {
    try {
      if (!route) throw new HttpError(404, 'not_found');
      if (!fn) throw new HttpError(405, 'method_not_allowed');
      const res = await fn(req);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      log(res.status);
      return res;
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status >= 500) {
          console.error(`[api] ${req.method} ${path}: ${e.code}`, e.message);
          Sentry.captureException(e, { tags: { code: e.code } });
        }
        log(e.status, e.code);
        return json({ error: e.code, message: e.message }, e.status, cors);
      }
      console.error(`[api] ${req.method} ${path}`, e);
      Sentry.captureException(e);
      log(500, 'internal_error');
      return json({ error: 'internal_error' }, 500, cors);
    }
  });
}
