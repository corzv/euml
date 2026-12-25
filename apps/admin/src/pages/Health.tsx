// Salud: el sistema como maqueta, qué pasó en las últimas 36 horas, avisos, errores con su código y límites.
import { useState } from 'react';
import { ago, api, date, fmt } from '../api';
import { Empty, Scene } from '../art';
import { sum } from '../crowd';
import { Icon } from '../icons';
import art from '../iso/health.svg?raw';
import { Box, Faces, Header, hour, nameOf, Pages, Person, personId, plural, shortDay, Tag, TZ, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import { Avatar } from '../people';
import { act, useLoad, usePaged, useWidth } from '../ui';

type Part<T> = { state: 'ok'; data: T } | { state: 'off' } | { state: 'error'; error: string; message: string };
interface Issue { id: string; short: string; title: string; culprit: string; count: number; people: number; first_at: string; last_at: string; status: string; url: string; project: string; file: string | null }
interface ApiError { route: string; error: string; status: number; n: number; at: string; first_at: string; people: number }
interface Route { route: string; n: number; errors: number; p50: number; p95: number; at: string; hist: number[] }
type Slot = [number, number, number | null, number | null, number];
interface Data {
  line: Slot[]; inside: (Someone & { who: string; a: number; b: number })[]; days: { d: string; n: number; e: number }[]; routes: Route[]; errors: ApiError[]; releases: { sha: string; message: string | null; at: string }[];
  db_bytes: number; mails: { month: number; bad: number; at: string | null }; networks: number; mcp_people: number; db_ms: number;
  site: { ok: boolean; ms: number | null }; editor: { ok: boolean; ms: number | null }; stripe_last: { type: string; received_at: string } | null; stripe_on: boolean; resend_on: boolean; sentry: Part<Issue[]>;
}
const time = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
const DAY = 86400_000;

// ---------------------------------------------------------------- la maqueta

type Tone = 'ok' | 'warn' | 'bad' | 'off';
interface Node { name: string; short: string; tone: Tone; text: string; big: [string, string]; needs: string[]; fall: string }
function nodes(d: Data): Record<string, Node> {
  const day = d.line.filter((l) => l[0] * 1000 > Date.now() - DAY), calls = sum(day.map((l) => l[1])), errs = sum(day.map((l) => l[4])), slow = Math.max(0, ...day.map((l) => l[3] ?? 0)), mcp = d.routes.find((r) => r.route === '/api/mcp');
  const mid = calls ? Math.round(sum(day.map((l) => (l[2] ?? 0) * l[1])) / calls) : null, open = d.sentry.state === 'ok' ? d.sentry.data.filter((i) => i.status === 'unresolved') : [], fresh = open.filter((i) => Date.now() - Date.parse(i.first_at) < DAY);
  const probe = (p: Data['site'], what: string): Pick<Node, 'short' | 'tone' | 'big'> => ({ short: p.ok ? 'Responde' : 'No responde', tone: p.ok ? 'ok' : 'bad', big: [p.ms === null ? 'Nada' : time(p.ms), what] });
  const ed = probe(d.editor, 'en contestar'), edNew = fresh.filter((i) => /editor/.test(i.project));
  return {
    sitio: { name: 'Sitio', ...probe(d.site, 'en contestar'), text: d.site.ok ? 'euml.dev contestó hace un momento.' : 'euml.dev no contestó en 6 segundos.', needs: [], fall: 'Nadie nuevo llega. Quien ya usa el editor no lo nota.' },
    editor: { name: 'Editor', ...ed, ...(d.editor.ok && edNew.length ? { short: 'Error nuevo', tone: 'warn' as Tone } : {}), text: edNew.length ? `Contesta, pero hoy apareció: ${edNew[0]!.title}.` : 'app.euml.dev contestó hace un momento.', needs: [], fall: 'Nadie puede dibujar en el navegador. Claude sigue funcionando.' },
    api: { name: 'API', short: errs ? plural(errs, 'error', 'errores') : slow > 5000 ? 'Lenta hoy' : 'Responde', tone: errs ? 'bad' : slow > 5000 ? 'warn' : 'ok', text: calls ? `${plural(calls, 'petición', 'peticiones')} en 24 horas y ${errs ? plural(errs, 'error', 'errores') : 'ningún error'}.` : 'Nadie la ha usado en 24 horas.', big: [mid === null ? 'Sin uso' : time(mid), 'lo típico hoy'], needs: ['mcp', 'claude', 'stripe', 'resend'], fall: 'No se guarda nada en la nube, no se cobra, no salen correos y Claude deja de responder.' },
    mcp: { name: 'MCP', short: mcp?.errors ? plural(mcp.errors, 'error', 'errores') : 'Responde', tone: mcp?.errors ? 'warn' : 'ok', text: mcp ? `${plural(mcp.n, 'llamada', 'llamadas')} en 30 días, ${mcp.errors ? `${mcp.errors} con error` : 'ninguna con error'}.` : 'Nadie lo ha llamado en 30 días.', big: [mcp ? time(mcp.p50) : 'Sin uso', 'por llamada'], needs: ['claude'], fall: 'Claude no puede leer ni crear diagramas. El editor sigue igual.' },
    db: { name: 'Supabase', short: d.db_ms > 3000 ? 'Lenta' : 'Responde', tone: d.db_ms > 3000 ? 'warn' : 'ok', text: `${(d.db_bytes / 1048576).toFixed(1)} MB usados. El tiempo es el de armar esta página, la lectura más pesada del panel.`, big: [time(d.db_ms), 'en leer todo esto'], needs: ['api', 'mcp', 'claude'], fall: 'Se detiene todo lo que necesita una cuenta.' },
    stripe: { name: 'Stripe', short: !d.stripe_on ? 'Sin conectar' : d.stripe_last ? 'Responde' : 'Sin avisos', tone: !d.stripe_on ? 'off' : d.stripe_last ? 'ok' : 'warn', text: d.stripe_last ? `Último aviso: ${ago(d.stripe_last.received_at).toLowerCase()}, ${d.stripe_last.type}.` : 'Ningún aviso de Stripe ha llegado a la API. Si alguien paga, su plan podría no activarse solo.', big: [d.stripe_last ? ago(d.stripe_last.received_at).replace('Hace ', '') : 'Ninguno', 'último aviso'], needs: [], fall: 'No se puede pagar ni cambiar de plan. Los planes activos siguen.' },
    resend: { name: 'Resend', short: !d.resend_on ? 'Sin conectar' : d.mails.bad ? plural(d.mails.bad, 'problema', 'problemas') : 'Responde', tone: !d.resend_on ? 'off' : d.mails.bad ? 'warn' : 'ok', text: d.mails.month ? `${plural(d.mails.month, 'correo', 'correos')} este mes, ${d.mails.bad ? `${d.mails.bad} con problemas` : 'todos sin problemas'}.` : 'Ningún correo este mes.', big: [`${d.mails.month - d.mails.bad} de ${d.mails.month}`, 'sin problemas'], needs: [], fall: 'No llegan códigos, invitaciones ni avisos de cobro.' },
    sentry: { name: 'Sentry', short: d.sentry.state === 'ok' ? (open.length ? `${open.length} sin resolver` : 'Sin errores') : d.sentry.state === 'off' ? 'Sin conectar' : 'No responde', tone: d.sentry.state === 'ok' ? 'ok' : d.sentry.state === 'off' ? 'off' : 'warn', text: d.sentry.state === 'ok' ? 'Le llegan los errores del editor, la API, el panel y el sitio.' : d.sentry.state === 'off' ? 'Recibe errores, pero el panel no puede leerlos hasta tener su token.' : d.sentry.message, big: [d.sentry.state === 'ok' ? fmt(sum(d.sentry.data.map((i) => i.count))) : 'Sin dato', 'errores en 30 días'], needs: [], fall: 'Todo funciona, pero los errores dejan de verse aquí.' },
    claude: { name: 'Claude', short: d.mcp_people ? 'En uso' : 'Sin uso', tone: d.mcp_people ? 'ok' : 'off', text: d.mcp_people ? `${plural(d.mcp_people, 'cuenta dibuja', 'cuentas dibujan')} desde Claude por MCP.` : 'Nadie lo ha conectado en 30 días.', big: [fmt(d.mcp_people), d.mcp_people === 1 ? 'cuenta' : 'cuentas'], needs: [], fall: 'Solo afecta a quien dibuja por MCP.' },
  };
}

function System({ d }: { d: Data }) {
  const N = nodes(d), order: Tone[] = ['bad', 'warn'], start = Object.keys(N).find((k) => N[k]!.tone === order[0]) ?? Object.keys(N).find((k) => N[k]!.tone === order[1]) ?? 'api';
  const [pick, setPick] = useState(start), [sim, setSim] = useState(false);
  const n = N[pick]!, down = sim ? [pick, ...n.needs] : [], bars = d.days, top = Math.max(1, ...bars.map((x) => x.n));
  const tags = Object.fromEntries(Object.entries(N).map(([k, x]) => [k, <button type="button" className={`nt ${down.includes(k) ? 'bad' : x.tone}${k === pick ? ' on' : ''}`} onClick={() => setPick(k)}><i />{x.name}<small>{down.includes(k) ? (k === pick ? 'Caído' : 'Se detiene') : x.short}</small></button>]));
  return (
    <section className="c span12"><div className="pla">{sim && <style>{`${down.map((k) => `.pla .pz[data-node=${k}]`).join(',')}{opacity:.22}`}</style>}
      <div><header className="in"><h2>El sistema ahora</h2><small>Toca una pieza para ver cómo está.</small></header><Scene name="system" tags={tags} /></div>
      <aside><div className="plh"><h2>{n.name}</h2><Tag tone={n.tone === 'bad' ? 'crit' : n.tone === 'off' ? 'mut' : n.tone}>{n.short}</Tag></div><p>{n.text}</p><div className="plb"><b>{n.big[0]}</b><small>{n.big[1]}</small></div>
        {pick === 'api' && <><small>Peticiones por día, 30 días</small><div className="hrs">{bars.map((x) => <i key={x.d} className={x.e ? 'bad' : ''} style={{ height: `${(x.n / top) * 100}%` }} title={`${shortDay(x.d)}: ${plural(x.n, 'petición', 'peticiones')}${x.e ? `, ${plural(x.e, 'error', 'errores')}` : ''}`} />)}</div><div className="ax"><span>{shortDay(bars[0]!.d)}</span><span>Hoy</span></div></>}
        <h3>Si se cae</h3><p>{n.fall}</p><button type="button" className={`btn${sim ? ' p' : ''}`} onClick={() => setSim(!sim)}>{sim ? 'Volver a la normalidad' : 'Simularlo en el dibujo'}</button></aside></div></section>
  );
}

// ---------------------------------------------------------------- 36 horas

function Timeline({ d }: { d: Data }) {
  const [ref, w] = useWidth<HTMLDivElement>(900), [at, setAt] = useState<number | null>(null);
  const L = d.line, N = L.length, H = 390, B = H - 122, W = Math.max(560, w), t0 = L[0]![0], t1 = L[N - 1]![0] + 900, X = (t: number) => 62 + ((t - t0) / (t1 - t0)) * (W - 86), Y = (v: number) => B - ((Math.log10(Math.max(10, Math.min(30_000, v))) - 1) / 3.5) * (B - 26);
  const used = L.filter((l) => l[2] !== null), runs: Slot[][] = [];
  // Los ratos sin peticiones quedan en blanco: unirlos inventaría una medición.
  for (const l of used) { const r = runs[runs.length - 1]; if (r && l[0] - r[r.length - 1]![0] <= 1800) r.push(l); else runs.push([l]); }
  const mid = (l: Slot) => X(l[0] + 450), pts = (r: Slot[], k: 2 | 3) => r.map((l) => `${mid(l).toFixed(1)} ${Y(l[k] ?? 0).toFixed(1)}`);
  const inside = d.inside.filter((p) => p.b > t0), rel = d.releases.filter((r) => Date.parse(r.at) / 1000 > t0), errs = L.filter((l) => l[4]), hours: number[] = [], every = W < 700 ? 9 : 6;
  for (let t = new Date(t0 * 1000).setMinutes(0, 0, 0) / 1000 + 3600; t < t1; t += 3600) if (new Date(t * 1000).getHours() % every === 0) hours.push(t);
  const label = (t: number) => { const x = new Date(t * 1000), h = x.getHours(); return h ? `${h}:00` : x.toLocaleDateString('es-MX', { weekday: 'long' }); }, sel = at === null ? null : L[at]!, lanes: [string, number, boolean][] = [['Publicó', B + 30, rel.length > 0], ['Errores', B + 58, errs.length > 0], ['En el editor', B + 88, inside.length > 0]];
  return (
    <div className="ch flat" ref={ref}><svg className="dots" width={W} height={H} role="img" aria-label="Lo que tardó la API en 36 horas, con publicaciones, errores y quién estaba en el editor" onPointerLeave={() => setAt(null)} onPointerMove={(e) => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left; setAt(Math.max(0, Math.min(N - 1, Math.floor(((x - 62) / (W - 86)) * N)))); }}>
      {[[10, '10 ms'], [100, '0.1 s'], [1000, '1 s'], [10_000, '10 s']].map(([v, t]) => <g key={t}><path d={`M62 ${Y(Number(v))}H${W - 24}`} stroke="var(--f1)" /><text x="54" y={Y(Number(v)) + 4} textAnchor="end">{t}</text></g>)}
      {hours.map((t) => <g key={t}><path d={`M${X(t)} 20V${B + 98}`} stroke="var(--f1)" /><text x={X(t)} y={H - 4} textAnchor="middle">{label(t)}</text></g>)}
      {runs.map((r) => <g key={r[0]![0]}>{r.length > 1 ? <><path d={`M${pts(r, 3).join('L')}L${pts(r, 2).reverse().join('L')}Z`} fill="var(--f2)" opacity=".8" /><path d={`M${pts(r, 2).join('L')}`} fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" /></> : <><path d={`M${mid(r[0]!)} ${Y(r[0]![2]!)}V${Y(r[0]![3]!)}`} stroke="var(--f3)" strokeWidth="5" strokeLinecap="round" /><circle cx={mid(r[0]!)} cy={Y(r[0]![2]!)} r="3.5" fill="var(--ink)" /></>}</g>)}
      {!used.length && <text x={W / 2} y={B / 2 + 10} textAnchor="middle" className="nm">Nadie usó la API en 36 horas</text>}
      {lanes.map(([t, y, any]) => <g key={t}><path d={`M92 ${y}H${W - 24}`} stroke="var(--f2)" strokeDasharray={any ? undefined : '3 5'} /><text x="0" y={y + 4}>{t}</text>{!any && <text x={96} y={y - 6} className="nada2">{t === 'Errores' ? 'Ninguno' : t === 'Publicó' ? 'Sin publicaciones anotadas' : 'Nadie'}</text>}</g>)}
      {rel.map((r) => <path key={r.sha} d={`M${X(Date.parse(r.at) / 1000)} ${B + 23}l7 7l-7 7l-7 -7z`} fill="var(--sheet)" stroke="var(--ink)" strokeWidth="1.7"><title>{r.message ?? r.sha}</title></path>)}
      {errs.map((l) => <circle key={l[0]} cx={mid(l)} cy={B + 58} r={Math.min(10, 4 + l[4] * 1.4)} fill="var(--crit)" stroke="var(--sheet)" strokeWidth="1.5"><title>{plural(l[4], 'error', 'errores')}</title></circle>)}
      {inside.map((p) => { const x = Math.max(92, X(p.a)); return <g key={`${p.who}${p.a}`} className="tap" onClick={() => openPerson(personId(p))}><path d={`M${x} ${B + 88}H${Math.max(x + 6, X(Math.min(p.b, t1)))}`} stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" /><foreignObject x={x - 11} y={B + 77} width="22" height="22"><Avatar seed={personId(p)} size={22} title={nameOf(p)} /></foreignObject></g>; })}
      {sel && <path d={`M${mid(sel)} 20V${B + 98}`} stroke="var(--ink-3)" pointerEvents="none" />}</svg>
      {sel && <div className="tip" style={{ left: Math.max(100, Math.min(W - 100, mid(sel) + 18)), top: sel[3] ? Y(sel[3]) : B - 20 }}><b>{shortDay(new Date(sel[0] * 1000).toISOString())}, {hour(new Date(sel[0] * 1000).toISOString())}</b>{sel[2] === null ? <span>Sin peticiones</span> : <><span>Lo típico: {time(sel[2])}</span><span>Las más lentas: {time(sel[3]!)}</span><span>{plural(sel[1], 'petición', 'peticiones')}{sel[4] ? `, ${plural(sel[4], 'error', 'errores')}` : ''}</span></>}</div>}</div>
  );
}

// ---------------------------------------------------------------- avisos

interface Alert { id: number; at: string; last_at: string; kind: string; severity: 'info' | 'warn' | 'critical'; title: string; detail: Record<string, unknown>; count: number; acked_at: string | null }
function Alerts() {
  const [old, setOld] = useState(false), open = usePaged<Alert>('alerts', { acked: false }, 5, 30_000), done = usePaged<Alert>('alerts', { acked: true }, 5), list = old ? done : open, n = open.data?.total ?? 0, d = list.data;
  const ack = (id: number | 'all') => void act(() => api('/admin/alerts', { ack: id }), id === 'all' ? 'Todas revisadas.' : 'Aviso revisado.').then(() => { void open.reload(); void done.reload(); });
  return (
    <Box span={4} title="Avisos" note="Los críticos también llegan por correo." className="col2" actions={n > 1 && !old && <button type="button" className="lk" onClick={() => ack('all')}>Marcar todos</button>}>
      <div className="flt"><div className="tabs" role="group" aria-label="Avisos"><button type="button" aria-pressed={!old} onClick={() => setOld(false)}>Sin revisar {n}</button><button type="button" aria-pressed={old} onClick={() => setOld(true)}>Revisados {done.data?.total ?? ''}</button></div></div>
      {!d ? <Wait error={list.error} /> : !d.rows.length ? (old ? <Empty art="calm" title="Ninguno revisado"><p>Los que marques quedan aquí 90 días.</p></Empty> : <Empty art="calm" title="Todo en orden"><p>Se abre un aviso si falla la API, si alguien la satura, si rebota un correo o si llegan demasiadas cuentas juntas.</p></Empty>)
        : <><ul className="avi">{d.rows.map((a) => <li key={a.id} className={old ? 'ok' : ''}><i className={a.severity === 'critical' ? 'bad' : ''} /><span><b>{a.title}</b><small>{a.count > 1 ? `${fmt(a.count)} veces, ` : ''}{ago(a.last_at).toLowerCase()}</small><code title={JSON.stringify(a.detail)}>{Object.entries(a.detail).filter(([, v]) => v !== null && v !== '').slice(0, 3).map(([k, v]) => `${k} ${String(v)}`).join(', ')}</code></span>{!old && <button type="button" className="btn" onClick={() => ack(a.id)}>Marcar</button>}</li>)}</ul>
          {d.total > list.size && <Pages page={list.page} size={list.size} total={d.total} onPage={list.setPage} />}</>}
    </Box>
  );
}

// ---------------------------------------------------------------- errores

interface Detail { type: string | null; value: string | null; at: string | null; release: string | null; browser: string | null; os: string | null; route: string | null; frame: { file: string; fn: string; line: number; code: [number, string][] } | null; steps: { at: string | null; kind: string; text: string; bad: boolean }[]; users: { user_id: string; email: string; name: string | null }[] }
const PROJECT = (p: string) => (/editor|app/.test(p) ? 'Editor' : /admin/.test(p) ? 'Panel' : /api|server|node/.test(p) ? 'API' : /web|site|astro/.test(p) ? 'Sitio' : p);
const stepIcon = (k: string) => (/click/.test(k) ? 'event' : /nav/.test(k) ? 'view' : /fetch|xhr|http/.test(k) ? 'link' : /console|exception|error/.test(k) ? 'bug' : 'pages');

/** Un error por dentro. `inline`: abierto bajo su fila, que ya dice el título. */
function IssueView({ i, inline }: { i: Issue; inline?: boolean }) {
  const { data: d, error } = useLoad<Detail>('/admin/issue', { id: i.id });
  const said = d && [d.type, d.value].filter(Boolean).join(': '), last = ago(i.last_at).toLowerCase();
  return (
    <div className="cb"><header><div>{!inline && <h2>{i.title}</h2>}<p><code>{i.short}</code> {i.culprit && <>en <code>{i.culprit}</code></>}</p></div><a className="btn" href={i.url} target="_blank" rel="noreferrer">Abrir en Sentry</a></header>
      {!d ? <Wait error={error} /> : <>
        <div className="fac">
          <div><small>Cuándo</small><b>{plural(i.count, 'vez', 'veces')}, {i.count > 1 ? `la última ${last}` : last}</b><p>{i.count > 1 ? 'La primera' : 'Fue'} el {date(i.first_at, true)}</p></div>
          <div><small>Publicación</small><b>{d.release ? <code>{d.release.slice(0, 12)}</code> : 'Sin dato'}</b>{!d.release && <p>El error llegó sin su versión</p>}</div>
          <div><small>Con qué</small><b>{d.browser ?? d.os ?? 'Sin dato'}</b>{d.browser && d.os && <p>{d.os}</p>}</div>
          <div><small>A quién le pasó</small>{d.users.length ? <ul className="now">{d.users.slice(0, 5).map((u) => <li key={u.user_id}><button type="button" onClick={() => openPerson(u.user_id)}><Person p={{ ...u, visitor_id: null }} /></button></li>)}</ul> : <><b>{i.people ? plural(i.people, 'persona', 'personas') : 'Nadie con cuenta'}</b>{i.people > 0 && <p>Sin cuenta identificada</p>}</>}</div>
        </div>
        {d.steps.length > 0 && <ol className="film">{d.steps.map((s, k) => <li key={k} className={s.bad ? 'bad' : ''}><span><Icon name={stepIcon(s.kind)} /></span><small>{s.at ? hour(s.at) : ''}</small><b title={s.text}>{s.text || s.kind}</b></li>)}<li className="bad"><span><Icon name="bug" /></span><small>{d.at ? hour(d.at) : ''}</small><b>{d.type ?? 'Falló'}</b></li></ol>}
        <div className="cod">{d.frame?.code.length ? <><small><code>{d.frame.file}</code></small><pre>{d.frame.code.map(([n, s]) => <span key={n} className={n === d.frame!.line ? 'hot' : ''}><i>{n}</i>{s}</span>)}</pre><code className="crit">{said}</code></>
          : <div className="nocod"><Icon name="bug" /><div><code className="crit">{said || i.title}</code><p>{d.frame?.file ? <>Falló en <code>{d.frame.file}{d.frame.line ? `:${d.frame.line}` : ''}</code>. </> : ''}Sentry no guardó el código de esa línea.</p></div></div>}</div></>}</div>
  );
}

/** Lo ya atendido en Sentry: una fila por error, que se abre ahí mismo. */
function Solved({ list }: { list: Issue[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return <div className="sol"><h3>Ya atendidos</h3><ul>{list.map((i) => <li key={i.id}><button type="button" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}><b>{i.title}</b><span>{PROJECT(i.project)}</span><span>{plural(i.count, 'vez', 'veces')}</span><span>{ago(i.last_at)}</span><Tag tone={i.status === 'resolved' ? 'ok' : 'mut'}>{i.status === 'resolved' ? 'Resuelto' : 'Archivado'}</Tag></button>{open === i.id && <IssueView i={i} inline />}</li>)}</ul></div>;
}

function Errors({ d }: { d: Data }) {
  const all = d.sentry.state === 'ok' ? d.sentry.data : [], list = all.filter((i) => i.status === 'unresolved'), done = all.filter((i) => i.status !== 'unresolved'), [pick, setPick] = useState<string | null>(null);
  const keys = [...list.map((i) => i.id), ...d.errors.map((e) => `${e.route}${e.error}`)], sel = pick && keys.includes(pick) ? pick : keys[0], is = list.find((i) => i.id === sel), ae = d.errors.find((e) => `${e.route}${e.error}` === sel);
  const off = d.sentry.state === 'off' ? <Empty art="unplugged" row title="Falta el token de Sentry" action={<a className="btn p" href="https://euml.sentry.io/settings/developer-settings/" target="_blank" rel="noreferrer">Abrir Sentry</a>}><p>Con el token de solo lectura en <code>SENTRY_PANEL_TOKEN</code> se verá cada error del editor y del sitio, con la línea que falló y a quién le pasó.{d.errors.length ? '' : ' Los de la API sí se registran aquí, y no hay ninguno en 30 días.'}</p></Empty>
    : d.sentry.state === 'error' ? <Empty art="error" row title="Sentry no respondió"><p>{d.sentry.message}</p></Empty> : null;
  if (!keys.length) return <Box title="Errores" note={done.length ? 'Los de 30 días, agrupados por causa.' : undefined}>{off ?? (done.length ? <><Empty art="calm" row title="Nada por resolver"><p>{done.length === 1 ? 'El único error de 30 días ya está atendido.' : `Los ${done.length} errores de 30 días ya están atendidos.`} Si uno vuelve a pasar, Sentry lo reabre y aparece aquí.</p></Empty><Solved list={done} /></> : <Empty art="calm" row title="Ningún error en 30 días"><p>Ni en Sentry ni en la API. Si algo falla, aquí se verá qué hizo la persona antes, la línea que falló y desde qué publicación pasa.</p></Empty>)}</Box>;
  return (
    <section className="c span12"><div className="caso"><div className="cl2"><h2>Errores</h2><small>{keys.length} por resolver, agrupados por causa.</small>
      {list.map((i) => <button type="button" key={i.id} aria-pressed={i.id === sel} onClick={() => setPick(i.id)}><b>{i.title}</b><span>{PROJECT(i.project)}, {plural(i.count, 'vez', 'veces')}</span>{Date.now() - Date.parse(i.first_at) < DAY ? <Tag tone="crit">Nuevo</Tag> : <Tag tone="warn">Abierto</Tag>}</button>)}
      {d.errors.map((e) => { const k = `${e.route}${e.error}`; return <button type="button" key={k} aria-pressed={k === sel} onClick={() => setPick(k)}><b>{e.error}</b><span>API, {plural(e.n, 'vez', 'veces')}</span><Tag tone="crit">{e.status}</Tag></button>; })}</div>
      {is ? <IssueView key={is.id} i={is} /> : ae && <div className="cb"><header><div><h2>{ae.error}</h2><p><code>{ae.route}</code> respondió {ae.status}</p></div></header><div className="plb"><b>{ae.n}</b><small>{ae.n === 1 ? 'vez' : 'veces'} a {plural(ae.people, 'cuenta', 'cuentas')}</small></div><p className="muted">La primera el {date(ae.first_at, true)}, la última {ago(ae.at).toLowerCase()}.</p>{off}</div>}</div>
      {done.length > 0 && <div className="solw"><Solved list={done} /></div>}</section>
  );
}

// ---------------------------------------------------------------- rapidez y espacio

const ROUTE: Record<string, string> = { '/api/mcp': 'Claude dibuja', '/api/mfa/status': 'Revisar el segundo paso', '/api/resend/webhook': 'Aviso de Resend', '/api/stripe/webhook': 'Aviso de Stripe', '/api/share/resolve': 'Abrir un link', '/api/checkout': 'Ir a pagar', '/api/track': 'Registrar una visita' };
const goal = (r: string) => (r === '/api/mcp' ? 2000 : 1000);
function Speed({ routes }: { routes: Route[] }) {
  const list = routes.filter((r) => r.n >= 5).slice(0, 6);
  if (!list.length) return <Empty art="speed" row title="Sin suficientes peticiones"><p>Hacen falta al menos cinco llamadas a la misma ruta para dibujar su curva.</p></Empty>;
  const at = (ms: number) => Math.min(240, Math.max(0, (Math.log(ms / 5) / Math.log(4000)) * 240));
  return <div className="rap">{list.map((r) => {
    const m = Math.max(1, ...r.hist), ok = r.p95 <= goal(r.route), pts = r.hist.map((v, i) => { const s = (v * 2 + (r.hist[i - 1] ?? 0) + (r.hist[i + 1] ?? 0)) / 4; return `${(i * 10 + 5).toFixed(1)} ${(58 - (s / m) * 52).toFixed(1)}`; });
    return <div key={r.route}><div className="raph"><b title={r.route}>{ROUTE[r.route] ?? r.route.replace('/api/', '')}</b><Tag tone={r.errors ? 'crit' : ok ? 'ok' : 'warn'}>{r.errors ? plural(r.errors, 'error', 'errores') : ok ? 'En meta' : 'Lenta a ratos'}</Tag></div><strong>{time(r.p50)}</strong>
      <svg viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 58L${pts.join('L')}L240 58Z`} fill="var(--f2)" /><path d={`M${pts.join('L')}`} fill="none" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /><path d={`M${at(goal(r.route))} 2V58`} stroke="var(--ink-3)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" /></svg>
      <small>{plural(r.n, 'vez', 'veces')}. Las más lentas: {time(r.p95)}</small></div>;
  })}</div>;
}

function Glass({ part, off }: { part: number; off?: boolean }) {
  const h = Math.max(3, Math.min(1, part) * 92), y = 106 - h;
  return <svg viewBox="0 0 90 122" aria-hidden="true" className={off ? 'gone' : ''}><path d="M8 14V106A37 11 0 0 0 82 106V14" fill="var(--sheet)" stroke="var(--ink)" strokeWidth="1.7" />{!off && <><path d={`M8 ${y}V106A37 11 0 0 0 82 106V${y}A37 11 0 0 1 8 ${y}`} fill="var(--f3)" /><ellipse cx="45" cy={y} rx="37" ry="11" fill="var(--f2)" stroke="var(--ink)" strokeWidth="1.3" /></>}<path d="M8 106A37 11 0 0 0 82 106" fill="none" stroke="var(--ink)" strokeWidth="1.7" /><ellipse cx="45" cy="14" rx="37" ry="11" fill="none" stroke="var(--ink)" strokeWidth="1.7" />{[0.25, 0.5, 0.75].map((q) => <path key={q} d={`M8 ${106 - q * 92}a37 11 0 0 0 11 7.5`} fill="none" stroke="var(--ink-3)" />)}</svg>;
}
function Space({ d }: { d: Data }) {
  const mb = d.db_bytes / 1048576, errs = d.sentry.state === 'ok' ? sum(d.sentry.data.map((i) => i.count)) : null;
  const L: [string, number | null, number, string][] = [['Base de datos', mb, 500, 'MB'], ['Correos', d.mails.month, 3000, 'al mes'], ['Errores', errs, 5000, 'al mes']], top = L.filter((x) => x[1] !== null).sort((a, b) => b[1]! / b[2] - a[1]! / a[2])[0]!, p = (top[1]! / top[2]) * 100;
  return <><div className="vas">{L.map(([t, a, b, u]) => <div key={t}><Glass part={(a ?? 0) / b} off={a === null} /><b>{t}</b><small>{a === null ? 'Sin conectar' : `${a < 100 && a % 1 ? a.toFixed(1) : fmt(Math.round(a))} de ${fmt(b)} ${u}`}</small></div>)}</div>
    <p className="say">{p < 60 ? 'Hay espacio de sobra.' : 'Conviene revisar pronto.'} El primero en llenarse sería {top[0] === 'Base de datos' ? 'la base de datos' : top[0].toLowerCase()}, que va en {p < 1 ? 'menos de 1' : Math.round(p)}%. Los límites son los de los planes gratuitos.</p></>;
}

export function Health() {
  const { data: d, error, reload } = useLoad<Data>('/admin/health', { tz: TZ }, 60_000);
  if (!d) return <><Header title="Salud" text="Revisando el sitio, el editor, la API y los servicios." art={art} /><Wait error={error} retry={() => void reload()} /></>;
  const N = Object.values(nodes(d)), bad = N.filter((n) => n.tone === 'bad'), warn = N.filter((n) => n.tone === 'warn'), names = (a: Node[]) => a.map((n) => n.name).join(', ').replace(/, ([^,]*)$/, ' y $1');
  const live = d.inside.filter((p) => p.b * 1000 > Date.now() - 300_000);
  return (
    <>
      <Header title="Salud" text={<>{bad.length ? `${names(bad)}: hay un problema ahora.` : warn.length ? `Todo responde. Conviene revisar ${names(warn)}.` : 'Todo responde y no hay nada que revisar.'}{live.length > 0 && <> Dentro del editor ahora: <Faces people={live} max={5} size={24} /></>}</>} art={art} />
      <div className="g">
        <System d={d} />
        <Box span={8} title="Las últimas 36 horas" note="Lo que tarda la API: la línea es lo típico y la franja llega hasta las más lentas."><Timeline d={d} /></Box>
        <Alerts />
        <Errors d={d} />
        <Box span={8} title="Qué tan rápido se siente" note="Cada curva son las veces que se usó en 30 días. La línea punteada es la meta."><Speed routes={d.routes} /></Box>
        <Box span={4} title="Cuánto espacio queda" note="Lo usado del límite de cada servicio."><Space d={d} /></Box>
      </div>
    </>
  );
}
