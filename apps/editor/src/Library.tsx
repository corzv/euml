// Biblioteca: todos los elementos del perfil con buscador, agrupados por tipo de elemento. Junto al buscador,
// un botón elige el tipo de diagrama y otro el origen; lo elegido aparece como chip que se quita con un clic.
// Los filtros solo ordenan la biblioteca: el lienzo acepta cualquier elemento en cualquier diagrama.
// Se arrastra al lienzo o, con un clic, se agrega al centro de la vista.
import { useEffect, useState, type ReactNode } from 'react';
import {
  DIAGRAM_NAMES, DIAGRAM_TYPES, KIND_NAMES, KINDS, ORIGIN_NAMES, ORIGINS, SYMBOLS, ZONE_FACETS, ZONE_KINDS, ZONES, symbolOf,
  type DiagramType, type Kind, type Origin, type ZoneKind,
} from '@euml/core';
import { Icon } from '@euml/react';
import { Ic } from './icons';
import { LIB_DRAG } from './Canvas';
import { useEditor } from './store';
import { Menu, MenuItem, ScrollArea } from './ui';

interface Filters { diagram: DiagramType | 'all'; origin: Origin | 'all' }
const DEFAULTS: Filters = { diagram: 'all', origin: 'all' };
const KEY = 'euml-library';

export const ZoneGlyph = ({ kind, w = 32, h = 32 }: { kind: ZoneKind; w?: number; h?: number }) => (
  <svg className="euml" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
    <rect className={`z z-${kind}`} x={3} y={h * 0.19} width={w - 6} height={h * 0.62} rx={kind === 'loop' ? 6 : 2} />
  </svg>
);

export const SymbolGlyph = ({ icon }: { icon: string }) => <Icon id={icon} />;

/** El dibujo pequeño de un elemento: su ícono eUML, también para los elementos del estándar UML. */
export const ElementGlyph = ({ stereotype }: { stereotype: string }) => <SymbolGlyph icon={symbolOf(stereotype)?.icon ?? 'component'} />;

/** Un elemento de la biblioteca, sea símbolo o zona, con lo que necesitan los filtros. */
interface Item {
  id: string;
  name: string;
  title: string;
  search: string;
  origin: Origin;
  kind: Kind;
  diagrams: readonly DiagramType[];
  glyph: ReactNode;
  drag: { kind: 'node' | 'zone'; value: string };
}

const ITEMS: Item[] = [
  ...SYMBOLS.map((s): Item => ({
    id: s.stereotype, name: s.name, title: `${s.name} «${s.stereotype}»`, search: `${s.name} ${s.stereotype} ${s.extends} ${s.description}`,
    origin: s.origin, kind: s.kind, diagrams: s.diagrams, glyph: <ElementGlyph stereotype={s.stereotype} />, drag: { kind: 'node', value: s.stereotype },
  })),
  ...ZONE_KINDS.map((k): Item => ({
    id: `zone:${k}`, name: ZONES[k], title: ZONES[k], search: `${ZONES[k]} zona`,
    origin: ZONE_FACETS[k].origin, kind: 'zone', diagrams: ZONE_FACETS[k].diagrams, glyph: <ZoneGlyph kind={k} />, drag: { kind: 'zone', value: k },
  })),
];

const load = (): Filters => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULTS; }
};

