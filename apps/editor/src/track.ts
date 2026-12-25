// Analítica propia del editor (app.euml.dev): visitas, tiempo activo y uso (símbolos, conexiones, exportar, crear).
// Va a /api/e del mismo dominio, sin scripts de terceros. El visitante es el mismo que en la landing (cookie de
// .euml.dev), así el panel une la visita a euml.dev con la cuenta que se crea aquí. Con sesión, la petición lleva el
// token y el servidor anota la cuenta. Nada corre fuera de app.euml.dev (localhost, vistas previas).
//
// El uso no manda un evento por clic: suma contadores y los envía cada minuto (y al ocultar la pestaña).
import { supabase } from './cloud/client';
import { useSession } from './cloud/session';
import { useEditor } from './store';
import { currentScope, useWorkspace } from './hub/workspace';
import { opensEditor } from './load';
import { lang } from './i18n';

const PROD = /(^|\.)euml\.dev$/.test(location.hostname);
const ENDPOINT = '/api/e';
const DAY = 86400;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cookie = (k: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`))?.[1] ?? null;
const setCookie = (k: string, v: string, maxAge: number) => {
  document.cookie = `${k}=${v}; path=/; max-age=${maxAge}; samesite=lax; domain=.euml.dev; secure`;
};
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
};
const uuid = () => crypto.randomUUID();
const gpc = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
const enabled = () => PROD && cookie('euml_nt') !== '1';

let vis: { v: string; fresh: boolean } | null = null;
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
function session() {
  let s = cookie('euml_sid');
  const ns = !s;
  if (!s) s = uuid().replace(/-/g, '').slice(0, 16);
  setCookie('euml_sid', s, 30 * 60);
  return { s, ns };
}

type Ev = Record<string, unknown> & { t: 'pv' | 'leave' | 'ev' };
let first = true;

async function send(events: Ev[]) {
  if (!enabled() || !events.length) return;
  vis ??= visitor();
  const { s, ns } = session();
  const body = JSON.stringify({
    v: vis.v, f: vis.fresh, s, ns, site: 'app', e: events,
    sc: `${screen.width}x${screen.height}`, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, bl: navigator.language, wd: navigator.webdriver === true,
  });
  vis.fresh = false;
  let token: string | undefined;
  try { token = (await supabase?.auth.getSession())?.data.session?.access_token; } catch { /* sin sesión */ }
  const req = fetch(ENDPOINT, {
    method: 'POST', body, keepalive: true,
    headers: { 'content-type': 'text/plain', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  if (first) {
    first = false;
    req.then((r) => (r.status === 200 ? r.json() : null)).then((r: { v?: string } | null) => {
      if (r?.v && UUID.test(r.v) && vis && r.v !== vis.v) {
        vis.v = r.v;
        if (gpc) sessionStorage.setItem('euml.vid', r.v); else { setCookie('euml_vid', r.v, 400 * DAY); ls.set('euml.vid', r.v); }
      }
    }).catch(() => {});
  } else req.catch(() => {});
}

/** Un hito con nombre: diagram_create, export, sign_in... */
export function track(name: string, props: Record<string, string | number | boolean> = {}) {
  void send([{ t: 'ev', name, path: route(), props }]);
}

// ---------------------------------------------------------------- uso agrupado

const n: Record<string, number> = {};
const nodes: Record<string, number> = {};
let activeMs = 0, lastInput = 0, lastTick = performance.now();
const bump = (k: string, by = 1) => { n[k] = (n[k] ?? 0) + by; };

/** Tiempo activo: pestaña visible y alguna acción en el último minuto. */
function tick() {
  const now = performance.now();
  if (document.visibilityState === 'visible' && now - lastInput < 60_000) activeMs += now - lastTick;
  lastTick = now;
}

function flush() {
  tick();
  const hasCounts = Object.keys(n).length > 0;
  if (!hasCounts && activeMs < 1000) return;
  const props: Record<string, unknown> = { active_ms: Math.round(activeMs), n: { ...n }, nodes: { ...nodes } };
  for (const k of Object.keys(n)) delete n[k];
  for (const k of Object.keys(nodes)) delete nodes[k];
  activeMs = 0;
  void send([{ t: 'ev', name: 'usage', path: route(), props }]);
}

/** La ruta sin ids: qué parte de la app (los diagramas y links no se guardan). */
function route() {
  if (/^\/s\//.test(location.pathname)) return '/s';
  const q = new URLSearchParams(location.search);
  if (q.has('invite')) return '/invite';
  if (opensEditor()) return q.has('library') ? '/editor/library' : q.has('pattern') ? '/editor/pattern' : q.has('demo') ? '/editor/demo' : '/editor';
  return `/hub${q.get('s') ? `/${q.get('s')!.replace(/[^a-z_-]/gi, '').slice(0, 20)}` : ''}`;
}

let pvId: string | null = null, shown = 0, visible = 0;
function pageView() {
  if (pvId) leave();
  pvId = uuid();
  shown = document.visibilityState === 'visible' ? performance.now() : 0;
  visible = 0;
  let ref: string | undefined;
  try { const r = document.referrer ? new URL(document.referrer) : null; if (r && r.hostname !== location.hostname) ref = r.hostname.replace(/^www\./, ''); } catch { /* nada */ }
  const q = new URLSearchParams(location.search);
  void send([{ t: 'pv', id: pvId, path: route(), ref, lang, utm_source: q.get('utm_source') ?? undefined, utm_medium: q.get('utm_medium') ?? undefined, utm_campaign: q.get('utm_campaign') ?? undefined }]);
}
function leave() {
  if (!pvId) return;
  if (shown) { visible += performance.now() - shown; shown = document.visibilityState === 'visible' ? performance.now() : 0; }
  void send([{ t: 'leave', id: pvId, ms: Math.round(visible), scroll: 0 }]);
}

/** Envuelve una acción del store para contarla sin cambiar lo que hace. */
function wrap<K extends keyof ReturnType<typeof useEditor.getState>>(key: K, count: (...args: never[]) => void) {
  const orig = useEditor.getState()[key] as unknown as (...a: unknown[]) => unknown;
  useEditor.setState({ [key]: (...a: unknown[]) => { try { (count as (...x: unknown[]) => void)(...a); } catch { /* nada */ } return orig(...a); } } as never);
}

export function startTracking() {
  if (!enabled()) return;
  pageView();
  addEventListener('popstate', pageView);

  for (const ev of ['pointerdown', 'keydown', 'wheel'] as const) addEventListener(ev, () => { tick(); lastInput = performance.now(); }, { passive: true, capture: true });
  setInterval(flush, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { flush(); leave(); }
    else { shown = performance.now(); lastTick = performance.now(); }
  });
  addEventListener('pagehide', () => { flush(); leave(); });

  // Uso del lienzo.
  wrap('addNode', (stereotype: string) => { bump('node'); nodes[stereotype] = (nodes[stereotype] ?? 0) + 1; });
  wrap('addZone', () => bump('zone'));
  wrap('addConnector', () => bump('edge'));
  wrap('removeSelected', () => bump('delete'));
  wrap('undo', () => bump('undo'));
  wrap('redo', () => bump('redo'));
  wrap('duplicate', () => bump('duplicate'));

  // Crear proyectos y diagramas (en la nube o en este navegador).
  const ws = useWorkspace.getState();
  const createDiagram = ws.createDiagram, createProject = ws.createProject;
  useWorkspace.setState({
    createDiagram: (p) => { const m = createDiagram(p); track('diagram_create', { cloud: currentScope().kind === 'cloud', origin: p.origin ?? 'blank', diagram: m.id }); return m; },
    createProject: (p) => { const r = createProject(p); track('project_create', { framework: p.framework, ai: p.aiView }); return r; },
  });

  // Entrar y crear cuenta: al cambiar de persona (la cuenta nueva, si se creó hace menos de 10 minutos).
  let was = useSession.getState().user?.id ?? null;
  useSession.subscribe((s) => {
    const now = s.user?.id ?? null;
    if (now === was) return;
    was = now;
    if (!s.user) { track('sign_out'); return; }
    const provider = String(s.user.app_metadata?.provider ?? 'email');
    const fresh = Date.now() - Date.parse(s.user.created_at) < 10 * 60_000;
    track(fresh ? 'sign_up' : 'sign_in', { method: provider });
  });
}
