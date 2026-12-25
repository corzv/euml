// La ficha de una persona, con o sin cuenta: hasta dónde ha llegado, su plan (venga de donde venga), 35 días de
// actividad, todo lo que pasó y las acciones sobre su cuenta.
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { api, countryName, date, dur, fmt, langName } from '../api';
import { DeleteDialog, GrantDialog, isLiveGrant, SuspendDialog, type Workspace } from '../accounts';
import { Empty } from '../art';
import { Preview } from '../diagram';
import { Icon } from '../icons';
import { Avatar } from '../people';
import { Box, dayKey, Dialog, hour, Ico, lastDays, lastSeen, nameOf, Person as PersonTag, personId, PlanTag, plural, relDay, shortDay, Tabs, Tag, TZ, Wait, type Someone } from '../kit';
import { go, openPerson } from '../nav';
import { daysLeft, isLate, payerName, planName, type Plan } from '../plans';
import { act, usePaged, useSize } from '../ui';
import { DEVICE, KIND, ORIGIN, source } from '../visits';
import { PlaceMap } from '../world';
import { STAGES } from './People';

type Kind = 'web' | 'editor' | 'account' | 'plan' | 'mail' | 'error';
interface Item { at: string; kind: Kind; what: string; bad: boolean; data: Record<string, unknown> }
interface Lane { d: string; kind: Kind; n: number; ms: number; bad: boolean }
interface Detail {
  id: string; visitor_id: string | null; suspicious: boolean;
  account: { id: string; email: string; name: string | null; locale: string | null; created_at: string; last_sign_in_at: string | null; banned_until: string | null; confirmed: boolean;
    providers: string[] | null; mfa_totp: boolean; mfa_email: boolean; is_admin: boolean; suspension: { at: string; until: string | null; reason: string | null; by: string | null } | null } | null;
  first: { at: string; path: string | null; source: string | null; referrer: string | null } | null;
  last: { at: string; country: string | null; city: string | null; lat: number | null; lon: number | null; network: string | null; network_kind: string | null;
    device: string | null; browser: string | null; os: string | null; screen: string | null; lang: string | null } | null;
  plans: Plan[]; milestones: (string | null)[];
  stats: { days: number; app_ms: number; diagrams: number; pages: number; errors: number; paid_month: number };
  lanes: Lane[]; workspaces: Workspace[];
  keys: { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }[];
  diagrams: { id: string; created_at: string; nodes: number; shared: boolean; title: string | null; doc: unknown }[];
  pages: { path: string; n: number; ms: number }[];
  devices: { browser: string | null; os: string | null; device: string | null; n: number; last_at: string }[];
  related: { id: string; user_id: string | null; email: string | null; name: string | null; last_at: string }[];
  note: { body: string; at: string } | null;
  counts: Partial<Record<Kind, number>>;
}

const KINDS: [Kind, string][] = [['web', 'Sitio'], ['editor', 'Editor'], ['account', 'Cuenta'], ['plan', 'Plan'], ['mail', 'Correos'], ['error', 'Errores']];
const PROVIDER: Record<string, string> = { email: 'correo', github: 'GitHub', google: 'Google' };
const providerList = (p: string[] | null) => (p?.length ? p : ['email']).map((x) => PROVIDER[x] ?? x).join(' y ');
const MAIL_STATE: Record<string, string> = {
  sent: 'enviado', delivered: 'entregado', opened: 'abierto', clicked: 'con clic', delivery_delayed: 'demorado', bounced: 'rebotó', complained: 'lo marcó como spam', failed: 'falló',
};
const screenText = (s: string | null) => s?.replace(/\s*[x×]\s*/i, ' x ') ?? 'Sin dato';

// ---------------------------------------------------------------- su actividad, día por día

