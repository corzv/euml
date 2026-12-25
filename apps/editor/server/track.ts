// Analítica propia: quién llama (IP recortada, red, ubicación aproximada, navegador) y la ingesta de /api/e.
//
// Lo que se guarda de la IP es su prefijo (/24 en IPv4, /48 en IPv6) y un hash con sal de la IP completa: sirve para
// contar y para frenar abusos sin poder volver a la IP. La ubicación es la que Vercel calcula en su borde (ciudad, a lo
// más). La red (sistema autónomo) se pide una vez por prefijo a IPinfo desde el servidor, solo con IPINFO_TOKEN.
// Nada de esto toca al navegador: la landing y el editor mandan a su mismo dominio y no cargan código de terceros.
import { waitUntil } from '@vercel/functions';
import { supabaseAdmin } from './clients.js';
import { HttpError } from './env.js';
import { json } from './http.js';
import { sendEmail } from './email.js';
import { Sentry } from './sentry.js';

// ---------------------------------------------------------------- tareas después de responder

/** Corre algo sin hacer esperar la respuesta (en Vercel, la función sigue viva hasta que termine). */
export function after(task: () => Promise<unknown>) {
  const p = task().catch((e) => console.error('[after]', e));
  try { waitUntil(p); } catch { /* fuera de Vercel la promesa sigue sola */ }
}

// ---------------------------------------------------------------- de dónde viene la petición

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** Sal de los hashes: TRACK_SALT, o una derivada de la llave de servicio para que funcione sin configurar nada. */
const salt = () => process.env.TRACK_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'euml';

/** 189.203.45.17 → 189.203.45.x; 2806:10a6:1:2::5 → 2806:10a6:1::/48. */
export function ipPrefix(ip: string): string | null {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.replace(/\.\d+$/, '.x');
  if (ip.includes(':')) {
    const [head] = ip.split('::');
    const parts = (head ?? '').split(':').filter(Boolean);
    while (parts.length < 3) parts.push('0');
    return `${parts.slice(0, 3).join(':')}::/48`;
  }
  return null;
}

const isLocalIp = (ip: string) => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80)/i.test(ip) || ip === 'localhost';

export interface Origin {
  ip: string | null;
  prefix: string | null;
  ipHash: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  tz: string | null;
  ua: string;
  acceptLang: string | null;
}

const validTz = (tz: string | null) => {
  if (!tz) return null;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } catch { return null; }
};
const dec = (v: string | null) => { if (!v) return null; try { return decodeURIComponent(v); } catch { return v; } };
const num = (v: unknown) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? n : null; };

/** Lo que se sabe de quien llama. Si la petición viene reenviada por la landing (api/e.ts de apps/web) con la llave
 *  compartida, la IP y la ubicación son las que vio la landing. */
export async function originOf(req: Request): Promise<Origin> {
  const h = req.headers;
  const relay = process.env.TRACK_RELAY_SECRET && h.get('x-euml-relay') === process.env.TRACK_RELAY_SECRET;
  const g = (k: string) => (relay ? h.get(`x-euml-${k}`) : null) ?? h.get(`x-vercel-ip-${k}`);
  const ip = ((relay ? h.get('x-euml-ip') : null) ?? h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim() || null;
  return {
    ip,
    prefix: ip ? ipPrefix(ip) : null,
    ipHash: ip ? (await sha(`${salt()}|ip|${ip}`)).slice(0, 24) : null,
    country: g('country')?.slice(0, 2) ?? null,
    region: dec(g('country-region'))?.slice(0, 60) ?? null,
    city: dec(g('city'))?.slice(0, 80) ?? null,
    lat: num(g('latitude')),
    lon: num(g('longitude')),
    tz: validTz(g('timezone')),
    ua: ((relay ? h.get('x-euml-ua') : null) ?? h.get('user-agent') ?? '').slice(0, 400),
    acceptLang: ((relay ? h.get('x-euml-lang') : null) ?? h.get('accept-language'))?.split(',')[0]?.trim().slice(0, 16) ?? null,
  };
}

// ---------------------------------------------------------------- navegador

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|curl|wget|python|axios|node-fetch|go-http|java\/|phantom|puppeteer|playwright|selenium/i;

export function parseUa(ua: string) {
  const browser = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung'
    : /firefox|fxios/i.test(ua) ? 'Firefox' : /chrome|crios|chromium/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Otro';
  const os = /windows/i.test(ua) ? 'Windows' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /android/i.test(ua) ? 'Android'
    : /cros/i.test(ua) ? 'ChromeOS' : /mac os x|macintosh/i.test(ua) ? 'macOS' : /linux/i.test(ua) ? 'Linux' : 'Otro';
  const device = /ipad|tablet|android(?!.*mobile)/i.test(ua) ? 'tablet' : /mobi|iphone|ipod|android.*mobile/i.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, device, bot: !ua || BOT.test(ua) };
}

