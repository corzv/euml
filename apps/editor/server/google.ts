// Search Console con una cuenta de servicio de solo lectura: qué busca la gente antes de llegar a euml.dev.
// La llave va completa en GOOGLE_SEARCH_KEY (Vercel) o en un archivo local fuera de git, con su ruta en GOOGLE_SEARCH_KEY_FILE.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HttpError } from './env.js';

const SITE = 'sc-domain:euml.dev';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
interface Key { client_email: string; private_key: string }

export const googleReady = () => !!(process.env.GOOGLE_SEARCH_KEY || process.env.GOOGLE_SEARCH_KEY_FILE);

function key(): Key {
  let raw = process.env.GOOGLE_SEARCH_KEY;
  if (!raw) {
    // La API local corre desde apps/editor y el archivo vive en la raíz del monorepo.
    const file = process.env.GOOGLE_SEARCH_KEY_FILE ?? '';
    for (const base of [process.cwd(), resolve(process.cwd(), '../..')]) {
      try { raw = readFileSync(resolve(base, file), 'utf8'); break; } catch { /* se prueba en la otra carpeta */ }
    }
  }
  try {
    const k = JSON.parse(raw ?? '') as Key;
    if (k.client_email && k.private_key) return k;
  } catch { /* abajo */ }
  throw new HttpError(500, 'google_key_invalid', 'La llave de Search Console no se pudo leer.');
}

/** El correo de la cuenta de servicio, para agregarla en Search Console. */
export const googleEmail = () => { try { return key().client_email; } catch { return null; } };

let token: { value: string; until: number } | null = null;
async function accessToken() {
  if (token && token.until > Date.now() + 60_000) return token.value;
  const k = key(), now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  const signature = createSign('RSA-SHA256').update(head).sign(k.private_key, 'base64url');
  const res = await fetch(TOKEN_URL, {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${signature}` }),
  });
  const out = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
  if (!res.ok || !out.access_token) throw new HttpError(502, 'google_token_failed');
  token = { value: out.access_token, until: Date.now() + (out.expires_in ?? 3600) * 1000 };
  return token.value;
}

let access: { ok: boolean; until: number } | null = null;
/** Si Google ya deja leer la propiedad. Con la llave puesta no basta: hay que agregar la cuenta en Search Console. `null` si no se pudo comprobar. */
export async function googleAccess(): Promise<boolean | null> {
  if (access && access.until > Date.now()) return access.ok;
  try {
    const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}`, { headers: { authorization: `Bearer ${await accessToken()}` }, signal: AbortSignal.timeout(4000) });
    if (!res.ok && res.status !== 403 && res.status !== 404) return null;
    access = { ok: res.ok, until: Date.now() + (res.ok ? 3600_000 : 60_000) };
    return access.ok;
  } catch { return null; }
}

interface Row { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }
async function query(body: Record<string, unknown>): Promise<Row[]> {
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    method: 'POST', signal: AbortSignal.timeout(12_000),
    headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (res.status === 403) throw new HttpError(502, 'google_no_access', 'La cuenta de servicio todavía no tiene acceso a la propiedad.');
  if (!res.ok) throw new HttpError(502, 'google_failed', `Search Console respondió ${res.status}.`);
  return ((await res.json()) as { rows?: Row[] }).rows ?? [];
}

const iso = (d: number) => new Date(Date.now() - d * 86400_000).toISOString().slice(0, 10);

/** Las búsquedas del periodo con su lugar en el anterior, la página donde caen y el total por día. */
export async function searches(days: number) {
  // Google entrega los datos con dos o tres días de retraso.
  const span = Math.max(7, days), lag = 2;
  const now = { startDate: iso(span + lag), endDate: iso(lag) }, before = { startDate: iso(span * 2 + lag), endDate: iso(span + lag + 1) };
  const [rows, old, byDay] = await Promise.all([
    query({ ...now, dimensions: ['query', 'page'], rowLimit: 200 }), query({ ...before, dimensions: ['query'], rowLimit: 500 }), query({ ...now, dimensions: ['date'], rowLimit: 400 }),
  ]);
  const was = new Map(old.map((r) => [r.keys[0]!, r.position]));
  const by = new Map<string, { q: string; page: string; clicks: number; impressions: number; pos: number; best: number }>();
  for (const r of rows) {
    const [q, page] = r.keys as [string, string];
    const x = by.get(q) ?? { q, page, clicks: 0, impressions: 0, pos: 0, best: -1 };
    if (r.impressions > x.best) { x.page = page; x.best = r.impressions; }
    x.clicks += r.clicks; x.pos += r.position * r.impressions; x.impressions += r.impressions;
    by.set(q, x);
  }
  return {
    from: now.startDate, to: now.endDate,
    days: byDay.map((r) => ({ d: r.keys[0], clicks: r.clicks, impressions: r.impressions })),
    rows: [...by.values()].sort((a, b) => b.impressions - a.impressions).slice(0, 12).map((x) => ({
      q: x.q, page: x.page.replace(/^https?:\/\/(www\.)?euml\.dev/, '') || '/', clicks: x.clicks, impressions: x.impressions,
      position: x.impressions ? x.pos / x.impressions : 0, before: was.get(x.q) ?? null,
    })),
  };
}
