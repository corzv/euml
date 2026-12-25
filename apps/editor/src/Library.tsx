// Biblioteca: el panel izquierdo para agregar piezas. Sube a la derecha de la isla del menú y lleva ahí sus pestañas:
// la primera muestra todo el catálogo y las demás las familias de diagrama más comunes. Cada vista trae sus elementos,
// zonas y conectores. Las familias solo ordenan: el lienzo acepta cualquier pieza en cualquier diagrama.
// Los elementos y zonas se arrastran al lienzo o, con un clic, se agregan al centro; un conector se elige con un clic.
// Doble clic fija la pieza: cada clic en el lienzo pone una más. Esc o cualquier clic en la biblioteca la suelta;
// si el clic es en otra pieza, además hace lo normal de esa (agregarla o elegir el conector).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  CONNECTORS, SYMBOLS, ZONE_FACETS, ZONE_INFO, ZONE_KINDS, ZONES, emptyDocument, symbolOf,
  type ConnectorType, type DiagramType, type SymbolDef, type ZoneKind,
} from '@euml/core';
import { Diagram, Icon, LegendSample } from '@euml/react';
import { bounds } from '@euml/svg';
import { Ic, type IconName } from './icons';
import { useEditor } from './store';
import { isCompact } from './compact';
import { ScrollArea } from './ui';
import { t } from './i18n';
import { track } from './track';

export const ZoneGlyph = ({ kind, w = 32, h = 32 }: { kind: ZoneKind; w?: number; h?: number }) => (
  <svg className="euml" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
    <rect className={`z z-${kind}`} x={3} y={h * 0.19} width={w - 6} height={h * 0.62} rx={kind === 'loop' ? 6 : 2} />
  </svg>
);

export const SymbolGlyph = ({ icon }: { icon: string }) => <Icon id={icon} />;

/** El dibujo pequeño de un elemento: su ícono eUML, también para los elementos del estándar UML. */
export const ElementGlyph = ({ stereotype }: { stereotype: string }) => <SymbolGlyph icon={symbolOf(stereotype)?.icon ?? 'component'} />;

/** Categorías de la biblioteca. El cajón "UML" se reparte por lo que hace cada pieza. */
const CATS = ['people', 'service', 'data', 'ai', 'struct', 'usecase', 'behavior', 'note'] as const;
type Cat = (typeof CATS)[number];
const CAT_NAMES: Record<Cat, string> = {
  people: t('Personas y clientes'), service: t('Servicios e infraestructura'), data: t('Datos'), ai: t('Agentes e IA'),
  struct: t('Estructura'), usecase: t('Casos de uso y robustez'), behavior: t('Comportamiento'), note: t('Notas'),
};
const UML_CAT: Record<string, Cat> = {
  usecase: 'usecase', boundary: 'usecase', control: 'usecase', entity: 'usecase',
  action: 'behavior', objectnode: 'behavior', state: 'behavior', initial: 'behavior', final: 'behavior', flowfinal: 'behavior', decision: 'behavior', fork: 'behavior', history: 'behavior',
  note: 'note',
};
const catOf = (s: SymbolDef): Cat => (s.kind === 'uml' || s.kind === 'zone' ? UML_CAT[s.stereotype] ?? 'struct' : s.kind);

/** Grupos de conectores, como en la especificación. */
const CONN_GROUPS: [string, ConnectorType[]][] = [
  [t('Flujo'), ['sync', 'webhook', 'data', 'event', 'external', 'publish']],
  [t('IA'), ['tool', 'retrieve', 'stream', 'delegate']],
  [t('Relaciones de UML'), ['association', 'navigation', 'aggregation', 'composition', 'generalization', 'realization', 'dependency', 'assembly', 'include', 'extend', 'anchor']],
  [t('Secuencia, actividad y estados'), ['async', 'reply', 'create', 'flow', 'transition']],
];

