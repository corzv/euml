// Piezas comunes del panel: tarjetas en una rejilla de 12 columnas, selector segmentado, carga de datos (también
// paginada en el servidor), paginador, diálogo y avisos.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, errorText, fmt } from './api';

/** Columnas que ocupa una tarjeta en la rejilla de 12 (en pantallas angostas todas van a lo ancho). */
export type Span = 3 | 4 | 5 | 6 | 7 | 8 | 12;

export function Card({ title, note, actions, children, span = 6, className = '', flush, foot }: {
  title?: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode; span?: Span; className?: string;
  /** Sin relleno en el cuerpo (tablas y mapas que llegan al borde). */
  flush?: boolean;
  foot?: ReactNode;
}) {
  return (
    <section className={`card s${span} ${className}`}>
      {(title || actions) && (
        <header className="card-h">
          <div><h3>{title}</h3>{note && <p>{note}</p>}</div>
          {actions && <div className="card-a">{actions}</div>}
        </header>
      )}
      <div className={`card-b${flush ? ' flush' : ''}`}>{children}</div>
      {foot && <footer className="card-f">{foot}</footer>}
    </section>
  );
}

export const Grid = ({ children }: { children: ReactNode }) => <div className="g">{children}</div>;

export function Segmented<T extends string | number>({ value, options, onChange, label, size }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; size?: 'sm';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (el) setMark({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    // Las fuentes pueden llegar después del primer pintado y mover los anchos.
    void document.fonts?.ready.then(measure);
  }, [value, options.length]);
  return (
    <div className={`seg${size ? ` ${size}` : ''}`} role="group" aria-label={label} ref={ref}>
      {mark && <span className="seg-mark" style={{ transform: `translateX(${mark.left}px)`, width: mark.width }} />}
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Carga una lectura del panel y la vuelve a pedir cuando cambian sus argumentos (o cada `every` ms). */
export function useLoad<T>(path: string, body: Record<string, unknown>, every?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(body);
  const seq = useRef(0);
  const load = useCallback(async (quiet = false) => {
    const n = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const out = await api<T>(path, JSON.parse(key));
      // Una respuesta vieja (de otra página o filtro) no pisa la nueva.
      if (n === seq.current) { setData(out); setError(null); }
    } catch (e) { if (n === seq.current) setError(errorText(e)); }
    if (n === seq.current) setLoading(false);
  }, [path, key]);
  useEffect(() => {
    void load();
    if (!every) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, every);
    return () => clearInterval(t);
  }, [load, every]);
  return { data, error, loading, reload: () => load(true) };
}

export interface Paged<R> { total: number; rows: R[] }

/**
 * Una lista paginada en el servidor (/admin/list): guarda la página y vuelve a la primera cuando cambian los filtros.
 * Mientras llega la página nueva se sigue viendo la anterior (sin saltos de alto).
 */
export function usePaged<R, X = object>(kind: string, filters: Record<string, unknown>, size = 20, every?: number) {
  const [page, setPage] = useState(0);
  const fkey = JSON.stringify(filters);
  useEffect(() => setPage(0), [fkey]);
  const res = useLoad<Paged<R> & X>(kind === 'person' ? '/admin/person' : '/admin/list', { ...(kind === 'person' ? {} : { kind }), ...filters, limit: size, offset: page * size }, every);
  return { ...res, page, setPage, size };
}

export function Loading({ error, children, h = 240 }: { error: string | null; children?: ReactNode; h?: number }) {
  if (error) return <div className="state err" style={{ minHeight: h }}>{error}</div>;
  return <div className="state" style={{ minHeight: h }}>{children ?? <span className="spin" aria-label="Cargando" />}</div>;
}

