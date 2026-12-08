// Gráficas del panel en SVG propio: series en el tiempo (con cruz y tooltip al pasar), barras horizontales,
// cifras con su cambio, mapa de calor por hora y barras apiladas por estado. Monocromo como el resto de eUML: la
// tinta lleva los datos; el color solo aparece para estado (errores) y para el idioma en el mapa.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { delta, fmt } from './api';

// ---------------------------------------------------------------- cifra

export function Stat({ label, value, prev, hint, format = fmt, invert = false }: {
  label: string; value: number; prev?: number; hint?: ReactNode; format?: (n: number) => string; invert?: boolean;
}) {
  const d = prev === undefined ? null : delta(value, prev);
  const good = d === null || d === 0 ? null : invert ? d < 0 : d > 0;
  return (
    <div className="stat">
      <span className="stat-l">{label}</span>
      <b className="stat-v">{format(value)}</b>
      <span className="stat-f">
        {d !== null && <em className={good === null ? '' : good ? 'up' : 'down'} title={`Antes: ${format(prev ?? 0)}`}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(d)}%</em>}
        {hint && <small>{hint}</small>}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- serie en el tiempo

export interface Series { key: string; label: string; dashed?: boolean; tone?: 1 | 2 | 3 }

export function TimeChart({ data, series, height = 200, format = fmt }: {
  data: Record<string, number | string>[]; series: Series[]; height?: number; format?: (n: number) => string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  // El ancho real del contenedor: el SVG va a escala 1:1 para que el texto de los ejes no se estire.
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height, L = 40, R = 12, T = 12, B = 24;
  const max = useMemo(() => {
    const m = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
    // Techo redondo para que las líneas de guía caigan en números limpios.
    const p = 10 ** Math.floor(Math.log10(m));
    return Math.ceil(m / p) * p;
  }, [data, series]);
  const x = (i: number) => L + (data.length <= 1 ? (W - L - R) / 2 : (i / (data.length - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = (k: string) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(Number(d[k]) || 0).toFixed(1)}`).join('');
  const area = (k: string) => `${path(k)}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const onMove = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  const ticks = [0, 0.5, 1].map((f) => max * f);
  const labelIdx = data.length > 2 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : data.map((_, i) => i);
  const day = (s: unknown) => { const d = new Date(`${s}T12:00:00Z`); return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }); };
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="tchart">
      {series.length > 1 && (
        <div className="legend">
          {series.map((s) => <span key={s.key} className={`lg t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`}><i />{s.label}</span>)}
        </div>
      )}
      <div className="tc-plot">
        <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width={W} height={H} onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img"
          aria-label={series.map((s) => s.label).join(', ')}>
          {ticks.map((v) => <g key={v}><line className="gl" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="ax" x={L - 6} y={y(v) + 3} textAnchor="end">{format(v)}</text></g>)}
          {labelIdx.map((i) => <text key={i} className="ax" x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{day(data[i]?.d)}</text>)}
          {series[0] && !series[0].dashed && <path className="area" d={area(series[0].key)} />}
          {series.map((s) => <path key={s.key} className={`ln t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`} d={path(s.key)} vectorEffect="non-scaling-stroke" />)}
          {hover !== null && <line className="cross" x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} vectorEffect="non-scaling-stroke" />}
        </svg>
        {h && hover !== null && (
          <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
            <b>{day(h.d)}</b>
            {series.map((s) => <span key={s.key}><i className={`sw t${s.tone ?? 1}${s.dashed ? ' dash' : ''}`} />{s.label}<em>{format(Number(h[s.key]) || 0)}</em></span>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- barras horizontales (listas con proporción)

export function BarList({ rows, empty = 'Sin datos todavía.', format = fmt, extra }: {
  rows: { label: ReactNode; value: number; key?: string; title?: string; note?: ReactNode }[]; empty?: string; format?: (n: number) => string;
  extra?: string;
}) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="bars">
      {extra && <li className="bars-h"><span /><span>{extra}</span></li>}
      {rows.map((r, i) => (
        <li key={r.key ?? i} title={r.title}>
          <span className="bl">{r.label}</span>
          <span className="bv">{format(r.value)}{r.note && <small>{r.note}</small>}</span>
          <span className="bb"><i style={{ width: `${Math.max(1, (r.value / max) * 100)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- mapa de calor: día de la semana por hora

const DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export function HourHeat({ cells }: { cells: { dow: number; h: number; pv: number }[] }) {
  const grid = new Map(cells.map((c) => [`${c.dow}:${c.h}`, c.pv]));
  const max = Math.max(1, ...cells.map((c) => c.pv));
  return (
    <div className="heat" role="table" aria-label="Páginas vistas por día y hora (hora local de cada visitante)">
      {DOW.map((d, di) => (
        <div className="heat-r" role="row" key={d}>
          <span className="heat-l">{d}</span>
          {Array.from({ length: 24 }, (_, h) => {
            const v = grid.get(`${di + 1}:${h}`) ?? 0;
            return <i key={h} role="cell" title={`${d} ${h}:00, ${fmt(v)} páginas`} style={{ opacity: v ? 0.12 + 0.88 * (v / max) : 0.05 }} />;
          })}
        </div>
      ))}
      <div className="heat-r heat-x"><span className="heat-l" />{Array.from({ length: 24 }, (_, h) => <span key={h}>{h % 6 === 0 ? h : ''}</span>)}</div>
    </div>
  );
}

// ---------------------------------------------------------------- barras apiladas por estado (API)

export function StatusBars({ data }: { data: { d: string; ok: number; c4: number; c5: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.ok + d.c4 + d.c5));
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="tchart">
      <div className="legend">
        <span className="lg t1"><i />Correctas</span>
        <span className="lg warn"><i />Error del cliente (4xx)</span>
        <span className="lg crit"><i />Error del servidor (5xx)</span>
      </div>
      <div className="sbars" onPointerLeave={() => setHover(null)}>
        {data.map((d, i) => {
          const tot = d.ok + d.c4 + d.c5;
          return (
            <div key={d.d} className="sb" onPointerEnter={() => setHover(i)}>
              <div className="sb-col" style={{ height: `${(tot / max) * 100}%` }}>
                {d.c5 > 0 && <i className="crit" style={{ flexGrow: d.c5 }} />}
                {d.c4 > 0 && <i className="warn" style={{ flexGrow: d.c4 }} />}
                {d.ok > 0 && <i className="ok" style={{ flexGrow: d.ok }} />}
              </div>
            </div>
          );
        })}
        {h && hover !== null && (
          <div className="tip" style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}>
            <b>{new Date(`${h.d}T12:00:00Z`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}</b>
            <span><i className="sw t1" />Correctas<em>{fmt(h.ok)}</em></span>
            <span><i className="sw warn" />4xx<em>{fmt(h.c4)}</em></span>
            <span><i className="sw crit" />5xx<em>{fmt(h.c5)}</em></span>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- embudo

export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="funnel">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.value : s.value;
        return (
          <li key={s.label}>
            <span className="fn-l">{s.label}</span>
            <span className="fn-b"><i style={{ width: `${Math.max(1, (s.value / top) * 100)}%` }} /></span>
            <b>{fmt(s.value)}</b>
            <small>{i ? `${prev ? Math.round((s.value / prev) * 100) : 0}% del paso anterior` : 'Punto de partida'}</small>
          </li>
        );
      })}
    </ol>
  );
}