type FamilyId = 'all' | 'system' | 'ai' | 'class' | 'behavior';
interface Family {
  id: FamilyId;
  name: string;
  icon: IconName;
  /** Tipos de diagrama que reúne; un elemento entra si se usa en alguno. */
  diagrams?: readonly DiagramType[];
  /** Piezas que entran aunque su diagrama no esté en la lista (los fragmentos viven en secuencia). */
  extra?: readonly string[];
  /** Categorías que van primero. */
  first?: readonly Cat[];
  conns?: readonly ConnectorType[];
}
const FAMILIES: Family[] = [
  { id: 'all', name: t('Todo el catálogo'), icon: 'catalog' },
  { id: 'system', name: t('Sistema: arquitectura y despliegue'), icon: 'server', diagrams: ['architecture', 'deployment', 'component'], first: ['people', 'service', 'data'],
    conns: ['sync', 'webhook', 'data', 'event', 'external', 'publish', 'assembly', 'dependency'] },
  { id: 'ai', name: t('Agentes e IA'), icon: 'robot', diagrams: ['ai'], first: ['ai'], conns: ['tool', 'retrieve', 'stream', 'delegate', 'sync', 'event'] },
  { id: 'class', name: t('Clases'), icon: 'class-box', diagrams: ['class'], first: ['struct'],
    conns: ['association', 'navigation', 'aggregation', 'composition', 'generalization', 'realization', 'dependency', 'anchor'] },
  { id: 'behavior', name: t('Comportamiento: casos de uso, actividad, estados y secuencia'), icon: 'flow', diagrams: ['usecase', 'activity', 'state', 'robustness'], extra: ['zone:fragment'], first: ['behavior', 'usecase'],
    conns: ['association', 'include', 'extend', 'generalization', 'flow', 'transition', 'async', 'reply', 'create', 'anchor'] },
];

/** Un elemento o una zona de la biblioteca. */
interface Item {
  id: string;
  name: string;
  /** Estereotipo, como «ai:agent»; las zonas no llevan. */
  note: string;
  search: string;
  cat: Cat | 'zone';
  diagrams: readonly DiagramType[];
  glyph: ReactNode;
  drag: { kind: 'node' | 'zone'; value: string };
}

const ITEMS: Item[] = [
  ...SYMBOLS.map((s): Item => ({
    id: s.stereotype, name: s.name, note: `«${s.stereotype}»`, search: `${s.name} ${s.stereotype} ${s.extends} ${s.description}`,
    cat: catOf(s), diagrams: s.diagrams, glyph: <ElementGlyph stereotype={s.stereotype} />, drag: { kind: 'node', value: s.stereotype },
  })),
  ...ZONE_KINDS.map((k): Item => ({
    id: `zone:${k}`, name: ZONES[k], note: t('zona'), search: `${ZONES[k]} zona`,
    cat: 'zone', diagrams: ZONE_FACETS[k].diagrams, glyph: <ZoneGlyph kind={k} />, drag: { kind: 'zone', value: k },
  })),
];

/** Escala de la vista al arrastrar respecto al tamaño final en el lienzo. */
const GHOST = 0.85;

type View = 'grid' | 'list';
interface Prefs { family: FamilyId; view: View }
const KEY = 'euml-library';
const load = (): Prefs => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { family: FAMILIES.some((f) => f.id === p.family) ? p.family : 'all', view: p.view === 'list' ? 'list' : 'grid' };
  } catch { return { family: 'all', view: 'grid' }; }
};

