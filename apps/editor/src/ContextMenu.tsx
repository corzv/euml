// Menú de clic derecho sobre el lienzo: lo más usado del panel de propiedades en pequeño (nombre, tipo, presentación),
// el orden de capas y las acciones de la pieza. Sobre el lienzo vacío ofrece ajustar la vista y elegir todo.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PRESENTATION_NAMES, PRESENTATIONS, ZONES, connectorOf, symbolOf, type Presentation } from '@euml/core';
import { Ic, type IconName } from './icons';
import { ElementGlyph, ZoneGlyph } from './Library';
import { CONNECTOR_OPTIONS, ZONE_OPTIONS } from './Properties';
import { useEditor, type LayerOp } from './store';
import { Select, type Option } from './ui';
import { canonicalPresentation, presentationsFor, presentationsForAll } from './presentations';
import { t } from './i18n';

type Follow = Presentation | 'view';
const PRESENT_OPTIONS: Option<Follow>[] = [
  { value: 'view', label: t('Igual que el diagrama') },
  ...PRESENTATIONS.map((p) => ({ value: p, label: PRESENTATION_NAMES[p] })),
];

const LAYERS: [LayerOp, string, IconName, string][] = [
  ['front', t('Traer al frente'), 'chevron-down', 'Ctrl Shift ]'],
  ['forward', t('Traer adelante'), 'chevron-down', 'Ctrl ]'],
  ['backward', t('Enviar atrás'), 'chevron-down', 'Ctrl ['],
  ['back', t('Enviar al fondo'), 'chevron-down', 'Ctrl Shift ['],
];

