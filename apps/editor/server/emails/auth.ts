// Plantillas de Supabase Auth (las envía Supabase por SMTP con Resend, desde account@euml.dev). Usan la sintaxis de
// plantillas de Go de Supabase: {{ .ConfirmationURL }}, {{ .Token }}, {{ .Email }}, {{ .NewEmail }}, {{ .OldEmail }},
// {{ .Provider }}, {{ .FactorType }} y {{ .Data }} (user_metadata). scripts/auth-emails.mjs las sube con la API de
// administración.
//
// Idioma: cada plantilla lleva la versión en inglés y la española, y elige con user_metadata.locale (el editor lo guarda
// al registrarse y al cambiar de idioma). Inglés si no hay locale o si .Data no viene.
import { b, btn, callout, code, divider, fallback, h1, kicker, layout, p, rows, small } from './kit.js';

export interface AuthTemplate { subject: string; html: string }
export interface AuthOptions {
  /** Vigencia de los enlaces y códigos de correo (mailer_otp_exp de Supabase), en minutos. */
  otpMinutes: number;
  /** URL del editor, para los enlaces de los avisos de seguridad. */
  appUrl: string;
}
type Lang = 'en' | 'es';

const EMAIL = '{{ .Email }}';
/** Nombres legibles del método (Supabase da "totp", "phone", "github", "google"…). */
const FACTORS: Record<Lang, string> = {
  en: '{{ if eq .FactorType "totp" }}Authenticator app{{ else if eq .FactorType "phone" }}Text message{{ else }}{{ .FactorType }}{{ end }}',
  es: '{{ if eq .FactorType "totp" }}App de autenticación{{ else if eq .FactorType "phone" }}Mensaje de texto{{ else }}{{ .FactorType }}{{ end }}',
};
const PROVIDERS: Record<Lang, string> = {
  en: '{{ if eq .Provider "github" }}GitHub{{ else if eq .Provider "google" }}Google{{ else if eq .Provider "email" }}Email and password{{ else }}{{ .Provider }}{{ end }}',
  es: '{{ if eq .Provider "github" }}GitHub{{ else if eq .Provider "google" }}Google{{ else if eq .Provider "email" }}Correo y contraseña{{ else }}{{ .Provider }}{{ end }}',
};
export const FACTOR = FACTORS.en;
export const PROVIDER = PROVIDERS.en;

/** Pone $es en verdadero si user_metadata.locale es "es". Con `with`, no falla si .Data no viene. */
const LOCALE = '{{ $es := false }}{{ with .Data }}{{ if eq (printf "%v" .locale) "es" }}{{ $es = true }}{{ end }}{{ end }}';
const both = (en: string, es: string) => `${LOCALE}{{ if $es }}${es}{{ else }}${en}{{ end }}`;

