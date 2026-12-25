// Hoy: qué pide atención, cómo va el periodo contra el anterior, el camino de la gente y a quién conviene mirar.
import { useMemo, useState, type ReactNode } from 'react';
import { date, dur, fmt } from '../api';
import { Empty, Scene } from '../art';
import { came, todayText, dayName, daysAgo, isLive, knownFirst, lastAt, section, sourceName, sum, uniq, usedApp, useCrowd, type Release, type Soul } from '../crowd';
import { Icon } from '../icons';
import { Box, Faces, Header, hour, nameOf, Person, personId, plural, shortDay, Tabs, Wait } from '../kit';
import { go, openPerson } from '../nav';
import { daysLeft, isLate, planName } from '../plans';
import { BigChart, HourBars, Spark } from '../plot';
import { useLoad, usePaged } from '../ui';
import type { Revenue } from './Revenue';

const PAIDS = ['active', 'trialing', 'past_due'];

// ---------------------------------------------------------------- por atender

interface Alert { id: number; last_at: string; severity: 'info' | 'warn' | 'critical'; title: string; detail?: Record<string, unknown>; count: number }
interface Todo { key: string; tone: 'crit' | 'warn'; icon: string; kind: string; title: string; text: string; viz?: ReactNode; label: string; run: () => void }

function todos(people: Soul[], alerts: Alert[]): Todo[] {
  const out: Todo[] = [];
  for (const p of people) for (const l of p.plans) {
    if (isLate(l)) out.push({ key: `pay${l.workspace_id}`, tone: 'crit', icon: 'money', kind: 'Pago fallido', title: `${nameOf(p)} puede perder ${planName(l)}`, text: `$${fmt(l.amount_usd)} al mes en ${l.kind === 'team' ? l.workspace : 'su espacio Personal'}. Escríbele antes del siguiente intento.`,
      viz: <div className="rt" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}><span className="no"><b>Falló</b>El último cobro</span><span><b>Stripe</b>Lo intenta otra vez</span><span><b>Después</b>Vuelve a Free</span></div>, label: `Ver a ${nameOf(p).split(' ')[0]}`, run: () => openPerson(personId(p)) });
    if (l.source === 'grant' && l.until && daysLeft(l.until) <= 14) {
      const total = Math.max(1, Math.round((Date.parse(l.until) - Date.parse(l.granted_at ?? l.until)) / 86400_000)), left = daysLeft(l.until);
      out.push({ key: `grant${l.workspace_id}`, tone: 'warn', icon: 'gift', kind: 'Plan por vencer', title: `A ${nameOf(p)} le ${left === 1 ? 'queda 1 día' : `quedan ${left} días`} del ${planName(l)} que le diste`, text: `Ha hecho ${plural(p.diagrams.length, 'diagrama', 'diagramas')}. Decide si lo extiendes o lo dejas vencer.`,
        viz: <><div className="track"><div className="bar" style={{ width: `${Math.min(100, (1 - left / total) * 100)}%` }} /></div><div className="ax"><span>{l.granted_at ? shortDay(l.granted_at) : ''}</span><span>{shortDay(l.until)}</span></div></>, label: 'Extender o dejar vencer', run: () => openPerson(personId(p)) });
    }
  }
  for (const p of people.filter((x) => x.bad_mail)) out.push({ key: `mail${p.who}`, tone: 'warn', icon: 'mail', kind: 'Correo rebotado', title: `${nameOf(p)} no recibe tus correos`, text: p.unconfirmed ? 'Por eso no ha podido confirmar su cuenta. Revisa cómo escribió su dirección.' : 'El último no llegó. Tampoco le llegarían avisos de cobro ni invitaciones.',
    viz: <span className="mail2">{p.email}</span>, label: 'Ver sus correos', run: () => openPerson(personId(p)) });
  for (const p of people.filter((x) => x.unconfirmed && !x.bad_mail && (x.signup ?? 0) >= 1)) out.push({ key: `conf${p.who}`, tone: 'warn', icon: 'user', kind: 'Cuenta sin confirmar', title: `${nameOf(p)} no ha confirmado su correo`, text: `Se registró hace ${plural(p.signup!, 'día', 'días')} y no puede entrar desde otro equipo.`, viz: <span className="mail2">{p.email}</span>, label: 'Ver su historia', run: () => openPerson(personId(p)) });
  for (const a of alerts) out.push({ key: `al${a.id}`, tone: a.severity === 'critical' ? 'crit' : 'warn', icon: a.severity === 'critical' ? 'bug' : 'pulse', kind: a.severity === 'critical' ? 'Alerta crítica' : 'Aviso', title: a.title, text: `${a.count > 1 ? `${fmt(a.count)} veces, la última el` : 'Se abrió el'} ${date(a.last_at)} a las ${hour(a.last_at)}.`, viz: typeof a.detail?.route === 'string' ? <span className="mail2">{a.detail.route}</span> : undefined, label: 'Revisar en Salud', run: () => go('health') });
  return out.sort((a, b) => Number(b.tone === 'crit') - Number(a.tone === 'crit'));
}

