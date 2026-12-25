// La ficha de una persona, con o sin cuenta: hasta dónde ha llegado, su plan (venga de donde venga), 35 días de
// actividad, todo lo que pasó y las acciones sobre su cuenta.
import { useState, type ReactNode } from 'react';
import { api, countryName, date, dur, fmt, langName } from '../api';
import { DeleteDialog, GrantDialog, isLiveGrant, SuspendDialog, type Workspace } from '../accounts';
import { Empty } from '../art';
import { Preview } from '../diagram';
import { Icon } from '../icons';
import { Avatar } from '../people';
import { Box, dayKey, Dialog, hour, Ico, lastDays, lastSeen, nameOf, Person as PersonTag, personId, PlanTag, plural, relDay, shortDay, Tabs, Tag, TZ, Wait, type Someone } from '../kit';
import { go, openPerson } from '../nav';
import { daysLeft, isLate, payerName, planName, type Plan } from '../plans';
import { act, usePaged, useWidth } from '../ui';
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

// ---------------------------------------------------------------- 35 días por carril

const LANES: [Kind, string][] = [['web', 'Sitio'], ['editor', 'Editor'], ['plan', 'Plan'], ['mail', 'Correos'], ['error', 'Errores']];
function Lanes({ rows, signup, onPick }: { rows: Lane[]; signup: string | null; onPick: (k: Kind) => void }) {
  const [ref, W] = useWidth<HTMLDivElement>(720);
  const w = Math.max(560, W), N = 35, days = lastDays(N), H = LANES.length * 36 + 44;
  const x = (i: number) => 92 + (i * (w - 122)) / (N - 1);
  const born = signup ? days.indexOf(dayKey(signup)) : -1;
  return (
    <div ref={ref} className="sc">
      <svg className="lane" width={w} height={H} role="img" aria-label="Actividad de los últimos 35 días">
        {days.map((d, i) => (N - 1 - i) % 7 === 0 && <g key={d}><path d={`M${x(i)} 8V${H - 26}`} stroke="var(--f1)" /><text x={x(i)} y={H - 6} textAnchor="middle">{i === N - 1 ? 'Hoy' : shortDay(d)}</text></g>)}
        {LANES.map(([k, l], row) => {
          const y = 26 + row * 36;
          return (
            <g key={k}>
              <text x={2} y={y + 4}>{l}</text><path d={`M92 ${y}H${w - 30}`} stroke="var(--f2)" />
              {rows.filter((r) => r.kind === k && days.includes(r.d)).map((r) => {
                const cx = x(days.indexOf(r.d)), time = k === 'web' || k === 'editor';
                const say = `${shortDay(r.d)}: ${plural(r.n, k === 'web' ? 'cosa en el sitio' : k === 'editor' ? 'cosa en el editor' : l.toLowerCase().replace(/e?s$/, ''), k === 'web' ? 'cosas en el sitio' : k === 'editor' ? 'cosas en el editor' : l.toLowerCase())}${r.ms ? `, ${dur(r.ms)}` : ''}`;
                return (
                  <g key={r.d} className="mk1" onClick={() => onPick(k)}>
                    {time ? <circle cx={cx} cy={y} r={Math.min(15, 4 + Math.sqrt(r.ms / 60000) * 1.8)} fill={k === 'editor' ? 'var(--ink)' : 'var(--f3)'} />
                      : <rect x={cx - 7} y={y - 7} width={14} height={14} rx={3} strokeWidth={1.7} fill={r.bad ? 'var(--crit)' : k === 'mail' ? 'var(--sheet)' : 'var(--ink)'} stroke={r.bad ? 'var(--crit)' : 'var(--ink)'} />}
                    <title>{say}</title>
                  </g>
                );
              })}
            </g>
          );
        })}
        {born >= 0 && <><path d={`M${x(born)} 6V${H - 26}`} stroke="var(--ink)" strokeWidth={1.3} /><text className="nm" x={x(born) + (born > N - 8 ? -7 : 7)} y={12} textAnchor={born > N - 8 ? 'end' : 'start'}>Creó su cuenta</text></>}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- plan

const Track = ({ steps }: { steps: [string, string, ('si' | 'no')?][] }) => (
  <div className="rt" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>{steps.map(([a, b, c]) => <span key={a + b} className={c}><b>{a}</b>{b}</span>)}</div>
);

function PlanBox({ d, onGrant, reload }: { d: Detail; onGrant: (w: Workspace) => void; reload: () => void }) {
  const personal = d.workspaces.find((w) => w.kind === 'personal' && w.is_owner);
  const [drop, setDrop] = useState<Plan | null>(null);
  if (!d.account) return <Box title="Plan"><div className="pl">Sin cuenta</div><p className="muted">Todavía no se registra. Cuando lo haga, este historial pasa a su cuenta.</p></Box>;
  const wsOf = (p: Plan) => d.workspaces.find((w) => w.id === p.workspace_id);
  const revoke = async (p: Plan) => {
    const live = wsOf(p)?.grants.filter(isLiveGrant) ?? [];
    if (await act(async () => { for (const g of live) await api('/admin/grant/revoke', { id: g.id }); }, 'Plan quitado.')) { setDrop(null); reload(); }
  };
  return (
    <Box title="Plan" className="plan">
      {!d.plans.length && <>
        <div className="pl">Free</div><p className="muted">Sin plan de pago, otorgado ni de equipo.</p>
        {personal && <div className="acts"><button type="button" className="btn p" onClick={() => onGrant(personal)}>Otorgar un plan</button></div>}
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
            <div className="acts">{ws && p.until && <button type="button" className="btn p" onClick={() => onGrant(ws)}>Extender</button>}<button type="button" className="btn" onClick={() => setDrop(p)}>Quitar plan</button></div>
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
  return <div className="ev"><span className={`ic${e.bad ? ' bad' : e.kind === 'plan' && e.what === 'granted' ? ' good' : ''}`}><Icon name={icon} /></span><span><b>{title}</b><small>{sub}</small>{extra}</span><small className="n">{hour(e.at)}</small></div>;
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
  const d = list.data;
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
        <section className="c span12"><div className="kp">
          {([[fmt(d.stats.days), d.stats.days === 1 ? 'día con visitas' : 'días con visitas'], [d.stats.app_ms ? dur(d.stats.app_ms) : '0 min', 'en el editor'], [fmt(d.stats.diagrams), d.stats.diagrams === 1 ? 'diagrama' : 'diagramas'],
            [fmt(d.stats.pages), d.stats.pages === 1 ? 'página vista' : 'páginas vistas'], [fmt(d.stats.errors), d.stats.errors === 1 ? 'error' : 'errores'], [`$${fmt(d.stats.paid_month)}`, 'al mes']] as const)
            .map(([v, t]) => <div key={t}><b>{v}</b><span>{t}</span></div>)}
        </div></section>

        {tip && <section className="tip2 span12"><div><small>Qué haría</small><h2>{tip.title}</h2><p>{tip.text}</p></div><button type="button" className="btn p" onClick={runTip}>{tip.label}</button></section>}
        <Box span={12} title="Sus últimos 35 días" note="El tamaño es el tiempo. Toca una marca para filtrar el historial."><Lanes rows={d.lanes} signup={a?.created_at ?? null} onPick={setKind} /></Box>

        <div className="stack span8">
          {d.diagrams.length > 0 && <Box title="Lo que ha dibujado" note={`${plural(d.stats.diagrams, 'diagrama', 'diagramas')}. Solo se ven los que compartió con un link; de los demás se sabe la fecha y el tamaño.`}>
            <div className="ths">{d.diagrams.map((x) => <div className="th" key={x.id}><div>{x.shared ? <Preview doc={x.doc} /> : <span className="priv">Privado</span>}</div><p>{x.shared ? x.title || 'Sin título' : 'Diagrama privado'}<small>{shortDay(x.created_at)}, {plural(x.nodes, 'símbolo', 'símbolos')}</small></p></div>)}</div>
          </Box>}
          {a && !d.diagrams.length && <Box title="Lo que ha dibujado"><Empty row art="canvas" title="Todavía no dibuja"><p>{d.stats.app_ms ? `Ha pasado ${dur(d.stats.app_ms)} en el editor sin guardar un diagrama en su cuenta.` : 'Tiene cuenta, pero no ha empezado su primer diagrama.'}</p></Empty></Box>}
          <section className="c">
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
          </section>
        </div>

        <div className="stack side span4">
          <PlanBox d={d} onGrant={setGrantFor} reload={reload} />
          {l && <section className="c">
            {l.lat != null && l.lon != null && <PlaceMap lat={Number(l.lat)} lon={Number(l.lon)} label={l.city ?? countryName(l.country)} />}
            <div className="pad"><dl>
              <dt>Lugar</dt><dd>{l.city ? `${l.city}, ` : ''}{countryName(l.country)}</dd>
              <dt>Red</dt><dd>{l.network ?? 'Sin identificar'}{l.network_kind && l.network_kind !== 'isp' && <><br /><small>{KIND[l.network_kind] ?? l.network_kind}</small></>}</dd>
              <dt>Equipo</dt><dd>{DEVICE[l.device ?? ''] ?? 'Sin dato'}{l.os ? `, ${l.os}` : ''}</dd>
              <dt>Navegador</dt><dd>{l.browser ?? 'Sin dato'}</dd><dt>Pantalla</dt><dd>{screenText(l.screen)}</dd>
              <dt>Idioma</dt><dd>{langName(l.lang?.split('-')[0])}</dd>
              {from && <><dt>Llegó por</dt><dd>{from}</dd></>}
              {a && <><dt>Entra con</dt><dd>{providerList(a.providers)}</dd></>}
              <dt>Última vez</dt><dd>{lastSeen(l.at)}</dd>
            </dl></div>
          </section>}
          {d.workspaces.length > 0 && <Box title="Espacios"><dl className="spaces">{d.workspaces.map((w) => <div key={w.id}><dt><b>{w.kind === 'personal' ? 'Personal' : w.name}</b><small>{w.kind === 'team' ? `${w.is_owner ? 'Le pertenece' : 'Es integrante'}, ${plural(w.members, 'persona', 'personas')}, ` : ''}{plural(w.diagrams, 'diagrama', 'diagramas')}</small></dt>
            <dd><Tag tone={w.plan === 'free' ? 'mut' : ''}>{w.plan === 'free' ? 'Free' : w.plan === 'pro' ? 'Pro' : 'Team'}</Tag></dd></div>)}</dl></Box>}
          {d.pages.length > 0 && <Box title="Lo que más leyó"><ul className="cl">{d.pages.map((p) => <li key={p.path}><code title={p.path}>{p.path}</code><span className="n">{p.ms ? dur(p.ms) : plural(p.n, 'vista', 'vistas')}</span><div className="bar" style={{ width: `${(p.ms / top) * 100}%` }} /></li>)}</ul></Box>}
          {d.devices.length > 1 && <Box title="Desde dónde entra"><ul className="rows">{d.devices.slice(0, 5).map((x, i) => <li key={i}><Ico name={x.device ?? 'desktop'} /><span><b>{x.browser ?? 'Otro navegador'}{x.os ? ` en ${x.os}` : ''}</b><small>{plural(x.n, 'página', 'páginas')}</small></span><small>{lastSeen(x.last_at)}</small></li>)}</ul></Box>}
          {d.related.length > 0 && <Box title="Podrían conocerse" note="Usaron la misma red el mismo día. Puede ser la misma persona en otro navegador, o alguien de su casa u oficina.">
            <ul className="now">{d.related.slice(0, 5).map((x) => { const p: Someone = { ...x, visitor_id: x.id }; return <li key={x.id}><button type="button" onClick={() => openPerson(personId(p))}><PersonTag p={p} /><small>{lastSeen(x.last_at)}</small></button></li>; })}</ul></Box>}
          {d.keys.length > 0 && <Box title="Llaves de API"><ul className="rows">{d.keys.map((k) => <li key={k.id} className={k.revoked_at ? 'off' : ''}><Ico name="key" /><span><b>{k.name}</b><small><code>{k.prefix}…</code> {k.last_used_at ? `usada ${lastSeen(k.last_used_at).toLowerCase()}` : 'sin usar'}</small></span>
            {k.revoked_at ? <small>Revocada</small> : <button type="button" className="lk" onClick={() => void act(() => api('/admin/keys/revoke', { id: k.id }), 'Llave revocada.').then(reload)}>Revocar</button>}</li>)}</ul></Box>}
          {a && <Note key={a.id} id={a.id} note={d.note} />}
        </div>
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