/** Las plantillas en un solo idioma (para la vista previa; a Supabase se suben las dos juntas con authTemplates). */
export function templates(lang: Lang, { otpMinutes, appUrl }: AuthOptions): Record<string, AuthTemplate> {
  const w = (en: string, es: string) => (lang === 'es' ? es : en);
  const FACTOR = FACTORS[lang], PROVIDER = PROVIDERS[lang];
  const hi = w('Hi{{ if .Data.full_name }} {{ .Data.full_name }}{{ end }}', 'Hola{{ if .Data.full_name }} {{ .Data.full_name }}{{ end }}');
  const m = otpMinutes;
  const exp = m % 60 === 0
    ? w(`${m / 60} hour${m === 60 ? '' : 's'}`, `${m / 60} hora${m === 60 ? '' : 's'}`)
    : w(`${m} minutes`, `${m} minutos`);
  const link = (href: string, label: string) => `<a href="${href}" style="color:#262624">${label}</a>`;
  const notYou = callout(w("Wasn't you?", '¿No fuiste tú?'), w(
    `Reset your password right away from ${link(appUrl, 'app.euml.dev')} and write to ${link('mailto:support@euml.dev', 'support@euml.dev')}. We'll help you secure your account.`,
    `Restablece tu contraseña ya desde ${link(appUrl, 'app.euml.dev')} y escríbenos a ${link('mailto:support@euml.dev', 'support@euml.dev')}. Te ayudamos a proteger tu cuenta.`));
  const security = { stamp: w('Security', 'Seguridad'), to: EMAIL, reason: w('it is a security notice for your eUML account', 'es un aviso de seguridad de tu cuenta de eUML'), lang };
  const notice = w('Security notice', 'Aviso de seguridad');
  const method = w('Method', 'Método'), account = w('Account', 'Cuenta');
  return {
    confirmation: {
      subject: w('Confirm your email for eUML', 'Confirma tu correo para eUML'),
      html: layout({
        preheader: w('Your code is {{ .Token }}, or confirm with one click.', 'Tu código es {{ .Token }}, o confirma con un clic.'), stamp: w('Account', 'Cuenta'),
        hero: ['confirm', 'Your account goes from pending to active'],
        body: kicker(w('Welcome to eUML', 'Te damos la bienvenida a eUML')) + h1(w("One click and you're in", 'Un clic y listo')) +
          p(w(`${hi}, confirm ${b(EMAIL)} so your diagrams can be saved in the cloud and opened from any computer.`,
            `${hi}, confirma ${b(EMAIL)} para guardar tus diagramas en la nube y abrirlos desde cualquier computadora.`)) +
          btn(w('Confirm email', 'Confirmar correo'), '{{ .ConfirmationURL }}') + divider(w('or enter this code', 'o escribe este código')) +
          code('{{ .Token }}', w('Type it in the window where you signed up.', 'Escríbelo en la ventana donde te registraste.')) + fallback('{{ .ConfirmationURL }}', lang),
        note: w(`The link and the code expire in ${exp}. If you didn't create an eUML account, ignore this email and nothing will happen.`,
          `El enlace y el código vencen en ${exp}. Si no creaste una cuenta de eUML, ignora este correo y no pasará nada.`),
        to: EMAIL, reason: w('someone signed up for eUML with this address', 'alguien se registró en eUML con esta dirección'), lang,
      }),
    },
    recovery: {
      subject: w('Reset your eUML password', 'Restablece tu contraseña de eUML'),
      html: layout({
        preheader: w(`Choose a new password. The link is valid for ${exp}.`, `Elige una contraseña nueva. El enlace sirve por ${exp}.`), stamp: w('Security', 'Seguridad'),
        hero: ['recovery', 'From locked out to a new password'],
        body: kicker(w('Password reset', 'Restablecer contraseña')) + h1(w('Choose a new password', 'Elige una contraseña nueva')) +
          p(w(`Someone asked to reset the password for ${b(EMAIL)}. If it was you, pick a new one below.`,
            `Alguien pidió restablecer la contraseña de ${b(EMAIL)}. Si fuiste tú, elige una nueva aquí abajo.`)) +
          btn(w('Reset password', 'Restablecer contraseña'), '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}', lang),
        note: w(`The link works once and expires in ${exp}. Wasn't you? Ignore this email: your password doesn't change unless you open the link.`,
          `El enlace sirve una vez y vence en ${exp}. ¿No fuiste tú? Ignora este correo: tu contraseña no cambia si no abres el enlace.`),
        to: EMAIL, reason: w('a password reset was requested for this address', 'se pidió restablecer la contraseña de esta dirección'), lang,
      }),
    },
    magic_link: {
      subject: w('Your eUML sign-in link', 'Tu enlace para entrar a eUML'),
      html: layout({
        preheader: w('Sign in with one click, or use the code {{ .Token }}.', 'Entra con un clic, o usa el código {{ .Token }}.'), stamp: w('Account', 'Cuenta'),
        hero: ['magic', 'From signed out to signed in'],
        body: kicker(w('Sign in', 'Entrar')) + h1(w('Your sign-in link', 'Tu enlace para entrar')) +
          p(w(`Use the button to sign in to eUML as ${b(EMAIL)}. No password needed.`, `Usa el botón para entrar a eUML como ${b(EMAIL)}. No hace falta contraseña.`)) +
          btn(w('Sign in to eUML', 'Entrar a eUML'), '{{ .ConfirmationURL }}') + divider(w('or enter this code', 'o escribe este código')) +
          code('{{ .Token }}', w('Type it in the window where you asked to sign in.', 'Escríbelo en la ventana donde pediste entrar.')) + fallback('{{ .ConfirmationURL }}', lang),
        note: w(`The link and the code work once and expire in ${exp}. If you didn't ask to sign in, ignore this email.`,
          `El enlace y el código sirven una vez y vencen en ${exp}. Si no pediste entrar, ignora este correo.`),
        to: EMAIL, reason: w('a sign-in link was requested for this address', 'se pidió un enlace para entrar con esta dirección'), lang,
      }),
    },
    email_change: {
      subject: w('Confirm your new email for eUML', 'Confirma tu correo nuevo para eUML'),
      html: layout({
        preheader: w('Confirm the change to {{ .NewEmail }}.', 'Confirma el cambio a {{ .NewEmail }}.'), stamp: w('Account', 'Cuenta'),
        hero: ['email-change', 'Your account email changes to a new address'],
        body: kicker(w('Email change', 'Cambio de correo')) + h1(w('Confirm your new email', 'Confirma tu correo nuevo')) +
          p(w('You asked to change the email of your eUML account. Confirm it to finish.', 'Pediste cambiar el correo de tu cuenta de eUML. Confírmalo para terminar.')) +
          rows([[w('Current', 'Actual'), EMAIL], [w('New', 'Nuevo'), '{{ .NewEmail }}']]) +
          btn(w('Confirm change', 'Confirmar cambio'), '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}', lang),
        note: w(`The link expires in ${exp}. If you didn't ask for this change, ignore this email and your address stays the same.`,
          `El enlace vence en ${exp}. Si no pediste este cambio, ignora este correo y tu dirección se queda igual.`),
        to: EMAIL, reason: w('an email change was requested for your eUML account', 'se pidió cambiar el correo de tu cuenta de eUML'), lang,
      }),
    },
    invite: {
      subject: w("You're invited to eUML", 'Te invitaron a eUML'),
      html: layout({
        preheader: w('Accept the invitation and set up your account.', 'Acepta la invitación y prepara tu cuenta.'), stamp: w('Invitation', 'Invitación'),
        hero: ['welcome', 'From invited to member'],
        body: kicker(w('Invitation', 'Invitación')) + h1(w("You're invited to eUML", 'Te invitaron a eUML')) +
          p(w(`An account was created for ${b(EMAIL)}. Accept the invitation to set your password and start drawing your systems.`,
            `Se creó una cuenta para ${b(EMAIL)}. Acepta la invitación para elegir tu contraseña y empezar a dibujar tus sistemas.`)) +
          btn(w('Accept invitation', 'Aceptar invitación'), '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}', lang),
        note: w(`The invitation expires in ${exp}. Not expecting it? Ignore this email.`, `La invitación vence en ${exp}. ¿No la esperabas? Ignora este correo.`),
        to: EMAIL, reason: w('you were invited to eUML', 'te invitaron a eUML'), lang,
      }),
    },
    reauthentication: {
      subject: w('{{ .Token }} is your eUML verification code', '{{ .Token }} es tu código de verificación de eUML'),
      html: layout({
        preheader: w('Use this code to confirm the change to your account.', 'Usa este código para confirmar el cambio en tu cuenta.'), stamp: w('Security', 'Seguridad'),
        hero: ['reauth', 'A change is verified with a one-time code'],
        body: kicker(w('Verification code', 'Código de verificación')) + h1(w('Confirm it’s you', 'Confirma que eres tú')) +
          p(w('Enter this code in eUML to confirm a change to your account, like a new password.', 'Escribe este código en eUML para confirmar un cambio en tu cuenta, como una contraseña nueva.')) +
          code('{{ .Token }}', w(`It expires in ${exp} and works once.`, `Vence en ${exp} y sirve una sola vez.`)),
        note: w("Didn't try to change anything? Someone may know your password: change it and write to support@euml.dev.",
          '¿No intentaste cambiar nada? Alguien podría saber tu contraseña: cámbiala y escríbenos a support@euml.dev.'),
        to: EMAIL, reason: w('a change to your eUML account needs confirmation', 'un cambio en tu cuenta de eUML necesita confirmación'), lang,
      }),
    },

    // Avisos de seguridad (Supabase los envía después del cambio).
    password_changed_notification: {
      subject: w('Your eUML password was changed', 'Se cambió tu contraseña de eUML'),
      html: layout({
        preheader: w('If it was you, there is nothing else to do.', 'Si fuiste tú, no tienes que hacer nada más.'), ...security, hero: ['password-changed', 'Your password was updated'],
        body: kicker(notice) + h1(w('Your password was changed', 'Se cambió tu contraseña')) +
          p(w(`The password for ${b(EMAIL)} was just changed. If it was you, there is nothing else to do.`, `La contraseña de ${b(EMAIL)} se acaba de cambiar. Si fuiste tú, no tienes que hacer nada más.`)) + notYou,
      }),
    },
    email_changed_notification: {
      subject: w('Your eUML email was changed', 'Se cambió tu correo de eUML'),
      html: layout({
        preheader: w('Your account now uses {{ .Email }}.', 'Tu cuenta ahora usa {{ .Email }}.'), ...security, hero: ['email-changed', 'Your account email changed'],
        body: kicker(notice) + h1(w('Your email was changed', 'Se cambió tu correo')) +
          p(w('The email of your eUML account was changed. From now on you sign in with the new address.', 'Se cambió el correo de tu cuenta de eUML. Desde ahora entras con la dirección nueva.')) +
          rows([[w('Before', 'Antes'), '{{ .OldEmail }}'], [w('Now', 'Ahora'), EMAIL]]) + notYou,
      }),
    },
    identity_linked_notification: {
      subject: w('A sign-in method was added to your eUML account', 'Se agregó un método para entrar a tu cuenta de eUML'),
      html: layout({
        preheader: w(`You can now sign in with ${PROVIDER}.`, `Ya puedes entrar con ${PROVIDER}.`), ...security, hero: ['identity-linked', 'A sign-in method was linked'],
        body: kicker(notice) + h1(w('New sign-in method', 'Nuevo método para entrar')) +
          p(w(`You can now sign in to ${b(EMAIL)} with another method.`, `Ya puedes entrar a ${b(EMAIL)} con otro método.`)) +
          rows([[method, PROVIDER], [account, EMAIL]]) +
          small(w('You can manage your sign-in methods in Settings, Security.', 'Puedes administrar tus métodos para entrar en Ajustes, Seguridad.')) + notYou,
      }),
    },
    identity_unlinked_notification: {
      subject: w('A sign-in method was removed from your eUML account', 'Se quitó un método para entrar a tu cuenta de eUML'),
      html: layout({
        preheader: w(`${PROVIDER} no longer signs in to your account.`, `${PROVIDER} ya no sirve para entrar a tu cuenta.`), ...security, hero: ['identity-unlinked', 'A sign-in method was unlinked'],
        body: kicker(notice) + h1(w('Sign-in method removed', 'Se quitó un método para entrar')) +
          p(w(`One way to sign in to ${b(EMAIL)} was removed.`, `Se quitó una forma de entrar a ${b(EMAIL)}.`)) +
          rows([[method, PROVIDER], [account, EMAIL]]) + notYou,
      }),
    },
    mfa_factor_enrolled_notification: {
      subject: w('Two-step verification was added to your eUML account', 'Se activó la verificación en dos pasos en tu cuenta de eUML'),
      html: layout({
        preheader: w('Your account now asks for a second step when you sign in.', 'Ahora tu cuenta pide un segundo paso al entrar.'), ...security, hero: ['mfa-on', 'Your account now has a second factor'],
        body: kicker(notice) + h1(w('Two-step verification is on', 'Verificación en dos pasos activa')) +
          p(w(`From now on, signing in to ${b(EMAIL)} asks for a code after your password.`, `Desde ahora, para entrar a ${b(EMAIL)} te pediremos un código después de tu contraseña.`)) +
          rows([[method, FACTOR], [account, EMAIL]]) + notYou,
      }),
    },
    mfa_factor_unenrolled_notification: {
      subject: w('A verification method was removed from your eUML account', 'Se quitó un método de verificación de tu cuenta de eUML'),
      html: layout({
        preheader: w('One of your two-step verification methods was removed.', 'Se quitó uno de tus métodos de verificación en dos pasos.'), ...security, hero: ['mfa-off', 'A second factor was removed'],
        body: kicker(notice) + h1(w('Verification method removed', 'Se quitó un método de verificación')) +
          p(w(`A two-step verification method was removed from ${b(EMAIL)}.`, `Se quitó un método de verificación en dos pasos de ${b(EMAIL)}.`)) +
          rows([[method, FACTOR], [account, EMAIL]]) + notYou,
      }),
    },
  };
}

/** Claves de Supabase: mailer_subjects_<k> y mailer_templates_<k>_content. Cada una con su versión en inglés y en español. */
export function authTemplates(o: AuthOptions): Record<string, AuthTemplate> {
  const en = templates('en', o), es = templates('es', o);
  return Object.fromEntries(Object.keys(en).map((k) => [k, {
    subject: both(en[k]!.subject, es[k]!.subject),
    html: both(en[k]!.html, es[k]!.html),
  }]));
}

/** Avisos que se encienden (mailer_notifications_<k>_enabled). El de teléfono queda apagado: eUML no usa teléfono. */
export const NOTIFICATIONS = { password_changed: true, email_changed: true, identity_linked: true, identity_unlinked: true, mfa_factor_enrolled: true, mfa_factor_unenrolled: true, phone_changed: false };