// ---------------------------------------------------------------- red (IPinfo, una vez por prefijo)

const EDU = /universi|univ\.|college|school|escuela|colegio|instituto|academ|educa|edu\b|tecnol[oó]gico|unam|\bipn\b|itesm|conacyt|cudi|rnp|redclara|research and education|ministerio de educ/i;
const HOSTING = /amazon|aws|google llc|google cloud|microsoft|azure|digitalocean|hetzner|ovh|linode|akamai|vultr|cloudflare|oracle|alibaba|tencent|hosting|datacenter|data center|server|colo|leaseweb|contabo|scaleway|fastly|choopa|m247|datacamp|vpn|hostroyale|hostwinds|host europe|hostinger|\bhost(ing)?\b/i;
const MOBILE = /mobile|wireless|movil|móvil|telcel|cellular|t-mobile|lte|5g/i;

export function networkKind(name: string, domain: string) {
  const s = `${name} ${domain}`;
  if (EDU.test(s) || /\.(edu|ac)(\.[a-z]{2})?$/i.test(domain)) return 'edu';
  if (HOSTING.test(s)) return 'hosting';
  if (MOBILE.test(s)) return 'mobile';
  return 'isp';
}

async function lookupNetwork(ip: string, prefix: string) {
  const token = process.env.IPINFO_TOKEN;
  if (!token) return;
  const ctl = AbortSignal.timeout(2500);
  const res = await fetch(`https://api.ipinfo.io/lite/${encodeURIComponent(ip)}?token=${token}`, { signal: ctl });
  if (!res.ok) return;
  const d = (await res.json()) as { asn?: string; as_name?: string; as_domain?: string; country_code?: string };
  const name = (d.as_name ?? '').slice(0, 120), domain = (d.as_domain ?? '').slice(0, 120);
  await supabaseAdmin().rpc('track_network', {
    p: prefix, a: d.asn ? Number(d.asn.replace(/\D/g, '')) || null : null, nm: name || null, dom: domain || null,
    k: name || domain ? networkKind(name, domain) : null, c: d.country_code ?? null,
  });
}

// ---------------------------------------------------------------- alertas por correo

/** Las alertas críticas nuevas van al correo de alert_email (configuración del panel), si hay uno. */
export async function mailAlerts(alerts: { kind: string; [k: string]: unknown }[]) {
  if (!alerts.length) return;
  const { data } = await supabaseAdmin().from('app_settings').select('value').eq('key', 'alert_email').maybeSingle<{ value: unknown }>();
  const to = typeof data?.value === 'string' ? data.value.trim() : '';
  if (!to.includes('@')) return;
  const lines = alerts.map((a) => `${a.kind}: ${JSON.stringify(a)}`).join('\n');
  await sendEmail({
    to, subject: `eUML: ${alerts.length === 1 ? 'alerta' : `${alerts.length} alertas`} (${alerts.map((a) => a.kind).join(', ')})`,
    html: `<p>Alertas nuevas en eUML.</p><pre>${lines.replace(/[<>&]/g, '')}</pre><p><a href="https://admin.euml.dev/?s=health">Abrir el panel</a></p>`,
    text: `Alertas nuevas en eUML.\n\n${lines}\n\nhttps://admin.euml.dev/?s=health`,
    tags: [{ name: 'type', value: 'admin_alert' }],
  }).catch((e) => console.error('[alerts] email', e));
}

// ---------------------------------------------------------------- quién está en el editor

const users = new Map<string, { uid: string; until: number }>();
/** La cuenta del token (verificada con Supabase, con caché de 5 min por instancia). */
async function userOf(req: Request): Promise<string | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const key = (await sha(token)).slice(0, 32), hit = users.get(key);
  if (hit && hit.until > Date.now()) return hit.uid;
  const { data } = await supabaseAdmin().auth.getUser(token);
  if (!data.user) return null;
  if (users.size > 2000) users.clear();
  users.set(key, { uid: data.user.id, until: Date.now() + 5 * 60_000 });
  return data.user.id;
}