/** Paginador: "21 a 40 de 312", números de página con elipsis y flechas. */
export function Pager({ page, size, total, onPage, loading }: { page: number; size: number; total: number; onPage: (p: number) => void; loading?: boolean }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total <= size) return total ? <div className="pager"><span className="pg-count">{fmt(total)} en total</span></div> : null;
  const nums: (number | '…')[] = [];
  for (let i = 0; i < pages; i++) {
    if (i === 0 || i === pages - 1 || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return (
    <nav className={`pager${loading ? ' busy' : ''}`} aria-label="Páginas">
      <span className="pg-count">{fmt(page * size + 1)} a {fmt(Math.min(total, (page + 1) * size))} de {fmt(total)}</span>
      <span className="pg-nums">
        <button type="button" className="pg" disabled={!page} onClick={() => onPage(page - 1)} aria-label="Anterior">‹</button>
        {nums.map((n, i) => n === '…'
          ? <span key={`e${i}`} className="pg-gap">…</span>
          : <button key={n} type="button" className="pg" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n + 1}</button>)}
        <button type="button" className="pg" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Siguiente">›</button>
      </span>
    </nav>
  );
}

/** Paginación en el navegador para listas que ya llegan completas y acotadas (rutas, redes). */
export function useLocalPage<T>(rows: T[], size = 10) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(page, pages - 1);
  return { rows: rows.slice(p * size, (p + 1) * size), pager: <Pager page={p} size={size} total={rows.length} onPage={setPage} /> };
}

export function Modal({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header><h3>{title}</h3><button type="button" className="x" onClick={onClose} aria-label="Cerrar">×</button></header>
        <div className="modal-b">{children}</div>
        {actions && <footer>{actions}</footer>}
      </div>
    </div>
  );
}

/** Cajón lateral ancho (cuentas y visitantes), con Escape para cerrar. */
export function Drawer({ label, onClose, head, children }: { label: string; onClose: () => void; head: ReactNode; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.modal-bg')) onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="drawer-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside className="drawer" aria-label={label}>
        <header>{head}<button type="button" className="x" onClick={onClose} aria-label="Cerrar">×</button></header>
        {children}
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------- avisos

type Toast = { id: number; text: string; bad?: boolean };
let push: ((t: Toast) => void) | null = null;
export const toast = (text: string, bad = false) => push?.({ id: Date.now() + Math.random(), text, bad });
export function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => { setList((l) => [...l, t]); setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3800); };
    return () => { push = null; };
  }, []);
  return <div className="toasts" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`}>{t.text}</div>)}</div>;
}

/** Ejecuta una acción con aviso de éxito o de error. */
export async function act(fn: () => Promise<unknown>, ok: string) {
  try { await fn(); toast(ok); return true; } catch (e) { toast(errorText(e), true); return false; }
}

/** Código de país en una ficha (las banderas emoji no se dibujan en Windows). */
export const CC = ({ c }: { c: string | null | undefined }) => (c && /^[A-Z]{2}$/.test(c) ? <span className="cc">{c}</span> : null);

export const Pill = ({ children, tone = '' }: { children: ReactNode; tone?: '' | 'ok' | 'warn' | 'crit' | 'muted' }) => <span className={`pill ${tone}`}>{children}</span>;

/** Estado vacío: un nodo punteado sobre una línea punteada, como en el sitio. */
export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="empty-state"><span className="es-node" aria-hidden="true" /><p>{children}</p></div>
);

// ---------------------------------------------------------------- encabezado de sección

export interface PageProps { days: number; setDays: (d: number) => void; go: (s: never) => void }

const RANGES = [{ value: 1, label: '24 h' }, { value: 7, label: '7 d' }, { value: 30, label: '30 d' }, { value: 90, label: '90 d' }, { value: 365, label: '1 año' }];

export function Head({ title, text, days, setDays, children }: { title: string; text?: ReactNode; days?: number; setDays?: (d: number) => void; children?: ReactNode }) {
  return (
    <header className="head">
      <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
      <div className="head-a">
        {children}
        {days !== undefined && setDays && <Segmented label="Periodo" value={days} options={RANGES} onChange={setDays} />}
      </div>
    </header>
  );
}

export const periodText = (days: number) => (days === 1 ? 'las últimas 24 horas' : days === 365 ? 'el último año' : `los últimos ${days} días`);
