// Piezas del panel rediseñado: encabezado con su escena, tarjetas, pestañas, personas, plan, días y diálogos.
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { fmt, ago } from './api';
import { Icon } from './icons';
import { Avatar, personName } from './people';
import { planTag, type Plan } from './plans';
import { openPerson } from './nav';
import './iso/iso.css';

export const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
/** Día local de una fecha, como lo devuelve la base (AAAA-MM-DD). */
export const dayKey = (t: number | string = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (n - 1 - i)); return dayKey(d.getTime()); });
export const shortDay = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
export const hour = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false });
/** "Hoy", "Ayer" o "Hace 5 días", por día del calendario. */
export const relDay = (d: string) => {
  const n = Math.round((Date.parse(`${dayKey()}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 86400_000);
  return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : `Hace ${n} días`;
};
export const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

export function Header({ title, text, art, children }: { title: string; text: ReactNode; art?: string; children?: ReactNode }) {
  return (
    <header className="hd">
      <div><h1>{title}</h1><p>{text}</p></div>
      {children}
      {/* Las escenas son archivos del proyecto (src/iso), no contenido de nadie. */}
      {art && <span className="iso" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />}
    </header>
  );
}

export function Box({ span = 12, title, note, actions, flush, className = '', children }: {
  span?: number; title?: ReactNode; note?: ReactNode; actions?: ReactNode; flush?: boolean; className?: string; children: ReactNode;
}) {
  return (
    <section className={`c span${span} ${className}`}>
      {title && <header><div><h2>{title}</h2>{note && <small>{note}</small>}</div>{actions}</header>}
      <div className={`b${flush ? ' f' : ''}`}>{children}</div>
    </section>
  );
}

export function Tabs<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export const Tag = ({ tone = '', title, children }: { tone?: '' | 'ok' | 'warn' | 'crit' | 'mut'; title?: string; children: ReactNode }) => <span className={`pill ${tone}`} title={title}>{children}</span>;

export const PlanTag = ({ plans, known }: { plans: Plan[]; known: boolean }) => {
  const t = planTag(plans, known);
  return <Tag tone={t.tone} title={t.title}>{t.text}</Tag>;
};

export interface Someone { user_id: string | null; visitor_id: string | null; name: string | null; email: string | null }
/** A quién abre un clic: su cuenta o, sin cuenta, su visitante. */
export const personId = (p: Someone) => p.user_id ?? p.visitor_id ?? '';
export const nameOf = (p: Someone) => personName({ id: p.visitor_id ?? p.user_id ?? '', name: p.name, email: p.email });

export const Person = ({ p, sub, live, size = 36 }: { p: Someone; sub?: ReactNode; live?: boolean; size?: number }) => (
  <span className="who">
    <Avatar seed={personId(p)} size={size} live={live} />
    <span><b>{nameOf(p)}</b><small>{sub ?? p.email ?? 'Sin cuenta'}</small></span>
  </span>
);

/** Fila de tabla que abre a una persona con clic o Enter. */
export const PersonRow = ({ p, children }: { p: Someone; children: ReactNode }) => (
  <tr className="go" tabIndex={0} onClick={() => openPerson(personId(p))} onKeyDown={(e) => { if (e.key === 'Enter') openPerson(personId(p)); }}>{children}</tr>
);

/** Un cuadro por día del periodo, lleno si vino. */
export function DayStrip({ days, n = 30 }: { days: string[]; n?: number }) {
  const on = new Set(days);
  const list = lastDays(Math.min(n, 30));
  const count = list.filter((d) => on.has(d)).length;
  return <span className="dd" role="img" aria-label={`Vino ${plural(count, 'día', 'días')} de ${list.length}`}>{list.map((d) => <i key={d} className={on.has(d) ? 'on' : ''} title={shortDay(d)} />)}</span>;
}

export const Ghost = ({ children }: { children: ReactNode }) => <div className="ghost">{children}</div>;
export const Wait = ({ error }: { error: string | null }) => <div className={`wait${error ? ' bad' : ''}`} role="status">{error ?? <span className="spinner" aria-label="Cargando" />}</div>;

export function Pages({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (p: number) => void }) {
  const last = Math.max(0, Math.ceil(total / size) - 1);
  return (
    <div className="pag">
      <small>{last ? `${fmt(page * size + 1)} a ${fmt(Math.min(total, (page + 1) * size))} de ${fmt(total)}` : plural(total, 'resultado', 'resultados')}</small>
      {last > 0 && <>
        <button type="button" className="btn" disabled={!page} onClick={() => onPage(page - 1)}>Anterior</button>
        <button type="button" className="btn" disabled={page >= last} onClick={() => onPage(page + 1)}>Siguiente</button>
      </>}
    </div>
  );
}

/** Diálogo: atrapa el foco al abrir, lo devuelve al cerrar y se cierra con Escape o fuera. */
export function Dialog({ title, onClose, children, actions, className = '' }: { title?: string; onClose: () => void; children: ReactNode; actions?: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const all = () => [...(box.current?.querySelectorAll<HTMLElement>('input,button,textarea,select,a[href]') ?? [])].filter((e) => !(e as HTMLButtonElement).disabled);
    if (!box.current?.contains(document.activeElement)) all()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
      if (e.key !== 'Tab') return;
      const f = all(), first = f[0], end = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end?.focus(); }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first?.focus(); }
    };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); before?.focus?.(); };
  }, []);
  return createPortal(
    <div className="v3 ov" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`md ${className}`} role="dialog" aria-modal="true" aria-label={title ?? 'Buscar'} ref={box}>
        {title && <h2>{title}</h2>}
        {children}
        {actions && <div className="acts end">{actions}</div>}
      </div>
    </div>, document.body);
}

export const Ico = ({ name }: { name: string }) => <span className="i"><Icon name={name} /></span>;
export const lastSeen = (iso: string | null) => (iso ? (Date.now() - Date.parse(iso) < 300_000 ? 'Ahora' : ago(iso)) : 'Nunca');
