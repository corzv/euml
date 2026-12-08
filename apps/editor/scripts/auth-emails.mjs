// Sube a Supabase Auth las plantillas de correo de eUML (server/emails/auth.ts): asuntos, HTML y los avisos de
// seguridad encendidos. Se puede correr las veces que haga falta: solo reemplaza esas claves de la configuración.
//
//   node --env-file=../../.env --env-file=../../.env.local scripts/auth-emails.mjs --preview ./auth-preview   # HTML con datos de ejemplo, sin tocar nada
//   node --env-file=../../.env --env-file=../../.env.local scripts/auth-emails.mjs                            # sube a producción
//
// Para subir necesita SUPABASE_ACCESS_TOKEN (supabase.com → Account → Access Tokens) y SUPABASE_URL. Las imágenes
// viven en https://euml.dev/email (scripts/email-assets.mjs): despliega el sitio antes para que los correos las vean.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const previewDir = args.includes('--preview') ? args[args.indexOf('--preview') + 1] : null;
const appUrl = (process.env.APP_URL ?? 'https://app.euml.dev').replace(/\/$/, '');
const ref = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(process.env.SUPABASE_URL ?? '')?.[1];
const token = process.env.SUPABASE_ACCESS_TOKEN;

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { authTemplates, templates, NOTIFICATIONS } = await vite.ssrLoadModule('/server/emails/auth.ts');

  if (previewDir) {
    // Valores de ejemplo en lugar de las variables de Supabase.
    const sample = { '{{ .ConfirmationURL }}': 'https://app.euml.dev/auth/confirm?token=example', '{{ .Token }}': '482913', '{{ .Email }}': 'maria@acme.dev',
      '{{ .NewEmail }}': 'maria@newco.dev', '{{ .OldEmail }}': 'maria@acme.dev', '{{ .Provider }}': 'github', '{{ .FactorType }}': 'totp',
      '{{ if .Data.full_name }} {{ .Data.full_name }}{{ end }}': ' María' };
    // Los nombres del método y del proveedor, ya resueltos para el ejemplo (totp y github).
    const resolve = (html) => html.replace(/\{\{ if eq \.(FactorType|Provider) [^}]*\}\}([^{]*)\{\{[\s\S]*?\{\{ end \}\}/g, '$2');
    mkdirSync(previewDir, { recursive: true });
    // Una vista por idioma: plantilla.en.html y plantilla.es.html.
    for (const [key, t] of ['en', 'es'].flatMap((l) => Object.entries(templates(l, { otpMinutes: 60, appUrl })).map(([k, v]) => [`${k}.${l}`, v]))) {
      let html = resolve(t.html);
      for (const [k, v] of Object.entries(sample).sort((a, b) => b[0].length - a[0].length)) html = html.split(k).join(v);
      // Las imágenes, del disco: en euml.dev aparecen hasta desplegar el sitio.
      html = html.split('https://euml.dev/email/').join(new URL('../../web/public/email/', import.meta.url).href);
      writeFileSync(`${previewDir}/${key}.html`, html);
      console.log(`${key}.html  ${t.subject}`);
    }
    process.exit(0);
  }

  if (!token || !ref) { console.error('Faltan SUPABASE_ACCESS_TOKEN y SUPABASE_URL.'); process.exit(1); }
  const endpoint = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  const current = await fetch(endpoint, { headers });
  if (!current.ok) { console.error('No se pudo leer la configuración de Auth:', current.status, await current.text()); process.exit(1); }
  const config = await current.json();
  // La vigencia real de los enlaces y códigos, para decirla bien en el texto.
  const otpMinutes = Math.round((config.mailer_otp_exp ?? 3600) / 60);

  const body = {};
  for (const [key, t] of Object.entries(authTemplates({ otpMinutes, appUrl }))) {
    body[`mailer_subjects_${key}`] = t.subject;
    body[`mailer_templates_${key}_content`] = t.html;
  }
  for (const [key, on] of Object.entries(NOTIFICATIONS)) body[`mailer_notifications_${key}_enabled`] = on;

  const res = await fetch(endpoint, { method: 'PATCH', headers, body: JSON.stringify(body) });
  if (!res.ok) { console.error('Supabase rechazó el cambio:', res.status, await res.text()); process.exit(1); }
  console.log(`Listo: ${Object.keys(body).length} claves en el proyecto ${ref}. Códigos y enlaces vencen en ${otpMinutes} min; largo del código: ${config.mailer_otp_length ?? 'por defecto'}.`);
  console.log(`SMTP: ${config.smtp_host ?? 'el de Supabase'} desde ${config.smtp_admin_email ?? '?'} (${config.smtp_sender_name ?? 'sin nombre'}).`);
} finally {
  await vite.close();
}