// ---------------------------------------------------------------- POST /api/e

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown, max: number) => (typeof v === 'string' && v ? v.slice(0, max) : undefined);
const int = (v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? n : 0; };
const NAME = /^[a-z][a-z0-9_:.-]{0,39}$/;

/** Solo números, hasta 60 llaves: los contadores del editor. */
function counters(v: unknown) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v as Record<string, unknown>).slice(0, 60)) if (k.length <= 60) out[k] = Math.max(0, int(n));
  return out;
}
/** Propiedades de un evento: valores cortos (texto, número, booleano) o contadores. */
function props(v: unknown) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 20)) {
    if (k.length > 40) continue;
    if (typeof x === 'string') out[k] = x.slice(0, 200);
    else if (typeof x === 'number' && Number.isFinite(x)) out[k] = x;
    else if (typeof x === 'boolean') out[k] = x;
    else if (k === 'n' || k === 'nodes') out[k] = counters(x);
  }
  return out;
}

/** ¿El origen puede mandar eventos? Solo los dominios de producción (TRACK_ORIGINS); localhost nunca. */
function allowedOrigin(req: Request) {
  const list = (process.env.TRACK_ORIGINS ?? 'https://euml.dev,https://www.euml.dev,https://app.euml.dev').split(',').map((s) => s.trim());
  const origin = req.headers.get('origin') ?? (() => { try { return new URL(req.headers.get('referer') ?? '').origin; } catch { return null; } })();
  if (!origin) return false;
  if (/localhost|127\.0\.0\.1|\[::1\]|\.local(:|$)/.test(origin) && process.env.TRACK_DEV !== '1') return false;
  return list.includes(origin) || process.env.TRACK_DEV === '1';
}

interface Payload {
  v?: string; s?: string; ns?: boolean; f?: boolean; site?: string; sc?: string; tz?: string; bl?: string; wd?: boolean;
  e?: { t?: string; id?: string; path?: string; title?: string; ref?: string; lang?: string; ms?: number; scroll?: number; name?: string; props?: unknown;
    utm_source?: string; utm_medium?: string; utm_campaign?: string }[];
}

export async function ingest(req: Request) {
  // Siempre 204/200 rápido: un error aquí no debe notarse en la página.
  if (!allowedOrigin(req)) return new Response(null, { status: 204 });
  const text = await req.text();
  if (text.length > 32 * 1024) throw new HttpError(413, 'body_too_large');
  let p: Payload;
  try { p = JSON.parse(text) as Payload; } catch { throw new HttpError(400, 'invalid_json'); }
  if (!UUID.test(p.v ?? '') || !p.s || !/^[\w-]{6,40}$/.test(p.s) || (p.site !== 'web' && p.site !== 'app')) throw new HttpError(400, 'invalid_event');

  const o = await originOf(req);
  if (o.ip && isLocalIp(o.ip) && process.env.TRACK_DEV !== '1') return new Response(null, { status: 204 });
  const ua = parseUa(o.ua);
  const uid = p.site === 'app' ? await userOf(req).catch(() => null) : null;
  const screen = str(p.sc, 20)?.match(/^\d{2,5}x\d{2,5}$/)?.[0];
  const tz = validTz(str(p.tz, 60) ?? null) ?? o.tz;
  const browserLang = str(p.bl, 16) ?? o.acceptLang;
  // Huella para reconocer a quien perdió su id: red, navegador, idioma, zona y pantalla (solo el hash).
  const fp = o.prefix ? (await sha(`${salt()}|fp|${o.prefix}|${o.ua}|${browserLang}|${tz}|${screen}`)).slice(0, 24) : null;

  const events = (Array.isArray(p.e) ? p.e : []).slice(0, 40).flatMap((e): Record<string, unknown>[] => {
    if (e.t === 'pv' && UUID.test(e.id ?? '')) {
      return [{ t: 'pv', id: e.id, path: str(e.path, 300) ?? '/', title: str(e.title, 200), ref: str(e.ref, 300), lang: str(e.lang, 10),
        utm_source: str(e.utm_source, 100), utm_medium: str(e.utm_medium, 100), utm_campaign: str(e.utm_campaign, 100) }];
    }
    if (e.t === 'leave' && UUID.test(e.id ?? '')) return [{ t: 'leave', id: e.id, ms: Math.max(0, int(e.ms)), scroll: Math.max(0, Math.min(100, int(e.scroll))) }];
    if (e.t === 'ev' && NAME.test(e.name ?? '')) return [{ t: 'ev', name: e.name, path: str(e.path, 300), props: props(e.props) }];
    return [];
  });
  if (!events.length) return json({ v: p.v });

  const ctx = {
    vid: p.v, sid: p.s, site: p.site, new_session: !!p.ns, fresh: !!p.f, user_id: uid,
    ip_prefix: o.prefix, ip_hash: o.ipHash, fp, country: o.country, region: o.region, city: o.city, lat: o.lat, lon: o.lon, tz,
    browser_lang: browserLang, device: ua.device, browser: ua.browser, os: ua.os, screen, bot: ua.bot || p.wd === true,
  };
  const { data, error } = await supabaseAdmin().rpc('track_ingest', { ctx, evs: events });
  if (error) throw new HttpError(500, 'track_failed', error.message);
  const r = (data ?? {}) as { vid?: string; lookup?: boolean; alerted?: boolean };
  if (r.lookup && o.ip && o.prefix) after(() => lookupNetwork(o.ip!, o.prefix!));
  if (r.alerted) after(() => mailAlerts([{ kind: 'track_flood', ip_prefix: o.prefix }]));
  return json({ v: r.vid ?? p.v });
}

