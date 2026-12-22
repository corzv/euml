import { t } from '../i18n';
// Los errores de la base y de la API llegan como códigos en inglés; aquí se dicen en español.

const MESSAGES: Record<string, string> = {
  free_limit: t('El plan Gratis guarda hasta 3 diagramas en la nube. Con Pro Personal no hay límite.'),
  team_inactive: t('Para invitar personas el equipo necesita el plan Team activo.'),
  seats_full: t('Ya no hay asientos libres. Agrega asientos para invitar a más personas.'),
  already_member: t('Esa persona ya está en el equipo.'),
  not_admin: t('Solo quien administra el espacio puede hacer esto.'),
  not_member: t('No eres parte de ese espacio.'),
  not_signed_in: t('Inicia sesión primero.'),
  invite_invalid: t('La invitación ya se usó o venció. Pide una nueva.'),
  invite_email: t('La invitación es para otro correo. Entra con la cuenta del correo invitado.'),
  invite_owner_role: t('No se puede invitar como dueño.'),
  owner_cannot_leave: t('El dueño no puede salir del espacio.'),
  owner_role_locked: t('El rol de dueño no se cambia.'),
  team_name_required: t('El equipo necesita un nombre.'),
  already_subscribed: t('Este espacio ya tiene una suscripción. Adminístrala desde Facturación.'),
  no_billing: t('Este espacio todavía no tiene facturación.'),
  invalid_seats: t('Ese número de asientos no es válido: mínimo 2 y no menos que las personas del equipo.'),
  pro_is_personal: t('Pro Personal es para tu espacio Personal.'),
  team_needs_team: t('El plan Team es para un equipo.'),
  too_many_keys: t('Llegaste al máximo de 10 llaves activas. Revoca alguna para crear otra.'),
  server_misconfigured: t('El servidor no está configurado todavía.'),
  manual_linking_disabled: t('Conectar otro método todavía no está activado en el servidor.'),
  identity_already_exists: t('Esa cuenta ya está conectada a otro usuario de eUML. Entra con ella y desconéctala allá primero.'),
  single_identity_not_deletable: t('Es tu único método para entrar: conecta otro antes de quitarlo.'),
  email_conflict_identity_not_deletable: t('No se puede quitar: el correo de tu cuenta depende de ese método.'),
  same_password: t('La contraseña nueva debe ser distinta de la actual.'),
  weak_password: t('Esa contraseña es muy débil. Usa una más larga o menos común.'),
  mfa_required: t('Confirma tu acceso con el código de tu app autenticadora.'),
  mfa_no_factor: t('Tu cuenta no tiene una app autenticadora activa.'),
  mfa_verification_failed: t('El código no es correcto o ya venció. Usa el que muestra tu app ahora.'),
  insufficient_aal: t('Confirma tu acceso con el código de tu app autenticadora.'),
  reauthentication_needed: t('Te enviamos un código a tu correo para confirmar el cambio.'),
  reauthentication_not_valid: t('El código no es correcto o ya venció. Pide otro.'),
  over_email_send_rate_limit: t('Ya te enviamos un correo hace poco. Espera un momento antes de pedir otro.'),
  otp_expired: t('El código ya venció. Pide otro.'),
  mfa_code_invalid: t('El código no es correcto. Revisa el último correo que te llegó.'),
  mfa_code_expired: t('El código ya venció. Pide otro.'),
  mfa_code_locked: t('Demasiados intentos con ese código. Pide otro.'),
  mfa_code_too_soon: t('Ya te enviamos un código hace menos de un minuto. Revisa tu correo (y el spam).'),
  mfa_email_off: t('Tu cuenta no usa códigos por correo.'),
  mfa_email_on: t('Los códigos por correo ya están activos.'),
  share_not_found: t('Ese link ya no está activo o no existe.'),
  share_not_allowed: t('Solo quien puede editar este diagrama puede compartirlo.'),
  share_read_only: t('Este link es solo para ver.'),
  diagram_not_found: t('Ese diagrama ya no existe o está en la papelera.'),
  share_save_failed: t('No se pudieron guardar tus cambios en el diagrama compartido. Vuelve a intentarlo.'),
  invalid_document: t('El diagrama no es válido.'),
  'Invalid login credentials': t('El correo o la contraseña no coinciden.'),
  'Email not confirmed': t('Confirma tu correo con el enlace que te enviamos y vuelve a entrar.'),
  'User already registered': t('Ya hay una cuenta con ese correo. Entra con ella.'),
};

/** Mensaje en español para un error de Supabase, de la API o de red. */
export function messageOf(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  if (MESSAGES[raw]) return MESSAGES[raw]!;
  if (MESSAGES[code]) return MESSAGES[code]!;
  if (/password should be at least/i.test(raw)) return t('La contraseña debe tener al menos 8 caracteres.');
  if (/failed to fetch|network/i.test(raw)) return t('Sin conexión con el servidor. Revisa tu internet.');
  return raw || t('Algo salió mal.');
}

/** ¿La cuenta existe pero falta confirmar el correo? */
export const isUnconfirmed = (e: unknown) => {
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  return code === 'email_not_confirmed' || message === 'Email not confirmed';
};

/** ¿Es el límite del plan Gratis? */
export const isFreeLimit = (e: unknown) => messageOf(e) === MESSAGES.free_limit;
