// Los errores de la base y de la API llegan como códigos en inglés; aquí se dicen en español.

const MESSAGES: Record<string, string> = {
  free_limit: 'El plan Gratis guarda hasta 3 diagramas en la nube. Con Pro Personal no hay límite.',
  team_inactive: 'Para invitar personas el equipo necesita el plan Team activo.',
  seats_full: 'Ya no hay asientos libres. Agrega asientos para invitar a más personas.',
  already_member: 'Esa persona ya está en el equipo.',
  not_admin: 'Solo quien administra el espacio puede hacer esto.',
  not_member: 'No eres parte de ese espacio.',
  not_signed_in: 'Inicia sesión primero.',
  invite_invalid: 'La invitación ya se usó o venció. Pide una nueva.',
  invite_email: 'La invitación es para otro correo. Entra con la cuenta del correo invitado.',
  invite_owner_role: 'No se puede invitar como dueño.',
  owner_cannot_leave: 'El dueño no puede salir del espacio.',
  owner_role_locked: 'El rol de dueño no se cambia.',
  team_name_required: 'El equipo necesita un nombre.',
  already_subscribed: 'Este espacio ya tiene una suscripción. Adminístrala desde Facturación.',
  no_billing: 'Este espacio todavía no tiene facturación.',
  invalid_seats: 'Ese número de asientos no es válido: mínimo 2 y no menos que las personas del equipo.',
  pro_is_personal: 'Pro Personal es para tu espacio Personal.',
  team_needs_team: 'El plan Team es para un equipo.',
  too_many_keys: 'Llegaste al máximo de 10 llaves activas. Revoca alguna para crear otra.',
  server_misconfigured: 'El servidor no está configurado todavía.',
  manual_linking_disabled: 'Conectar otro método todavía no está activado en el servidor.',
  identity_already_exists: 'Esa cuenta ya está conectada a otro usuario de eUML. Entra con ella y desconéctala allá primero.',
  single_identity_not_deletable: 'Es tu único método para entrar: conecta otro antes de quitarlo.',
  email_conflict_identity_not_deletable: 'No se puede quitar: el correo de tu cuenta depende de ese método.',
  same_password: 'La contraseña nueva debe ser distinta de la actual.',
  weak_password: 'Esa contraseña es muy débil. Usa una más larga o menos común.',
  mfa_required: 'Confirma tu acceso con el código de tu app autenticadora.',
  mfa_no_factor: 'Tu cuenta no tiene una app autenticadora activa.',
  mfa_verification_failed: 'El código no es correcto o ya venció. Usa el que muestra tu app ahora.',
  insufficient_aal: 'Confirma tu acceso con el código de tu app autenticadora.',
  reauthentication_needed: 'Te enviamos un código a tu correo para confirmar el cambio.',
  reauthentication_not_valid: 'El código no es correcto o ya venció. Pide otro.',
  over_email_send_rate_limit: 'Ya te enviamos un correo hace poco. Espera un momento antes de pedir otro.',
  otp_expired: 'El código ya venció. Pide otro.',
  mfa_code_invalid: 'El código no es correcto. Revisa el último correo que te llegó.',
  mfa_code_expired: 'El código ya venció. Pide otro.',
  mfa_code_locked: 'Demasiados intentos con ese código. Pide otro.',
  mfa_code_too_soon: 'Ya te enviamos un código hace menos de un minuto. Revisa tu correo (y el spam).',
  mfa_email_off: 'Tu cuenta no usa códigos por correo.',
  mfa_email_on: 'Los códigos por correo ya están activos.',
  'Invalid login credentials': 'El correo o la contraseña no coinciden.',
  'Email not confirmed': 'Confirma tu correo con el enlace que te enviamos y vuelve a entrar.',
  'User already registered': 'Ya hay una cuenta con ese correo. Entra con ella.',
};

/** Mensaje en español para un error de Supabase, de la API o de red. */
export function messageOf(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const code = typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
  if (MESSAGES[raw]) return MESSAGES[raw]!;
  if (MESSAGES[code]) return MESSAGES[code]!;
  if (/password should be at least/i.test(raw)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/failed to fetch|network/i.test(raw)) return 'Sin conexión con el servidor. Revisa tu internet.';
  return raw || 'Algo salió mal.';
}

/** ¿Es el límite del plan Gratis? */
export const isFreeLimit = (e: unknown) => messageOf(e) === MESSAGES.free_limit;