export function ContextMenu({ x, y, onClose, onFit }: { x: number; y: number; onClose: () => void; onFit: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ x, y });
  const doc = useEditor((s) => s.doc);
  const viewId = useEditor((s) => s.viewId);
  const selection = useEditor((s) => s.selection);
  const group = useEditor((s) => s.group);
  const ed = useEditor.getState;
  const view = doc.views[viewId]!;
  const edit = (fn: Parameters<ReturnType<typeof ed>['change']>[0]) => ed().change(fn, false);

  // Se acomoda dentro de la ventana: si no cabe abajo o a la derecha, se abre hacia el otro lado.
  useLayoutEffect(() => {
    const r = box.current!.getBoundingClientRect();
    setAt({ x: x + r.width > innerWidth - 8 ? Math.max(8, x - r.width) : x, y: y + r.height > innerHeight - 8 ? Math.max(8, innerHeight - r.height - 8) : y });
  }, [x, y]);

  // Se cierra al hacer clic fuera (salvo en la lista de un selector del propio menú), con Esc o con la rueda.
  useEffect(() => {
    const inside = (t: EventTarget | null) => t instanceof Node && (box.current?.contains(t) || (t instanceof Element && !!t.closest('.selpop')));
    const away = (e: Event) => { if (!inside(e.target)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('pointerdown', away, true);
    addEventListener('wheel', away, { capture: true, passive: true });
    addEventListener('keydown', key, true);
    addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      removeEventListener('wheel', away, true);
      removeEventListener('keydown', key, true);
      removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const row = (key: string, icon: ReactNode, label: string, run: () => void, kbd?: string, danger?: boolean) => (
    <button key={key} className={danger ? 'prow danger' : 'prow'} type="button" onClick={() => { run(); onClose(); }}>
      {icon}<span>{label}</span>{kbd && <kbd>{kbd}</kbd>}
    </button>
  );
  const layers = (
    <>
      <h6 className="poph">{t('Capa')}</h6>
      {LAYERS.map(([op, label, icon, kbd]) => row(op, <Ic k={icon} className={`uic lay-${op}`} />, label, () => ed().reorder(op), kbd))}
      {view.order && row('auto', <Ic k="undo" />, t('Orden automático'), () => ed().resetOrder())}
    </>
  );
  const remove = row('del', <Ic k="trash" />, t('Eliminar'), () => ed().removeSelected(), t('Supr'), true);

  let body: ReactNode;
  if (group) {
    const n = group.nodes.length + group.zones.length + group.edges.length;
    body = (
      <>
        <div className="ctx-head"><ElementGlyph stereotype="package" /><b>{n} {t('piezas elegidas')}</b></div>
        {(() => {
          const nodes = group.nodes.filter((id) => doc.model.elements[id] && doc.model.elements[id]!.stereotype !== 'note' && presentationsFor(doc.model.elements[id]!.stereotype).length > 1);
          const choices = presentationsForAll(nodes.map((id) => doc.model.elements[id]!.stereotype));
          const own = nodes.map((id) => view.nodes[id]?.presentation ?? 'view');
          const routes = group.edges.map((id) => view.edges[id]?.route ?? 'auto');
          const route = routes.every((r) => r === routes[0]) ? routes[0] : null;
          return (
            <>
              {nodes.length > 0 && (
                <div className="ctx-fields">
                  <Select label={t('Presentación')} compact value={own.every((p) => p === own[0]) ? own[0]! : 'view'} options={PRESENT_OPTIONS.filter((o) => o.value === 'view' || choices.includes(o.value as Presentation))}
                    onChange={(p) => ed().setPresentationMany(nodes, p === 'view' ? undefined : p)} />
                </div>
              )}
              {group.edges.length > 0 && view.kind !== 'sequence' && (
                <>
                  <hr />
                  <h6 className="poph">{t('Trazo')}</h6>
                  <button className="prow" type="button" aria-pressed={route === 'auto'} onClick={() => { ed().setRouteMany(group.edges, 'auto'); onClose(); }}><Ic k="connect" /><span>{t('Automático')}</span></button>
                  <button className="prow" type="button" aria-pressed={route === 'direct'} onClick={() => { ed().setRouteMany(group.edges, 'direct'); onClose(); }}><Ic k="link" /><span>{t('Directo')}</span></button>
                </>
              )}
            </>
          );
        })()}
        <hr />
        {layers}
        <hr />
        {remove}
      </>
    );
  } else if (selection?.kind === 'node' && doc.model.elements[selection.id]) {
    const id = selection.id;
    const el = doc.model.elements[id]!;
    const def = symbolOf(el.stereotype);
    const own = view.nodes[id]?.presentation;
    body = (
      <>
        <div className="ctx-head"><ElementGlyph stereotype={el.stereotype} /><b>{def?.name ?? t('Nodo')}</b><small>«{el.stereotype}»</small></div>
        <div className="ctx-fields">
          {def?.shape !== 'note' && (
            <input type="text" aria-label={t('Nombre')} value={el.name} onFocus={() => ed().checkpoint()} onChange={(e) => edit((d) => { d.model.elements[id]!.name = e.target.value; })} />
          )}
          {def?.shape !== 'note' && presentationsFor(el.stereotype).length > 1 && (
            <Select label={t('Presentación')} compact value={own ? canonicalPresentation(el.stereotype, own) : 'view'}
              options={PRESENT_OPTIONS.filter((o) => o.value === 'view' || presentationsFor(el.stereotype).includes(o.value as Presentation))}
              onChange={(p) => ed().change((_, v) => { const node = v.nodes[id]; if (node) node.presentation = p === 'view' ? undefined : p; })} />
          )}
        </div>
        <hr />
        {layers}
        <hr />
        {row('dup', <Ic k="copy" />, t('Duplicar'), () => ed().duplicate(), 'Ctrl D')}
        {remove}
      </>
    );
  } else if (selection?.kind === 'edge' && doc.model.connectors[selection.id]) {
    const id = selection.id;
    const c = doc.model.connectors[id]!;
    const def = connectorOf(c.type);
    body = (
      <>
        <div className="ctx-head"><Ic k="connect" /><b>{def?.name ?? t('Conector')}</b><small>{doc.model.elements[c.from]?.name ?? '?'} a {doc.model.elements[c.to]?.name ?? '?'}</small></div>
        <div className="ctx-fields">
          <Select label={t('Tipo de línea')} compact value={c.type} options={CONNECTOR_OPTIONS} onChange={(t) => ed().change((d) => { d.model.connectors[id]!.type = t; })} />
          <input type="text" aria-label={t('Etiqueta')} placeholder={def?.keyword ?? 'etiqueta'} value={c.label ?? ''} onFocus={() => ed().checkpoint()} onChange={(e) => edit((d) => { d.model.connectors[id]!.label = e.target.value || undefined; })} />
        </div>
        <hr />
        {layers}
        <hr />
        <h6 className="poph">{t('Trazo')}</h6>
        <button className="prow" type="button" aria-pressed={view.edges[id]?.route !== 'direct'} onClick={() => { ed().setRoute(id, 'auto'); onClose(); }}><Ic k="connect" /><span>{t('Automático')}</span></button>
        <button className="prow" type="button" aria-pressed={view.edges[id]?.route === 'direct'} onClick={() => { ed().setRoute(id, 'direct'); onClose(); }}><Ic k="link" /><span>{t('Directo')}</span></button>
        {(view.edges[id]?.waypoints?.length ?? 0) > 0 && row('flat', <Ic k="undo" />, t('Quitar dobleces'), () => ed().clearBends(id))}
        <hr />
        {row('swap', <Ic k="swap" />, t('Invertir dirección'), () => ed().change((d) => { const k = d.model.connectors[id]!; [k.from, k.to, k.fromEnd, k.toEnd] = [k.to, k.from, k.toEnd, k.fromEnd]; }))}
        {remove}
      </>
    );
  } else if (selection?.kind === 'zone' && doc.model.zones[selection.id]) {
    const id = selection.id;
    const z = doc.model.zones[id]!;
    body = (
      <>
        <div className="ctx-head"><ZoneGlyph kind={z.kind} w={24} h={24} /><b>{ZONES[z.kind]}</b><small>{z.contains.length} {t('dentro')}</small></div>
        <div className="ctx-fields">
          <input type="text" aria-label={t('Título')} value={z.title} onFocus={() => ed().checkpoint()} onChange={(e) => edit((d) => { d.model.zones[id]!.title = e.target.value; })} />
          <Select label={t('Tipo de zona')} compact value={z.kind} options={ZONE_OPTIONS} onChange={(k) => ed().change((d) => { d.model.zones[id]!.kind = k; })} />
        </div>
        <hr />
        {layers}
        <hr />
        {remove}
      </>
    );
  } else {
    // Lienzo vacío.
    body = (
      <>
        {row('all', <Ic k="select" />, t('Elegir todo'), () => ed().selectGroup({ nodes: Object.keys(view.nodes), zones: Object.keys(view.zones), edges: Object.keys(doc.model.connectors) }), 'Ctrl A')}
        {row('fit', <Ic k="fit" />, t('Ajustar a la pantalla'), onFit, 'Shift 1')}
        {view.order && row('auto', <Ic k="undo" />, t('Orden automático de capas'), () => ed().resetOrder())}
      </>
    );
  }

  return (
    <div ref={box} className="isl pop ctx" role="menu" aria-label={t('Acciones')} style={{ left: at.x, top: at.y }} onContextMenu={(e) => e.preventDefault()}>
      {body}
    </div>
  );
}
