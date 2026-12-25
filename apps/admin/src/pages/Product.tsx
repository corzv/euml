// Producto: qué hace la gente dentro del editor, dónde se detiene, quién vuelve y cómo dibuja Claude.
import { useState } from 'react';
import { connectorOf, symbolOf, type ConnectorType } from '@euml/core';
import { ago, dur, fmt } from '../api';
import { Empty, Scene } from '../art';
import { Preview, Symbol } from '../diagram';
import { Icon } from '../icons';
import art from '../iso/product.svg?raw';
import { Box, Header, nameOf, Person, personId, plural, Tabs, Tag, Wait, type Someone } from '../kit';
import { openPerson } from '../nav';
import { useLoad } from '../ui';

interface User { user_id: string; email: string; name: string | null }
interface Stage { origin: string; started: number; drew: number; joined: number; came_back: number; shared: number }
interface Recent extends User { id: string; at: string; nodes: number; edges: number; shared: boolean; origin: string; title: string | null; doc: unknown }
interface Data {
  accounts: number; saved: number; funnel: Stage[]; recent: Recent[]; back: (User & { created_at: string; weeks: { w: number; ms: number }[] })[];
  pairs: { a: string; b: string; kind: string; n: number; diagrams: number }[]; misses: { q: string; n: number; at: string }[];
  claude: { diagrams: number; tries: number | null; steps: { try_: number; n: number; issues: number; clean: number }[]; kinds: { k: string; n: number }[]; users: (User & { calls: number; at: string; diagrams: number })[] };
}
const some = (u: User): Someone => ({ ...u, visitor_id: null });
const FROM: Record<string, string> = { blank: 'Lienzo vacío', example: 'Un ejemplo', pattern: 'Un patrón', link: 'Un link', file: 'Un archivo', copy: 'Una copia', claude: 'Claude', guest: 'Sin cuenta', unknown: 'Sin registrar' };
const symbolName = (s: string) => symbolOf(s)?.name ?? s;

function Funnel({ rows }: { rows: Stage[] }) {
  const [pick, setPick] = useState('all');
  const total = rows.reduce((t, r) => ({ origin: 'all', started: t.started + r.started, drew: t.drew + r.drew, joined: t.joined + r.joined, came_back: t.came_back + r.came_back, shared: t.shared + r.shared }), { origin: 'all', started: 0, drew: 0, joined: 0, came_back: 0, shared: 0 });
  const r = rows.find((x) => x.origin === pick) ?? total, known = rows.filter((x) => x.origin !== 'unknown');
  if (!total.started) return <Box title="Del lienzo vacío al diagrama terminado"><Empty art="canvas" row title="Nadie empezó un diagrama en este periodo"><p>Cada diagrama nuevo entra aquí, con lo que se usó para empezarlo y hasta dónde llegó.</p></Empty></Box>;
  const steps: [string, string, number][] = [['Empieza', 'Abre un diagrama nuevo en su cuenta', r.started], ['Pone dos símbolos', 'Ya hay algo que explicar', r.drew], ['Los conecta', 'Deja de ser una lista y dice algo', r.joined], ['Vuelve otro día', 'Lo sigue editando 12 horas después o más', r.came_back]];
  const drops = steps.slice(1).map((s, i) => steps[i]![2] - s[2]), worst = drops.indexOf(Math.max(...drops));
  const end = ['Lo más difícil es arrancar: se van antes de poner dos símbolos.', 'Ponen símbolos y no los conectan. Ahí conviene ayudar.', 'Lo terminan y no regresan. Puede que ya les haya servido.'][worst];
  return (
    <section className="c span12"><header><div><h2>Del lienzo vacío al diagrama terminado</h2><small>Cada diagrama que alguien empezó en su cuenta, según con qué empezó.</small></div>
      {known.length > 0 && <Tabs label="Empezó con" value={pick} onChange={setPick} options={[['all', 'Todos'], ...rows.map((x): [string, string] => [x.origin, `${FROM[x.origin] ?? x.origin} ${x.started}`])]} />}</header>
      <div className="tall"><Scene name="workshop" tags={{ start: <><b>{r.started}</b> empiezan</>, draw: <><b>{r.drew}</b> dibujan</>, join: <><b>{r.joined}</b> conectan</>, end: <><b>{r.came_back}</b> vuelven</>, drop: <><b>{r.started - r.joined}</b> se quedan aquí</> }} />
        <ol className="paso">{steps.map(([t, s, n], i) => [<li key={t}><span className="num">{fmt(n)}</span><div><b>{t}</b><small>{s}</small></div></li>,
          i < 3 && <li key={`${t}g`} className={`gap${drops[i] ? '' : ' z'}`}><span>{drops[i] ? `Menos ${drops[i]}` : 'Todos'}</span><div><small>{drops[i] ? `${Math.round((drops[i]! / Math.max(1, n)) * 100)} de cada 100 se detienen aquí` : 'Nadie se fue'}</small></div></li>])}
          <li className="fin"><p>{Math.max(...drops) > 0 ? end : 'Nadie se quedó a medias.'} {r.shared ? `${plural(r.shared, 'terminó compartido', 'terminaron compartidos')} con un link.` : 'Ninguno se ha compartido.'}{!known.length && ' Con qué empezó cada quien se registra desde esta versión.'}</p></li></ol></div></section>
  );
}