const MARK: [Kind, string, string][] = [['error', 'bug', 'un error'], ['plan', 'gift', 'un cambio de plan'], ['account', 'user', 'su cuenta'], ['mail', 'mail', 'un correo']];
/** El tiempo de cada día en el sitio y en el editor y, debajo, lo que pasó además de usarlo. */
function Days({ rows, signup, onPick }: { rows: Lane[]; signup: string | null; onPick: (k: Kind) => void }) {
  const [ref, W, H] = useSize<HTMLDivElement>(720, 230), [at, setAt] = useState<number | null>(null);
  const all = lastDays(35), born = signup ? dayKey(signup) : '', from = Math.min(...[...rows.map((r) => r.d), born].map((d) => all.indexOf(d)).filter((i) => i >= 0), 34);
  const days = all.slice(Math.max(0, Math.min(from - 1, 21))), of = (d: string, k: Kind) => rows.find((r) => r.d === d && r.kind === k);
  const marks = days.map((d) => MARK.filter(([k]) => (k === 'account' ? d === born : of(d, k)))), deep = Math.max(1, ...marks.map((m) => m.length));
  const L = 48, slot = (W - L) / days.length, base = H - 30 - deep * 28, most = Math.max(60_000, ...days.map((d) => (of(d, 'web')?.ms ?? 0) + (of(d, 'editor')?.ms ?? 0)));
  const step = [60_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 7_200_000, 14_400_000].find((s) => most / s <= 3) ?? 28_800_000, max = Math.ceil(most / step) * step, y = (ms: number) => base - (ms / max) * (base - 12);
  const bar = Math.min(30, slot * 0.62), every = Math.max(1, Math.ceil(64 / slot)), x = (i: number) => L + i * slot + slot / 2;
  const tip = at === null ? null : days[at]!;
  return (
    <div ref={ref} className="dias" onMouseLeave={() => setAt(null)}>
      <svg width={W} height={H} role="img" aria-label="Tiempo por día en el sitio y en el editor">
        {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => <g key={i}><path d={`M${L} ${y(i * step)}H${W}`} stroke={i ? 'var(--f1)' : 'var(--f3)'} />{i > 0 && <text x={L - 10} y={y(i * step) + 4} textAnchor="end">{i * step >= 3_600_000 ? `${(i * step) / 3_600_000} h` : `${(i * step) / 60_000} min`}</text>}</g>)}
        {days.map((d, i) => {
          const web = of(d, 'web'), ed = of(d, 'editor'), he = ed ? Math.max(4, base - y(ed.ms)) : 0, hw = web ? Math.max(4, base - y(web.ms)) : 0;
          return <g key={d}>
            {ed && <rect x={x(i) - bar / 2} y={base - he} width={bar} height={he} rx={Math.min(4, he / 2)} fill="var(--ink)" />}
            {web && <rect x={x(i) - bar / 2} y={base - he - hw - (he ? 2 : 0)} width={bar} height={hw} rx={Math.min(4, hw / 2)} fill="var(--f3)" />}
            {(days.length - 1 - i) % every === 0 && <text x={x(i)} y={H - 6} textAnchor={i === days.length - 1 && slot < 40 ? 'end' : 'middle'}>{i === days.length - 1 ? 'Hoy' : shortDay(d)}</text>}
            <rect x={L + i * slot} y={0} width={slot} height={base} fill="transparent" className={web || ed ? 'tap' : ''} onMouseEnter={() => setAt(web || ed ? i : null)} onClick={() => (web || ed) && onPick(ed ? 'editor' : 'web')} />
          </g>;
        })}
      </svg>
      {marks.flatMap((m, i) => m.map(([k, icon, say], j) => <button type="button" key={`${i}${k}`} className={k === 'error' || of(days[i]!, k)?.bad ? 'bad' : ''} style={{ left: x(i), top: base + 7 + j * 28 }} title={`${shortDay(days[i]!)}: ${say}`} aria-label={`${shortDay(days[i]!)}: ${say}`} onClick={() => onPick(k)}><Icon name={icon} /></button>))}
      {tip && <span className="tip" style={{ left: Math.min(W - 80, Math.max(80, x(at!))), top: Math.max(56, y((of(tip, 'web')?.ms ?? 0) + (of(tip, 'editor')?.ms ?? 0))) }}><b>{shortDay(tip)}</b>{of(tip, 'editor') && <span>{dur(of(tip, 'editor')!.ms)} en el editor</span>}{of(tip, 'web') && <span>{dur(of(tip, 'web')!.ms)} en el sitio</span>}</span>}
    </div>
  );
}

// ---------------------------------------------------------------- su última visita, paso a paso