// ---------------------------------------------------------------- registro de la API

let released = false;
/** Anota la versión publicada la primera vez que la API arranca con ella: el panel la cruza con visitas y errores. */
export function noteRelease() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (released || !sha || process.env.VERCEL_ENV !== 'production') return;
  released = true;
  // Al mezclar un PR, la primera línea es "Merge pull request…" y el título va después.
  const lines = (process.env.VERCEL_GIT_COMMIT_MESSAGE ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const message = (/^Merge /.test(lines[0] ?? '') && lines[1] ? lines[1] : lines[0] ?? '').slice(0, 300) || null;
  after(async () => { await supabaseAdmin().from('releases').upsert({ sha, message }, { onConflict: 'sha', ignoreDuplicates: true }); });
}

/** Un evento que nace en el servidor (por ejemplo, un diagrama que dibujó Claude por MCP). */
export function noteEvent(name: string, userId: string, props: Record<string, unknown>) {
  if (!process.env.VERCEL && process.env.TRACK_DEV !== '1') return;
  after(async () => {
    const { data } = await supabaseAdmin().from('app_settings').select('key, value').in('key', ['tracking_enabled', 'track_app']);
    if (data?.some((r) => r.value === false)) return;
    await supabaseAdmin().from('events').insert({ site: 'app', user_id: userId, name, props });
  });
}

/** Quién llamó (lo anotan caller() y, más adelante, la llave del MCP) para el registro de la petición. */
const callers = new WeakMap<Request, { userId?: string; keyId?: string }>();
export function noteCaller(req: Request, who: { userId?: string; keyId?: string }) {
  callers.set(req, { ...callers.get(req), ...who });
  // Solo el id: el panel lo cruza con la cuenta; a Sentry no llega el correo ni el nombre.
  if (who.userId) Sentry.setUser({ id: who.userId });
}

/** Guarda la petición y vigila el ritmo; las alertas críticas nuevas salen por correo. */
export function logRequest(req: Request, route: string, status: number, ms: number, error?: string) {
  // Solo en Vercel: el dev server local usa la misma base y llenaría el panel con las pruebas (TRACK_DEV=1 para probarlo).
  if (!process.env.VERCEL && process.env.TRACK_DEV !== '1') return;
  after(async () => {
    const o = await originOf(req);
    const who = callers.get(req) ?? {};
    const { data } = await supabaseAdmin().rpc('log_api_request', {
      r: { route, method: req.method, status, ms: Math.round(ms), user_id: who.userId ?? null, key_id: who.keyId ?? null,
        ip_prefix: o.prefix, ip_hash: o.ipHash, country: o.country, error: error ?? null },
    });
    const alerts = ((data ?? {}) as { alerts?: { kind: string }[] }).alerts ?? [];
    if (alerts.length) await mailAlerts(alerts);
  });
}
