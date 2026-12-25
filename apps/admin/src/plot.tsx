// Gráficas del panel: la grande de Hoy (periodo contra el anterior, con quién se registró y qué se publicó), la línea
// chica de las tablas y las barras de días y horas. El ancho sigue a la tarjeta y el alto es fijo: nada se infla.
import { useState } from 'react';
import { Avatar } from './people';
import { dayName, type Release, type Soul, daysAgo } from './crowd';
import { nameOf, personId, plural } from './kit';
import { openPerson } from './nav';
import { useWidth } from './ui';

const line = (a: number[], x: (i: number) => number, y: (v: number) => number) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');

export function Spark({ now, before }: { now: number[]; before?: number[] }) {
  const m = Math.max(1, ...now, ...(before ?? [])), n = Math.max(2, now.length);
  const x = (i: number) => (i * 200) / (n - 1), y = (v: number) => 31 - (v / m) * 27;
  const a = now.length < 2 ? [now[0] ?? 0, now[0] ?? 0] : now;
  return (
    <svg className="sp" viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${line(a, x, y)}L200 34L0 34Z`} fill="var(--ink)" opacity=".08" />
      {before && before.length > 1 && <path d={line(before, x, y)} fill="none" stroke="var(--f3)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      <path d={line(a, x, y)} fill="none" stroke="var(--ink)" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function BigChart({ name, now, before, money, people, releases }: { name: string; now: number[]; before: number[]; money?: boolean; people: Soul[]; releases: Release[] }) {
  const [ref, width] = useWidth<HTMLDivElement>(800);
  const [at, setAt] = useState<number | null>(null);
  const n = now.length, W = Math.max(560, width), H = 344, L = 38, R = 74, T = 54, B = 52;
  const mx = Math.max(4, ...now, ...before), step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((s) => mx / s <= 4.01) ?? 5000, top = Math.ceil(mx / step) * step;
  const X = (i: number) => L + (i * (W - L - R)) / Math.max(1, n - 1), Y = (v: number) => T + (H - T - B) * (1 - v / top);
  const fm = (v: number) => (money ? `$${v}` : String(v));
  let y1 = Y(now[n - 1]!) + 4, y2 = Y(before[n - 1]!) + 4;
  if (Math.abs(y1 - y2) < 16) { if (y1 <= y2) y1 = y2 - 16; else y2 = y1 - 16; }
  const every = Math.max(1, Math.ceil(n / Math.max(3, Math.floor(W / 150)))), ticks = Array.from({ length: n }, (_, i) => i).filter((i) => (n - 1 - i) % every === 0);
  const born = people.filter((p) => p.signup !== null && p.signup < n), rel = releases.map((r) => ({ ...r, i: n - 1 - daysAgo(Date.parse(r.at)) })).filter((r) => r.i >= 0);
  // Varias cuentas del mismo día se enciman un poco en vez de taparse.
  const order = new Map<number, number>();
  const d = at === null ? 0 : n - 1 - at;
  // Sin un solo dato se dibuja, punteada, la línea que habrá.
  const none = !now.some(Boolean) && !before.some(Boolean);
  return (
    <div className="ch" ref={ref}>
      <svg width={W} height={H} role="img" aria-label={`${name} por día contra el periodo anterior`} onPointerLeave={() => setAt(null)}
        onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round((e.clientX - b.left - L) / ((W - L - R) / Math.max(1, n - 1)))))); }}>
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><path d={`M${L} ${Y(v)}H${W - R}`} stroke={v ? 'var(--f1)' : 'var(--f3)'} /><text x={L - 9} y={Y(v) + 4} textAnchor="end">{fm(v)}</text></g>)}
        {ticks.map((i) => <text key={i} x={X(i)} y={H - 28} textAnchor="middle">{i === n - 1 ? 'Hoy' : dayName(n - 1 - i)}</text>)}
        {none && <><path className="soon" d={line(now.map((_, i) => top * (0.12 + 0.62 * (i / Math.max(1, n - 1)) + 0.07 * Math.sin(i * 1.3))), X, Y)} /><text className="e" x={L + 24} y={T + 26}>{`${name}: todavía en cero`}</text><text x={L + 24} y={T + 46}>Aquí se dibujará la línea en cuanto llegue el primer dato.</text></>}
        <path d={`${line(now, X, Y)}L${X(n - 1)} ${Y(0)}L${L} ${Y(0)}Z`} fill="var(--ink)" opacity=".06" />
        <path d={line(before, X, Y)} fill="none" stroke="var(--f3)" strokeWidth="2" strokeLinejoin="round" />
        <path d={line(now, X, Y)} fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
        <text className="e" x={X(n - 1) + 12} y={y1}>Ahora</text><text x={X(n - 1) + 12} y={y2}>Antes</text>
        {at !== null && <g><path stroke="var(--ink-3)" d={`M${X(at)} ${T}V${H - B}`} /><circle cx={X(at)} cy={Y(now[at]!)} r="4.5" fill="var(--ink)" stroke="var(--sheet)" strokeWidth="2" /></g>}
        {born.map((p) => {
          const i = n - 1 - p.signup!, k = order.get(i) ?? 0; order.set(i, k + 1);
          const x = X(i) + k * 14;
          return <g key={p.who} className="tap" onClick={() => openPerson(personId(p))}>{!k && <path d={`M${X(i)} 34V${H - B}`} stroke="var(--f3)" />}<foreignObject x={x - 15} y={4} width="30" height="30"><Avatar seed={personId(p)} size={30} title={`${nameOf(p)} creó su cuenta el ${dayName(p.signup!)}`} /></foreignObject></g>;
        })}
        {rel.map((r) => <path key={r.sha} d={`M${X(r.i)} ${H - B - 5}l5 5l-5 5l-5 -5z`} fill="var(--sheet)" stroke="var(--ink)" strokeWidth="1.5"><title>{`Publicación ${r.sha.slice(0, 7)}${r.message ? `: ${r.message}` : ''}`}</title></path>)}
        <g transform={`translate(${L} ${H - 9})`}>
          <circle cx="6" cy="-4" r="6" fill="var(--f2)" /><text x="18">Quién se registró ese día</text>
          {rel.length > 0 && <><path d="M187 -9l5 5l-5 5l-5 -5z" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="1.5" /><text x="199">Publicación</text></>}
        </g>
      </svg>
      {at !== null && <div className="tip" style={{ left: Math.max(100, Math.min(W - 100, X(at) + 18)), top: Y(Math.max(now[at]!, before[at]!)) + 4 }}>
        <b>{dayName(d)}: {fm(now[at]!)}</b><span>{dayName(d + n)}: {fm(before[at]!)}</span>
        {born.filter((p) => p.signup === d).slice(0, 4).map((p) => <span key={p.who}>{nameOf(p)} se registró</span>)}
        {rel.filter((r) => r.i === at).slice(0, 3).map((r) => <span key={r.sha}>Se publicó: {r.message ?? r.sha.slice(0, 7)}</span>)}
      </div>}
    </div>
  );
}

/** Barras de las 24 horas; la más alta va oscura. */
export function HourBars({ hours }: { hours: number[] }) {
  const m = Math.max(1, ...hours);
  return <><div className="hrs">{hours.map((v, i) => <i key={i} className={v === m && v > 0 ? 'on' : ''} style={{ height: `${(v / m) * 100}%` }} title={`${i}:00, ${plural(v, 'visita', 'visitas')}`} />)}</div>
    <div className="ax">{[0, 6, 12, 18, 23].map((h) => <span key={h}>{h} h</span>)}</div></>;
}
