// Prueba rápida de Resend: envía un correo de prueba con las variables de los .env de la raíz.
//
//   node --env-file=../../.env --env-file=../../.env.local scripts/email-test.mjs tu@correo.com
//
// Sale del mismo remitente que la plataforma (server/email.ts). Antes de verificar euml.dev en Resend, pasa --sandbox:
// envía desde onboarding@resend.dev y solo llega al correo de tu cuenta de Resend.
import { Resend } from 'resend';

const key = process.env.RESEND_API_KEY;
const to = process.argv[2];
if (!key) { console.error('Falta RESEND_API_KEY (usa node --env-file=../../.env).'); process.exit(1); }
if (!to) { console.error('Uso: node --env-file=../../.env --env-file=../../.env.local scripts/email-test.mjs destino@correo.com'); process.exit(1); }

const from = process.argv.includes('--sandbox') ? 'eUML <onboarding@resend.dev>' : 'eUML <notifications@euml.dev>';
const { data, error } = await new Resend(key).emails.send({
  from, to, subject: 'eUML email test',
  html: '<p>If you can read this, Resend is connected to eUML.</p>',
  text: 'If you can read this, Resend is connected to eUML.',
});
if (error) { console.error('Resend rechazó el envío:', error); process.exit(1); }
console.log(`Enviado desde ${from} a ${to} (id ${data.id}).`);
