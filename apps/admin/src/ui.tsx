// Piezas comunes del panel: tarjetas, selector segmentado, carga de datos, diálogo y avisos.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, errorText } from './api';

export function Card({ title, note, actions, children, wide, className = '' }: {
  title?: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode; wide?: boolean; className?: string;
}) {
  return (
    <section className={`card${wide ? ' wide' : ''} ${className}`}>
      {(title || actions) && (
        <header className="card-h">
          <div><h3>{title}</h3>{note && <p>{note}</p>}</div>
          {actions && <div className="card-a">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el) setMark({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options.length]);
  return (
    <div className="seg" role="group" aria-label={label} ref={ref}>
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
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try { setData(await api<T>(path, JSON.parse(key))); setError(null); } catch (e) { setError(errorText(e)); }
    setLoading(false);
  }, [path, key]);
  useEffect(() => {
    void load();
    if (!every) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, every);
    return () => clearInterval(t);
  }, [load, every]);
  return { data, error, loading, reload: () => load(true) };
}

export function Loading({ error, children }: { error: string | null; children?: ReactNode }) {
  if (error) return <div className="state err">{error}</div>;
  return <div className="state">{children ?? <span className="spin" aria-label="Cargando" />}</div>;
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

export const Pill = ({ children, tone = '' }: { children: ReactNode; tone?: '' | 'ok' | 'warn' | 'crit' | 'muted' }) => <span className={`pill ${tone}`}>{children}</span>;

// ---------------------------------------------------------------- encabezado de sección

export interface PageProps { days: number; setDays: (d: number) => void; go: (s: never) => void }

const RANGES = [{ value: 1, label: '24 h' }, { value: 7, label: '7 días' }, { value: 30, label: '30 días' }, { value: 90, label: '90 días' }, { value: 365, label: '1 año' }];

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