function Gallery({ list }: { list: Recent[] }) {
  const [pick, setPick] = useState<string | null>(null);
  if (!list.length) return <Box title="Lo último que dibujaron"><Empty art="gallery" row title="Todavía no hay diagramas en este periodo"><p>Se ven los que la persona compartió con un link. De los demás solo se sabe el tamaño y la fecha.</p></Empty></Box>;
  const sorted = [...list].sort((a, b) => (a.at < b.at ? 1 : -1)), g = list.find((x) => x.id === pick) ?? sorted.find((x) => x.shared) ?? sorted[0]!;
  return (
    <section className="c span12"><div className="gal"><div className="gbig"><header><div><h2>{g.shared ? g.title || 'Sin título' : 'Diagrama privado'}</h2><small>{nameOf(some(g))}, {ago(g.at).toLowerCase()}</small></div><button type="button" className="btn" onClick={() => openPerson(g.user_id)}>Ver a {nameOf(some(g)).split(' ')[0]}</button></header>
      {g.shared ? <div className="lien"><Preview key={g.id} doc={g.doc} /></div> : <div className="lien"><Empty art="unplugged" title="No está compartido"><p>El panel dice cuánto mide y con qué empezó, pero no lo que contiene.</p></Empty></div>}
      <div className="fic"><span><b>{g.nodes}</b> {g.nodes === 1 ? 'símbolo' : 'símbolos'}</span><span><b>{g.edges}</b> {g.edges === 1 ? 'conector' : 'conectores'}</span><span><b>{FROM[g.origin] ?? g.origin}</b> al empezar</span><span><b>{g.shared ? 'Con link' : 'Privado'}</b> ahora</span></div></div>
      <div className="glist"><h3>Lo último que dibujaron</h3>{sorted.map((x) => <button type="button" key={x.id} aria-pressed={x.id === g.id} onClick={() => setPick(x.id)}><span className="mini">{x.shared ? <Preview doc={x.doc} /> : <Icon name="lock" />}</span><span><b>{x.shared ? x.title || 'Sin título' : 'Privado'}</b><small>{nameOf(some(x))}, {ago(x.at).toLowerCase()}</small></span></button>)}<p className="foot2">De los privados solo se sabe el tamaño, la fecha y con qué empezaron.</p></div></div></section>
  );
}

function Weeks({ list }: { list: Data['back'] }) {
  if (!list.length) return <Empty art="back" row title="Sin cuentas todavía"><p>Desde el día en que alguien se registre, aquí se verá si vuelve cada semana.</p></Empty>;
  const age = (u: Data['back'][number]) => (Date.now() - Date.parse(u.created_at)) / 604800_000;
  return <div className="vue">{[0, 1, 2, 3, 4].map((w) => {
    const here = list.filter((u) => age(u) >= w), on = (u: Data['back'][number]) => u.weeks.find((x) => x.w === w && x.ms > 0), yes = here.filter(on), no = here.filter((u) => !on(u));
    return <div key={w}><header><b>{w ? `Semana ${w + 1}` : 'Primera semana'}</b><span><em>{yes.length}</em> de {here.length}</span></header>
      {[...yes, ...no].slice(0, 8).map((u) => { const z = on(u); return <button type="button" key={u.user_id} className={z ? '' : 'no'} onClick={() => openPerson(u.user_id)}><Person p={some(u)} sub={z ? `${dur(z.ms)} dibujando` : age(u) < w + 1 ? 'Esta semana no ha entrado' : 'No entró'} /></button>; })}
      {here.length > 8 && <small className="morex">y {here.length - 8} más</small>}
      {!here.length && <div className="slot"><i /><p>Nadie ha llegado a esta semana</p></div>}</div>;
  })}</div>;
}

