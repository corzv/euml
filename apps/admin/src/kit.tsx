// Piezas del panel rediseñado: encabezado con su escena, tarjetas, pestañas, personas, plan, días y diálogos.
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { fmt, ago } from './api';
import { Icon } from './icons';
import { Avatar, personName } from './people';
import { planTag, type Plan } from './plans';
import { openPerson } from './nav';
import { Empty } from './art';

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

const SIGN: Record<string, string> = { ok: 'M5 12l5 5 9-10', warn: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', crit: 'M12 5v9M12 19v.1' };
export const Tag = ({ tone = '', title, children }: { tone?: '' | 'ok' | 'warn' | 'crit' | 'mut'; title?: string; children: ReactNode }) => <span className={`pill ${tone}`} title={title}>{SIGN[tone] && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SIGN[tone]} /></svg>}{children}</span>;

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

/** Hueco de una columna o lista corta: una silueta punteada del tamaño de lo que iría ahí y una línea que lo explica. */
export const Ghost = ({ children, rows = 1 }: { children: ReactNode; rows?: number }) => (
  <div className="ghost" role="status">{Array.from({ length: rows }, (_, i) => <span key={i} className="gl" aria-hidden="true"><i /><span><b /><b /></span></span>)}<p>{children}</p></div>
);
/** Mientras carga, el sitio de lo que viene; si falla, qué pasó y cómo reintentar. */
export const Wait = ({ error, retry }: { error: string | null; retry?: () => void }) => error
  ? <Empty art="error" row title="No se pudo cargar" action={<button type="button" className="btn p" onClick={retry ?? (() => location.reload())}>Reintentar</button>}><p>{error}</p></Empty>
  : <div className="skel" role="status" aria-label="Cargando">{Array.from({ length: 4 }, (_, i) => <span key={i}><i /><b /><b /></span>)}</div>;

/** Caras que abren a su persona, con "y N más" al final. */
export const Faces = ({ people, max = 6, size = 28 }: { people: Someone[]; max?: number; size?: number }) => people.length ? (
  <span className="avs">{people.slice(0, max).map((p) => <button key={personId(p)} type="button" aria-label={nameOf(p)} title={nameOf(p)} onClick={(e) => { e.stopPropagation(); openPerson(personId(p)); }}><Avatar seed={personId(p)} size={size} /></button>)}
    {people.length > max && <small>y {fmt(people.length - max)} más</small>}</span>
) : null;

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
