// Buscador del hub como paleta de comandos (Ctrl K o /): un panel centrado con filtros (todo, diagramas, proyectos,
// acciones), lo reciente cuando no hay texto, y cada acción con su atajo. Se maneja con el teclado: flechas para
// moverse, Enter para abrir, Tab para cambiar de filtro y Esc para cerrar.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode } from 'react';
import { Ic, type IconName } from '../icons';
import { highlight, match, type Field } from './search';
import { loadDoc, type DiagramMeta, type Project } from './workspace';
import { t as tx } from '../i18n';

export interface Action { id: string; label: string; note?: string; icon: IconName; keys?: string[]; run: () => void; /** Otras formas de pedirla: sinónimos, en inglés. */ also?: string }
type Scope = 'all' | 'diagrams' | 'projects' | 'actions';
const SCOPES: [Scope, string][] = [['all', tx('Todo')], ['diagrams', tx('Diagramas')], ['projects', tx('Proyectos')], ['actions', tx('Acciones')]];
interface Item { key: string; group: string; icon?: IconName; lead?: ReactNode; title: string; sub?: string; keys?: string[]; run: () => void; score: number }

export const Keys = ({ keys }: { keys: string[] }) => <span className="kbds">{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>;

export function Palette({ diagrams, projects, actions, where, openDiagram, openProject, thumb, onClose }: {
  diagrams: DiagramMeta[]; projects: Project[]; actions: Action[];
  where: (d: DiagramMeta) => string; openDiagram: (id: string) => void; openProject: (id: string) => void;
  thumb: (d: DiagramMeta) => ReactNode; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { input.current?.focus(); }, []);

  // Lo que se puede buscar de cada diagrama, armado una vez al abrir: título, proyecto, vista y lo que tiene adentro.
  const fieldsOf = useMemo(() => {
    const byId = new Map<string, Field[]>();
    for (const d of diagrams) {
      const p = projects.find((x) => x.id === d.projectId), v = p?.views.find((x) => x.key === d.viewKey);
      const f: Field[] = [{ text: d.title, weight: 1 }];
      if (p) f.push({ text: p.name, weight: 0.55, label: tx('en {0}', p.name) });
      if (v) f.push({ text: v.name, weight: 0.45, label: tx('en {0}', v.name.toLowerCase()) });
      if (!p) f.push({ text: tx('sin proyecto'), weight: 0.4 });
      const doc = loadDoc(d.id);
      if (doc) {
        for (const e of Object.values(doc.model.elements)) {
          f.push({ text: e.name, weight: 0.8, label: tx('tiene «{0}»', e.name) });
          if (e.stereotype) f.push({ text: e.stereotype.replace(/^[a-z]+:/, ''), weight: 0.45, label: tx('tiene un «{0}» ({1})', e.stereotype, e.name) });
          if (e.host) f.push({ text: e.host, weight: 0.4, label: tx('{0} en {1}', e.name, e.host) });
          for (const line of [...(e.attributes ?? []), ...(e.operations ?? []), ...(e.literals ?? []), ...(e.activities ?? [])]) f.push({ text: line, weight: 0.4, label: `${e.name}: ${line}` });
          for (const n of e.notes ?? []) f.push({ text: n, weight: 0.35, label: tx('nota de {0}', e.name) });
        }
        for (const c of Object.values(doc.model.connectors)) if (c.label) f.push({ text: c.label, weight: 0.45, label: tx('conector «{0}»', c.label) });
        for (const z of Object.values(doc.model.zones ?? {})) f.push({ text: `${z.title} ${z.subtitle ?? ''}`, weight: 0.6, label: tx('zona {0}', z.title) });
      }
      byId.set(d.id, f);
    }
    return byId;
  }, [diagrams, projects]);

  const items = useMemo<Item[]>(() => {
    const t = q.trim();
    const out: Item[] = [];
    const want = (s: Scope) => scope === 'all' || scope === s;
    const cap = (n: number, all: number) => (scope === 'all' ? n : all);
    if (want('diagrams')) {
      if (!t) {
        for (const d of [...diagrams].sort((a, b) => (b.openedAt ?? b.updatedAt) - (a.openedAt ?? a.updatedAt)).slice(0, cap(4, 12)))
          out.push({ key: `d:${d.id}`, group: tx('Recientes'), lead: thumb(d), title: d.title, sub: where(d), run: () => openDiagram(d.id), score: 0 });
      } else {
        const hits = diagrams.flatMap((d) => { const h = match(t, fieldsOf.get(d.id) ?? []); return h ? [{ d, h }] : []; })
          .sort((a, b) => b.h.score - a.h.score || b.d.updatedAt - a.d.updatedAt).slice(0, cap(6, 20));
        for (const { d, h } of hits) {
          // Si no coincidió el título, se dice dónde: la pieza, la zona, el atributo.
          const why = h.field && h.field.weight < 1 && h.field.label && !h.field.label.startsWith('en ') ? `, ${h.field.label}` : '';
          out.push({ key: `d:${d.id}`, group: tx('Diagramas'), lead: thumb(d), title: d.title, sub: `${where(d)}${why}`, run: () => openDiagram(d.id), score: h.score });
        }
      }
    }
    if (want('projects')) {
      const hits = projects.flatMap((p) => {
        const h = t ? match(t, [{ text: p.name, weight: 1 }, ...p.views.map((v) => ({ text: v.name, weight: 0.35 }))]) : { score: 0 };
        return h ? [{ p, h }] : [];
      }).sort((a, b) => b.h.score - a.h.score).slice(0, cap(4, 12));
      for (const { p, h } of hits) {
        const n = diagrams.filter((d) => d.projectId === p.id).length;
        out.push({ key: `p:${p.id}`, group: tx('Proyectos'), icon: 'library', title: p.name, sub: tx('{0} {1} en {2} vistas', n, n === 1 ? tx('diagrama') : tx('diagramas'), p.views.length), run: () => openProject(p.id), score: h.score });
      }
    }
    if (want('actions')) {
      const hits = actions.flatMap((a) => {
        const h = t ? match(t, [{ text: a.label, weight: 1 }, { text: a.note ?? '', weight: 0.6 }, { text: a.also ?? '', weight: 0.7 }]) : { score: 0 };
        return h ? [{ a, h }] : [];
      }).sort((x, y) => y.h.score - x.h.score);
      for (const { a, h } of hits) out.push({ key: `a:${a.id}`, group: tx('Acciones'), icon: a.icon, title: a.label, sub: a.note, keys: a.keys, run: a.run, score: h.score });
    }
    // Con texto, los grupos van en el orden de su mejor resultado.
    if (t) {
      const top = new Map<string, number>();
      for (const it of out) top.set(it.group, Math.max(top.get(it.group) ?? 0, it.score));
      out.sort((a, b) => (top.get(b.group)! - top.get(a.group)!) || 0);
    }
    return out;
  }, [q, scope, diagrams, projects, actions, fieldsOf]);

  useEffect(() => { setAt(0); }, [q, scope]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at]);

  const run = (it?: Item) => { if (!it) return; onClose(); it.run(); };
  const onKey = (e: RKeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(items.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[at]); }
    else if (e.key === 'Tab') { e.preventDefault(); const k = SCOPES.findIndex(([s]) => s === scope); setScope(SCOPES[(k + (e.shiftKey ? SCOPES.length - 1 : 1)) % SCOPES.length]![0]); }
  };

  let last = '';
  return (
    <div className="hpal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="hpal" role="dialog" aria-label={tx('Buscar y acciones')} onKeyDown={onKey}>
        <div className="hpal-in">
          <Ic k="search" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Busca diagramas, piezas, proyectos o acciones')} aria-label={tx('Buscar')} />
          <kbd>Esc</kbd>
        </div>
        <div className="hpal-scopes" role="tablist" aria-label={tx('Filtro')}>
          {SCOPES.map(([s, l]) => <button key={s} type="button" role="tab" aria-selected={scope === s} className={scope === s ? 'on' : ''} onClick={() => { setScope(s); input.current?.focus(); }}>{l}</button>)}
          <span className="sp" /><small>{tx('Tab cambia el filtro')}</small>
        </div>
        <div className="hpal-list" ref={list} role="listbox">
          {items.length ? items.map((it, i) => {
            const head = it.group !== last ? <h6 className="msec">{it.group}</h6> : null;
            last = it.group;
            return (
              <div key={it.key}>
                {head}
                <button type="button" role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onPointerMove={() => setAt(i)} onClick={() => run(it)}>
                  {it.lead ? <span className="hpal-th">{it.lead}</span> : <span className="hpal-ic"><Ic k={it.icon ?? 'file'} /></span>}
                  <span className="hpal-t"><b>{highlight(it.title, q).map((p, k) => p.on ? <mark key={k}>{p.t}</mark> : p.t)}</b>{it.sub && <small>{highlight(it.sub, q).map((p, k) => p.on ? <mark key={k}>{p.t}</mark> : p.t)}</small>}</span>
                  {it.keys ? <Keys keys={it.keys} /> : i === at && <span className="hpal-go">Enter</span>}
                </button>
              </div>
            );
          }) : <p className="hpal-none">{tx('Nada coincide con “')}{q}{tx('”. Busca por título, proyecto, vista o por lo que hay adentro: una pieza, una zona, un atributo.')}</p>}
        </div>
        <div className="hpal-foot">
          <span><Keys keys={['↑', '↓']} />{tx('moverse')}</span><span><Keys keys={['Enter']} />{tx('abrir')}</span><span><Keys keys={['Tab']} />{tx('filtro')}</span><span className="sp" /><span><Keys keys={['?']} />{tx('todos los atajos')}</span>
        </div>
      </div>
    </div>
  );
}

/** Lista de atajos (tecla ?). */
export function ShortcutsDialog({ groups, onClose }: { groups: [string, [string[], string][]][]; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="hpal-back" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="hpal keys" role="dialog" aria-label={tx('Atajos de teclado')}>
        <div className="hkeys-head"><b>{tx('Atajos de teclado')}</b><button type="button" className="more" aria-label={tx('Cerrar')} onClick={onClose}><Ic k="close" /></button></div>
        <div className="hkeys">
          {groups.map(([g, rows]) => (
            <section key={g}>
              <h6 className="msec">{g}</h6>
              {rows.map(([keys, what]) => <div key={what} className="hkey"><span>{what}</span><Keys keys={keys} /></div>)}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