function Attention({ list }: { list: Todo[] }) {
  const [all, setAll] = useState(false);
  if (!list.length) return <section className="c span12"><Empty art="calm" row tone="ok" title="Nada por atender"><ul className="oks">{['Los pagos pasaron', 'Los correos llegaron', 'Ninguna alerta abierta', 'Ningún plan otorgado vence pronto'].map((t) => <li key={t}><Icon name="check" />{t}</li>)}</ul></Empty></section>;
  const show = all ? list : list.slice(0, 4);
  return (
    <section className="span12" aria-label="Por atender"><div className="ats">
      {show.map((t) => <div className="c" key={t.key}><div className="at"><span className={`k ${t.tone}`}><Icon name={t.icon} /> {t.kind}</span><h3>{t.title}</h3><p>{t.text}</p>{t.viz && <div className="viz">{t.viz}</div>}<button type="button" className="btn" onClick={t.run}>{t.label}</button></div></div>)}
      {list.length === 1 && <div className="c"><Empty art="calm" row tone="ok" title="Lo demás está en orden"><p>Pagos, correos, alertas y planes otorgados se revisan cada vez que abres esta página.</p></Empty></div>}
      </div>{list.length > 4 && !all && <button type="button" className="lk" onClick={() => setAll(true)}>Ver {list.length - 4} más</button>}
    </section>
  );
}

// ---------------------------------------------------------------- el camino