/** Contorno del panel: sube a la derecha de la isla del menú con un hueco parejo alrededor de ella. */
function useShell() {
  const ref = useRef<HTMLElement>(null);
  const [shape, setShape] = useState<{ d: string; tabsLeft: number; tabsHeight: number }>({ d: '', tabsLeft: 0, tabsHeight: 44 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const isl = document.querySelector<HTMLElement>('.isl.tl');
    const draw = () => {
      const W = el.offsetWidth, H = el.offsetHeight, r = 12, g = 8;
      const a = el.getBoundingClientRect(), b = isl?.getBoundingClientRect();
      // Sin la isla al lado (pantallas chicas) el panel es una caja simple con las pestañas arriba.
      if (!isl || !b || b.bottom + g <= a.top || b.left < a.left - 1) {
        setShape({ d: `M${r} .5H${W - r}A${r} ${r} 0 0 1 ${W} ${r}V${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}H${r}A${r} ${r} 0 0 1 0 ${H - r}V${r}A${r} ${r} 0 0 1 ${r} .5Z`, tabsLeft: 0, tabsHeight: 44 });
        return;
      }
      const iw = b.right - a.left, ih = b.bottom - a.top, ri = parseFloat(getComputedStyle(isl).borderBottomRightRadius) || 10, x0 = iw + g, bt = ih + g, R = ri + g;
      setShape({
        d: `M${x0 + r} .5H${W - r}A${r} ${r} 0 0 1 ${W} ${r}V${H - r}A${r} ${r} 0 0 1 ${W - r} ${H}H${r}A${r} ${r} 0 0 1 0 ${H - r}V${bt + r}A${r} ${r} 0 0 1 ${r} ${bt}H${iw - ri}A${R} ${R} 0 0 0 ${x0} ${ih - ri}V${r}A${r} ${r} 0 0 1 ${x0 + r} .5Z`,
        tabsLeft: x0, tabsHeight: ih,
      });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    if (isl) ro.observe(isl);
    addEventListener('resize', draw);
    draw();
    return () => { ro.disconnect(); removeEventListener('resize', draw); };
  }, []);
  return { ref, shape };
}

/**
 * Vista al arrastrar: la pieza dibujada con el mismo motor que el lienzo (así todos los íconos guardan su proporción),
 * con el punto donde caerá (el centro del ícono, o el de la zona) justo bajo el puntero.
 */
function GhostPiece({ item, x, y, scale }: { item: Item; x: number; y: number; scale: number }) {
  const doc = useMemo(() => {
    const d = emptyDocument();
    if (item.drag.kind === 'node') {
      const def = symbolOf(item.drag.value);
      const name = def?.shape === 'note' ? t('Escribe aquí la nota') : def?.shape === 'classifier' || def?.shape === 'usecase' ? def.name : (def?.name ?? t('nodo')).toLowerCase();
      d.model.elements.g = { stereotype: item.drag.value, name };
      d.views.main!.nodes.g = { x: 0, y: 0 };
    } else {
      const k = item.drag.value as ZoneKind, info = ZONE_INFO[k];
      d.model.zones.g = { kind: k, title: info.title, subtitle: info.subtitle, contains: [] };
      d.views.main!.zones.g = { x: -160, y: -100, w: 320, h: 200 };
    }
    return d;
  }, [item]);
  const vb = useMemo(() => bounds(doc, doc.views.main!, { pad: 4 }), [doc]);
  return (
    <div className="lib-ghost" style={{ left: x + vb.x * scale, top: y + vb.y * scale, width: vb.w * scale, height: vb.h * scale }} aria-hidden="true">
      <Diagram doc={doc} viewBox={vb} legend={false} />
    </div>
  );
}

export function Library({ center }: { center: () => { x: number; y: number } }) {
  const [q, setQ] = useState('');
  const [p, setP] = useState<Prefs>(load);
  const tool = useEditor((s) => s.tool);
  const connectorType = useEditor((s) => s.connectorType);
  const stamp = useEditor((s) => s.stamp);
  // El clic simple espera un momento por si llega el doble clic, para no agregar dos piezas antes de fijarla.
  const clickTimer = useRef(0);
  const { addNode, addZone, set, setTool } = useEditor.getState();
  const { ref, shape } = useShell();
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sin almacenamiento */ } }, [p]);

  const query = q.trim().toLowerCase();
  // Al buscar se busca en todo el catálogo, para que nada quede escondido por la pestaña elegida.
  const fam = query ? FAMILIES[0]! : FAMILIES.find((f) => f.id === p.family)!;
  const inFamily = (i: Item) => !fam.diagrams || i.diagrams.some((d) => fam.diagrams!.includes(d)) || !!fam.extra?.includes(i.id);
  const visible = ITEMS.filter((i) => inFamily(i) && (!query || i.search.toLowerCase().includes(query)));
  const cats = [...(fam.first ?? []), ...CATS.filter((c) => !fam.first?.includes(c))];
  const sections = cats.map((c) => [CAT_NAMES[c], visible.filter((i) => i.cat === c)] as const).filter(([, list]) => list.length);
  const zones = visible.filter((i) => i.cat === 'zone');
  const connMatch = (t: ConnectorType) => { const c = CONNECTORS.find((x) => x.type === t)!; return !query || `${c.name} ${c.op} ${c.description}`.toLowerCase().includes(query); };
  const connGroups: [string, ConnectorType[]][] = (fam.conns ? [['', [...fam.conns]] as [string, ConnectorType[]]] : CONN_GROUPS)
    .map(([n, list]) => [n, list.filter(connMatch)] as [string, ConnectorType[]]).filter(([, list]) => list.length);
  const nConns = connGroups.reduce((n, [, list]) => n + list.length, 0);
  // Lo que se busca y no existe dice qué símbolo falta: se anota cuando la persona deja de escribir.
  const missed = query.length >= 3 && !visible.length && !nConns ? query.slice(0, 40) : '';
  useEffect(() => {
    if (!missed) return;
    const timer = setTimeout(() => track('palette_miss', { q: missed }), 1500);
    return () => clearTimeout(timer);
  }, [missed]);

  const add = (i: Item) => {
    const c = center();
    // Al tocar varias seguidas no caen una sobre otra: cada una busca el siguiente lugar libre a la derecha y abajo.
    if (isCompact() && i.drag.kind === 'node') {
      const st = useEditor.getState(), taken = Object.values(st.doc.views[st.viewId]!.nodes), x0 = c.x, y0 = c.y;
      for (let k = 1; k < 40 && taken.some((n) => Math.abs(n.x - c.x) < 90 && Math.abs(n.y - c.y) < 90); k++) {
        c.x = x0 + (k % 3) * 130;
        if (k % 3 === 0) c.y += 130;
      }
      // La vista la sigue: la pieza nueva siempre queda en el centro de lo visible.
      set({ camera: { ...st.camera, x: st.camera.x + c.x - x0, y: st.camera.y + c.y - y0 } });
    }
    if (i.drag.kind === 'node') addNode(i.drag.value, c.x, c.y);
    else addZone(i.drag.value as ZoneKind, { x: c.x - 160, y: c.y - 100, w: 320, h: 200 });
  };
  // Arrastre propio (no el del navegador): sin cursor de prohibido y con una vista limpia de la pieza, a la escala del lienzo.
  const [ghost, setGhost] = useState<{ item: Item; x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const startDrag = (i: Item, e: ReactPointerEvent) => {
    dragged.current = false;
    // Con el dedo el arrastre desplaza la lista; la pieza se agrega con un toque.
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const sx = e.clientX, sy = e.clientY;
    let on = false;
    const move = (m: PointerEvent) => {
      if (!on && Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return;
      on = true;
      dragged.current = true;
      setGhost({ item: i, x: m.clientX, y: m.clientY });
    };
    const stop = (u: PointerEvent, drop: boolean) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
      if (!on) return;
      setGhost(null);
      const canvas = drop ? document.elementFromPoint(u.clientX, u.clientY)?.closest('.canvas') : null;
      if (!canvas) return;
      const r = canvas.getBoundingClientRect(), cam = useEditor.getState().camera;
      const x = cam.x + (u.clientX - r.left) / cam.zoom, y = cam.y + (u.clientY - r.top) / cam.zoom;
      if (i.drag.kind === 'node') addNode(i.drag.value, x, y);
      else addZone(i.drag.value as ZoneKind, { x: x - 160, y: y - 100, w: 320, h: 200 });
    };
    const onUp = (u: PointerEvent) => stop(u, true);
    const onCancel = (u: PointerEvent) => stop(u, false);
    addEventListener('pointermove', move);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
  };
  const zoom = useEditor((s) => s.camera.zoom);

  const piece = (i: Item) => (
    <button
      key={i.id}
      className={p.view === 'grid' ? 'li' : 'lrow'}
      type="button"
      title={p.view === 'grid' ? `${i.name} ${i.note}` : undefined}
      onPointerDown={(e) => startDrag(i, e)}
      // Sin tomar el foco al hacer clic: así Supr o Retroceso en el lienzo no encienden el anillo de foco de la pieza.
      onMouseDown={(e) => e.preventDefault()}
      aria-pressed={stamp?.kind === i.drag.kind && stamp.value === i.drag.value}
      onClick={() => {
        // Un arrastre termina con un clic que no cuenta.
        if (dragged.current) { dragged.current = false; return; }
        clearTimeout(clickTimer.current);
        // Con una pieza fija, clic en ella solo la suelta; clic en otra la suelta y hace el clic normal de esa.
        if (stamp) {
          const same = stamp.kind === i.drag.kind && stamp.value === i.drag.value;
          setTool('select');
          if (same) return;
        }
        clickTimer.current = window.setTimeout(() => add(i), 220);
      }}
      onDoubleClick={() => {
        clearTimeout(clickTimer.current);
        setTool('select');
        set({ stamp: { kind: i.drag.kind, value: i.drag.value, name: i.name } });
      }}
    >
      {stamp?.kind === i.drag.kind && stamp.value === i.drag.value && <Ic k="lock" className="li-lock" />}
      {i.glyph}
      {p.view === 'grid' ? <span>{i.name}</span> : <span>{i.name}<small>{i.note}</small></span>}
    </button>
  );
  const head = (title: string, n: number) => <h6 key={`h:${title}`}>{title}<small>{n}</small></h6>;

  return (
    <aside ref={ref} className="lib" aria-label={t('Biblioteca')} style={{ '--tabs-left': `${shape.tabsLeft}px`, '--tabs-h': `${shape.tabsHeight}px` } as CSSProperties}>
      <svg className="lib-bg" aria-hidden="true"><path d={shape.d} /></svg>
      <div className="lib-tabs" role="tablist" aria-label={t('Familias de diagrama')}>
        {FAMILIES.map((f) => (
          <button key={f.id} className="ib" type="button" role="tab" aria-selected={p.family === f.id} aria-pressed={p.family === f.id} aria-label={f.name} title={f.name} onClick={() => setP({ ...p, family: f.id })}>
            <Ic k={f.icon} />
          </button>
        ))}
      </div>
      <div className="lib-body">
        <div className="lib-top">
          <div className="srch">
            <Ic k="search" />
            <input type="search" placeholder={t('Buscar')} aria-label={t('Buscar en la biblioteca')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="lib-view" role="group" aria-label={t('Vista')}>
            <button type="button" aria-pressed={p.view === 'grid'} aria-label={t('Cuadrícula')} title={t('Cuadrícula')} onClick={() => setP({ ...p, view: 'grid' })}><Ic k="view-grid" /></button>
            <button type="button" aria-pressed={p.view === 'list'} aria-label={t('Lista')} title={t('Lista')} onClick={() => setP({ ...p, view: 'list' })}><Ic k="view-list" /></button>
          </div>
        </div>
        <ScrollArea className={p.view === 'grid' ? 'lib-grid' : 'lib-grid list'}>
          {/* En una familia los elementos van juntos; en el catálogo completo, por categoría. */}
          {fam.diagrams
            ? visible.some((i) => i.cat !== 'zone') && [head(t('Elementos'), visible.length - zones.length), ...sections.flatMap(([, list]) => list.map(piece))]
            : sections.flatMap(([title, list]) => [head(title, list.length), ...list.map(piece)])}
          {zones.length > 0 && [head(t('Zonas'), zones.length), ...zones.map(piece)]}
          {nConns > 0 && [
            head(t('Conectores'), nConns),
            <div key="conns" className="lib-conns">
              {connGroups.map(([group, list]) => [
                group && <p key={`g:${group}`} className="lib-csub">{group}</p>,
                ...list.map((t) => {
                  const c = CONNECTORS.find((x) => x.type === t)!;
                  return (
                    <button key={`${group}:${t}`} className="prow" type="button" aria-pressed={tool === 'connect' && connectorType === t} title={c.description}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        // Clic: un conector. Doble clic: queda fijo para trazar varios. Con algo fijo, clic en el mismo lo suelta
                        // y clic en otro lo suelta y elige ese conector para un solo trazo.
                        if (stamp?.kind === 'edge' && stamp.value === t) { setTool('select'); return; }
                        setTool('connect');
                        set({ connectorType: t });
                      }}
                      onDoubleClick={() => { setTool('connect'); set({ connectorType: t, stamp: { kind: 'edge', value: t, name: c.name } }); }}>
                      {stamp?.kind === 'edge' && stamp.value === t && <Ic k="lock" className="li-lock" />}
                      <svg className="euml cs" viewBox="0 0 48 16" aria-hidden="true"><LegendSample item={t} /></svg>
                      <span>{c.name}</span>
                    </button>
                  );
                }),
              ])}
            </div>,
          ]}
          {!visible.length && !nConns && (
            <div className="lib-empty">
              <p>{t('Nada coincide con "')}{q}".</p>
              <button className="sbtn" type="button" onClick={() => setQ('')}>{t('Borrar la búsqueda')}</button>
            </div>
          )}
        </ScrollArea>
      </div>
      {ghost && createPortal(<GhostPiece item={ghost.item} x={ghost.x} y={ghost.y} scale={zoom * GHOST} />, document.body)}
    </aside>
  );
}