interface Step { icon: string; title: ReactNode; sub: string; todo?: boolean }
/** Lo último que hizo de corrido: sin pausas de más de 45 minutos. */
function lastVisit(rows: Item[]) {
  const out: Item[] = [];
  for (const e of rows) {
    if (!(e.kind === 'web' && e.what === 'view') && e.kind !== 'editor') continue;
    if (out.length && Date.parse(out.at(-1)!.at) - Date.parse(e.at) > 2_700_000) break;
    out.push(e);
  }
  return out.reverse();
}
function Way({ d, seen, span }: { d: Detail; seen: Item[]; span: number }) {
  const n = (e: Item, k: string) => Number(e.data[k] ?? 0), one = d.stats.days <= 1, ref = seen.find((e) => e.data.referrer)?.data.referrer as string | undefined, from = source(one ? d.first?.source : null, ref ?? (one ? d.first?.referrer : null));
  const steps: Step[] = seen.map((e) => (e.kind === 'web'
    ? { icon: 'pages', title: <code>{String(e.data.path)}</code>, sub: [n(e, 'ms') ? `Leyó ${dur(n(e, 'ms'))}` : 'Sin tiempo medido', n(e, 'scroll') ? `bajó al ${n(e, 'scroll')}%` : ''].filter(Boolean).join(' y ') }
    : { icon: 'diagram', title: e.what === 'diagram' ? 'Hizo un diagrama' : 'Usó el editor', sub: e.what === 'diagram' ? plural(n(e, 'nodes'), 'símbolo', 'símbolos') : n(e, 'ms') ? `${dur(n(e, 'ms'))} con actividad` : 'Lo abrió sin usarlo' }));
  const next = d.suspicious ? null : !d.milestones[1] && !d.account ? 'Abrir el editor' : !d.account ? 'Crear su cuenta' : !d.stats.diagrams ? 'Hacer un diagrama' : null;
  const shown = steps.slice(-4), before = steps.length - shown.length, pages = seen.filter((e) => e.kind === 'web').length, ms = seen.reduce((t, e) => t + n(e, 'ms'), 0);
  const list: Step[] = [{ icon: 'link', title: from === 'Directo' ? 'Escribió la dirección' : `Llegó desde ${from}`, sub: `${relDay(dayKey(seen[0]!.at))} a las ${hour(seen[0]!.at)}${before ? `, y ${plural(before, 'paso', 'pasos')} antes de estos` : ''}` }, ...shown, ...(next ? [{ icon: 'plus', title: next, sub: 'Sería el siguiente paso', todo: true }] : [])];
  return <Box span={span} title={one ? 'Su visita' : 'Su última visita'} note={`${pages ? plural(pages, 'página', 'páginas') : 'Solo el editor'}${ms ? ` en ${dur(ms)}` : ''}.`} className="grow">
    <ol className="way">{list.map((s, i) => <li key={i} className={s.todo ? 'todo' : ''}><span className="ic"><Icon name={s.icon} /></span><span><b>{s.title}</b><small>{s.sub}</small></span></li>)}</ol></Box>;
}

// ---------------------------------------------------------------- plan

const Track = ({ steps }: { steps: [string, string, ('si' | 'no')?][] }) => (
  <div className="rt" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>{steps.map(([a, b, c]) => <span key={a + b} className={c}><b>{a}</b>{b}</span>)}</div>
);

function PlanBox({ d, span, onGrant, reload }: { d: Detail; span: number; onGrant: (w: Workspace) => void; reload: () => void }) {
  const personal = d.workspaces.find((w) => w.kind === 'personal' && w.is_owner);
  const [drop, setDrop] = useState<Plan | null>(null);
  const wsOf = (p: Plan) => d.workspaces.find((w) => w.id === p.workspace_id);
  const revoke = async (p: Plan) => {
    const live = wsOf(p)?.grants.filter(isLiveGrant) ?? [];
    if (await act(async () => { for (const g of live) await api('/admin/grant/revoke', { id: g.id }); }, 'Plan quitado.')) { setDrop(null); reload(); }
  };
  return (
    <Box span={span} title="Plan" className="plan grow">
      {!d.plans.length && <>
        <Empty row art="plans" title="Free" action={personal && <button type="button" className="btn p" onClick={() => onGrant(personal)}>Otorgar un plan</button>}><p>Sin plan de pago, otorgado ni de equipo.</p></Empty>
      </>}
      {d.plans.map((p) => {
        const ws = wsOf(p), where = p.kind === 'team' ? p.workspace : 'su espacio Personal';
        if (p.source === 'team') return (
          <div className="plx" key={p.workspace_id}>
            <div className="pl">Team, por su equipo</div>
            <p className="muted">Paga {payerName(p)} desde {p.workspace}. {plural(p.members, 'persona', 'personas')} en {plural(p.seats, 'lugar', 'lugares')}.</p>
            <div className="acts">{p.payer && <button type="button" className="btn p" onClick={() => openPerson(p.payer!.id)}>Ver quién paga</button>}
              {personal && personal.plan === 'free' && <button type="button" className="btn" onClick={() => onGrant(personal)}>Otorgar Pro personal</button>}</div>
          </div>
        );
        if (p.source === 'grant') return (
          <div className="plx" key={p.workspace_id}>
            <div className="pl">{planName(p)} otorgado</div>
            <p className="muted">En {where}, sin cobro.{p.note ? ` Nota: ${p.note}` : ''}</p>
            <Track steps={[[p.granted_at ? shortDay(p.granted_at) : 'Antes', 'Otorgado', 'si'], ['Hoy', p.until ? `Quedan ${plural(daysLeft(p.until), 'día', 'días')}` : 'Activo', 'si'], [p.until ? shortDay(p.until) : 'Sin fecha', p.until ? 'Vuelve a su plan' : 'No vence']]} />
            <div className="acts">{ws && p.until && <button type="button" className="btn p" onClick={() => onGrant(ws)}>Extender</button>}{p.grant_id ? <button type="button" className="btn" onClick={() => setDrop(p)}>Quitar plan</button> : <small>Se puso a mano en la base de datos, sin cobro. Desde aquí no se puede quitar.</small>}</div>
          </div>
        );
        return (
          <div className="plx" key={p.workspace_id}>
            <div className="pl">{planName(p)}, ${fmt(p.amount_usd)} al mes</div>
            <p className={isLate(p) ? 'crit' : 'muted'}>{isLate(p) ? 'El último pago no pasó.' : `Lo paga con Stripe en ${where}.`}{p.plan === 'team' ? ` ${plural(p.members, 'persona', 'personas')} en ${plural(p.seats, 'lugar', 'lugares')}.` : ''}</p>
            {p.period_end && <Track steps={[['Hoy', isLate(p) ? 'Pago pendiente' : 'Activo', isLate(p) ? 'no' : 'si'], [shortDay(p.period_end), p.cancels ? 'Se cancela' : 'Próximo cobro']]} />}
            <div className="acts">{ws?.stripe_customer_id && <a className="btn" href={`https://dashboard.stripe.com/customers/${ws.stripe_customer_id}`} target="_blank" rel="noreferrer">Abrir en Stripe</a>}</div>
          </div>
        );
      })}
      {drop && <Dialog title={`Quitar ${planName(drop)} otorgado`} onClose={() => setDrop(null)}
        actions={<><button type="button" className="btn" onClick={() => setDrop(null)}>Cancelar</button><button type="button" className="btn d" onClick={() => void revoke(drop)}>Quitar plan</button></>}>
        <p className="muted">Vuelve de inmediato a lo que diga su cobro. No se borra ningún diagrama ni se le avisa por correo.</p></Dialog>}
    </Box>
  );
}

