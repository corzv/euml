// Plantillas de Supabase Auth (las envía Supabase por SMTP con Resend, desde account@euml.dev). Usan la sintaxis de
// plantillas de Go de Supabase: {{ .ConfirmationURL }}, {{ .Token }}, {{ .Email }}, {{ .NewEmail }}, {{ .OldEmail }},
// {{ .Provider }} y {{ .FactorType }}. scripts/auth-emails.mjs las sube con la API de administración.
import { b, btn, callout, code, divider, fallback, h1, kicker, layout, p, rows, small } from './kit.js';

export interface AuthTemplate { subject: string; html: string }
export interface AuthOptions {
  /** Vigencia de los enlaces y códigos de correo (mailer_otp_exp de Supabase), en minutos. */
  otpMinutes: number;
  /** URL del editor, para los enlaces de los avisos de seguridad. */
  appUrl: string;
}

const EMAIL = '{{ .Email }}';
/** Nombres legibles del método (Supabase da "totp", "phone", "github", "google"…). */
export const FACTOR = '{{ if eq .FactorType "totp" }}Authenticator app{{ else if eq .FactorType "phone" }}Text message{{ else }}{{ .FactorType }}{{ end }}';
export const PROVIDER = '{{ if eq .Provider "github" }}GitHub{{ else if eq .Provider "google" }}Google{{ else if eq .Provider "email" }}Email and password{{ else }}{{ .Provider }}{{ end }}';
const hi = 'Hi{{ if .Data.full_name }} {{ .Data.full_name }}{{ end }}';
const minutes = (m: number) => (m % 60 === 0 ? `${m / 60} hour${m === 60 ? '' : 's'}` : `${m} minutes`);
const notYou = (appUrl: string) => callout("Wasn't you?",
  `Reset your password right away from <a href="${appUrl}" style="color:#262624">app.euml.dev</a> and write to <a href="mailto:support@euml.dev" style="color:#262624">support@euml.dev</a>. We'll help you secure your account.`);

