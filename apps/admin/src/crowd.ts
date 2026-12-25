// Las personas del periodo con todas sus páginas (admin_crowd): Hoy y Tráfico filtran sobre esto en el navegador, así
// tocar un país, un día o una fila responde al momento.
import { useMemo } from 'react';
import type { Someone } from './kit';
import type { Plan } from './plans';
import { useLoad } from './ui';

export interface Visit { at: number; /** Días del calendario atrás: 0 es hoy. */ d: number; h: number; app: boolean; path: string; ms: number }
export interface Soul extends Someone {
  who: string; created_at: string | null; first_at: string | null; sus: boolean; country: string | null; city: string | null; lat: number | null; lon: number | null;
  network: string | null; network_kind: string | null; device: string | null; browser: string | null; os: string | null; screen: string | null; lang: string | null;
  source: string | null; plans: Plan[]; diagrams: number[]; unconfirmed: boolean; bad_mail: boolean;
  visits: Visit[]; /** Días atrás en que creó su cuenta. */ signup: number | null; /** Días atrás de cada diagrama. */ drawn: number[]; first: number | null;
}
export interface Release { sha: string; message: string | null; at: string }
interface Raw { people: Soul[]; visits: [number, number, 0 | 1, string, number][]; capped: boolean; releases: Release[] }

/** Cuántas medianoches locales han pasado desde un instante. */
export const daysAgo = (t: number) => {
  const a = new Date(t), b = new Date();
  return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 86400_000);
};
export const dayAt = (d: number) => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - d); return x; };
export const dayName = (d: number) => dayAt(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
export const ago = (iso: string | null) => (iso ? daysAgo(Date.parse(iso)) : null);

export function useCrowd(days: number) {
  const { data, error } = useLoad<Raw>('/admin/crowd', { days }, 60_000);
  const crowd = useMemo(() => {
    if (!data) return null;
    const people: Soul[] = data.people.map((p) => ({ ...p, visits: [], signup: ago(p.created_at), first: ago(p.first_at), drawn: p.diagrams.map((s) => daysAgo(s * 1000)) }));
    for (const [i, sec, app, path, ms] of data.visits) {
      const at = sec * 1000;
      people[i]?.visits.push({ at, d: daysAgo(at), h: new Date(at).getHours(), app: app === 1, path, ms });
    }
    return { people, releases: data.releases, capped: data.capped };
  }, [data]);
  return { crowd, error };
}

export const came = (p: Soul, from: number, to: number, web = false) => p.visits.some((v) => v.d >= from && v.d < to && (!web || !v.app));
export const usedApp = (p: Soul, days: number) => p.visits.some((v) => v.app && v.d < days) || (!!p.user_id && p.drawn.some((d) => d < days));
export const lastAt = (p: Soul) => (p.visits[0] ? p.visits[0].at + p.visits[0].ms : 0);
export const isLive = (p: Soul) => Date.now() - lastAt(p) < 300_000;
export const uniq = <T,>(a: T[]) => [...new Set(a)];
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Con cuenta primero: son a quienes se reconoce. */
export const knownFirst = (a: Soul[]) => [...a].sort((x, y) => Number(!!y.user_id) - Number(!!x.user_id) || lastAt(y) - lastAt(x));

const SOURCES: [RegExp, string][] = [[/(^|\.)google\./, 'Google'], [/bing\.com/, 'Bing'], [/duckduckgo/, 'DuckDuckGo'], [/github\.com/, 'GitHub'], [/baidu/, 'Baidu'], [/(^|\.)(x|twitter)\.com|^t\.co/, 'X'], [/linkedin|lnkd/, 'LinkedIn'], [/reddit/, 'Reddit'], [/chatgpt|openai/, 'ChatGPT'], [/claude\.ai/, 'Claude'], [/ycombinator/, 'Hacker News']];
export const sourceName = (s: string | null) => (s ? SOURCES.find(([r]) => r.test(s))?.[1] ?? s.replace(/^www\./, '') : 'Escribió la dirección');
export function section(path: string) {
  const p = path.replace(/^\/es(?=\/|$)/, '') || '/';
  return p === '/' ? 'Inicio' : /^\/library/.test(p) ? 'Biblioteca' : /^\/patterns/.test(p) ? 'Patrones' : /^\/pricing/.test(p) ? 'Precios' : /^\/tools/.test(p) ? 'Herramientas' : /^\/spec/.test(p) ? 'Especificación' : 'Otras páginas';
}
/** "Jueves 24 de diciembre." */
export const todayText = () => { const t = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''); return `${t[0]!.toUpperCase()}${t.slice(1)}.`; };
