// Lectura de Sentry para el panel, con el token de solo lectura de la integración interna (SENTRY_PANEL_TOKEN).
import { HttpError } from './env.js';

const API = 'https://sentry.io/api/0/organizations/euml';
export const sentryReady = () => !!process.env.SENTRY_PANEL_TOKEN;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${process.env.SENTRY_PANEL_TOKEN}` }, signal: AbortSignal.timeout(12_000) });
  if (!res.ok) throw new HttpError(502, 'sentry_failed', `Sentry respondió ${res.status}.`);
  return (await res.json()) as T;
}

interface RawIssue {
  id: string; shortId: string; title: string; culprit: string; count: string; userCount: number; firstSeen: string; lastSeen: string; status: string; permalink: string;
  project: { slug: string; name: string }; metadata: { type?: string; value?: string; filename?: string };
}
export async function issues() {
  const rows = await get<RawIssue[]>('/issues/?query=&statsPeriod=30d&sort=date&limit=25&project=-1');
  return rows.map((r) => ({
    id: r.id, short: r.shortId, title: r.title, culprit: r.culprit, count: Number(r.count), people: r.userCount, first_at: r.firstSeen, last_at: r.lastSeen,
    status: r.status, url: r.permalink, project: r.project.slug, file: r.metadata.filename ?? null,
  }));
}

interface Frame { filename?: string; function?: string; lineNo?: number; inApp?: boolean; context?: [number, string][] }
interface RawEvent {
  user?: { id?: string } | null; dateCreated?: string; release?: { version?: string } | null; tags?: { key: string; value: string }[];
  entries?: { type: string; data: { values?: Record<string, unknown>[] } }[];
}
/** Un error por dentro: la línea que falló, los pasos anteriores, la publicación y las cuentas a las que les pasó. */
export async function issue(id: string) {
  const [ev, list] = await Promise.all([get<RawEvent>(`/issues/${id}/events/latest/`), get<RawEvent[]>(`/issues/${id}/events/?limit=50`).catch(() => [])]);
  const entry = (t: string) => ev.entries?.find((e) => e.type === t)?.data.values ?? [];
  const ex = entry('exception').at(-1) as { type?: string; value?: string; stacktrace?: { frames?: Frame[] } } | undefined;
  const frames = ex?.stacktrace?.frames ?? [];
  const frame = [...frames].reverse().find((f) => f.inApp && f.context?.length) ?? [...frames].reverse().find((f) => f.context?.length) ?? frames.at(-1);
  const crumbs = (entry('breadcrumbs') as { timestamp?: string; category?: string; message?: string; level?: string; data?: Record<string, unknown> }[]).slice(-3);
  const tag = (k: string) => ev.tags?.find((t) => t.key === k)?.value ?? null;
  return {
    type: ex?.type ?? null, value: ex?.value ?? null, at: ev.dateCreated ?? null, release: ev.release?.version ?? null,
    browser: tag('browser.name') ?? tag('browser'), os: tag('os.name') ?? tag('os'), route: tag('route') ?? tag('transaction'),
    frame: frame ? { file: frame.filename ?? '', fn: frame.function ?? '', line: frame.lineNo ?? 0, code: (frame.context ?? []).slice(0, 11).map(([n, s]) => [n, String(s).slice(0, 220)]) } : null,
    steps: crumbs.map((c) => ({ at: c.timestamp ?? null, kind: c.category ?? '', text: (c.message ?? [c.data?.method, c.data?.url, c.data?.status_code].filter(Boolean).join(' ')).slice(0, 140), bad: c.level === 'error' })),
    users: [...new Set([ev, ...list].map((e) => e.user?.id).filter((u): u is string => !!u))].slice(0, 12),
  };
}