// ---------------------------------------------------------------- historial

function Entry({ e, onDiagram }: { e: Item; onDiagram: (id: string) => ReactNode }) {
  const s = (k: string) => (e.data[k] == null ? '' : String(e.data[k])), n = (k: string) => Number(e.data[k] ?? 0);
  let icon = 'view', title: ReactNode = e.what, sub: ReactNode = '', extra: ReactNode = null;
  if (e.kind === 'web' && e.what === 'view') {
    title = <>Vio <code>{s('path')}</code></>;
    sub = [n('ms') ? `${dur(n('ms'))} en la página` : '', n('scroll') ? `bajó al ${n('scroll')}%` : '', s('referrer') ? `desde ${s('referrer')}` : ''].filter(Boolean).join(', ') || 'Página vista';
  } else if (e.kind === 'web') {
    icon = 'link'; title = e.what === 'cta_editor' ? 'Tocó un botón para abrir el editor' : e.what === 'outbound' ? 'Salió por un enlace' : 'Hizo clic'; sub = <>{s('label') && `${s('label')}, `}en <code>{s('path') || '/'}</code></>;
  } else if (e.kind === 'editor' && e.what === 'diagram') {
    icon = 'diagram'; title = e.data.shared ? `Hizo el diagrama ${s('title') || 'sin título'}` : 'Hizo un diagrama privado'; sub = plural(n('nodes'), 'símbolo', 'símbolos'); extra = onDiagram(s('id'));
  } else if (e.kind === 'editor') {
    icon = 'diagram'; title = 'Usó el editor';
    sub = [n('ms') ? `${dur(n('ms'))} con actividad` : 'Lo abrió sin usarlo', s('opened') ? `empezó con: ${(ORIGIN[s('opened')] ?? s('opened')).toLowerCase()}` : '', n('exports') ? plural(n('exports'), 'exportación', 'exportaciones') : ''].filter(Boolean).join(', ');
  } else if (e.kind === 'account') {
    icon = 'user'; title = 'Creó su cuenta'; sub = `Con ${PROVIDER[s('provider')] ?? s('provider')}`;
  } else if (e.kind === 'plan') {
    icon = 'gift'; const name = s('plan') === 'team' ? 'Team' : 'Pro';
    title = e.what === 'granted' ? `Recibió ${name} otorgado` : `Se le quitó ${name}`;
    sub = e.what === 'granted' ? `${s('until') ? `Hasta el ${date(s('until'))}` : 'Sin fecha de fin'}${s('note') ? `. Nota: ${s('note')}` : ''}` : s('workspace');
  } else if (e.kind === 'mail') {
    icon = 'mail'; title = s('subject') || 'Correo'; sub = `Correo ${MAIL_STATE[s('status')] ?? s('status')}`;
  } else if (e.kind === 'error') {
    icon = 'bug'; title = 'Le falló una petición'; sub = <><code>{s('route')}</code> respondió {s('status')}{s('error') && `: ${s('error')}`}</>;
  }
  return <div className="ev"><span className={`ic${e.bad ? ' bad' : ''}`}><Icon name={icon} /></span><span><b>{title}</b><small>{sub}</small>{extra}</span><small className="n">{hour(e.at)}</small></div>;
}

