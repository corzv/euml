// Correos de la plataforma que envía la API con Resend (server/email.ts): invitación a un equipo, plan activado y
// pago fallido. Cada función arma { subject, html, text } con datos reales; el texto del usuario se escapa.
import { b, btn, callout, checks, code, esc, fallback, h1, kicker, layout, p, person, plain, rows, small, tally, timeline } from './kit.js';

export interface Email { subject: string; html: string; text: string }
const done = (subject: string, html: string): Email => ({ subject, html, text: plain(html) });

/** "Dec 20, 2026" en inglés, en UTC para que no dependa del servidor. */
export const day = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const money = (cents: number, currency: string) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)} ${currency.toUpperCase()}`;
const ROLES: Record<string, string> = { admin: 'Admin', editor: 'Editor', commenter: 'Commenter', viewer: 'Viewer', owner: 'Owner' };
const ROLE_TEXT: Record<string, string> = {
  admin: 'manage people and billing, and edit every diagram',
  editor: 'create and change diagrams in the team’s projects',
  commenter: 'open the team’s diagrams and leave comments',
  viewer: 'open the team’s diagrams',
};

/** Código del segundo paso por correo: al entrar o al activarlo. */
export function emailCodeEmail(o: { to: string; code: string; purpose: 'signin' | 'enable'; minutes: number }): Email {
  const enable = o.purpose === 'enable', to = esc(o.to);
  return done(`${o.code} is your eUML ${enable ? 'confirmation' : 'sign-in'} code`, layout({
    preheader: enable ? 'Confirm two-step verification by email.' : 'Enter it in eUML to finish signing in.', stamp: 'Security', hero: ['mfa-email', 'Sign in finishes with a code sent by email'],
    body: kicker(enable ? 'Two-step verification' : 'Sign-in code') + h1(enable ? 'Confirm your email' : 'Finish signing in') +
      p(enable ? `Enter this code in eUML to turn on two-step verification by email for ${b(to)}.` : `Your password was correct. Enter this code in eUML to finish signing in as ${b(to)}.`) +
      code(o.code, `It expires in ${o.minutes} minutes and works once.`),
    note: enable ? "Didn't ask for this? Ignore this email and nothing changes." : "Didn't try to sign in? Someone knows your password: change it now and write to support@euml.dev.",
    to, reason: enable ? 'you are turning on two-step verification' : 'two-step verification is on for your eUML account',
  }));
}

/** Aviso al activar o quitar el segundo paso por correo (los de la app los envía Supabase). */
export function emailMfaChangedEmail(o: { to: string; on: boolean; appUrl: string }): Email {
  const to = esc(o.to);
  return done(o.on ? 'Two-step verification by email is on' : 'Two-step verification by email was turned off', layout({
    preheader: o.on ? 'Signing in now asks for a code sent to your email.' : 'Signing in no longer asks for a code by email.', stamp: 'Security',
    hero: [o.on ? 'mfa-on' : 'mfa-off', o.on ? 'Your account now has a second step' : 'A second step was removed'],
    body: kicker('Security notice') + h1(o.on ? 'Codes by email are on' : 'Codes by email are off') +
      p(o.on ? `From now on, signing in to ${b(to)} asks for a code we send to this address.` : `Signing in to ${b(to)} no longer asks for a code by email.`) +
      rows([['Method', 'Code by email'], ['Account', to]]) +
      callout("Wasn't you?", `Change your password right away from <a href="${o.appUrl}" style="color:#262624">app.euml.dev</a> and write to <a href="mailto:support@euml.dev" style="color:#262624">support@euml.dev</a>.`),
    to, reason: 'it is a security notice for your eUML account',
  }));
}

export function invitationEmail(o: { to: string; inviter: string; workspace: string; role: string; members: number; expires: Date; link: string }): Email {
  const ws = esc(o.workspace), who = esc(o.inviter), role = ROLES[o.role] ?? 'Editor';
  return done(`${o.inviter} invited you to ${o.workspace} on eUML`, layout({
    preheader: `Join ${ws} as ${role.toLowerCase()} on eUML.`, stamp: 'Invitation', ref: ws, hero: ['invite', 'A team workspace and you, invited'], prefs: true,
    body: kicker('Team invitation') + h1(`Join ${ws}`) + person(o.inviter, 'invited you') +
      p(`${b(who)} invited you to work on the team’s diagrams as ${/^[AEIOU]/.test(role) ? 'an' : 'a'} ${b(role.toLowerCase())}: you can ${ROLE_TEXT[o.role] ?? ROLE_TEXT.editor}.`) +
      rows([['Workspace', ws], ['Your role', role], ['Members', `${o.members} ${o.members === 1 ? 'person' : 'people'}`], ['Expires', day(o.expires)]]) +
      btn('Accept invitation', o.link) +
      small(`Use ${b(esc(o.to))} to sign in or create a free account. You won’t be charged: the team pays for your seat.`) + fallback(o.link),
    note: 'Not expecting this? Ignore it and the invitation expires on its own.',
    to: esc(o.to), reason: `${who} invited you to a workspace`,
  }));
}

export function planActiveEmail(o: { to: string; plan: 'pro' | 'team'; workspace: string; seats: number; amount: number; currency: string; nextCharge: Date | null; appUrl: string }): Email {
  const team = o.plan === 'team', name = team ? 'Team' : 'Pro Personal';
  const perks: [string, string][] = team
    ? [['Shared workspace', 'Projects and diagrams for the whole team.'], ['Invitations and roles', `Up to ${o.seats} people, as admins, editors or viewers.`], ['Everything in Pro', 'Unlimited diagrams, PNG, SVG and PDF export, generated docs.']]
    : [['Unlimited diagrams in the cloud', 'Open them from any computer.'], ['Export to PNG, SVG and PDF', 'Straight from the editor’s export menu.'], ['Generated documentation', 'Markdown, HTML and PDF from any diagram.']];
  const next = o.nextCharge ? day(o.nextCharge).replace(/, \d{4}$/, '') : 'Monthly';
  return done(team ? `${o.workspace} is on eUML Team` : 'You’re on eUML Pro', layout({
    preheader: team ? `${esc(o.workspace)} now has a shared workspace for ${o.seats} people.` : 'Unlimited cloud diagrams and PNG, SVG and PDF export are on.',
    stamp: 'Billing', ref: esc(o.workspace), hero: [team ? 'plan-team' : 'plan-pro', `${name} extends the previous plan`],
    body: kicker('Subscription active') + h1(team ? `Welcome to Team` : 'Welcome to Pro') +
      p(`Thanks for supporting eUML. Everything below is already unlocked${team ? ` in ${b(esc(o.workspace))}` : ' in your workspace'}, no restart needed.`) +
      tally(team ? [[money(o.amount, o.currency).split(' ')[0]!, `${o.currency} / month`], [String(o.seats), 'seats'], [next, 'next charge']]
        : [[money(o.amount, o.currency).split(' ')[0]!, `${o.currency} / month`], [next, 'next charge'], ['No limit', 'diagrams']]) +
      checks(perks) + rows([['Plan', name], ['Workspace', esc(o.workspace)]]) + btn('Open eUML', o.appUrl),
    note: 'Stripe sends your receipt in a separate email. Change your card or cancel any time from Settings, Plan.',
    to: esc(o.to), reason: 'you subscribed to an eUML plan',
  }));
}

export function paymentFailedEmail(o: { to: string; plan: 'pro' | 'team'; workspace: string; amount: number; currency: string; attempted: Date; nextAttempt: Date | null; card: string | null; manageUrl: string }): Email {
  const name = o.plan === 'team' ? 'Team' : 'Pro Personal', amount = money(o.amount, o.currency);
  const card = o.card ? `card ending in ${b(esc(o.card))}` : 'card';
  return done('Action needed: your eUML payment didn’t go through', layout({
    preheader: `Update your card to keep ${name}.${o.nextAttempt ? ` We’ll retry on ${day(o.nextAttempt)}.` : ''}`, stamp: 'Billing', ref: esc(o.workspace), hero: ['payment-failed', 'The renewal charge was declined'],
    body: kicker('Action needed') + h1('We couldn’t charge your card') +
      p(`Your ${card} was declined for the ${b(amount)} renewal of ${name}${o.plan === 'team' ? ` for ${b(esc(o.workspace))}` : ''}. Nothing changes yet: your plan stays active while we retry.`) +
      timeline([
        ['fail', 'Charge declined', `${day(o.attempted)}, ${amount}`],
        ['todo', 'Automatic retry', o.nextAttempt ? `${day(o.nextAttempt)}, update your card before then` : 'Update your card to try again'],
        ['todo', 'Moves to Free', 'Only if every retry fails'],
      ]) +
      btn('Update payment method', o.manageUrl) +
      callout('Your diagrams are safe', 'If the plan ends, your workspace moves to Free. Nothing is deleted: you can keep opening and exporting your .euml files.'),
    note: 'Questions about billing? Reply to this email and it reaches billing@euml.dev.',
    to: esc(o.to), reason: 'you manage billing for this eUML workspace',
  }));
}
