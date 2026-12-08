// Analítica propia de la landing: páginas vistas, tiempo, scroll y clics a los botones. Todo va a euml.dev/api/e (el
// mismo dominio; api/e.ts lo reenvía a la API), sin cookies de terceros ni scripts de fuera, así no lo frenan los
// bloqueadores ni los filtros de redes escolares. Nada corre fuera de euml.dev (localhost, vistas previas de Vercel).
//
// Visitante: un id aleatorio en una cookie de .euml.dev (la comparte el editor) con copia en localStorage; sesión: otra
// cookie que vence a los 30 min sin actividad. Con Global Privacy Control el id dura solo la pestaña.

const PROD = /(^|\.)euml\.dev$/.test(location.hostname) && !location.hostname.startsWith('admin.');
const ENDPOINT = '/api/e';
const DAY = 86400;

const cookie = (k: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`))?.[1] ?? null;
const setCookie = (k: string, v: string, maxAge: number) => {
  document.cookie = `${k}=${v}; path=/; max-age=${maxAge}; samesite=lax; domain=.euml.dev; secure`;
};
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
};
const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (+c / 4)))).toString(16));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const gpc = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/** El id del visitante: cookie, si no localStorage, si no uno nuevo (fresh: el servidor puede reconocerlo por su huella). */
function visitor() {
  if (gpc) {
    let v = sessionStorage.getItem('euml.vid');
    const fresh = !v;
    if (!v) { v = uuid(); sessionStorage.setItem('euml.vid', v); }
    return { v, fresh };
  }
  let v = cookie('euml_vid') ?? ls.get('euml.vid');
  const fresh = !v || !UUID.test(v);
  if (fresh) v = uuid();
  setCookie('euml_vid', v!, 400 * DAY);
  ls.set('euml.vid', v!);
  return { v: v!, fresh };
}
const keep = (v: string) => { if (!gpc) { setCookie('euml_vid', v, 400 * DAY); ls.set('euml.vid', v); } else sessionStorage.setItem('euml.vid', v); };

/** La sesión: sigue viva mientras haya actividad en menos de 30 min (también al pasar al editor). */
function session() {
  let s = cookie('euml_sid');
  const ns = !s;
  if (!s) s = uuid().replace(/-/g, '').slice(0, 16);
  setCookie('euml_sid', s, 30 * 60);
  return { s, ns };
}

type Ev = Record<string, unknown> & { t: 'pv' | 'leave' | 'ev' };
let vis: { v: string; fresh: boolean } | null = null;
let firstSent = false;

function send(events: Ev[], beacon = false) {
  if (!vis) vis = visitor();
  const { s, ns } = session();
  const body = JSON.stringify({
    v: vis.v, f: vis.fresh, s, ns, site: 'web', e: events,
    sc: `${screen.width}x${screen.height}`, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, bl: navigator.language,
    wd: navigator.webdriver === true,
  });
  vis.fresh = false;
  if (beacon && navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return;
  const req = fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } });
  // La primera respuesta puede traer otro id (el servidor reconoció a alguien que lo había perdido).
  if (!firstSent) {
    firstSent = true;
    req.then((r) => (r.ok && r.status === 200 ? r.json() : null)).then((r: { v?: string } | null) => {
      if (r?.v && UUID.test(r.v) && vis && r.v !== vis.v) { vis.v = r.v; keep(r.v); }
    }).catch(() => {});
  } else req.catch(() => {});
}

// ---------------------------------------------------------------- página vista, tiempo y scroll

let pv: { id: string; shown: number; visibleMs: number; scroll: number } | null = null;

const scrollPct = () => {
  const h = document.documentElement.scrollHeight - innerHeight;
  return h <= 0 ? 100 : Math.round(Math.min(100, (scrollY / h) * 100));
};

function leave(beacon: boolean) {
  if (!pv) return;
  if (pv.shown) { pv.visibleMs += performance.now() - pv.shown; pv.shown = document.visibilityState === 'visible' ? performance.now() : 0; }
  send([{ t: 'leave', id: pv.id, ms: Math.round(pv.visibleMs), scroll: pv.scroll }], beacon);
}

function pageView() {
  if (pv) leave(false);
  const q = new URLSearchParams(location.search);
  let ref: string | undefined;
  try {
    const r = document.referrer ? new URL(document.referrer) : null;
    // Solo el sitio de donde viene, nunca la URL completa (puede traer búsquedas o datos).
    if (r && !/(^|\.)euml\.dev$/.test(r.hostname)) ref = r.hostname.replace(/^www\./, '');
  } catch { /* referrer raro */ }
  pv = { id: uuid(), shown: document.visibilityState === 'visible' ? performance.now() : 0, visibleMs: 0, scroll: scrollPct() };
  send([{
    t: 'pv', id: pv.id, path: location.pathname, title: document.title, ref, lang: document.documentElement.lang,
    utm_source: q.get('utm_source') ?? q.get('ref') ?? undefined, utm_medium: q.get('utm_medium') ?? undefined, utm_campaign: q.get('utm_campaign') ?? undefined,
  }]);
}

/** Un evento con nombre (minúsculas, guiones bajos): clics, botones, formularios. */
export function track(name: string, props: Record<string, string | number | boolean> = {}) {
  if (!PROD || cookie('euml_nt') === '1') return;
  send([{ t: 'ev', name, path: location.pathname, props }]);
}

export function startTracking() {
  // euml_nt=1: el panel de admin la pone para no contar las visitas propias.
  if (!PROD || cookie('euml_nt') === '1') return;
  // El router de Astro avisa en la primera carga y en cada cambio de idioma sin recarga.
  document.addEventListener('astro:page-load', pageView);
  addEventListener('scroll', () => { if (pv) pv.scroll = Math.max(pv.scroll, scrollPct()); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!pv) return;
    if (document.visibilityState === 'hidden') leave(true);
    else pv.shown = performance.now();
  });
  addEventListener('pagehide', () => leave(true));
  // Clics: al editor, a otros sitios y a lo que tenga data-track="nombre".
  document.addEventListener('click', (e) => {
    const el = (e.target as Element).closest?.('a, button, [data-track]');
    if (!el) return;
    const named = el.getAttribute('data-track');
    if (named) { track(named.replace(/[^a-z0-9_]/gi, '_').toLowerCase().slice(0, 40), { label: (el.textContent ?? '').trim().slice(0, 60) }); return; }
    const href = el.getAttribute('href');
    if (!href) return;
    let u: URL;
    try { u = new URL(href, location.href); } catch { return; }
    if (u.hostname === 'app.euml.dev') track('cta_editor', { label: (el.textContent ?? '').trim().slice(0, 60), pattern: u.searchParams.get('pattern') ?? '' });
    else if (u.hostname !== location.hostname && /^https?:$/.test(u.protocol)) track('outbound', { host: u.hostname });
  }, { capture: true, passive: true });
}