// ---------------------------------------------------------------- lo que convendría hacer

/** Una sugerencia, solo cuando los datos la sostienen. */
function advice(d: Detail): { title: string; text: string; label: string; run: 'mail' | 'grant' | 'payer' } | null {
  const own = d.plans.filter((p) => p.source === 'billing'), gift = d.plans.find((p) => p.source === 'grant' && p.until);
  if (!d.account) return null;
  if (own.some(isLate)) return { title: 'Escríbele por su pago', text: 'Su último cobro no pasó. Un mensaje tuyo antes del siguiente intento suele resolverlo más rápido que el aviso automático.', label: 'Escribirle', run: 'mail' };
  if (gift && daysLeft(gift.until!) <= 14) return { title: `Decide antes del ${shortDay(gift.until!)}`, text: `Su ${planName(gift)} otorgado termina en ${plural(daysLeft(gift.until!), 'día', 'días')}. ${d.stats.app_ms > 600_000 ? 'Lo está usando, así que vale la pena hablar antes de que venza.' : 'Casi no lo ha usado; extenderlo te deja ver si se vuelve constante.'}`, label: 'Extender', run: 'grant' };
  if (!d.plans.length && d.stats.diagrams >= 3 && d.stats.days >= 3) return { title: 'Podría pagar', text: `Vino ${d.stats.days} días y tiene ${d.stats.diagrams} diagramas en Free. Pregúntale qué le falta antes de ofrecerle un plan.`, label: 'Escribirle', run: 'mail' };
  if (!d.account.confirmed) return { title: 'No ha confirmado su correo', text: 'Hasta que lo confirme no puede entrar desde otro equipo. Revisa si la dirección está bien escrita.', label: 'Escribirle', run: 'mail' };
  return null;
}

function Note({ id, note }: { id: string; note: Detail['note'] }) {
  const [text, setText] = useState(note?.body ?? '');
  const [saved, setSaved] = useState(note?.body ?? '');
  const save = async () => { if (await act(() => api('/admin/note', { id, body: text }), text.trim() ? 'Nota guardada.' : 'Nota borrada.')) setSaved(text); };
  return (
    <Box title="Notas del equipo" note="Solo se ven en este panel.">
      <textarea aria-label="Nota" placeholder="Escribe algo que quieras recordar" maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      {text !== saved && <div className="acts"><button type="button" className="btn p" onClick={() => void save()}>Guardar nota</button></div>}
    </Box>
  );
}

// ---------------------------------------------------------------- la ficha

