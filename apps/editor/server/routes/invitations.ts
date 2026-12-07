// Correo de invitación a un equipo. La invitación la crea la RPC invite_member desde el editor (valida rol, plan y
// asientos); aquí solo se envía el correo, después de comprobar que quien llama administra el espacio.
import { supabaseAdmin } from '../clients.js';
import { sendEmail } from '../email.js';
import { invitationEmail, localeOf } from '../emails/platform.js';
import { env, HttpError } from '../env.js';
import { isUuid, json, readJson, requireUser, roleIn } from '../http.js';

/** POST /api/invitations/email { workspaceId, token } → { sent: true } */
export async function emailInvitation(req: Request) {
  const user = await requireUser(req);
  const body = await readJson<{ workspaceId?: string; token?: string }>(req);
  if (!isUuid(body.workspaceId) || typeof body.token !== 'string' || !/^[0-9a-f]{48}$/.test(body.token)) throw new HttpError(400, 'invalid_request');
  const role = await roleIn(body.workspaceId, user.id);
  if (role !== 'owner' && role !== 'admin') throw new HttpError(403, 'not_admin');

  const db = supabaseAdmin();
  const { data: inv } = await db.from('invitations').select('email, role, expires_at, accepted_at')
    .eq('workspace_id', body.workspaceId).eq('token', body.token).maybeSingle<{ email: string; role: string; expires_at: string; accepted_at: string | null }>();
  if (!inv || inv.accepted_at || new Date(inv.expires_at) < new Date()) throw new HttpError(404, 'invitation_not_found');

  const [{ data: ws }, { data: me }, { count }] = await Promise.all([
    db.from('workspaces').select('name').eq('id', body.workspaceId).single<{ name: string }>(),
    db.from('profiles').select('name, locale').eq('id', user.id).maybeSingle<{ name: string; locale: string }>(),
    db.from('workspace_members').select('user_id', { count: 'exact', head: true }).eq('workspace_id', body.workspaceId),
  ]);
  const inviter = me?.name?.trim() || (user.user_metadata?.full_name as string | undefined)?.trim() || user.email || 'A teammate';
  const mail = invitationEmail({
    to: inv.email, inviter, workspace: ws?.name ?? 'your team', role: inv.role, members: count ?? 1,
    expires: new Date(inv.expires_at), link: `${env.appUrl}/?invite=${body.token}`,
    // Quien recibe la invitación quizá aún no tiene cuenta: va en el idioma de quien invita.
    lang: localeOf(me?.locale),
  });
  // Las respuestas van a quien invitó.
  await sendEmail({ to: inv.email, ...mail, replyTo: user.email ?? undefined, tags: [{ name: 'type', value: 'team_invite' }], idempotencyKey: `invite-${body.token}` });
  return json({ sent: true });
}