export function Library({ center }: { center: () => { x: number; y: number } }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filters>(load);
  const { addNode, addZone, set, panels } = useEditor.getState();
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* sin almacenamiento */ } }, [f]);

  const query = q.trim().toLowerCase();
  const inDiagram = (i: Item) => f.diagram === 'all' || i.diagrams.includes(f.diagram);
  const visible = ITEMS.filter((i) => inDiagram(i) && (f.origin === 'all' || i.origin === f.origin) && (!query || i.search.toLowerCase().includes(query)));
  const perDiagram = (d: DiagramType) => ITEMS.filter((i) => i.diagrams.includes(d)).length;
  const perOrigin = (o: Origin) => ITEMS.filter((i) => inDiagram(i) && i.origin === o).length;


  const groups = KINDS.map((k) => [k, KIND_NAMES[k], visible.filter((i) => i.kind === k)] as const);

  const add = (i: Item) => {
    const c = center();
    if (i.drag.kind === 'node') addNode(i.drag.value, c.x, c.y);
    else addZone(i.drag.value as ZoneKind, { x: c.x - 160, y: c.y - 100, w: 320, h: 200 });
  };

  return (
    <aside className="isl lib" aria-label="Biblioteca">
      <div className="ph">
        <span>Biblioteca</span>
        <button className="ib" type="button" aria-label="Cerrar biblioteca" onClick={() => set({ panels: { ...panels, library: false } })}><Ic k="close" /></button>
      </div>
      <div className="lib-top">
        <div className="srch">
          <Ic k="search" />
          <input type="search" placeholder="Buscar elementos" aria-label="Buscar elementos" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Menu label="Tipo de diagrama" trigger={<Ic k="diagram" />} active={f.diagram !== 'all'}>
          <h6 className="poph">Tipo de diagrama</h6>
          <MenuItem checked={f.diagram === 'all'} note={String(ITEMS.length)} onClick={() => setF({ ...f, diagram: 'all' })}>Todos</MenuItem>
          {DIAGRAM_TYPES.map((d) => {
            const n = perDiagram(d);
            return <MenuItem key={d} checked={f.diagram === d} disabled={!n} note={n ? String(n) : 'pronto'} onClick={() => setF({ ...f, diagram: d })}>{DIAGRAM_NAMES[d]}</MenuItem>;
          })}
        </Menu>
        <Menu label="Origen" trigger={<Ic k="filter" />} active={f.origin !== 'all'}>
          <h6 className="poph">Origen</h6>
          <MenuItem checked={f.origin === 'all'} onClick={() => setF({ ...f, origin: 'all' })}>Todos</MenuItem>
          {ORIGINS.map((o) => {
            const n = perOrigin(o);
            return <MenuItem key={o} checked={f.origin === o} disabled={!n} note={n ? String(n) : o === 'ext' ? 'pronto' : '0'} onClick={() => setF({ ...f, origin: o })}>{ORIGIN_NAMES[o]}</MenuItem>;
          })}
        </Menu>
      </div>
      {(f.diagram !== 'all' || f.origin !== 'all') && (
        <div className="chips">
          {f.diagram !== 'all' && <button type="button" className="chip" aria-label={`Quitar filtro ${DIAGRAM_NAMES[f.diagram]}`} onClick={() => setF({ ...f, diagram: 'all' })}>{DIAGRAM_NAMES[f.diagram]}<Ic k="close" /></button>}
          {f.origin !== 'all' && <button type="button" className="chip" aria-label={`Quitar filtro ${ORIGIN_NAMES[f.origin]}`} onClick={() => setF({ ...f, origin: 'all' })}>{ORIGIN_NAMES[f.origin]}<Ic k="close" /></button>}
        </div>
      )}
      <ScrollArea className="lib-grid">
        {groups.map(([key, title, items]) => items.length > 0 && [
          <h6 key={`h:${key}`}>{title}<small>{items.length}</small></h6>,
          ...items.map((i) => (
            <button
              key={i.id}
              className="li"
              type="button"
              draggable
              title={i.title}
              onDragStart={(e) => { e.dataTransfer.setData(LIB_DRAG, JSON.stringify(i.drag)); e.dataTransfer.effectAllowed = 'copy'; }}
              onClick={() => add(i)}
            >
              {i.glyph}
              <span>{i.name}</span>
            </button>
          )),
        ])}
        {!visible.length && (
          <div className="lib-empty">
            <p>Ningún elemento coincide.</p>
            <button className="sbtn" type="button" onClick={() => { setQ(''); setF({ ...f, diagram: 'all', origin: 'all' }); }}>Quitar filtros</button>
          </div>
        )}
      </ScrollArea>
      <p className="lib-foot">Arrastra al lienzo o haz clic para agregar al centro.</p>
    </aside>
  );
}