export function Person({ id, me }: { id: string; me: string }) {
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const list = usePaged<Item, Detail>('person', { id, tz: TZ, kind: kind === 'all' ? null : kind }, 25);
  const [grantFor, setGrantFor] = useState<Workspace | null>(null);
  const [dialog, setDialog] = useState<'more' | 'ban' | 'unban' | 'delete' | null>(null);
  const d = list.data, log = useRef<HTMLElement>(null), newest = useRef<Item[]>([]);
  // La última visita sale de lo más reciente sin filtrar; al filtrar o pasar de página se conserva.
  if (d && kind === 'all' && !list.page && (!list.loading || !newest.current.length)) newest.current = d.rows;
  const back = <button type="button" className="lk back" onClick={() => go('people')}>Volver a personas</button>;
  if (!d) return <>{back}<Wait error={list.error} retry={() => void list.reload()} /></>;

  const a = d.account, l = d.last, self = a?.id === me;
  const who: Someone = { user_id: a?.id ?? null, visitor_id: d.visitor_id, name: a?.name ?? null, email: a?.email ?? null };
  const banned = !!a?.banned_until && Date.parse(a.banned_until) > Date.now();
  const stage = d.plans.length ? 4 : a && d.stats.diagrams ? 3 : a ? 2 : d.milestones[1] ? 1 : 0;
  const reload = () => void list.reload();
  const tip = advice(d), personal = d.workspaces.find((w) => w.kind === 'personal' && w.is_owner);
  const total = Object.values(d.counts).reduce((x, y) => x + (y ?? 0), 0);
  const live = !!l && Date.now() - Date.parse(l.at) < 300_000;
  const from = d.first ? source(d.first.source, d.first.referrer) : null;
  const gift = d.plans.find((p) => p.source === 'grant');
  const runTip = () => { if (tip?.run === 'grant') { const w = d.workspaces.find((x) => x.id === gift?.workspace_id); if (w) setGrantFor(w); } else if (a) location.href = `mailto:${a.email}`; };
  const thumb = (dg: string) => { const x = d.diagrams.find((y) => y.id === dg && y.shared); return x ? <span className="th thumb"><span><Preview doc={x.doc} /></span></span> : null; };
  const top = Math.max(1, ...d.pages.map((p) => p.ms));
  let day = '';
  const seen = lastVisit(newest.current), used = new Set(d.lanes.filter((x) => x.kind === 'web' || x.kind === 'editor').map((x) => x.d)).size;
  const filter = (k: Kind) => { setKind(k); log.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  // Las tarjetas van por filas completas: cada una se estira a la altura de su vecina y nunca queda un hueco.
  const plan = a && ((n: number) => <PlanBox key="plan" d={d} span={n} onGrant={setGrantFor} reload={reload} />);
  const days = used >= 3 && ((n: number) => <Box key="days" span={n} className="grow" title="Su actividad" note="Tiempo por día. Toca una barra o un ícono para ver solo eso en el historial." actions={<span className="ley"><i />Editor<i />Sitio</span>}><Days rows={d.lanes} signup={a?.created_at ?? null} onPick={filter} /></Box>);
  const way = seen.length > 0 && ((n: number) => <Way key="way" d={d} seen={seen} span={n} />);
  const place = l && ((n: number) => <section key="place" className={`c span${n} place`}>
    {l.lat != null && l.lon != null && <PlaceMap lat={Number(l.lat)} lon={Number(l.lon)} label={l.city ?? countryName(l.country)} />}
    <div className="pad"><h2>{l.city ? `${l.city}, ` : ''}{countryName(l.country)}</h2><dl>
      <dt>Red</dt><dd>{l.network ?? 'Sin identificar'}{l.network_kind && l.network_kind !== 'isp' && <><br /><small>{KIND[l.network_kind] ?? l.network_kind}</small></>}</dd>
      <dt>Equipo</dt><dd>{DEVICE[l.device ?? ''] ?? 'Sin dato'}{l.os ? `, ${l.os}` : ''}</dd>
      <dt>Navegador</dt><dd>{l.browser ?? 'Sin dato'}</dd><dt>Pantalla</dt><dd>{screenText(l.screen)}</dd>
      <dt>Idioma</dt><dd>{langName(l.lang?.split('-')[0])}</dd>
      {from && !(way && d.stats.days <= 1) && <><dt>Llegó por</dt><dd>{from}</dd></>}
      {a && <><dt>Entra con</dt><dd>{providerList(a.providers)}</dd></>}
      <dt>Última vez</dt><dd>{lastSeen(l.at)}</dd>
    </dl></div></section>);
  type Card = (span: number) => ReactNode;
  const pair = (x: Card | null | false | undefined, y: Card | null | false | undefined, n: number) => (x && y ? <>{x(n)}{y(12 - n)}</> : (x || y || null) && (x || y as Card)(12));
  const rows = plan ? (days ? [pair(plan, days, 4), pair(way, place, 5)] : [pair(plan, place || way, 4), place && way ? way(12) : null]) : [days ? days(12) : null, pair(way, place, 5)];
  // Con una visita corta el historial repetiría lo mismo que ya cuenta "Su visita".
  const told = !a && total <= seen.length && seen.length <= 4;

  return (
    <>
      {back}
      <div className="g">
        <section className="c span12">
          <div className="hero">
            <Avatar seed={personId(who)} size={104} live={live} />
            <div>
              <h1>{nameOf(who)}</h1>
              <p className="muted">{a ? `${a.email}. Cuenta creada el ${date(a.created_at)}.` : d.suspicious ? 'Visita dudosa: entró desde un servidor o VPN, probablemente un rastreador.' : `Sin cuenta, el nombre es inventado.${l?.country ? ` ${l.city ? `${l.city}, ` : ''}${countryName(l.country)}.` : ''}`}</p>
              <div className="ps">
                <PlanTag plans={d.plans} known={!!a} />
                {banned && <Tag tone="crit">Suspendida {a!.suspension?.until ? `hasta el ${date(a!.suspension.until)}` : 'hasta reactivarla'}</Tag>}
                {a && !a.confirmed && <Tag tone="warn">Sin confirmar</Tag>}
                {(a?.mfa_totp || a?.mfa_email) && <Tag tone="ok">Segundo paso activo</Tag>}
                {a?.is_admin && <Tag>Admin</Tag>}
              </div>
              {banned && a!.suspension?.reason && <p className="muted">Motivo: {a!.suspension.reason}</p>}
            </div>
            {a && <div className="btns"><a className="btn p" href={`mailto:${a.email}`}>Escribirle</a>{!self && <button type="button" className="btn" onClick={() => setDialog('more')}>Más acciones</button>}</div>}
          </div>
          <div className="stage">{STAGES.map(([name], i) => <span key={name} className={i <= stage && !d.suspicious ? 'on' : ''}>{name}<small>{d.milestones[i] ? date(d.milestones[i]) : i === 4 && stage === 4 ? 'Activo' : 'Todavía no'}</small></span>)}</div>
        </section>
        {(a || d.stats.app_ms > 0) && <section className="c span12"><div className="kp">
          {([[fmt(d.stats.days), d.stats.days === 1 ? 'día con visitas' : 'días con visitas'], [d.stats.app_ms ? dur(d.stats.app_ms) : '0 min', 'en el editor'], [fmt(d.stats.diagrams), d.stats.diagrams === 1 ? 'diagrama' : 'diagramas'],
            [fmt(d.stats.pages), d.stats.pages === 1 ? 'página vista' : 'páginas vistas'], [fmt(d.stats.errors), d.stats.errors === 1 ? 'error' : 'errores'], [`$${fmt(d.stats.paid_month)}`, 'al mes']] as const)
            .map(([v, t]) => <div key={t}><b>{v}</b><span>{t}</span></div>)}
        </div></section>}

        {tip && <section className="tip2 span12"><div><small>Qué haría</small><h2>{tip.title}</h2><p>{tip.text}</p></div><button type="button" className="btn p" onClick={runTip}>{tip.label}</button></section>}
        {rows.map((r, i) => <Fragment key={i}>{r}</Fragment>)}
          {d.diagrams.length > 0 && <Box title="Lo que ha dibujado" note={`${plural(d.stats.diagrams, 'diagrama', 'diagramas')}. Solo se ven los que compartió con un link; de los demás se sabe la fecha y el tamaño.`}>
            <div className="ths">{d.diagrams.map((x) => <div className="th" key={x.id}><div>{x.shared ? <Preview doc={x.doc} /> : <span className="priv">Privado</span>}</div><p>{x.shared ? x.title || 'Sin título' : 'Diagrama privado'}<small>{shortDay(x.created_at)}, {plural(x.nodes, 'símbolo', 'símbolos')}</small></p></div>)}</div>
          </Box>}
          {a && !d.diagrams.length && <Box title="Lo que ha dibujado"><Empty row art="canvas" title="Todavía no dibuja"><p>{d.stats.app_ms ? `Ha pasado ${dur(d.stats.app_ms)} en el editor sin guardar un diagrama en su cuenta.` : 'Tiene cuenta, pero no ha empezado su primer diagrama.'}</p></Empty></Box>}
        {(d.workspaces.length > 0 || d.pages.length > 1 || d.devices.length > 1 || d.related.length > 0 || d.keys.length > 0 || a) && <div className="span12 cards">
          {d.workspaces.length > 0 && <Box title="Espacios"><dl className="spaces">{d.workspaces.map((w) => <div key={w.id}><dt><b>{w.kind === 'personal' ? 'Personal' : w.name}</b><small>{w.kind === 'team' ? `${w.is_owner ? 'Le pertenece' : 'Es integrante'}, ${plural(w.members, 'persona', 'personas')}, ` : ''}{plural(w.diagrams, 'diagrama', 'diagramas')}</small></dt>
            <dd><Tag tone={w.plan === 'free' ? 'mut' : ''}>{w.plan === 'free' ? 'Free' : w.plan === 'pro' ? 'Pro' : 'Team'}</Tag></dd></div>)}</dl></Box>}
          {d.pages.length > 1 && <Box title="Lo que más leyó"><ul className="cl">{d.pages.map((p) => <li key={p.path}><code title={p.path}>{p.path}</code><span className="n">{p.ms ? dur(p.ms) : plural(p.n, 'vista', 'vistas')}</span><div className="bar" style={{ width: `${(p.ms / top) * 100}%` }} /></li>)}</ul></Box>}
          {d.devices.length > 1 && <Box title="Desde dónde entra"><ul className="rows">{d.devices.slice(0, 5).map((x, i) => <li key={i}><Ico name={x.device ?? 'desktop'} /><span><b>{x.browser ?? 'Otro navegador'}{x.os ? ` en ${x.os}` : ''}</b><small>{plural(x.n, 'página', 'páginas')}</small></span><small>{lastSeen(x.last_at)}</small></li>)}</ul></Box>}
          {d.related.length > 0 && <Box title="Podrían conocerse" note="Usaron la misma red el mismo día. Puede ser la misma persona en otro navegador, o alguien de su casa u oficina.">
            <ul className="now">{d.related.slice(0, 5).map((x) => { const p: Someone = { ...x, visitor_id: x.id }; return <li key={x.id}><button type="button" onClick={() => openPerson(personId(p))}><PersonTag p={p} /><small>{lastSeen(x.last_at)}</small></button></li>; })}</ul></Box>}
          {d.keys.length > 0 && <Box title="Llaves de API"><ul className="rows">{d.keys.map((k) => <li key={k.id} className={k.revoked_at ? 'off' : ''}><Ico name="key" /><span><b>{k.name}</b><small><code>{k.prefix}…</code> {k.last_used_at ? `usada ${lastSeen(k.last_used_at).toLowerCase()}` : 'sin usar'}</small></span>
            {k.revoked_at ? <small>Revocada</small> : <button type="button" className="lk" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</li>)}</ul></Box>}
          {a && <Note key={a.id} id={a.id} note={d.note} />}
        </div>}
        {!told && <section className="c span12" ref={log}>
            <header><h2>Todo lo que pasó</h2><Tabs label="Tipo" value={kind} onChange={setKind} options={[['all', `Todo ${total}`], ...KINDS.filter(([k]) => d.counts[k]).map(([k, n]): [Kind, string] => [k, `${n} ${d.counts[k]}`])]} /></header>
            <div className={`tl${list.loading ? ' busy' : ''}`}>
              {d.rows.map((e, i) => {
                const x = dayKey(e.at), head = x !== day; day = x;
                return <div key={`${e.at}-${i}`}>{head && <div className="day">{relDay(x)}{x < lastDays(2)[0]! ? `, ${shortDay(x)}` : ''}</div>}<Entry e={e} onDiagram={thumb} /></div>;
              })}
              {!d.rows.length && <Empty row art="visits" title={kind === 'all' ? 'Todavía no hay historia' : `Nada en ${KINDS.find(([k]) => k === kind)?.[1].toLowerCase()}`}><p>{kind === 'all' ? 'Se irá llenando cuando visite el sitio, use el editor o reciba un correo.' : 'El resto de lo que ha hecho está en Todo.'}</p></Empty>}
            </div>
            {d.total > list.size && <div className="pag"><small>{fmt(list.page * list.size + 1)} a {fmt(Math.min(d.total, (list.page + 1) * list.size))} de {fmt(d.total)}</small>
              <button type="button" className="btn" disabled={!list.page} onClick={() => list.setPage(list.page - 1)}>Más reciente</button>
              <button type="button" className="btn" disabled={(list.page + 1) * list.size >= d.total} onClick={() => list.setPage(list.page + 1)}>Más antiguo</button></div>}
          </section>}
      </div>

      {grantFor && <GrantDialog ws={grantFor} onClose={() => setGrantFor(null)} onDone={() => { setGrantFor(null); reload(); }} />}
      {a && dialog === 'more' && <Dialog title="Más acciones" onClose={() => setDialog(null)} actions={<button type="button" className="btn" onClick={() => setDialog(null)}>Cerrar</button>}>
        <ul className="more">
          {personal && <li><span><b>Otorgar un plan</b><small>Pro a su espacio Personal, o Team con un equipo nuevo.</small></span><button type="button" className="btn" onClick={() => { setDialog(null); setGrantFor(personal); }}>Otorgar</button></li>}
          {d.workspaces.filter((w) => w.kind === 'team' && w.is_owner).map((w) => <li key={w.id}><span><b>Otorgar Team a {w.name}</b><small>Para un equipo que ya existe.</small></span><button type="button" className="btn" onClick={() => { setDialog(null); setGrantFor(w); }}>Otorgar</button></li>)}
          <li><span><b>Cerrar sus sesiones</b><small>Tendrá que volver a entrar en todos sus equipos.</small></span><button type="button" className="btn" onClick={() => void act(() => api('/admin/user/signout', { id: a.id }), 'Se cerraron sus sesiones.').then((ok) => ok && setDialog(null))}>Cerrar</button></li>
          <li><span><b>{banned ? 'Reactivar la cuenta' : 'Suspender la cuenta'}</b><small>{banned ? 'Vuelve a entrar con todo lo que tenía.' : 'No podrá entrar. No se borra nada.'}</small></span><button type="button" className="btn" onClick={() => setDialog(banned ? 'unban' : 'ban')}>{banned ? 'Reactivar' : 'Suspender'}</button></li>
          <li><span><b>Borrar la cuenta</b><small>Se borran sus diagramas y equipos. No se puede deshacer.</small></span><button type="button" className="btn d" onClick={() => setDialog('delete')}>Borrar</button></li>
        </ul></Dialog>}
      {a && (dialog === 'ban' || dialog === 'unban') && <SuspendDialog user={a} mode={dialog} onClose={() => setDialog(null)} onDone={() => { setDialog(null); reload(); }} />}
      {a && dialog === 'delete' && <DeleteDialog email={a.email} id={a.id} onClose={() => setDialog(null)} onDone={() => { setDialog(null); go('people'); }} />}
    </>
  );
}
