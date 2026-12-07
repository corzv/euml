// Seña de un proyecto: un cuadro con su inicial sobre una trama propia (rayado, puntos, renglones, cuadriculado…), fija
// para cada proyecto. El diseño es monocromo, así que la trama hace lo que haría un color: distinguir proyectos de un
// vistazo en la barra lateral, en sus tarjetas y en cada diagrama que les pertenece.
import { useId } from 'react';

// En orden de contraste: los primeros proyectos de un espacio reciben las tramas más distintas entre sí.
const TRAMAS = ['solid', 'hatch', 'dots', 'rows', 'cross', 'back', 'cols', 'grid'] as const;
type Trama = (typeof TRAMAS)[number];
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// Las tramas se reparten por orden de creación en el espacio, así no se repiten hasta el noveno proyecto.
let assigned = new Map<string, Trama>();
export function assignTramas(projects: { id: string; createdAt: number }[]) {
  const next = new Map<string, Trama>();
  [...projects].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)).forEach((p, i) => next.set(p.id, TRAMAS[i % TRAMAS.length]!));
  assigned = next;
}
export const tramaOf = (id: string): Trama => assigned.get(id) ?? TRAMAS[hash(id) % TRAMAS.length]!;

export function ProjectMark({ id, name, size = 20, className }: { id: string; name: string; size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const t = tramaOf(id), letter = name.trim()[0]?.toUpperCase() ?? 'P';
  const solid = t === 'solid';
  const stroke = 'var(--ink-2)';
  const pattern = {
    hatch: <path d="M0 6 6 0M-1 1 1 -1M5 7 7 5" stroke={stroke} strokeWidth="1.3" />,
    back: <path d="M0 0 6 6M-1 5 1 7M5 -1 7 1" stroke={stroke} strokeWidth="1.3" />,
    dots: <circle cx="3" cy="3" r="1.15" fill={stroke} />,
    rows: <path d="M0 3h6" stroke={stroke} strokeWidth="1.3" />,
    cols: <path d="M3 0v6" stroke={stroke} strokeWidth="1.3" />,
    cross: <path d="M0 6 6 0M0 0 6 6" stroke={stroke} strokeWidth=".8" />,
    grid: <path d="M0 .5h6M.5 0v6" stroke={stroke} strokeWidth=".8" />,
    solid: null,
  }[t];
  return (
    <svg className={`pmark${className ? ` ${className}` : ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {pattern && <defs><pattern id={`pm${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">{pattern}</pattern></defs>}
      <rect x=".75" y=".75" width="22.5" height="22.5" rx="5" fill={solid ? 'var(--ink)' : 'var(--sheet)'} stroke={solid ? 'var(--ink)' : 'var(--line)'} strokeWidth="1.5" />
      {pattern && <rect x="1.5" y="1.5" width="21" height="21" rx="4.3" fill={`url(#pm${uid})`} />}
      <text x="12" y="16.6" textAnchor="middle" fontSize="13" fontWeight="700" fontFamily="var(--cond)" fill={solid ? 'var(--sheet)' : 'var(--ink)'}
        stroke={solid ? 'none' : 'var(--sheet)'} strokeWidth="3.2" strokeLinejoin="round" paintOrder="stroke">{letter}</text>
    </svg>
  );
}
