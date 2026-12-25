// Navegación del panel: ?s=<sección> y, en Personas, &id=<cuenta o visitante>. Las rutas van en inglés, como en eUML.
import { useEffect, useState } from 'react';

export const SECTIONS = [
  ['today', 'Hoy', 'home'],
  ['traffic', 'Tráfico', 'globe'],
  ['visitors', 'Visitantes', 'view'],
  ['product', 'Producto', 'diagram'],
  ['people', 'Personas', 'users'],
  ['revenue', 'Ingresos', 'card'],
  ['emails', 'Correos', 'mail'],
  ['health', 'Salud', 'pulse'],
  ['settings', 'Ajustes', 'gear'],
] as const;
export type Section = (typeof SECTIONS)[number][0];
export interface Route { s: Section; id: string | null }

// Direcciones del panel anterior, por si quedaron en favoritos o en correos de alerta.
const OLD: Record<string, Section> = { overview: 'today', editor: 'product', users: 'people', api: 'health', alerts: 'health' };

export const route = (): Route => {
  const p = new URLSearchParams(location.search);
  const raw = p.get('s') ?? '';
  const person = p.get('u') ?? p.get('v');
  if (person) return { s: 'people', id: person };
  const s = SECTIONS.find(([k]) => k === raw)?.[0] ?? OLD[raw] ?? 'today';
  return { s, id: s === 'people' ? p.get('id') : null };
};

export const href = (s: Section, id?: string | null) => (s === 'today' ? '/' : `/?s=${s}${id ? `&id=${id}` : ''}`);

export function go(s: Section, id?: string | null) {
  history.pushState(null, '', href(s, id));
  dispatchEvent(new PopStateEvent('popstate'));
  scrollTo(0, 0);
}
export const openPerson = (id: string) => go('people', id);

export function useRoute() {
  const [r, setR] = useState(route);
  useEffect(() => {
    const pop = () => setR(route());
    addEventListener('popstate', pop);
    return () => removeEventListener('popstate', pop);
  }, []);
  return r;
}
