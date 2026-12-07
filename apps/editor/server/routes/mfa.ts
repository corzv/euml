// Segundo paso por correo. Supabase no lo trae como factor (solo app y teléfono): la API envía un código de 6 dígitos,
// lo comprueba y marca la sesión como verificada en mfa_email_sessions, que private.mfa_ok() y caller() consultan.
// La marca de que la cuenta lo usa es app_metadata.mfa_email; solo esta API la escribe.
import { supabaseAdmin } from '../clients.js';
import { sendEmail } from '../email.js';
import { emailCodeEmail, emailMfaChangedEmail } from '../emails/platform.js';
import { env, HttpError } from '../env.js';
import { caller, json, readJson } from '../http.js';

const MINUTES = 10, MAX_ATTEMPTS = 5, RESEND_AFTER = 60_000;
const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const hash = async (sessionId: string, code: string) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sessionId}:${code}`)));
const sixDigits = () => String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, '0');
type Purpose = 'signin' | 'enable';

/** POST /api/mfa/status → { totp, email, done }: qué segundo paso pide la cuenta y si esta sesión ya lo dio. */
export async function mfaStatus(req: Request) {
  const { mfa } = await caller(req, { allowPendingMfa: true });
  return json(mfa);
}

/** POST /api/mfa/email/send { purpose } → { sent, email }. signin: al entrar; enable: para activarlo (con la sesión completa). */
export async function sendEmailCode(req: Request) {
  const body = await readJson<{ purpose?: Purpose }>(req);
  const purpose: Purpose = body.purpose === 'enable' ? 'enable' : 'signin';
  const c = await caller(req, { allowPendingMfa: purpose === 'signin' });
  if (purpose === 'signin' && !c.mfa.email) throw new HttpError(400, 'mfa_email_off');
  if (purpose === 'signin' && c.mfa.done) return json({ sent: false, done: true });
  if (purpose === 'enable' && c.mfa.email) throw new HttpError(400, 'mfa_email_on');
  if (!c.sessionId || !c.user.email) throw new HttpError(400, 'invalid_session');

  const db = supabaseAdmin();
  const { data: prev } = await db.from('mfa_email_codes').select('sent_at, purpose').eq('session_id', c.sessionId).maybeSingle<{ sent_at: string; purpose: string }>();
  if (prev && prev.purpose === purpose && Date.now() - Date.parse(prev.sent_at) < RESEND_AFTER) throw new HttpError(429, 'mfa_code_too_soon');

  const code = sixDigits();
  const { error } = await db.from('mfa_email_codes').upsert({
    session_id: c.sessionId, user_id: c.user.id, purpose, code_hash: await hash(c.sessionId, code), attempts: 0,
    sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + MINUTES * 60_000).toISOString(),
  });
  if (error) throw new HttpError(500, 'mfa_code_failed', error.message);
  const mail = emailCodeEmail({ to: c.user.email, code, purpose, minutes: MINUTES });
  await sendEmail({ to: c.user.email, ...mail, tags: [{ name: 'type', value: `mfa_email_${purpose}` }] });
  return json({ sent: true, email: c.user.email });
}

/** POST /api/mfa/email/verify { code, purpose } → { ok }. Al entrar marca la sesión; al activar, también la cuenta. */
export async function verifyEmailCode(req: Request) {
  const body = await readJson<{ code?: string; purpose?: Purpose }>(req);
  const purpose: Purpose = body.purpose === 'enable' ? 'enable' : 'signin';
  const c = await caller(req, { allowPendingMfa: purpose === 'signin' });
  const code = String(body.code ?? '').replace(/\D/g, '');
  if (code.length !== 6) throw new HttpError(400, 'mfa_code_invalid');

  const db = supabaseAdmin();
  const { data: row } = await db.from('mfa_email_codes').select('purpose, code_hash, attempts, expires_at').eq('session_id', c.sessionId)
    .maybeSingle<{ purpose: string; code_hash: string; attempts: number; expires_at: string }>();
  if (!row || row.purpose !== purpose || Date.parse(row.expires_at) < Date.now()) throw new HttpError(400, 'mfa_code_expired');
  if (row.attempts >= MAX_ATTEMPTS) throw new HttpError(429, 'mfa_code_locked');
  if (row.code_hash !== await hash(c.sessionId, code)) {
    await db.from('mfa_email_codes').update({ attempts: row.attempts + 1 }).eq('session_id', c.sessionId);
    throw new HttpError(400, 'mfa_code_invalid');
  }
  await db.from('mfa_email_codes').delete().eq('session_id', c.sessionId);

  if (purpose === 'enable') {
    const { error } = await db.auth.admin.updateUserById(c.user.id, { app_metadata: { ...c.user.app_metadata, mfa_email: true } });
    if (error) throw new HttpError(500, 'mfa_enable_failed', error.message);
  }
  // La sesión actual queda verificada: al entrar, porque acertó; al activar, porque ya tenía acceso completo.
  const { error } = await db.from('mfa_email_sessions').upsert({ session_id: c.sessionId, user_id: c.user.id });
  if (error) throw new HttpError(500, 'mfa_session_failed', error.message);
  if (purpose === 'enable' && c.user.email) {
    const mail = emailMfaChangedEmail({ to: c.user.email, on: true, appUrl: env.appUrl });
    await sendEmail({ to: c.user.email, ...mail, tags: [{ name: 'type', value: 'mfa_email_on' }] }).catch((e) => console.error('[mfa] aviso', e));
  }
  return json({ ok: true });
}

/** POST /api/mfa/email/disable → { ok }. Con la sesión completa. */
export async function disableEmailMfa(req: Request) {
  const c = await caller(req);
  if (!c.mfa.email) return json({ ok: true });
  const db = supabaseAdmin();
  const { error } = await db.auth.admin.updateUserById(c.user.id, { app_metadata: { ...c.user.app_metadata, mfa_email: false } });
  if (error) throw new HttpError(500, 'mfa_disable_failed', error.message);
  // Las demás sesiones marcadas por correo se olvidan; la actual sigue (si la cuenta tiene app, no se queda fuera).
  await db.from('mfa_email_sessions').delete().eq('user_id', c.user.id).neq('session_id', c.sessionId);
  if (c.user.email) {
    const mail = emailMfaChangedEmail({ to: c.user.email, on: false, appUrl: env.appUrl });
    await sendEmail({ to: c.user.email, ...mail, tags: [{ name: 'type', value: 'mfa_email_off' }] }).catch((e) => console.error('[mfa] aviso', e));
  }
  return json({ ok: true });
}
