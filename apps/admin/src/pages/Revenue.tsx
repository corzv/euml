// Ingresos: de quién viene el dinero, qué cobros vienen, quién está cerca de pagar y todos los planes.
import { useMemo, useState } from 'react';
import { fmt } from '../api';
import { Empty } from '../art';
import { sum } from '../crowd';
import { Icon } from '../icons';
import art from '../iso/revenue.svg?raw';
import { Box, Header, nameOf, Person, PersonRow, plural, PlanTag, shortDay, Tabs, Tag, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import { isLate, payerName, planName, type Plan } from '../plans';
import { useLoad } from '../ui';

export interface Sub { id: string; user_id: string; status: string; cents: number; seats: number; started_at: string | null; ended_at: string | null; next_at: string | null; cancels: boolean }
export interface Invoice { id: string; user_id: string; status: string | null; cents: number; paid: number; currency: string; at: string | null; attempts: number; retry_at: string | null }
export interface Payer { user_id: string; email: string; name: string | null; created_at: string; plans: Plan[]; customer: boolean; first_at: string | null; pricing_at: string | null; days: number; diagrams: number; claude: boolean; exported: boolean }
export interface Revenue { people: Payer[]; stripe: { state: 'ok'; data: { live: boolean; subscriptions: Sub[]; invoices: Invoice[] } } | { state: 'off' } | { state: 'error'; error: string; message: string } }

const some = (p: Payer): Someone => ({ ...p, visitor_id: null });
const first = (p: Payer) => nameOf(some(p)).split(' ')[0]!;
const inDays = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86400_000);
const when = (iso: string) => { const n = inDays(iso); return n <= 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`; };
/** Lo que costaría el plan si se pagara. */
const price = (p: Plan) => (p.plan === 'team' ? 12 * p.seats : 8);

// ---------------------------------------------------------------- monedas

interface Pile { id: string; name: string; now: number; ghost: number }
/** Una moneda por dólar al mes, en pilas de diez. Punteadas, las que se perderían o las que podrían llegar. */
function Coins({ piles }: { piles: Pile[] }) {
  const RX = 30, RY = 15, T = 9, H = 330;
  let x = 60;
  const drawn = piles.slice(0, 6).map((p) => {
    const all = Math.min(60, p.now + p.ghost), stacks = Math.max(1, Math.ceil(all / 10)), cols = Math.ceil(stacks / 2), left = x;
    const w = cols * 66 + 20; x += w + 60;
    return { p, all, left, w, stacks };
  });
  const W = Math.max(520, x);
  return (
    <svg className="coins" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={piles.map((p) => `${p.name}: $${p.now}`).join(', ')}>
      {drawn.map(({ p, all, left, w, stacks }) => {
        const order = Array.from({ length: stacks }, (_, s) => ({ s, back: s % 2 === 1, cx: left + 34 + Math.floor(s / 2) * 66 + (s % 2 ? 33 : 0), cy: s % 2 ? H - 78 : H - 50 })).sort((a, b) => Number(b.back) - Number(a.back));
        const tall = Math.min(10, all), top = Math.min(...order.map((o) => o.cy)) - tall * T;
        return <g key={p.id} className="tap" onClick={() => openPerson(p.id)}><ellipse cx={left + w / 2} cy={H - 54} rx={w / 2 + 14} ry={34} className="floor" />
          {order.map((o) => Array.from({ length: Math.min(10, all - o.s * 10) }, (_, k) => { const n = o.s * 10 + k, y = o.cy - k * T, no = n >= p.now; return <path key={n} className={no ? 'coin no' : 'coin'} style={{ animationDelay: `${n * 12}ms` }} d={`M${o.cx - RX} ${y - T}v${T}a${RX} ${RY} 0 0 0 ${RX * 2} 0v${-T}a${RX} ${RY} 0 0 0 ${-RX * 2} 0a${RX} ${RY} 0 0 0 ${RX * 2} 0`} />; }))}
          <text x={left + w / 2} y={top - 44} textAnchor="middle" className="amt">${fmt(p.now)}</text><text x={left + w / 2} y={top - 26} textAnchor="middle">{p.name}</text></g>;
      })}
    </svg>
  );
}

function Money({ people }: { people: Payer[] }) {
  const paid = people.flatMap((p) => p.plans.filter((l) => l.source === 'billing').map((l) => ({ p, l }))), gifts = people.flatMap((p) => p.plans.filter((l) => l.source === 'grant').map((l) => ({ p, l }))), late = paid.filter((x) => isLate(x.l));
  const [pick, setPick] = useState<'now' | 'fail' | 'stay'>('now');
  const base = sum(paid.map((x) => x.l.amount_usd)), lost = sum(late.map((x) => x.l.amount_usd)), more = sum(gifts.map((x) => price(x.l)));
  if (!paid.length && !gifts.length) return <Empty art="money" row title="Todavía nadie paga"><p>La primera suscripción pondrá aquí una moneda por cada dólar al mes. Mientras tanto, abajo está quién va más cerca.</p></Empty>;
  const total = pick === 'fail' ? base - lost : pick === 'stay' ? base + more : base;
  const list = [...paid.map(({ p, l }) => { const gone = pick === 'fail' && isLate(l); return { p, l, now: gone ? 0 : l.amount_usd, ghost: gone ? l.amount_usd : 0, note: gone ? 'Vuelve a Free' : `${planName(l)}${l.plan === 'team' ? `, ${plural(l.seats, 'lugar', 'lugares')} en ${l.workspace}` : ''}` }; }),
    ...gifts.map(({ p, l }) => ({ p, l, now: pick === 'stay' ? price(l) : 0, ghost: pick === 'stay' ? 0 : price(l), note: pick === 'stay' ? `${planName(l)}, si lo paga` : `${planName(l)} otorgado${l.until ? ` hasta el ${shortDay(l.until)}` : ''}` }))];
  const say = pick === 'fail' ? `Si el cobro pendiente no pasa, ${late.map((x) => first(x.p)).join(' y ')} ${late.length === 1 ? 'vuelve' : 'vuelven'} a Free.` : pick === 'stay' ? `Si ${gifts.length === 1 ? `${first(gifts[0]!.p)} paga el plan que le diste` : 'todos pagan el plan que les diste'}, se suman $${more} al mes.` : paid.length ? 'Lo que entra cada mes si todos siguen. Cada moneda es un dólar.' : 'Nadie paga todavía. Las monedas punteadas son lo que valdrían los planes que otorgaste.';
  return (
    <div className="din"><Coins key={pick} piles={list.map((x) => ({ id: x.p.user_id, name: first(x.p), now: x.now, ghost: x.ghost }))} />
      <div className="dinr">{(late.length > 0 || gifts.length > 0) && <Tabs label="Qué pasaría" value={pick} onChange={setPick} options={[['now', 'Hoy'], ...(late.length ? [['fail', 'Si no pasa el pago'] as ['fail', string]] : []), ...(gifts.length ? [['stay', 'Si los otorgados pagan'] as ['stay', string]] : [])]} />}
        <div className="mon">${fmt(total)}<small>al mes</small></div><p>{say}</p>
        <ul className="now">{list.map((x) => <li key={x.l.workspace_id} className={x.now ? '' : 'off'}><button type="button" onClick={() => openPerson(x.p.user_id)}><Person p={some(x.p)} sub={x.note} /><b className="n">${fmt(x.now)}</b></button></li>)}</ul></div></div>
  );
}

// ---------------------------------------------------------------- lo que viene

interface Coming { key: string; at: string; p: Payer; title: string; note: string; usd: number | null; bad: boolean }
function coming(d: Revenue): Coming[] {
  const who = new Map(d.people.map((p) => [p.user_id, p])), out: Coming[] = [];
  if (d.stripe.state === 'ok') {
    for (const s of d.stripe.data.subscriptions) { const p = who.get(s.user_id); if (p && s.next_at && ['active', 'trialing', 'past_due'].includes(s.status)) out.push({ key: s.id, at: s.next_at, p, title: s.cancels ? 'termina su plan' : 'siguiente cobro', note: s.cancels ? 'Canceló y no se renueva' : s.status === 'past_due' ? 'Solo si paga lo pendiente' : 'Se cobra solo', usd: s.cancels ? 0 : s.cents / 100, bad: s.cancels }); }
    for (const i of d.stripe.data.invoices) { const p = who.get(i.user_id); if (p && i.retry_at && i.status === 'open') out.push({ key: i.id, at: i.retry_at, p, title: 'Stripe intenta cobrar otra vez', note: `${i.attempts === 1 ? 'Va 1 intento' : `Van ${i.attempts} intentos`}. Escríbele antes`, usd: i.cents / 100, bad: true }); }
  }
  for (const p of d.people) for (const l of p.plans) if (l.source === 'grant' && l.until) out.push({ key: `g${l.workspace_id}`, at: l.until, p, title: `termina el ${planName(l)} que le diste`, note: 'Decide si lo extiendes', usd: 0, bad: false });
  return out.filter((x) => Date.parse(x.at) > Date.now() - 86400_000).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(0, 7);
}
function Agenda({ list }: { list: Coming[] }) {
  if (!list.length) return <Empty art="agenda" title="Nada en la agenda"><p>Aquí caen los cobros, los reintentos y el día en que termina un plan otorgado.</p></Empty>;
  const month = list.filter((x) => inDays(x.at) <= 30), sure = sum(month.filter((x) => !x.bad).map((x) => x.usd ?? 0)), risk = sum(month.filter((x) => x.bad).map((x) => x.usd ?? 0));
  return <><ul className="age">{list.map((x) => { const t = new Date(x.at); return <li key={x.key} className={x.bad ? 'bad' : ''}><button type="button" onClick={() => openPerson(x.p.user_id)}><span className="fe"><b>{t.getDate()}</b>{t.toLocaleDateString('es-MX', { month: 'short' })}</span><span><b>{x.title.startsWith('Stripe') ? `${x.title} a ${first(x.p)}` : `${first(x.p)}: ${x.title}`}</b><small>{x.note}</small></span><span className="r"><b className="n">{x.usd ? `$${fmt(x.usd)}` : ''}</b><small>{when(x.at)}</small></span></button></li>; })}</ul>
    <div className="tot"><div><b>${fmt(sure)}</b><small>entrarían en 30 días</small></div><div><b className={risk ? 'crit' : ''}>${fmt(risk)}</b><small>{risk ? 'dependen de un reintento' : 'en riesgo'}</small></div></div></>;
}

// ---------------------------------------------------------------- quién está cerca

const SIGNS: [string, (p: Payer) => boolean][] = [['Vio precios', (p) => !!p.pricing_at], ['Volvió otro día', (p) => p.days > 1], ['3 diagramas', (p) => p.diagrams >= 3], ['Usó Claude', (p) => p.claude], ['Exportó', (p) => p.exported]];
function Close({ people }: { people: Payer[] }) {
  const list = people.filter((p) => !p.plans.some((l) => l.source !== 'grant')).map((p) => ({ p, n: SIGNS.filter(([, f]) => f(p)).length })).sort((a, b) => b.n - a.n).slice(0, 4);
  if (!list.length) return <Empty art="people" row title="Nadie sin plan"><p>Cada cuenta en Free aparece aquí con sus cinco señales de interés.</p></Empty>;
  const say = (p: Payer, n: number) => (p.plans.length ? 'Ya tiene un plan otorgado, así que no ha tenido que decidir.' : n >= 4 ? 'Usa casi todo. Pregúntale qué le falta para pagar.' : !p.pricing_at && n >= 2 ? 'Lo usa y no ha visto los precios. Quizá no sabe que hay planes.' : p.pricing_at ? 'Le interesó el precio. Falta que el editor le sirva para algo suyo.' : !p.diagrams ? 'Todavía no dibuja nada: primero hay que ayudarle a empezar.' : 'Va empezando. Es pronto para hablarle de un plan.');
  return <div className="cer">{list.map(({ p, n }) => <div key={p.user_id}><div className="ceh"><button type="button" className="bare" onClick={() => openPerson(p.user_id)}><Person p={some(p)} /></button><span className="r"><b className="big2">{n}</b><small> de 5</small></span></div>
    <div className="se">{[...SIGNS].sort((a, b) => Number(b[1](p)) - Number(a[1](p))).map(([t, f]) => <span key={t} className={f(p) ? 'y' : ''}>{f(p) && <Icon name="check" />}{t}</span>)}</div><p>{say(p, n)}</p>{n >= 2 && <a className="btn" href={`mailto:${p.email}`}>Escribirle</a>}</div>)}</div>;
}

const INVOICE: Record<string, [string, 'ok' | 'crit' | 'mut' | 'warn']> = { paid: ['Pagado', 'ok'], open: ['Pendiente', 'crit'], void: ['Anulado', 'mut'], draft: ['Borrador', 'mut'], uncollectible: ['Incobrable', 'crit'] };

export function RevenuePage({ me }: { me: string }) {
  const { data: d, error, reload } = useLoad<Revenue>('/admin/revenue', {}, 300_000);
  const agenda = useMemo(() => (d ? coming(d) : []), [d]);
  if (!d) return <><Header title="Ingresos" text="De quién viene el dinero y qué falta para que venga más." art={art} /><Wait error={error} retry={() => void reload()} /></>;
  const plans = d.people.flatMap((p) => p.plans.map((l) => ({ p, l }))), paid = plans.filter((x) => x.l.source === 'billing'), mrr = sum(paid.map((x) => x.l.amount_usd)), late = sum(paid.filter((x) => isLate(x.l)).map((x) => x.l.amount_usd));
  const st = d.stripe.state === 'ok' ? d.stripe.data : null, who = new Map(d.people.map((p) => [p.user_id, p]));
  const took = (st?.subscriptions ?? []).flatMap((s) => { const p = who.get(s.user_id); return p?.first_at && s.started_at ? [{ s, p }] : []; }).slice(0, 4);
  return (
    <>
      <Header title="Ingresos" text={paid.length ? `$${fmt(mrr)} USD al mes de ${plural(paid.length, 'suscripción', 'suscripciones')}.${late ? ` $${fmt(late)} están en riesgo porque un pago no pasó.` : ' Todos los pagos están al corriente.'}` : 'Sin suscripciones activas. Lo importante ahora es quién está cerca de pagar.'} art={art} />
      {d.stripe.state === 'error' && <section className="c gapb"><Empty art="unplugged" row title="Stripe no respondió" action={<button type="button" className="btn" onClick={() => void reload()}>Reintentar</button>}><p>{d.stripe.message} Los planes de abajo vienen de la base de datos; faltan los cobros y sus fechas.</p></Empty></section>}
      <div className="g">
        <section className="c span12"><header><div><h2>De quién viene el dinero</h2><small>{st && !st.live ? 'Stripe está en modo de prueba: estos cobros no son reales.' : 'Una moneda por cada dólar al mes.'}</small></div></header><Money people={d.people} /></section>
        <Box span={5} title="Lo que viene" note="Cobros, reintentos y planes que terminan." className="col2">{d.stripe.state === 'off' ? <Empty art="unplugged" title="Stripe sin conectar"><p>Falta <code>STRIPE_SECRET_KEY</code> en el servidor.</p></Empty> : <Agenda list={agenda} />}</Box>
        <Box span={7} title="Quién está cerca de pagar" note="Cinco señales de interés y qué le falta a cada quien."><Close people={d.people.filter((p) => p.user_id !== me)} /></Box>
        <Box span={4} title="Cuánto tardaron en pagar" note="Desde su primera visita.">{took.length ? took.map(({ s, p }) => { const L: [string, string | null][] = [['Llegó', p.first_at], ['Vio precios', p.pricing_at], ['Cuenta', p.created_at], ['Pagó', s.started_at]]; return <div className="tk" key={s.id}><Person p={some(p)} sub={`${plural(Math.max(0, Math.round((Date.parse(s.started_at!) - Date.parse(p.first_at!)) / 86400_000)), 'día', 'días')} de la visita al pago`} /><div className="rt" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>{L.sort((a, b) => Date.parse(a[1] ?? '2100') - Date.parse(b[1] ?? '2100')).map(([t, x]) => <span key={t} className={x ? 'si' : ''}><b>{t}</b>{x ? shortDay(x) : 'No'}</span>)}</div></div>; })
          : <Empty art="back" title="Falta el primer pago"><p>Cuando alguien pague se verá cuántos días pasaron desde que conoció eUML.</p></Empty>}</Box>
        <Box span={8} title="Todos los planes" note="Pagado, otorgado o de equipo, sin mezclar." flush>{plans.length ? <div className="sc"><table><thead><tr><th>Persona</th><th>Plan</th><th>De dónde viene</th><th className="r">Al mes</th><th>Sigue</th></tr></thead><tbody>{plans.map(({ p, l }) => <PersonRow key={p.user_id + l.workspace_id} p={some(p)}><td><Person p={some(p)} /></td><td><PlanTag plans={[l]} known /></td><td>{l.source === 'billing' ? 'Stripe' : l.source === 'grant' ? 'Otorgado desde el panel' : `Lo paga ${payerName(l)}`}</td><td className="n r">${fmt(l.source === 'billing' ? l.amount_usd : 0)}</td><td>{l.until ? `Vence el ${shortDay(l.until)}` : l.period_end ? `${l.cancels ? 'Termina' : isLate(l) ? 'Se pierde' : 'Cobro'} el ${shortDay(l.period_end)}` : l.source === 'grant' ? 'No vence' : ''}</td></PersonRow>)}</tbody></table></div>
          : <Empty art="plans" row title="Todas las cuentas están en Free"><p>Puedes otorgar un plan desde la ficha de una persona, sin cobro.</p></Empty>}</Box>
        <Box title="Cobros" note="Los de los últimos 180 días en Stripe, solo de cuentas de eUML." flush>{st?.invoices.length ? <div className="sc"><table><thead><tr><th>Fecha</th><th>Persona</th><th>Estado</th><th className="r">Intentos</th><th className="r">Monto</th></tr></thead><tbody>{st.invoices.slice(0, 20).map((i) => { const p = who.get(i.user_id); const [t, tone] = INVOICE[i.status ?? ''] ?? [i.status ?? 'Sin dato', 'mut']; return p && <PersonRow key={i.id} p={some(p)}><td className="nw">{i.at ? shortDay(i.at) : ''}</td><td><Person p={some(p)} /></td><td><Tag tone={tone}>{t}</Tag></td><td className="n r">{i.attempts || ''}</td><td className="n r">${fmt(i.cents / 100)} {i.currency.toUpperCase()}</td></PersonRow>; })}</tbody></table></div>
          : <Empty art="charges" row title="Sin cobros en 180 días"><p>{d.stripe.state === 'ok' ? 'Stripe responde bien: simplemente no hay facturas de cuentas de eUML.' : 'Se podrán ver cuando Stripe responda.'}</p></Empty>}</Box>
      </div>
    </>
  );
}