/** Claves de Supabase: mailer_subjects_<k> y mailer_templates_<k>_content. */
export function authTemplates({ otpMinutes, appUrl }: AuthOptions): Record<string, AuthTemplate> {
  const exp = minutes(otpMinutes);
  const security = { stamp: 'Security', to: EMAIL, reason: 'it is a security notice for your eUML account' };
  return {
    confirmation: {
      subject: 'Confirm your email for eUML',
      html: layout({
        preheader: 'Your code is {{ .Token }}, or confirm with one click.', stamp: 'Account', hero: ['confirm', 'Your account goes from pending to active'],
        body: kicker('Welcome to eUML') + h1("One click and you're in") +
          p(`${hi}, confirm ${b(EMAIL)} so your diagrams can be saved in the cloud and opened from any computer.`) +
          btn('Confirm email', '{{ .ConfirmationURL }}') + divider('or enter this code') + code('{{ .Token }}', 'Type it in the window where you signed up.') + fallback('{{ .ConfirmationURL }}'),
        note: `The link and the code expire in ${exp}. If you didn't create an eUML account, ignore this email and nothing will happen.`,
        to: EMAIL, reason: 'someone signed up for eUML with this address',
      }),
    },
    recovery: {
      subject: 'Reset your eUML password',
      html: layout({
        preheader: `Choose a new password. The link is valid for ${exp}.`, stamp: 'Security', hero: ['recovery', 'From locked out to a new password'],
        body: kicker('Password reset') + h1('Choose a new password') +
          p(`Someone asked to reset the password for ${b(EMAIL)}. If it was you, pick a new one below.`) +
          btn('Reset password', '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}'),
        note: `The link works once and expires in ${exp}. Wasn't you? Ignore this email: your password doesn't change unless you open the link.`,
        to: EMAIL, reason: 'a password reset was requested for this address',
      }),
    },
    magic_link: {
      subject: 'Your eUML sign-in link',
      html: layout({
        preheader: 'Sign in with one click, or use the code {{ .Token }}.', stamp: 'Account', hero: ['magic', 'From signed out to signed in'],
        body: kicker('Sign in') + h1('Your sign-in link') +
          p(`Use the button to sign in to eUML as ${b(EMAIL)}. No password needed.`) +
          btn('Sign in to eUML', '{{ .ConfirmationURL }}') + divider('or enter this code') + code('{{ .Token }}', 'Type it in the window where you asked to sign in.') + fallback('{{ .ConfirmationURL }}'),
        note: `The link and the code work once and expire in ${exp}. If you didn't ask to sign in, ignore this email.`,
        to: EMAIL, reason: 'a sign-in link was requested for this address',
      }),
    },
    email_change: {
      subject: 'Confirm your new email for eUML',
      html: layout({
        preheader: 'Confirm the change to {{ .NewEmail }}.', stamp: 'Account', hero: ['email-change', 'Your account email changes to a new address'],
        body: kicker('Email change') + h1('Confirm your new email') +
          p('You asked to change the email of your eUML account. Confirm it to finish.') +
          rows([['Current', EMAIL], ['New', '{{ .NewEmail }}']]) +
          btn('Confirm change', '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}'),
        note: `The link expires in ${exp}. If you didn't ask for this change, ignore this email and your address stays the same.`,
        to: EMAIL, reason: 'an email change was requested for your eUML account',
      }),
    },
    invite: {
      subject: "You're invited to eUML",
      html: layout({
        preheader: 'Accept the invitation and set up your account.', stamp: 'Invitation', hero: ['welcome', 'From invited to member'],
        body: kicker('Invitation') + h1("You're invited to eUML") +
          p(`An account was created for ${b(EMAIL)}. Accept the invitation to set your password and start drawing your systems.`) +
          btn('Accept invitation', '{{ .ConfirmationURL }}') + fallback('{{ .ConfirmationURL }}'),
        note: `The invitation expires in ${exp}. Not expecting it? Ignore this email.`,
        to: EMAIL, reason: 'you were invited to eUML',
      }),
    },
    reauthentication: {
      subject: '{{ .Token }} is your eUML verification code',
      html: layout({
        preheader: 'Use this code to confirm the change to your account.', stamp: 'Security', hero: ['reauth', 'A change is verified with a one-time code'],
        body: kicker('Verification code') + h1('Confirm it’s you') +
          p('Enter this code in eUML to confirm a change to your account, like a new password.') + code('{{ .Token }}', `It expires in ${exp} and works once.`),
        note: "Didn't try to change anything? Someone may know your password: change it and write to support@euml.dev.",
        to: EMAIL, reason: 'a change to your eUML account needs confirmation',
      }),
    },

    // Avisos de seguridad (Supabase los envía después del cambio).
    password_changed_notification: {
      subject: 'Your eUML password was changed',
      html: layout({
        preheader: 'If it was you, there is nothing else to do.', ...security, hero: ['password-changed', 'Your password was updated'],
        body: kicker('Security notice') + h1('Your password was changed') + p(`The password for ${b(EMAIL)} was just changed. If it was you, there is nothing else to do.`) + notYou(appUrl),
      }),
    },
    email_changed_notification: {
      subject: 'Your eUML email was changed',
      html: layout({
        preheader: 'Your account now uses {{ .Email }}.', ...security, hero: ['email-changed', 'Your account email changed'],
        body: kicker('Security notice') + h1('Your email was changed') + p('The email of your eUML account was changed. From now on you sign in with the new address.') +
          rows([['Before', '{{ .OldEmail }}'], ['Now', EMAIL]]) + notYou(appUrl),
      }),
    },
    identity_linked_notification: {
      subject: 'A sign-in method was added to your eUML account',
      html: layout({
        preheader: `You can now sign in with ${PROVIDER}.`, ...security, hero: ['identity-linked', 'A sign-in method was linked'],
        body: kicker('Security notice') + h1('New sign-in method') + p(`You can now sign in to ${b(EMAIL)} with another method.`) +
          rows([['Method', PROVIDER], ['Account', EMAIL]]) + small('You can manage your sign-in methods in Settings, Security.') + notYou(appUrl),
      }),
    },
    identity_unlinked_notification: {
      subject: 'A sign-in method was removed from your eUML account',
      html: layout({
        preheader: `${PROVIDER} no longer signs in to your account.`, ...security, hero: ['identity-unlinked', 'A sign-in method was unlinked'],
        body: kicker('Security notice') + h1('Sign-in method removed') + p(`One way to sign in to ${b(EMAIL)} was removed.`) +
          rows([['Method', PROVIDER], ['Account', EMAIL]]) + notYou(appUrl),
      }),
    },
    mfa_factor_enrolled_notification: {
      subject: 'Two-step verification was added to your eUML account',
      html: layout({
        preheader: 'Your account now asks for a second step when you sign in.', ...security, hero: ['mfa-on', 'Your account now has a second factor'],
        body: kicker('Security notice') + h1('Two-step verification is on') + p(`From now on, signing in to ${b(EMAIL)} asks for a code after your password.`) +
          rows([['Method', FACTOR], ['Account', EMAIL]]) + notYou(appUrl),
      }),
    },
    mfa_factor_unenrolled_notification: {
      subject: 'A verification method was removed from your eUML account',
      html: layout({
        preheader: 'One of your two-step verification methods was removed.', ...security, hero: ['mfa-off', 'A second factor was removed'],
        body: kicker('Security notice') + h1('Verification method removed') + p(`A two-step verification method was removed from ${b(EMAIL)}.`) +
          rows([['Method', FACTOR], ['Account', EMAIL]]) + notYou(appUrl),
      }),
    },
  };
}

/** Avisos que se encienden (mailer_notifications_<k>_enabled). El de teléfono queda apagado: eUML no usa teléfono. */
export const NOTIFICATIONS = { password_changed: true, email_changed: true, identity_linked: true, identity_unlinked: true, mfa_factor_enrolled: true, mfa_factor_unenrolled: true, phone_changed: false };
