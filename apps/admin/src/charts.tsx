// Gráficas del panel en SVG y CSS propios, monocromas como el resto de eUML (la tinta lleva los datos; el color solo
// aparece para estado). Sin barras de progreso: las proporciones van en donas, columnas, mosaicos y listas con su
// parte del total; las series en el tiempo, en curvas suaves con el periodo anterior punteado.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { delta, fmt } from './api';

/** Ancho real del contenedor, para dibujar el SVG a escala 1:1 (el texto de los ejes no se estira). */
export function useWidth<T extends HTMLElement>(initial = 600) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(120, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Curva monótona (Fritsch-Carlson): suave y sin pasarse de los puntos, para que una serie de conteos no baje de 0. */
function smooth(pts: [number, number][]) {
  const n = pts.length;
  if (n < 3) return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const dx: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx.push(pts[i + 1]![0] - pts[i]![0]); m.push((pts[i + 1]![1] - pts[i]![1]) / (dx[i] || 1)); }
  const t: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1]! * m[i]! <= 0 ? 0 : (3 * (dx[i - 1]! + dx[i]!)) / ((2 * dx[i]! + dx[i - 1]!) / m[i - 1]! + (dx[i]! + 2 * dx[i - 1]!) / m[i]!));
  t.push(m[n - 2]!);
  let d = `M${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!, h = dx[i]! / 3;
    d += `C${(x0 + h).toFixed(1)},${(y0 + t[i]! * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - t[i + 1]! * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}

const niceMax = (m: number) => {
  if (m <= 4) return Math.max(1, Math.ceil(m));
  const p = 10 ** Math.floor(Math.log10(m));
  const f = m / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};
const dayLabel = (s: unknown) => new Date(`${s}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });

// ---------------------------------------------------------------- mini curva

export function Spark({ values, height = 36, prev }: { values: number[]; height?: number; prev?: number[] }) {
  const [ref, W] = useWidth<HTMLDivElement>(160);
  const max = Math.max(1, ...values, ...(prev ?? []));
  const pts = (vs: number[]): [number, number][] => vs.map((v, i) => [vs.length < 2 ? W / 2 : (i / (vs.length - 1)) * W, 3 + (1 - v / max) * (height - 6)]);
  const line = smooth(pts(values));
  return (
    <div ref={ref} className="spark">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} aria-hidden="true">
        {prev && prev.length > 1 && <path d={smooth(pts(prev))} className="sp-prev" />}
        {values.length > 1 && <path d={`${line}L${W},${height}L0,${height}Z`} className="sp-area" />}
        <path d={line} className="sp-line" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- cifra

export function Delta({ value, prev, invert, format = fmt }: { value: number; prev: number; invert?: boolean; format?: (n: number) => string }) {
  if (!prev) return value ? <em className="delta" title="El periodo anterior no tuvo ninguno">antes 0</em> : null;
  const d = delta(value, prev);
  const good = d === 0 ? null : invert ? d < 0 : d > 0;
  return <em className={`delta${good === null ? '' : good ? ' up' : ' down'}`} title={`Periodo anterior: ${format(prev)}`}>{d > 0 ? '↑' : d < 0 ? '↓' : '='} {Math.abs(d)}%</em>;
}

export function Stat({ label, value, prev, hint, format = fmt, invert = false, spark, sparkPrev, icon }: {
  label: string; value: number; prev?: number; hint?: ReactNode; format?: (n: number) => string; invert?: boolean;
  spark?: number[]; sparkPrev?: number[]; icon?: ReactNode;
}) {
  return (
    <div className={`stat${spark ? ' has-spark' : ''}`}>
      <span className="stat-l">{icon}{label}</span>
      <span className="stat-row">
        <b className="stat-v">{format(value)}</b>
        {prev !== undefined && <Delta value={value} prev={prev} invert={invert} format={format} />}
      </span>
      {hint && <small className="stat-h">{hint}</small>}
      {spark && <Spark values={spark} prev={sparkPrev} />}
    </div>
  );
}

// ---------------------------------------------------------------- serie en el tiempo

export interface Series { key: string; label: string; dashed?: boolean; tone?: 1 | 2 | 3 }

export function TimeChart({ data, series, height = 220, format = fmt }: {
  data: Record<string, number | string>[]; series: Series[]; height?: number; format?: (n: number) => string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>(720);
  const [hover, setHover] = useState<number | null>(null);
  const H = height, L = 36, R = 8, T = 10, B = 22;
  const max = useMemo(() => niceMax(Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)))), [data, series]);
  const x = (i: number) => L + (data.length <= 1 ? (W - L - R) / 2 : (i / (data.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const pts = (k: string) => data.map((d, i) => [x(i), y(Number(d[k]) || 0)] as [number, number]);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left - L) / (W - L - R)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);
  const n = data.length;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 70))));
  const labelIdx = data.map((_, i) => i).filter((i) => i % every === 0 && n - 1 - i >= every * 0.6).concat(n > 1 ? [n - 1] : []);
  const h = hover !== null ? data[hover] : null;
  const gid = useMemo(() => `g${Math.random().toString(36).slice(2, 8)}`, []);
  return (
    <div className="tchart" ref={ref}>
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => <span key={s.key} className={`lg t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`}><i />{s.label}</span>)}
        </div>
      )}
      <div className="tc-plot">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img"
          aria-label={series.map((s) => s.label).join(', ')}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--ink)" stopOpacity=".16" />
              <stop offset="1" stopColor="var(--ink)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((v, i) => <g key={i}><line className={`gl${i ? '' : ' base'}`} x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            {i % 2 === 0 && <text className="ax" x={L - 8} y={y(v) + 3.5} textAnchor="end">{format(v)}</text>}</g>)}
          {labelIdx.map((i) => <text key={i} className="ax" x={x(i)} y={H - 5} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{dayLabel(data[i]?.d)}</text>)}
          {series[0] && !series[0].dashed && n > 1 && <path d={`${smooth(pts(series[0].key))}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#${gid})`} />}
          {series.map((s) => <path key={s.key} className={`ln t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`} d={smooth(pts(s.key))} />)}
          {hover !== null && <>
            <line className="cross" x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} />
            {series.map((s) => <circle key={s.key} className={`hdot t${s.tone ?? 1}`} cx={x(hover)} cy={y(Number(data[hover]![s.key]) || 0)} r={3.5} />)}
          </>}
        </svg>
        {h && hover !== null && (
          <div className={`tip${x(hover) > W * 0.75 ? ' left' : x(hover) < W * 0.25 ? ' right' : ''}`} style={{ left: x(hover) }}>
            <b>{dayLabel(h.d)}</b>
            {series.map((s) => <span key={s.key}><i className={`sw t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`} />{s.label}<em>{format(Number(h[s.key]) || 0)}</em></span>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- reparto (waffle)

export interface Part { key?: string; label: ReactNode; value: number; title?: string }
const TONES = ['var(--ink)', 'var(--ink-2)', 'var(--ink-3)', 'var(--f3)', 'var(--f2)', 'var(--f1)'];

/** Agrupa lo que pasa de `max` partes en "Otros". */
function top(rows: Part[], max: number): Part[] {
  const s = [...rows].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  if (s.length <= max) return s;
  const rest = s.slice(max - 1).reduce((a, r) => a + r.value, 0);
  return [...s.slice(0, max - 1), { key: '__rest', label: `Otros (${s.length - max + 1})`, value: rest }];
}

/** Reparte 100 cuadros entre las partes (mayor residuo), para que siempre sumen 100. */
function cells(parts: Part[], total: number, n = 100) {
  const raw = parts.map((p) => (p.value / total) * n);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]!++; left--; } });
  return out;
}

/**
 * Reparto de un total: la parte más grande en grande, una cuadrícula de 100 cuadros (cada uno, 1%) y la lista con
 * cifra y porcentaje. Al pasar por una parte se resaltan sus cuadros.
 */
export function Breakdown({ rows, format = fmt, empty = 'Sin datos todavía.', max = 6, unit }: {
  rows: Part[]; format?: (n: number) => string; empty?: string; max?: number; unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const parts = top(rows, max);
  const total = parts.reduce((a, r) => a + r.value, 0);
  if (!total) return <EmptyMini>{empty}</EmptyMini>;
  const n = cells(parts, total);
  const lead = parts[hover ?? 0]!;
  const grid: number[] = n.flatMap((c, i) => Array.from({ length: c }, () => i));
  return (
    <div className="bd" onPointerLeave={() => setHover(null)}>
      <div className="bd-lead">
        <b>{Math.round((lead.value / total) * 100)}<small>%</small></b>
        <span><em>{lead.label}</em><small>{format(lead.value)} de {format(total)}{unit ? ` ${unit}` : ''}</small></span>
      </div>
      <div className="waffle" role="img" aria-label={parts.map((p, i) => `${typeof p.label === 'string' ? p.label : ''} ${n[i]}%`).join(', ')}>
        {grid.map((k, i) => <i key={i} className={hover !== null && hover !== k ? 'dim' : ''} style={{ background: TONES[k] ?? TONES[5], transitionDelay: `${(i % 20) * 6}ms` }} onPointerEnter={() => setHover(k)} />)}
      </div>
      <ul className="bd-legend">
        {parts.map((p, i) => (
          <li key={p.key ?? i} className={hover === i ? 'on' : ''} onPointerEnter={() => setHover(i)} title={p.title}>
            <i style={{ background: TONES[i] ?? TONES[5] }} />
            <span className="dl-l">{p.label}</span>
            <span className="dl-v">{format(p.value)}</span>
            <span className="dl-p">{Math.round((p.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- columnas

export function Columns({ rows, height = 170, format = fmt, empty = 'Sin datos todavía.', unit }: {
  rows: Part[]; height?: number; format?: (n: number) => string; empty?: string; unit?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (!rows.length || rows.every((r) => !r.value)) return <EmptyMini>{empty}</EmptyMini>;
  const max = niceMax(Math.max(...rows.map((r) => r.value)));
  return (
    <div className="cols" style={{ minHeight: height }} onPointerLeave={() => setHover(null)}>
      <div className="cols-grid" aria-hidden="true"><i /><i /><i /><i /></div>
      {rows.map((r, i) => (
        <div key={r.key ?? i} className={`col${hover === i ? ' on' : ''}`} onPointerEnter={() => setHover(i)} title={r.title}>
          <span className="col-bar"><i style={{ height: `${Math.max(2, (r.value / max) * 100)}%` }}><em className="col-v">{format(r.value)}</em></i></span>
          <span className="col-l">{r.label}</span>
        </div>
      ))}
      {hover !== null && unit && <span className="cols-unit">{format(rows[hover]!.value)} {unit}</span>}
    </div>
  );
}

// ---------------------------------------------------------------- mosaico (treemap)

type Rect = { x: number; y: number; w: number; h: number };
/** Treemap "squarified": rectángulos lo más cuadrados posible, de mayor a menor. */
function squarify(values: number[], W: number, H: number): Rect[] {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const areas = values.map((v) => (v / total) * W * H);
  const out: Rect[] = [];
  let x = 0, y = 0, w = W, h = H, i = 0;
  const worst = (row: number[], side: number) => {
    const s = row.reduce((a, b) => a + b, 0);
    return Math.max((side * side * Math.max(...row)) / (s * s), (s * s) / (side * side * Math.min(...row)));
  };
  while (i < areas.length) {
    const side = Math.min(w, h);
    const row = [areas[i]!];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]!], side) <= worst(row, side)) row.push(areas[j++]!);
    const s = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const cw = s / h; let cy = y;
      for (const a of row) { out.push({ x, y: cy, w: cw, h: a / cw }); cy += a / cw; }
      x += cw; w -= cw;
    } else {
      const rh = s / w; let cx = x;
      for (const a of row) { out.push({ x: cx, y, w: a / rh, h: rh }); cx += a / rh; }
      y += rh; h -= rh;
    }
    i = j;
  }
  return out;
}

export function Mosaic({ rows, height = 240, format = fmt, max = 10, empty = 'Sin datos todavía.', onPick }: {
  rows: Part[]; height?: number; format?: (n: number) => string; max?: number; empty?: string; onPick?: (key: string) => void;
}) {
  const parts = top(rows, max);
  const total = parts.reduce((a, r) => a + r.value, 0);
  if (!total) return <EmptyMini>{empty}</EmptyMini>;
  // Con dos partes o menos un mosaico no dice nada: va la lista.
  if (parts.length < 3) return <RankList rows={parts} format={format} />;
  // Se calcula en un lienzo de 100 x 60 y se pinta en porcentajes: no hace falta medir.
  const rects = squarify(parts.map((p) => p.value), 100, 60);
  return (
    <div className="mosaic" style={{ minHeight: height }}>
      {parts.map((p, i) => {
        const r = rects[i]!;
        const small = r.w * r.h < 220;
        return (
          <button type="button" key={p.key ?? i} className={`tile t${Math.min(i, 5)}${small ? ' small' : ''}`} disabled={!onPick || !p.key || p.key === '__rest'}
            onClick={() => p.key && onPick?.(p.key)} title={`${typeof p.label === 'string' ? p.label : p.title ?? ''}: ${format(p.value)}`}
            style={{ left: `${r.x}%`, top: `${(r.y / 60) * 100}%`, width: `${r.w}%`, height: `${(r.h / 60) * 100}%` }}>
            <span className="tl-l">{p.label}</span>
            <span className="tl-v"><b>{format(p.value)}</b> <small>{Math.round((p.value / total) * 100)}%</small></span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- lista con su parte (sin barras)

export function RankList({ rows, format = fmt, empty = 'Sin datos todavía.', head, max }: {
  rows: (Part & { note?: ReactNode; lead?: ReactNode })[]; format?: (n: number) => string; empty?: string; head?: [string, string]; max?: number;
}) {
  if (!rows.length) return <EmptyMini>{empty}</EmptyMini>;
  const total = rows.reduce((a, r) => a + r.value, 0) || 1;
  const shown = max ? rows.slice(0, max) : rows;
  return (
    <ol className="rank">
      {head && <li className="rank-h"><span>{head[0]}</span><span>{head[1]}</span><span>%</span></li>}
      {shown.map((r, i) => (
        <li key={r.key ?? i} title={r.title}>
          <span className="rk-l">{r.lead ?? <i className="rk-n">{i + 1}</i>}<span className="rk-t">{r.label}{r.note && <small>{r.note}</small>}</span></span>
          <span className="rk-v">{format(r.value)}</span>
          <span className="rk-p">{Math.round((r.value / total) * 100)}%</span>
        </li>
      ))}
    </ol>
  );
}

const EmptyMini = ({ children }: { children: ReactNode }) => <div className="empty-state sm"><span className="es-node" aria-hidden="true" /><p>{children}</p></div>;

// ---------------------------------------------------------------- mapa de calor: día de la semana por hora

const DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export function HourHeat({ cells }: { cells: { dow: number; h: number; pv: number }[] }) {
  const grid = new Map(cells.map((c) => [`${c.dow}:${c.h}`, c.pv]));
  const max = Math.max(1, ...cells.map((c) => c.pv));
  const best = cells.reduce<{ dow: number; h: number; pv: number } | null>((a, c) => (!a || c.pv > a.pv ? c : a), null);
  return (
    <div className="heat-wrap">
      <div className="heat" role="table" aria-label="Páginas vistas por día y hora (hora local de cada visitante)">
        {DOW.map((d, di) => (
          <div className="heat-r" role="row" key={d}>
            <span className="heat-l">{d}</span>
            {Array.from({ length: 24 }, (_, h) => {
              const v = grid.get(`${di + 1}:${h}`) ?? 0;
              return <i key={h} role="cell" title={`${d} ${h}:00, ${fmt(v)} páginas`} className={v ? '' : 'z'} style={v ? { opacity: 0.15 + 0.85 * (v / max) } : undefined} />;
            })}
          </div>
        ))}
        <div className="heat-r heat-x"><span className="heat-l" />{Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 6 === 0 ? `${h}h` : ''}</span>)}</div>
      </div>
      {best && <p className="heat-note">El pico es el <b>{DOW[best.dow - 1]?.toLowerCase()} a las {best.h}:00</b>, con {fmt(best.pv)} páginas vistas.</p>}
    </div>
  );
}

// ---------------------------------------------------------------- columnas apiladas por estado (API)

export function StatusBars({ data, height = 200 }: { data: { d: string; ok: number; c4: number; c5: number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...data.map((d) => d.ok + d.c4 + d.c5)));
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="tchart">
      <div className="legend">
        <span className="lg box t1"><i />Correctas</span>
        <span className="lg box warn"><i />Error del cliente (4xx)</span>
        <span className="lg box crit"><i />Error del servidor (5xx)</span>
      </div>
      <div className="sbars" style={{ height }} onPointerLeave={() => setHover(null)}>
        <div className="cols-grid" aria-hidden="true"><i /><i /><i /><i /></div>
        {data.map((d, i) => {
          const tot = d.ok + d.c4 + d.c5;
          return (
            <div key={d.d} className={`sb${hover === i ? ' on' : ''}`} onPointerEnter={() => setHover(i)}>
              <div className="sb-col" style={{ height: `${(tot / max) * 100}%` }}>
                {d.c5 > 0 && <i className="crit" style={{ flexGrow: d.c5 }} />}
                {d.c4 > 0 && <i className="warn" style={{ flexGrow: d.c4 }} />}
                {d.ok > 0 && <i className="ok" style={{ flexGrow: d.ok }} />}
              </div>
            </div>
          );
        })}
        {h && hover !== null && (
          <div className={`tip${hover > data.length * 0.75 ? ' left' : hover < data.length * 0.25 ? ' right' : ''}`} style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}>
            <b>{dayLabel(h.d)}</b>
            <span><i className="sw box" />Correctas<em>{fmt(h.ok)}</em></span>
            <span><i className="sw box warn" />4xx<em>{fmt(h.c4)}</em></span>
            <span><i className="sw box crit" />5xx<em>{fmt(h.c5)}</em></span>
          </div>
        )}
      </div>
      <div className="sb-x"><span>{data[0] && dayLabel(data[0].d)}</span><span>{data.length > 1 && dayLabel(data[data.length - 1]!.d)}</span></div>
    </div>
  );
}

// ---------------------------------------------------------------- embudo por escalones

/**
 * Una columna por paso, con su altura en escala de raíz (los pasos chicos siguen viéndose) sobre el fantasma punteado
 * del primero; entre pasos, la tasa en una píldora y cuántos se quedaron.
 */
export function StepFunnel({ steps, height = 210 }: { steps: { label: string; value: number }[]; height?: number }) {
  const top0 = Math.max(1, steps[0]?.value ?? 1);
  return (
    <div className="steps" style={{ ['--h' as string]: `${height}px` }}>
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.value : 0;
        const rate = i && prev ? Math.round((s.value / prev) * 100) : null;
        return (
          <div className="step" key={s.label}>
            {i > 0 && (
              <span className="st-link" aria-hidden="true">
                <em className={rate !== null && rate < 20 ? 'low' : ''}>{rate === null ? '–' : `${rate}%`}</em>
                {prev > s.value && <small>−{fmt(prev - s.value)}</small>}
              </span>
            )}
            <div className="st-col">
              <span className="st-ghost" />
              <span className="st-bar" style={{ height: `${Math.max(3, Math.sqrt(s.value / top0) * 100)}%` }}><b>{fmt(s.value)}</b></span>
            </div>
            <span className="st-l">{s.label}</span>
            <small className="st-p">{i ? `${Math.round((s.value / top0) * 100)}% del inicio` : 'Punto de partida'}</small>
          </div>
        );
      })}
    </div>
  );
}

/** Puntos por día (la historia de un visitante): un punto por día con visitas, más grande cuantas más. */
export function DayDots({ days, span = 30 }: { days: { d: string; n: number }[]; span?: number }) {
  const map = new Map(days.map((x) => [x.d, x.n]));
  const max = Math.max(1, ...days.map((x) => x.n));
  const today = new Date();
  const list = Array.from({ length: span }, (_, i) => {
    const d = new Date(today.getTime() - (span - 1 - i) * 86400_000);
    const k = d.toISOString().slice(0, 10);
    return { k, n: map.get(k) ?? 0 };
  });
  return (
    <div className="daydots" role="img" aria-label="Visitas por día en los últimos 30 días">
      {list.map((x) => <span key={x.k} title={`${dayLabel(x.k)}: ${fmt(x.n)} páginas`}><i style={x.n ? { transform: `scale(${0.45 + 0.55 * Math.sqrt(x.n / max)})` } : undefined} className={x.n ? 'on' : ''} /></span>)}
    </div>
  );
}
