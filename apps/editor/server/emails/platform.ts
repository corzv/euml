// Correos de la plataforma que envía la API con Resend (server/email.ts): códigos y avisos de seguridad, invitación a un
// equipo, plan activado y pago fallido. Cada función arma { subject, html, text } con datos reales en el idioma de quien
// lo recibe (profiles.locale; inglés por defecto); el texto del usuario se escapa.
import { b, btn, callout, checks, code, esc, fallback, h1, kicker, layout, p, person, plain, rows, small, tally, timeline } from './kit.js';

export interface Email { subject: string; html: string; text: string }
export type Locale = 'en' | 'es';
const done = (subject: string, html: string): Email => ({ subject, html, text: plain(html) });
/** El texto en el idioma pedido. */
const pick = (lang: Locale | undefined) => (en: string, es: string) => (lang === 'es' ? es : en);
/** Normaliza lo que viene de la base (cualquier otro valor es inglés). */
export const localeOf = (v: unknown): Locale => (v === 'es' ? 'es' : 'en');

/** "Dec 20, 2026" o "20 dic 2026", en UTC para que no dependa del servidor. */
export const day = (d: Date, lang: Locale = 'en') => lang === 'es'
  ? d.toLocaleDateString('es-MX', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).replace('.', '')
  : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const money = (cents: number, currency: string) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)} ${currency.toUpperCase()}`;
const ROLES: Record<Locale, Record<string, string>> = {
  en: { admin: 'Admin', editor: 'Editor', commenter: 'Commenter', viewer: 'Viewer', owner: 'Owner' },
  es: { admin: 'Administrador', editor: 'Editor', commenter: 'Comentarista', viewer: 'Lector', owner: 'Propietario' },
};
const ROLE_TEXT: Record<Locale, Record<string, string>> = {
  en: {
    admin: 'manage people and billing, and edit every diagram',
    editor: 'create and change diagrams in the team’s projects',
    commenter: 'open the team’s diagrams and leave comments',
    viewer: 'open the team’s diagrams',
  },
  es: {
    admin: 'administrar personas y cobros, y editar todos los diagramas',
    editor: 'crear y cambiar diagramas en los proyectos del equipo',
    commenter: 'abrir los diagramas del equipo y dejar comentarios',
    viewer: 'abrir los diagramas del equipo',
  },
};

/** Código por correo: al entrar, al activar el segundo paso por correo o para confirmar que se quita uno. */
export function emailCodeEmail(o: { to: string; code: string; purpose: 'signin' | 'enable' | 'confirm'; minutes: number; lang?: Locale }): Email {
  const w = pick(o.lang), to = esc(o.to);
  const T = {
    signin: { subject: w('sign-in', 'para entrar'), pre: w('Enter it in eUML to finish signing in.', 'Escríbelo en eUML para terminar de entrar.'),
      kick: w('Sign-in code', 'Código para entrar'), title: w('Finish signing in', 'Termina de entrar'), hero: 'mfa-email' as const,
      text: w(`Your password was correct. Enter this code in eUML to finish signing in as ${b(to)}.`, `Tu contraseña es correcta. Escribe este código en eUML para terminar de entrar como ${b(to)}.`),
      note: w("Didn't try to sign in? Someone knows your password: change it now and write to support@euml.dev.", '¿No intentaste entrar? Alguien sabe tu contraseña: cámbiala ya y escríbenos a support@euml.dev.'),
      reason: w('two-step verification is on for your eUML account', 'tu cuenta de eUML tiene la verificación en dos pasos activa') },
    enable: { subject: w('confirmation', 'de confirmación'), pre: w('Confirm two-step verification by email.', 'Confirma la verificación en dos pasos por correo.'),
      kick: w('Two-step verification', 'Verificación en dos pasos'), title: w('Confirm your email', 'Confirma tu correo'), hero: 'mfa-email' as const,
      text: w(`Enter this code in eUML to turn on two-step verification by email for ${b(to)}.`, `Escribe este código en eUML para activar la verificación en dos pasos por correo en ${b(to)}.`),
      note: w("Didn't ask for this? Ignore this email and nothing changes.", '¿No lo pediste? Ignora este correo y nada cambia.'),
      reason: w('you are turning on two-step verification', 'estás activando la verificación en dos pasos') },
    confirm: { subject: w('security', 'de seguridad'), pre: w('Confirm a change to how you sign in.', 'Confirma un cambio en cómo entras.'),
      kick: w('Security check', 'Revisión de seguridad'), title: w('Confirm the change', 'Confirma el cambio'), hero: 'reauth' as const,
      text: w(`Someone asked to remove a two-step verification method from ${b(to)}. Enter this code in eUML to confirm it was you.`, `Alguien pidió quitar un método de verificación en dos pasos de ${b(to)}. Escribe este código en eUML para confirmar que fuiste tú.`),
      note: w("Didn't ask for this? Don't share the code. Change your password and write to support@euml.dev.", '¿No lo pediste? No compartas el código. Cambia tu contraseña y escríbenos a support@euml.dev.'),
      reason: w('a security change was requested for your eUML account', 'se pidió un cambio de seguridad en tu cuenta de eUML') },
  }[o.purpose];
  return done(w(`${o.code} is your eUML ${T.subject} code`, `${o.code} es tu código ${T.subject} de eUML`), layout({
    preheader: T.pre, stamp: w('Security', 'Seguridad'), hero: [T.hero, T.hero === 'reauth' ? 'A change is verified with a one-time code' : 'Sign in finishes with a code sent by email'],
    body: kicker(T.kick) + h1(T.title) + p(T.text) + code(o.code, w(`It expires in ${o.minutes} minutes and works once.`, `Vence en ${o.minutes} minutos y sirve una sola vez.`)),
    note: T.note, to, reason: T.reason, lang: o.lang,
  }));
}

/** Aviso al activar o quitar el segundo paso por correo (los de la app los envía Supabase). */
export function emailMfaChangedEmail(o: { to: string; on: boolean; appUrl: string; lang?: Locale }): Email {
  const w = pick(o.lang), to = esc(o.to);
  const help = (a: string) => `<a href="${o.appUrl}" style="color:#262624">app.euml.dev</a>${a}<a href="mailto:support@euml.dev" style="color:#262624">support@euml.dev</a>`;
  return done(o.on ? w('Two-step verification by email is on', 'La verificación en dos pasos por correo está activa') : w('Two-step verification by email was turned off', 'Se desactivó la verificación en dos pasos por correo'), layout({
    preheader: o.on ? w('Signing in now asks for a code sent to your email.', 'Ahora, para entrar te pediremos un código que llega a tu correo.') : w('Signing in no longer asks for a code by email.', 'Para entrar ya no te pediremos un código por correo.'),
    stamp: w('Security', 'Seguridad'),
    hero: [o.on ? 'mfa-on' : 'mfa-off', o.on ? 'Your account now has a second step' : 'A second step was removed'],
    body: kicker(w('Security notice', 'Aviso de seguridad')) + h1(o.on ? w('Codes by email are on', 'Códigos por correo activos') : w('Codes by email are off', 'Códigos por correo desactivados')) +
      p(o.on ? w(`From now on, signing in to ${b(to)} asks for a code we send to this address.`, `Desde ahora, para entrar a ${b(to)} te pediremos un código que enviamos a esta dirección.`)
        : w(`Signing in to ${b(to)} no longer asks for a code by email.`, `Para entrar a ${b(to)} ya no te pediremos un código por correo.`)) +
      rows([[w('Method', 'Método'), w('Code by email', 'Código por correo')], [w('Account', 'Cuenta'), to]]) +
      callout(w("Wasn't you?", '¿No fuiste tú?'), w(`Change your password right away from ${help(' and write to ')}.`, `Cambia tu contraseña ya desde ${help(' y escríbenos a ')}.`)),
    to, reason: w('it is a security notice for your eUML account', 'es un aviso de seguridad de tu cuenta de eUML'), lang: o.lang,
  }));
}

export function invitationEmail(o: { to: string; inviter: string; workspace: string; role: string; members: number; expires: Date; link: string; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang);
  const ws = esc(o.workspace), who = esc(o.inviter), role = ROLES[lang][o.role] ?? ROLES[lang].editor!;
  const can = ROLE_TEXT[lang][o.role] ?? ROLE_TEXT[lang].editor;
  return done(w(`${o.inviter} invited you to ${o.workspace} on eUML`, `${o.inviter} te invitó a ${o.workspace} en eUML`), layout({
    preheader: w(`Join ${ws} as ${role.toLowerCase()} on eUML.`, `Únete a ${ws} como ${role.toLowerCase()} en eUML.`), stamp: w('Invitation', 'Invitación'), ref: ws,
    hero: ['invite', 'A team workspace and you, invited'], prefs: true,
    body: kicker(w('Team invitation', 'Invitación a un equipo')) + h1(w(`Join ${ws}`, `Únete a ${ws}`)) + person(o.inviter, w('invited you', 'te invitó')) +
      p(w(`${b(who)} invited you to work on the team’s diagrams as ${/^[AEIOU]/.test(role) ? 'an' : 'a'} ${b(role.toLowerCase())}: you can ${can}.`,
        `${b(who)} te invitó a trabajar en los diagramas del equipo como ${b(role.toLowerCase())}: puedes ${can}.`)) +
      rows([[w('Workspace', 'Espacio'), ws], [w('Your role', 'Tu rol'), role],
        [w('Members', 'Miembros'), lang === 'es' ? `${o.members} ${o.members === 1 ? 'persona' : 'personas'}` : `${o.members} ${o.members === 1 ? 'person' : 'people'}`],
        [w('Expires', 'Vence'), day(o.expires, lang)]]) +
      btn(w('Accept invitation', 'Aceptar invitación'), o.link) +
      small(w(`Use ${b(esc(o.to))} to sign in or create a free account. You won’t be charged: the team pays for your seat.`,
        `Usa ${b(esc(o.to))} para entrar o crear una cuenta gratis. No se te cobra nada: el equipo paga tu lugar.`)) + fallback(o.link, lang),
    note: w('Not expecting this? Ignore it and the invitation expires on its own.', '¿No la esperabas? Ignórala y la invitación vence sola.'),
    to: esc(o.to), reason: w(`${who} invited you to a workspace`, `${who} te invitó a un espacio`), lang,
  }));
}

export function planActiveEmail(o: { to: string; plan: 'pro' | 'team'; workspace: string; seats: number; amount: number; currency: string; nextCharge: Date | null; appUrl: string; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang);
  const team = o.plan === 'team', name = team ? 'Team' : 'Pro Personal';
  const perks: [string, string][] = team
    ? [[w('Shared workspace', 'Espacio compartido'), w('Projects and diagrams for the whole team.', 'Proyectos y diagramas para todo el equipo.')],
      [w('Invitations and roles', 'Invitaciones y roles'), w(`Up to ${o.seats} people, as admins, editors or viewers.`, `Hasta ${o.seats} personas, como administradores, editores o lectores.`)],
      [w('Everything in Pro', 'Todo lo de Pro'), w('Unlimited diagrams, PNG, SVG and PDF export, generated docs.', 'Diagramas sin límite, exportar a PNG, SVG y PDF, documentación generada.')]]
    : [[w('Unlimited diagrams in the cloud', 'Diagramas sin límite en la nube'), w('Open them from any computer.', 'Ábrelos desde cualquier computadora.')],
      [w('Export to PNG, SVG and PDF', 'Exportar a PNG, SVG y PDF'), w('Straight from the editor’s export menu.', 'Desde el menú de exportar del editor.')],
      [w('Generated documentation', 'Documentación generada'), w('Markdown, HTML and PDF from any diagram.', 'Markdown, HTML y PDF de cualquier diagrama.')]];
  const next = o.nextCharge ? day(o.nextCharge, lang).replace(/,? \d{4}$/, '') : w('Monthly', 'Mensual');
  const per = w(`${o.currency} / month`, `${o.currency} / mes`);
  return done(team ? w(`${o.workspace} is on eUML Team`, `${o.workspace} ya tiene eUML Team`) : w('You’re on eUML Pro', 'Ya tienes eUML Pro'), layout({
    preheader: team ? w(`${esc(o.workspace)} now has a shared workspace for ${o.seats} people.`, `${esc(o.workspace)} ya tiene un espacio compartido para ${o.seats} personas.`)
      : w('Unlimited cloud diagrams and PNG, SVG and PDF export are on.', 'Ya tienes diagramas sin límite en la nube y exportar a PNG, SVG y PDF.'),
    stamp: w('Billing', 'Cobro'), ref: esc(o.workspace), hero: [team ? 'plan-team' : 'plan-pro', `${name} extends the previous plan`],
    body: kicker(w('Subscription active', 'Suscripción activa')) + h1(team ? w('Welcome to Team', 'Te damos la bienvenida a Team') : w('Welcome to Pro', 'Te damos la bienvenida a Pro')) +
      p(w(`Thanks for supporting eUML. Everything below is already unlocked${team ? ` in ${b(esc(o.workspace))}` : ' in your workspace'}, no restart needed.`,
        `Gracias por apoyar a eUML. Todo lo de abajo ya está activo${team ? ` en ${b(esc(o.workspace))}` : ' en tu espacio'}, sin reiniciar nada.`)) +
      tally(team ? [[money(o.amount, o.currency).split(' ')[0]!, per], [String(o.seats), w('seats', 'lugares')], [next, w('next charge', 'siguiente cobro')]]
        : [[money(o.amount, o.currency).split(' ')[0]!, per], [next, w('next charge', 'siguiente cobro')], [w('No limit', 'Sin límite'), w('diagrams', 'diagramas')]]) +
      checks(perks) + rows([['Plan', name], [w('Workspace', 'Espacio'), esc(o.workspace)]]) + btn(w('Open eUML', 'Abrir eUML'), o.appUrl),
    note: w('Stripe sends your receipt in a separate email. Change your card or cancel any time from Settings, Plan.', 'Stripe te manda el recibo en otro correo. Cambia tu tarjeta o cancela cuando quieras desde Ajustes, Plan.'),
    to: esc(o.to), reason: w('you subscribed to an eUML plan', 'contrataste un plan de eUML'), lang,
  }));
}

export function paymentFailedEmail(o: { to: string; plan: 'pro' | 'team'; workspace: string; amount: number; currency: string; attempted: Date; nextAttempt: Date | null; card: string | null; manageUrl: string; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang);
  const name = o.plan === 'team' ? 'Team' : 'Pro Personal', amount = money(o.amount, o.currency);
  const card = o.card ? w(`card ending in ${b(esc(o.card))}`, `tarjeta terminada en ${b(esc(o.card))}`) : w('card', 'tarjeta');
  const team = o.plan === 'team' ? w(` for ${b(esc(o.workspace))}`, ` de ${b(esc(o.workspace))}`) : '';
  return done(w('Action needed: your eUML payment didn’t go through', 'Acción necesaria: tu pago de eUML no pasó'), layout({
    preheader: w(`Update your card to keep ${name}.${o.nextAttempt ? ` We’ll retry on ${day(o.nextAttempt)}.` : ''}`,
      `Actualiza tu tarjeta para conservar ${name}.${o.nextAttempt ? ` Lo intentaremos de nuevo el ${day(o.nextAttempt, 'es')}.` : ''}`),
    stamp: w('Billing', 'Cobro'), ref: esc(o.workspace), hero: ['payment-failed', 'The renewal charge was declined'],
    body: kicker(w('Action needed', 'Acción necesaria')) + h1(w('We couldn’t charge your card', 'No pudimos cobrar a tu tarjeta')) +
      p(w(`Your ${card} was declined for the ${b(amount)} renewal of ${name}${team}. Nothing changes yet: your plan stays active while we retry.`,
        `Tu ${card} rechazó el cobro de ${b(amount)} para renovar ${name}${team}. Todavía no cambia nada: tu plan sigue activo mientras lo intentamos de nuevo.`)) +
      timeline([
        ['fail', w('Charge declined', 'Cobro rechazado'), `${day(o.attempted, lang)}, ${amount}`],
        ['todo', w('Automatic retry', 'Nuevo intento automático'), o.nextAttempt
          ? w(`${day(o.nextAttempt)}, update your card before then`, `${day(o.nextAttempt, 'es')}, actualiza tu tarjeta antes`)
          : w('Update your card to try again', 'Actualiza tu tarjeta para intentarlo de nuevo')],
        ['todo', w('Moves to Free', 'Pasa a Gratis'), w('Only if every retry fails', 'Solo si fallan todos los intentos')],
      ]) +
      btn(w('Update payment method', 'Actualizar forma de pago'), o.manageUrl) +
      callout(w('Your diagrams are safe', 'Tus diagramas están a salvo'), w('If the plan ends, your workspace moves to Free. Nothing is deleted: you can keep opening and exporting your .euml files.',
        'Si el plan termina, tu espacio pasa a Gratis. No se borra nada: puedes seguir abriendo y exportando tus archivos .euml.')),
    note: w('Questions about billing? Reply to this email and it reaches billing@euml.dev.', '¿Dudas sobre el cobro? Responde a este correo y llega a billing@euml.dev.'),
    to: esc(o.to), reason: w('you manage billing for this eUML workspace', 'administras los cobros de este espacio de eUML'), lang,
  }));
}

/** Plan otorgado desde el panel (sin cobro): qué se activó, en qué espacio y hasta cuándo. */
export function planGrantedEmail(o: { to: string; plan: 'pro' | 'team'; workspace: string; seats: number; until: Date | null; note: string | null; appUrl: string; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang);
  const team = o.plan === 'team', name = team ? 'Team' : 'Pro Personal', ws = esc(o.workspace);
  const until = o.until ? day(o.until, lang) : w('No end date', 'Sin fecha de fin');
  const perks: [string, string][] = team
    ? [[w('Shared workspace', 'Espacio compartido'), w('Projects and diagrams for the whole team.', 'Proyectos y diagramas para todo el equipo.')],
      [w('Invitations and roles', 'Invitaciones y roles'), w(`Up to ${o.seats} people, as admins, editors or viewers.`, `Hasta ${o.seats} personas, como administradores, editores o lectores.`)],
      [w('Everything in Pro', 'Todo lo de Pro'), w('Unlimited diagrams, PNG, SVG and PDF export, generated docs.', 'Diagramas sin límite, exportar a PNG, SVG y PDF, documentación generada.')]]
    : [[w('Unlimited diagrams in the cloud', 'Diagramas sin límite en la nube'), w('Open them from any computer.', 'Ábrelos desde cualquier computadora.')],
      [w('Export to PNG, SVG and PDF', 'Exportar a PNG, SVG y PDF'), w('Straight from the editor’s export menu.', 'Desde el menú de exportar del editor.')],
      [w('Generated documentation', 'Documentación generada'), w('Markdown, HTML and PDF from any diagram.', 'Markdown, HTML y PDF de cualquier diagrama.')]];
  return done(team ? w(`${o.workspace} now has eUML Team, on us`, `${o.workspace} ya tiene eUML Team, de regalo`) : w('You now have eUML Pro, on us', 'Ya tienes eUML Pro, de regalo'), layout({
    preheader: o.until ? w(`${name} is on until ${until}. No card needed.`, `${name} está activo hasta el ${until}. Sin tarjeta.`) : w(`${name} is on with no end date. No card needed.`, `${name} está activo sin fecha de fin. Sin tarjeta.`),
    stamp: w('Plan', 'Plan'), ref: ws, hero: [team ? 'plan-team' : 'plan-pro', `${name} was turned on for your workspace`],
    body: kicker(w('Plan granted', 'Plan otorgado')) + h1(team ? w('Team is on', 'Team está activo') : w('Pro is on', 'Pro está activo')) +
      p(w(`The eUML team turned on ${b(name)}${team ? ` in ${b(ws)}` : ' in your workspace'}. It’s already working, no card and no charge.`,
        `El equipo de eUML activó ${b(name)}${team ? ` en ${b(ws)}` : ' en tu espacio'}. Ya funciona, sin tarjeta y sin cobro.`)) +
      tally(team ? [[w('Free', 'Gratis'), w('no charge', 'sin cobro')], [String(o.seats), w('seats', 'lugares')], [until.replace(/,? \d{4}$/, ''), w('until', 'hasta')]]
        : [[w('Free', 'Gratis'), w('no charge', 'sin cobro')], [until.replace(/,? \d{4}$/, ''), w('until', 'hasta')], [w('No limit', 'Sin límite'), w('diagrams', 'diagramas')]]) +
      checks(perks) + rows([['Plan', name], [w('Workspace', 'Espacio'), ws], [w('Ends', 'Termina'), until], ...(o.note ? [[w('Note', 'Nota'), esc(o.note)] as [string, string]] : [])]) +
      btn(w('Open eUML', 'Abrir eUML'), o.appUrl) +
      callout(w('When it ends', 'Cuando termine'), w('Your workspace goes back to what you pay for (or Free). Nothing is deleted: every diagram stays and you can keep opening and exporting it.',
        'Tu espacio vuelve a lo que pagas (o a Gratis). No se borra nada: todos tus diagramas se quedan y puedes seguir abriéndolos y exportándolos.')),
    note: w('Questions? Reply to this email and it reaches support@euml.dev.', '¿Dudas? Responde a este correo y llega a support@euml.dev.'),
    to: esc(o.to), reason: w('the eUML team granted a plan to your account', 'el equipo de eUML otorgó un plan a tu cuenta'), lang,
  }));
}

/** La cuenta se suspendió desde el panel: hasta cuándo, por qué y que no se borra nada. */
export function accountSuspendedEmail(o: { to: string; until: Date | null; reason: string | null; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang), to = esc(o.to);
  const until = o.until ? day(o.until, lang) : null;
  return done(w('Your eUML account was suspended', 'Tu cuenta de eUML se suspendió'), layout({
    preheader: until ? w(`You can sign in again on ${until}. Your diagrams are kept.`, `Podrás entrar de nuevo el ${until}. Tus diagramas se conservan.`)
      : w('Your diagrams are kept while the account is suspended.', 'Tus diagramas se conservan mientras la cuenta está suspendida.'),
    stamp: w('Account', 'Cuenta'), hero: ['account-suspended', 'The account moved from active to suspended'],
    body: kicker(w('Account notice', 'Aviso de tu cuenta')) + h1(w('Account suspended', 'Cuenta suspendida')) +
      p(w(`${b(to)} can’t sign in to eUML ${until ? `until ${b(until)}` : 'for now'}. Open sessions were closed.`,
        `${b(to)} no puede entrar a eUML ${until ? `hasta el ${b(until)}` : 'por ahora'}. Se cerraron las sesiones abiertas.`)) +
      rows([[w('Account', 'Cuenta'), to], [w('Suspended until', 'Suspendida hasta'), until ?? w('Until we review it', 'Hasta que lo revisemos')], ...(o.reason ? [[w('Reason', 'Motivo'), esc(o.reason)] as [string, string]] : [])]) +
      callout(w('Nothing is deleted', 'No se borra nada'), w('Your diagrams, projects, teams and plan stay exactly as they are. When the account is active again, everything is where you left it.',
        'Tus diagramas, proyectos, equipos y plan se quedan tal cual. Cuando la cuenta vuelva a estar activa, todo estará donde lo dejaste.')),
    note: w('Think this is a mistake? Reply to this email and it reaches support@euml.dev.', '¿Crees que es un error? Responde a este correo y llega a support@euml.dev.'),
    to, reason: w('it is a notice about your eUML account', 'es un aviso sobre tu cuenta de eUML'), lang,
  }));
}

/** La cuenta se reactivó: ya puede entrar y todo sigue igual. */
export function accountRestoredEmail(o: { to: string; appUrl: string; lang?: Locale }): Email {
  const lang = o.lang ?? 'en', w = pick(lang), to = esc(o.to);
  return done(w('Your eUML account is active again', 'Tu cuenta de eUML está activa de nuevo'), layout({
    preheader: w('You can sign in again. Everything is where you left it.', 'Ya puedes entrar. Todo está donde lo dejaste.'),
    stamp: w('Account', 'Cuenta'), hero: ['account-restored', 'The account moved from suspended to active'],
    body: kicker(w('Account notice', 'Aviso de tu cuenta')) + h1(w('Welcome back', 'Qué bueno verte de vuelta')) +
      p(w(`${b(to)} can sign in to eUML again. Your diagrams, projects and plan are exactly as you left them.`,
        `${b(to)} ya puede entrar a eUML. Tus diagramas, proyectos y plan están tal como los dejaste.`)) +
      btn(w('Open eUML', 'Abrir eUML'), o.appUrl),
    note: w('Questions? Reply to this email and it reaches support@euml.dev.', '¿Dudas? Responde a este correo y llega a support@euml.dev.'),
    to, reason: w('it is a notice about your eUML account', 'es un aviso sobre tu cuenta de eUML'), lang,
  }));
}