const MARKS: [number, number][] = [[465, 82], [640, 262], [742, 224], [905, 234], [1030, 312]];
function Journey({ people, days }: { people: Soul[]; days: number }) {
  const land = people.filter((p) => came(p, 0, days, true)), app = land.filter((p) => usedApp(p, days)), acc = app.filter((p) => p.user_id), drew = acc.filter((p) => p.diagrams.length), pay = drew.filter((p) => p.plans.some((l) => l.source === 'billing'));
  if (!land.length) return <Empty art="places" row title="Nadie ha entrado por euml.dev"><p>Cuando alguien visite el sitio, aquí se verá hasta dónde llegó: el editor, su cuenta, su primer diagrama y un plan.</p></Empty>;
  const lose = [land.length - app.length, app.length - acc.length, acc.length - drew.length], most = Math.max(...lose), worst = most ? lose.indexOf(most) : -1;
  const say = (i: number, text: string) => (i === worst ? <><span className="crit">Aquí se va más gente:</span> {text}</> : text);
  const step = (i: number, x: number, y: number, title: string, list: Soul[], text: ReactNode, right?: boolean) => (
    <div className={`lb${right ? ' r' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}><b>{fmt(list.length)}</b><strong>{i}. {title}</strong><p>{text}</p>{list.length ? <Faces people={knownFirst(list)} max={right ? 4 : 5} /> : <span className="nil" aria-hidden="true"><i /><i /><i /></span>}</div>
  );
  return (
    <Scene name="journey" className="scene">
      <svg className="marks" viewBox="0 0 1400 560" aria-hidden="true">{MARKS.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="13" /><text x={x} y={y + 5}>{i + 1}</text></g>)}</svg>
      {step(1, 1.5, 5, 'Visitaron el sitio', land, 'Todo empieza en la landing.')}
      {step(2, 17, 58, 'Abrieron el editor', app, say(0, `${plural(lose[0]!, 'se quedó', 'se quedaron')} en el sitio.`))}
      {step(3, 40.5, 74, 'Tienen cuenta', acc, lose[1] ? say(1, `${plural(lose[1], 'usó', 'usaron')} el editor sin registrarse.`) : 'Nadie se quedó sin registrarse.')}
      {step(4, 69, 6, 'Hicieron un diagrama', drew, lose[2] ? say(2, `${plural(lose[2], 'cuenta', 'cuentas')} sin dibujar.`) : acc.length ? 'Todas esas cuentas ya dibujaron.' : 'Falta la primera cuenta.')}
      {step(5, 80.5, 38, 'Pagan un plan', pay, pay.length ? 'Sin contar planes otorgados ni de equipo.' : 'Todavía nadie. Los planes otorgados y de equipo no cuentan.')}
    </Scene>
  );
}

// ---------------------------------------------------------------- de dónde llegan

const OUT: [string, (p: Soul) => boolean][] = [['Solo miró', (p) => !p.user_id && !p.visits.some((v) => v.app)], ['Abrió el editor', (p) => !p.user_id && p.visits.some((v) => v.app)], ['Tiene cuenta', (p) => !!p.user_id]];
function Matrix({ people, days, by }: { people: Soul[]; days: number; by: 'source' | 'entry' }) {
  const ps = people.filter((p) => came(p, 0, days, true));
  if (!ps.length) return <Empty art="origins" row title="Sin visitas al sitio"><p>Aquí se compara qué origen trae a quien de verdad abre el editor o crea su cuenta.</p></Empty>;
  const entry = (p: Soul) => section([...p.visits].reverse().find((v) => v.d < days && !v.app)!.path), from = (p: Soul) => sourceName(p.source);
  const main = by === 'source' ? from : entry, other = by === 'source' ? entry : from, groups = new Map<string, Soul[]>();
  for (const p of ps) groups.set(main(p), [...(groups.get(main(p)) ?? []), p]);
  const top = (a: Soul[]) => { const m = new Map<string, number>(); a.forEach((p) => m.set(other(p), (m.get(other(p)) ?? 0) + 1)); return [...m].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => (by === 'entry' && k === 'Escribió la dirección' ? 'la dirección escrita' : k)).join(' y '); };
  const went = (a: Soul[]) => a.filter((p) => !OUT[0]![1](p)).length, rows = [...groups].sort((a, b) => b[1].length - a[1].length).slice(0, 6);
  const best = rows.filter(([, a]) => a.length > 2 && went(a)).sort((a, b) => went(b[1]) / b[1].length - went(a[1]) / a[1].length)[0];
  return (
    <div className="mx">
      <div className="mxh"><span />{OUT.map(([t, q]) => <span key={t}>{t} <b>{ps.filter(q).length}</b></span>)}<span className="r">Avanzaron</span></div>
      {rows.map(([name, a]) => (
        <div className="mxr" key={name}><span><b>{name}</b><small>{by === 'source' ? 'Entran por' : 'Vienen de'} {top(a)}</small></span>
          {OUT.map(([t, q], i) => { const z = knownFirst(a.filter(q)); return <span key={t} className={`cel c${i}${z.length ? '' : ' no'}`} data-t={t}>{z.length ? <Faces people={z} max={i ? 5 : 9} size={32} /> : <i>Nadie</i>}</span>; })}
          <span className="r"><b className="big2">{went(a)}</b> <small>de {a.length}</small></span></div>
      ))}
      <p className="say">{best ? <>{best[0] === 'Escribió la dirección' ? <>Quien <b>escribe la dirección</b></> : <>{by === 'source' ? 'Quien llega de' : 'Quien entra por'} <b>{best[0]}</b></>} es quien más avanza: {went(best[1])} de {best[1].length}.</> : 'Todavía no hay suficientes personas por origen para saber cuál trae a quien se queda.'}</p>
    </div>
  );
}

// ---------------------------------------------------------------- publicaciones

function Releases({ people, list }: { people: Soul[]; list: Release[] }) {
  if (!list.length) return <Empty art="release" title="Todavía no hay publicaciones anotadas"><p>Cada versión se anota sola al publicarse. Desde la próxima se podrá comparar cuánta gente venía antes y después.</p></Empty>;
  const mean = (a: number, b: number) => { const v: number[] = []; for (let d = a; d < b; d++) v.push(people.filter((p) => p.visits.some((x) => x.d === d && !x.app)).length); return v.length ? sum(v) / v.length : 0; };
  const rows = list.slice(0, 6).map((r) => { const d = daysAgo(Date.parse(r.at)); return { ...r, d, before: mean(d + 1, d + 8), after: mean(Math.max(0, d - 6), d + 1) }; }), top = Math.max(1, ...rows.flatMap((r) => [r.before, r.after]));
  return <><ul className="rel">{rows.map((r) => <li key={r.sha}><span><b>{r.d ? (r.d === 1 ? 'Ayer' : `${r.d} días`) : 'Hoy'}</b><small>{dayName(r.d)}</small></span><span><b>{r.message ?? 'Sin mensaje'}</b><small><code>{r.sha.slice(0, 7)}</code></small></span>
    <span className="cmp"><span><i style={{ width: `${(r.before / top) * 90}px` }} />{r.before.toFixed(1)}</span><span><i style={{ width: `${(r.after / top) * 90}px` }} />{r.after.toFixed(1)}</span></span></li>)}</ul>
    <small>Gris es antes, oscuro es después. Con pocas visitas esto sugiere, no demuestra.</small></>;
}

// ---------------------------------------------------------------- gente para mirar

function Picks({ people, days }: { people: Soul[]; days: number }) {
  const inn = people.filter((p) => came(p, 0, days)), taken = new Set<string>(), out: { p: Soul; why: string; text: string; then: string }[] = [];
  const add = (list: Soul[], make: (p: Soul) => { why: string; text: string; then: string }) => { const p = list.find((x) => !taken.has(x.who)); if (p) { taken.add(p.who); out.push({ p, ...make(p) }); } };
  const seen = (p: Soul) => uniq(p.visits.filter((v) => v.d < days).map((v) => v.d)).length, prices = (p: Soul) => p.visits.filter((v) => !v.app && v.d < days && /\/pricing\/?$/.test(v.path)).length;
  const app = (p: Soul) => sum(p.visits.filter((v) => v.app && v.d < days).map((v) => v.ms)), read = (p: Soul) => sum(p.visits.filter((v) => !v.app && v.d < days).map((v) => v.ms));
  const rank = (f: (p: Soul) => number, ok: (p: Soul) => boolean) => inn.filter((p) => ok(p) && f(p) > 0).sort((a, b) => f(b) - f(a));
  add(rank(prices, (p) => !p.plans.length), (p) => ({ why: 'Está por decidirse', text: `Vio precios ${plural(prices(p), 'vez', 'veces')} en este periodo${p.diagrams.length ? ` y ya tiene ${plural(p.diagrams.length, 'diagrama', 'diagramas')}` : p.user_id ? '' : ', todavía sin cuenta'}.`, then: p.user_id ? 'Pregúntale qué le falta' : 'Fíjate qué leyó antes' }));
  add(rank(seen, (p) => !!p.user_id && seen(p) > 1), (p) => ({ why: 'La cuenta más constante', text: `Vino ${seen(p)} días y tiene ${plural(p.diagrams.length, 'diagrama', 'diagramas')}.`, then: 'Buena persona para pedirle opinión' }));
  add(rank(app, (p) => !p.user_id && app(p) > 60_000), (p) => ({ why: 'Dibuja sin cuenta', text: `Pasó ${dur(app(p))} en el editor y no se ha registrado.`, then: 'Mira dónde se detuvo' }));
  add(rank(seen, (p) => !p.user_id && seen(p) > 1), (p) => ({ why: 'Vuelve y no se registra', text: `Vino ${seen(p)} días distintos, la última vez a ${section(p.visits.find((v) => !v.app)?.path ?? '/').toLowerCase()}.`, then: 'Algo le interesa: mira qué' }));
  add(rank(read, (p) => read(p) > 60_000), (p) => ({ why: 'Lee con calma', text: `${dur(read(p))} leyendo ${plural(uniq(p.visits.filter((v) => !v.app).map((v) => v.path)).length, 'página', 'páginas')}.`, then: 'Lo que lee dice qué escribir' }));
  if (!out.length) return <Empty art="people" row title="Nadie destaca todavía"><p>Aquí aparece quien vio precios, quien vuelve seguido o quien dibuja sin cuenta, con la razón a la vista.</p></Empty>;
  return <div className="picks">{out.slice(0, 4).map(({ p, why, text, then }) => <button type="button" className="pc" key={p.who} onClick={() => openPerson(personId(p))}><Person p={p} sub={why} live={isLive(p)} /><p>{text}</p>
    <span className="dd">{Array.from({ length: Math.min(days, 30) }, (_, i) => Math.min(days, 30) - 1 - i).map((d) => <i key={d} className={p.visits.some((v) => v.d === d) ? 'on' : ''} title={dayName(d)} />)}</span><b className="then">{then}</b></button>)}</div>;
}

// ---------------------------------------------------------------- la página

type Metric = 'vis' | 'acc' | 'dg' | 'mrr';
export function Today({ days, me }: { days: number; me: string }) {
  const { crowd, error } = useCrowd(days);
  const money = useLoad<Revenue>('/admin/revenue', {}, 300_000).data;
  const alerts = usePaged<Alert>('alerts', { acked: false }, 8, 60_000).data?.rows ?? [];
  const [metric, setMetric] = useState<Metric>('vis');
  const [by, setBy] = useState<'source' | 'entry'>('source');
  const real = useMemo(() => crowd?.people.filter((p) => !p.sus) ?? [], [crowd]);
  if (!crowd) return <><Header title="Hoy" text={todayText()} /><Wait error={error} /></>;

  const subs = money?.stripe.state === 'ok' ? money.stripe.data.subscriptions : [];
  const mrr = (d: number) => { const t = d ? new Date().setHours(23, 59, 59, 0) - d * 86400_000 : Date.now(); return Math.round(sum(subs.filter((s) => (s.ended_at ? Date.parse(s.ended_at) > t : PAIDS.includes(s.status)) && Date.parse(s.started_at ?? '') <= t).map((s) => s.cents)) / 100); };
  const F: Record<Metric, { name: string; at: (d: number) => number; total: (a: number, b: number) => number; money?: boolean }> = {
    vis: { name: 'Visitantes', at: (d) => real.filter((p) => came(p, d, d + 1, true)).length, total: (a, b) => real.filter((p) => came(p, a, b, true)).length },
    acc: { name: 'Cuentas nuevas', at: (d) => real.filter((p) => p.signup === d).length, total: (a, b) => real.filter((p) => p.signup !== null && p.signup >= a && p.signup < b).length },
    dg: { name: 'Diagramas nuevos', at: (d) => sum(real.map((p) => p.drawn.filter((x) => x === d).length)), total: (a, b) => sum(real.map((p) => p.drawn.filter((x) => x >= a && x < b).length)) },
    mrr: { name: 'Ingreso mensual', at: mrr, total: (a) => mrr(a), money: true },
  };
  const serie = (f: (d: number) => number, from: number) => Array.from({ length: days }, (_, i) => f(from + days - 1 - i));
  const today = real.filter((p) => came(p, 0, 1)).sort((a, b) => lastAt(b) - lastAt(a)), hours = Array.from({ length: 24 }, (_, h) => sum(real.map((p) => p.visits.filter((v) => v.d < 2 && v.h === h).length)));
  const list = todos(real, alerts), m = F[metric];
  return (
    <>
      <Header title="Hoy" text={`${todayText()} ${today.length ? `${plural(today.length, 'persona activa', 'personas activas')} hoy entre el sitio y el editor.` : 'Todavía no viene nadie hoy.'} ${list.length ? `Hay ${plural(list.length, 'cosa que conviene ver', 'cosas que conviene ver')}.` : 'Nada pide tu atención.'}`} />
      <div className="g">
        <section className="c span8">
          <div className="mt">{(Object.keys(F) as Metric[]).map((k) => {
            const f = F[k], a = f.total(0, days), b = f.total(days, days * 2), d = a - b, u = f.money ? '$' : '';
            return <button key={k} type="button" aria-pressed={metric === k} onClick={() => setMetric(k)}><span>{f.name}</span><b>{u}{fmt(a)}</b><small>{f.money && money?.stripe.state === 'off' ? 'Stripe sin conectar' : d ? <><span className={d > 0 ? 'up1' : 'dn1'}>{u}{fmt(Math.abs(d))} {d > 0 ? 'más' : 'menos'}</span> que antes</> : 'Igual que antes'}</small><Spark now={serie(f.at, 0)} before={serie(f.at, days)} /></button>;
          })}</div>
          <BigChart name={m.name} now={serie(m.at, 0)} before={serie(m.at, days)} money={m.money} people={real} releases={crowd.releases} />
        </section>
        <Box span={4} title="Hoy en eUML" className="col2" actions={<button type="button" className="lk" onClick={() => go('visitors')}>Ver todos</button>}>
          {today.length ? <ul className="now">{today.slice(0, 5).map((p) => { const v = p.visits[0]!; return <li key={p.who}><button type="button" onClick={() => openPerson(personId(p))}><Person p={p} live={isLive(p)} sub={<>{v.app ? 'En el editor' : <>En <code>{v.path}</code></>}{p.city ? `, ${p.city}` : ''}</>} />{isLive(p) ? <span className="aho"><span className="live" />Ahora</span> : <small>{hour(new Date(v.at).toISOString())}</small>}</button></li>; })}{today.length < 5 && <li className="slot"><i /><p>Quien entre después aparece aquí solo</p></li>}</ul>
            : <Empty art="visits" title="Hoy todavía no viene nadie"><p>{real.length ? <>La última visita fue de {nameOf([...real].sort((a, b) => lastAt(b) - lastAt(a))[0]!)}.</> : 'La primera visita aparecerá aquí sin recargar.'}</p></Empty>}
          <div className="hrsbox"><small>Páginas por hora, hoy y ayer</small><HourBars hours={hours} /></div>
        </Box>
        <Attention list={list} />
        <Box title="El camino de una persona" note={`Quienes entraron por euml.dev en ${days === 1 ? 'el último día' : `estos ${days} días`}. Toca una cara para ver su historia.`} flush><Journey people={real} days={days} /></Box>
        <Box span={7} title="De dónde llegan y hasta dónde avanzan" note="Cada cara es una persona." actions={<Tabs label="Agrupar" value={by} onChange={setBy} options={[['source', 'Por origen'], ['entry', 'Por página']]} />}><Matrix people={real} days={days} by={by} /></Box>
        <Box span={5} title="Qué cambió con cada publicación" note="Visitantes por día antes y después, hasta 7 días." className="col2"><Releases people={real} list={crowd.releases} /></Box>
        <Box title="Gente para mirar" note="Elegida por lo que hizo, con la razón a la vista."><Picks people={real.filter((p) => p.user_id !== me)} days={days} /></Box>
      </div>
    </>
  );
}