const KIND: Record<string, string> = {
  node_overlap: 'Símbolos encimados', edge_through_node: 'Una línea pasa sobre un símbolo', edges_overlap: 'Líneas una sobre otra', many_crossings: 'Demasiados cruces', long_detour: 'Una línea da un rodeo',
  label_over_node: 'Texto encima de un símbolo', labels_overlap: 'Textos encimados', zones_overlap: 'Zonas encimadas', node_in_wrong_zone: 'Símbolo en la zona equivocada',
};
function Claude({ d }: { d: Data['claude'] }) {
  const top = Math.max(1, ...d.steps.map((s) => Number(s.issues)));
  return (
    <section className="c span12"><header><div><h2>Cómo dibuja Claude</h2><small>Cada vez que guarda un diagrama por MCP, eUML le contesta qué quedó mal. Aquí se ve si mejora con cada intento.</small></div>{d.tries !== null && <Tag>{Number(d.tries)} intentos por diagrama</Tag>}</header>
      <div className="cla"><div className="tries">{!d.steps.length ? <Empty art="claude" row title={d.users.length ? 'Los intentos se miden desde esta versión' : 'Nadie ha dibujado con Claude'}><p>{d.users.length ? 'Ya hay quien lo usa. Con el próximo diagrama que guarde se verá cuántas correcciones necesitó.' : 'Quien conecte eUML en Claude aparecerá aquí con sus diagramas y sus correcciones.'}</p></Empty>
        : <ol>{d.steps.map((s) => <li key={s.try_}><b>{s.try_ >= 5 ? 'Quinto o más' : ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto'][s.try_]} intento</b><div className="track"><div className="bar" style={{ width: `${(Number(s.issues) / top) * 100}%` }} /></div><span><em>{Number(s.issues)}</em> por corregir</span><small>{s.clean} de {s.n} {s.n === 1 ? 'quedó limpio' : 'quedaron limpios'}</small></li>)}</ol>}</div>
        <div>{d.kinds.length > 0 && <><h3>Lo que más corrige</h3><ul className="prob">{d.kinds.map((k) => <li key={k.k}><b>{k.n}</b>{KIND[k.k] ?? k.k}</li>)}</ul></>}
          <h3>Quién lo usa</h3>{d.users.length ? <ul className="now">{d.users.map((u) => <li key={u.user_id}><button type="button" onClick={() => openPerson(u.user_id)}><Person p={some(u)} sub={d.steps.length ? plural(u.diagrams, 'diagrama con Claude', 'diagramas con Claude') : `Última vez ${ago(u.at).toLowerCase()}`} /><small>{plural(u.calls, 'llamada', 'llamadas')}</small></button></li>)}</ul> : <div className="slot"><i /><p>Nadie lo ha conectado</p></div>}</div></div></section>
  );
}

export function Product({ days }: { days: number }) {
  const { data: d, error } = useLoad<Data>('/admin/product', { days }, 120_000);
  if (!d) return <><Header title="Producto" text="Qué hace la gente dentro del editor y dónde se queda." art={art} /><Wait error={error} /></>;
  return (
    <>
      <Header title="Producto" text={`${plural(d.accounts, 'cuenta', 'cuentas')} y ${plural(d.saved, 'diagrama guardado', 'diagramas guardados')}. Aquí se ve qué hace la gente dentro del editor y dónde se queda.`} art={art} />
      <div className="g">
        <Funnel rows={d.funnel} />
        <Gallery list={d.recent} />
        <Box title="Quién vuelve, semana por semana" note="Contando desde el día en que cada quien creó su cuenta. Punteado, quien no entró esa semana."><Weeks list={d.back} /></Box>
        <Box span={7} title="Qué conectan con qué" note="Los pares más usados. Con esto se sabe qué ejemplos y patrones faltan.">
          {d.pairs.length ? <div className="par">{d.pairs.map((p) => <div key={p.a + p.b}><span><Symbol of={p.a} /><small>{symbolName(p.a)}</small></span><span className="con2"><b>{p.n}</b><i /><small>{connectorOf(p.kind as ConnectorType)?.name ?? p.kind}, en {plural(p.diagrams, 'diagrama', 'diagramas')}</small></span><span><Symbol of={p.b} /><small>{symbolName(p.b)}</small></span></div>)}</div>
            : <Empty art="pairs" title="Nada conectado todavía"><p>Hacen falta diagramas con al menos un conector.</p></Empty>}</Box>
        <Box span={5} title="Buscaron y no encontraron" note="Palabras escritas en la biblioteca de símbolos sin ningún resultado." className="col2">
          {d.misses.length ? <ul className="bus">{d.misses.map((m) => <li key={m.q}><div className="qb"><Icon name="search" /><b>{m.q}</b><small>{plural(m.n, 'vez', 'veces')}, {ago(m.at).toLowerCase()}</small></div></li>)}{d.misses.length < 6 && <li className="slot"><i /><p>La siguiente palabra sin resultado</p></li>}<li className="foot2">Cada una es un símbolo, un alias o un ejemplo por dibujar.</li></ul>
            : <Empty art="search" title="Ninguna búsqueda sin resultados"><p>Lo que alguien escriba y no exista como símbolo quedará anotado aquí: es la lista de lo que falta dibujar.</p></Empty>}</Box>
        <Claude d={d.claude} />
      </div>
    </>
  );
}
