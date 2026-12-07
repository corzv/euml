// Controles propios del editor, con el mismo lenguaje que la barra y los menús: nada de controles nativos del navegador.
// Select abre un menú como el del conector (con dibujo por opción y teclado); Switch reemplaza la casilla;
// PresentationPicker muestra las cuatro presentaciones con una miniatura.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PRESENTATION_NAMES, PRESENTATIONS, type Presentation } from '@euml/core';
import { Ic } from './icons';
import { t } from './i18n';

export interface Option<T extends string> {
  value: T;
  label: string;
  glyph?: ReactNode;
  disabled?: boolean;
  /** Título del grupo; las opciones seguidas con el mismo grupo van juntas. */
  group?: string;
  /** Texto gris a la derecha, como "pronto". */
  note?: string;
}

export function Select<T extends string>({ value, options, onChange, label, compact, ghost }: {
  value: T;
  options: readonly Option<T>[];
  onChange: (v: T) => void;
  label: string;
  compact?: boolean;
  /** Sin borde, como un título con flecha (encabezado de un panel). */
  ghost?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [at, setAt] = useState({ x: 0, y: 0, w: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  const show = () => {
    const r = btn.current!.getBoundingClientRect();
    const up = innerHeight - r.bottom < 300 && r.top > innerHeight - r.bottom;
    setAt({ x: r.left, y: up ? innerHeight - r.top + 4 : r.bottom + 4, w: r.width, up });
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (o: Option<T> | undefined) => {
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    btn.current?.focus();
  };
  const move = (dir: 1 | -1) => {
    let k = active;
    for (let n = 0; n < options.length; n++) {
      k = (k + dir + options.length) % options.length;
      if (!options[k]!.disabled) { setActive(k); return; }
    }
  };

  // Se cierra al hacer clic fuera, al desplazar un panel o al cambiar el tamaño de la ventana.
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const close = (e: Event) => { if (!list.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    addEventListener('scroll', close, true);
    addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', away, true); removeEventListener('scroll', close, true); removeEventListener('resize', close); };
  }, [open]);
  useLayoutEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-k="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [open, active]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) show(); else move(e.key === 'ArrowDown' ? 1 : -1); }
    else if ((e.key === 'Enter' || e.key === ' ') && open) { e.preventDefault(); pick(options[active]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={['selbtn', compact && 'compact', ghost && 'ghost'].filter(Boolean).join(' ')}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
      >
        {current?.glyph && <span className="selg">{current.glyph}</span>}
        <span className="selv">{current?.label ?? ''}</span>
        <Ic k="chevron-down" className="uic selc" />
      </button>
      {open && createPortal(
        <div
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          className="isl pop selpop"
          style={{ left: at.x, minWidth: at.w, ...(at.up ? { bottom: at.y } : { top: at.y }) }}
          onKeyDown={onKey}
        >
          {options.map((o, k) => [
            o.group && o.group !== options[k - 1]?.group && <h6 key={`g:${o.group}`} className="poph">{o.group}</h6>,
            <button
              key={o.value}
              data-k={k}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o.value === value}
              disabled={o.disabled}
              className={k === active ? 'prow act' : 'prow'}
              onPointerEnter={() => !o.disabled && setActive(k)}
              onClick={() => pick(o)}
            >
              {o.glyph && <span className="selg">{o.glyph}</span>}
              <span>{o.label}</span>
              {o.note && <small className="seln">{o.note}</small>}
              {o.value === value && <Ic k="check" className="uic selok" />}
            </button>,
          ])}
        </div>,
        document.body,
      )}
    </>
  );
}

/** Interruptor con su texto; todo el renglón es el botón. */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className="swrow" onClick={() => onChange(!checked)}>
      <span>{children}</span>
      <span className="sw" aria-hidden="true"><i /></span>
    </button>
  );
}

/** Grupo con título de un panel. */
export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return <section className="psec">{title && <h6>{title}</h6>}{children}</section>;
}

// Miniaturas de las presentaciones, en una caja de 40 × 28 con el trazo de los íconos de la interfaz.
const MINI: Record<Presentation, ReactNode> = {
  icon: <><rect x="14" y="4" width="12" height="11" rx="3" /><circle cx="18" cy="9.5" r="1" className="mf" /><circle cx="22" cy="9.5" r="1" className="mf" /><path d="M13 21H27M16 25H24" /></>,
  decoration: <><rect x="4" y="5" width="32" height="19" rx="2" /><circle cx="30" cy="10" r="2.4" className="mf" /><path d="M11 12H23M13 18H21" /></>,
  label: <><rect x="4" y="5" width="32" height="19" rx="2" /><rect x="28" y="8" width="4.5" height="5" rx="1" /><path d="M13 12H23M11 18H25" /></>,
  none: <><rect x="4" y="5" width="32" height="19" rx="2" /><path d="M12 15H28" /></>,
};

/** Las cuatro presentaciones como tarjetas. Con `muted`, se ven atenuadas (el nodo sigue al diagrama). */
export function PresentationPicker({ value, onChange, muted, options = PRESENTATIONS }: {
  value: Presentation;
  onChange: (v: Presentation) => void;
  muted?: boolean;
  /** Solo las que se dibujan distinto para el elemento (presentations.ts). */
  options?: readonly Presentation[];
}) {
  return (
    <div className={muted ? 'ppick muted' : 'ppick'} role="radiogroup" aria-label={t('Presentación')} style={{ gridTemplateColumns: `repeat(${Math.max(options.length, 2)}, minmax(0, 1fr))` }}>
      {options.map((p) => (
        <button key={p} type="button" role="radio" aria-checked={value === p} onClick={() => onChange(p)} title={PRESENTATION_NAMES[p]}>
          <svg viewBox="0 0 40 28" aria-hidden="true">{MINI[p]}</svg>
          <span>{PRESENTATION_NAMES[p]}</span>
        </button>
      ))}
    </div>
  );
}

/** Botón que abre un menú flotante con secciones (filtros, opciones). Se cierra al hacer clic fuera o con Esc. */
export function Menu({ label, trigger, badge, children, active }: {
  label: string;
  trigger: ReactNode;
  badge?: number;
  active?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState({ right: 0, top: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', away, true);
    addEventListener('keydown', esc, true);
    addEventListener('resize', () => setOpen(false), { once: true });
    return () => { document.removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc, true); };
  }, [open]);
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = btn.current!.getBoundingClientRect();
    setAt({ right: Math.max(8, innerWidth - r.right), top: r.bottom + 6 });
    setOpen(true);
  };
  return (
    <>
      <button ref={btn} type="button" className={active ? 'mbtn on' : 'mbtn'} aria-label={label} title={label} aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        {trigger}
        {!!badge && <span className="mbadge">{badge}</span>}
      </button>
      {open && createPortal(
        <div ref={box} className="isl pop menu" role="dialog" aria-label={label} style={{ top: at.top, left: Math.max(8, innerWidth - at.right - 240) }}
          // Elegir una opción cierra el menú, como un selector.
          onClick={(e) => { if ((e.target as HTMLElement).closest('[role="menuitemradio"]:not(:disabled)')) { setOpen(false); btn.current?.focus(); } }}>
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

/** Renglón elegible dentro de un Menu, con marca a la derecha si está elegido. */
export function MenuItem({ checked, disabled, note, onClick, children }: { checked?: boolean; disabled?: boolean; note?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={!!checked} disabled={disabled} className="prow" onClick={onClick}>
      <span>{children}</span>
      {note && <small className="seln">{note}</small>}
      {checked && <Ic k="check" className="uic selok" />}
    </button>
  );
}

/**
 * Zona con desplazamiento y barra propia: delgada, flotando sobre el contenido (no le quita ancho) y visible
 * al pasar el mouse o al desplazar. Se puede arrastrar. La barra nativa queda oculta en todos los navegadores.
 */
export function ScrollArea({ className, children }: { className?: string; children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState({ top: 0, size: 0, busy: false });
  const timer = useRef(0);
  const measure = (busy: boolean) => {
    const v = view.current;
    if (!v) return;
    const ratio = v.clientHeight / v.scrollHeight;
    const size = ratio >= 1 ? 0 : Math.max(28, v.clientHeight * ratio);
    const top = (v.scrollTop / (v.scrollHeight - v.clientHeight || 1)) * (v.clientHeight - size);
    // Solo cambia el estado si algo cambió; si no, el efecto sin dependencias de abajo se repetiría sin fin.
    setBar((b) => (b.top === top && b.size === size && b.busy === busy ? b : { top, size, busy }));
    clearTimeout(timer.current);
    if (busy) timer.current = window.setTimeout(() => setBar((b) => ({ ...b, busy: false })), 900);
  };
  useEffect(() => {
    const v = view.current!;
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(v);
    for (const c of Array.from(v.children)) ro.observe(c);
    measure(false);
    return () => { ro.disconnect(); clearTimeout(timer.current); };
  }, []);
  useEffect(() => { measure(false); });
  const drag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const v = view.current!;
    const y0 = e.clientY, s0 = v.scrollTop;
    const per = (v.scrollHeight - v.clientHeight) / (v.clientHeight - bar.size || 1);
    const move = (m: PointerEvent) => { v.scrollTop = s0 + (m.clientY - y0) * per; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    e.preventDefault();
  };
  return (
    <div className={bar.busy ? 'sa busy' : 'sa'}>
      <div ref={view} className={className ? `sa-view ${className}` : 'sa-view'} onScroll={() => measure(true)}>{children}</div>
      {bar.size > 0 && <div className="sa-thumb" style={{ top: bar.top, height: bar.size }} onPointerDown={drag} aria-hidden="true" />}
    </div>
  );
}
