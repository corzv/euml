// Panel derecho: propiedades de lo seleccionado (o del diagrama) y la lista de elementos.
// Al enfocar un campo se guarda un paso de historial; lo que se escribe después no apila uno por tecla.
import { useState, type ReactNode } from 'react';
import {
  COMPARTMENT_NAMES, CONNECTORS, PRESENTATION_NAMES, ZONE_INFO, ZONE_KINDS, ZONES, connectorOf, mainView, symbolOf,
  type ConnectorType, type Presentation, type ZoneKind,
} from '@euml/core';
import { LegendSample } from '@euml/react';
import { Ic } from './icons';
import { ElementGlyph, ZoneGlyph } from './Library';
import { useEditor } from './store';
import { PresentationPicker, Section, Select, Switch, type Option } from './ui';
import { MemberList } from './Members';
import { canonicalPresentation, presentationsFor, presentationsForAll } from './presentations';
import { t } from './i18n';

function Field({ label, value, onChange, placeholder, mono }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; mono?: boolean }) {
  return (
    <label className="fld">
      <span>{label}</span>
      <input type="text" className={mono ? 'mono' : undefined} value={value} placeholder={placeholder} onFocus={() => useEditor.getState().checkpoint()} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Un miembro por renglón, como se escribe en UML: + pagar(): void. */
function Lines({ label, value, onChange, placeholder }: { label: string; value: readonly string[]; onChange: (v: string[] | undefined) => void; placeholder?: string }) {
  return (
    <label className="fld">
      <span>{label}</span>
      <textarea
        rows={Math.min(8, Math.max(3, value.length + 1))}
        value={value.join('\n')}
        placeholder={placeholder}
        spellCheck={false}
        onFocus={() => useEditor.getState().checkpoint()}
        onChange={(e) => { const lines = e.target.value.split('\n'); onChange(lines.some((l) => l.trim()) ? lines : undefined); }}
        onBlur={(e) => { const lines = e.target.value.split('\n').map((l) => l.trimEnd()).filter(Boolean); onChange(lines.length ? lines : undefined); }}
      />
    </label>
  );
}

/** Un dato que no se edita aquí, con su etiqueta. */
const Info = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="fld"><span>{label}</span><code className="ro">{children}</code></div>
);

const PLACEHOLDER = { attributes: '- id: UUID\n- total: Money', operations: '+ pagar(): void', literals: t('PENDIENTE\nPAGADO'), activities: 'entry / avisar\ndo / esperar pago' } as const;

const PRESENTATION_HINT: Record<Presentation, string> = {
  icon: t('El ícono de eUML con su nombre y estereotipo.'),
  decoration: t('La caja UML de su metaclase con el ícono pequeño en la esquina.'),
  label: t('La caja UML con el estereotipo escrito, como en StarUML.'),
  none: t('UML puro: la caja de su metaclase, sin estereotipo.'),
};

function Head({ glyph, title, sub }: { glyph: ReactNode; title: string; sub: string }) {
  return <div className="selhead">{glyph}<div><b>{title}</b><span>{sub}</span></div></div>;
}

const EdgeGlyph = ({ type, w = 36, h = 12 }: { type: ConnectorType; w?: number; h?: number }) => (
  <svg className="euml cs" viewBox="0 0 48 16" style={{ width: w, height: h }} aria-hidden="true"><LegendSample item={type} /></svg>
);

/** Tipos de conector con su trazo, agrupados en eUML y UML, como en el menú de la barra. */
export const CONNECTOR_OPTIONS: Option<ConnectorType>[] = CONNECTORS.map((t) => ({
  value: t.type, label: t.name, group: t.uml ? 'UML' : 'eUML', glyph: <EdgeGlyph type={t.type} />,
}));
type Canvas = 'free' | 'sequence';
const CANVAS_OPTIONS: Option<Canvas>[] = [
  { value: 'free', label: t('Libre') },
  { value: 'sequence', label: t('Secuencia') },
];
const CANVAS_HINT: Record<Canvas, string> = {
  free: t('Cada elemento va donde lo dejes y los conectores buscan su ruta.'),
  sequence: t('Los participantes van en una fila con su línea de vida y los conectores son mensajes de arriba hacia abajo.'),
};

export const ZONE_OPTIONS: Option<ZoneKind>[] = ZONE_KINDS.map((k) => ({ value: k, label: ZONES[k], glyph: <ZoneGlyph kind={k} w={36} h={14} /> }));

export function Properties() {
  const [tab, setTab] = useState<'props' | 'els'>('props');
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const group = useEditor((s) => s.group);
  const legend = useEditor((s) => s.panels.legend);
  const { change, select, removeSelected, duplicate, set, panels } = useEditor.getState();
  const edit = (fn: Parameters<typeof change>[0]) => change(fn, false);
  const { elements, connectors, zones } = doc.model;
  const view = mainView(doc);

  const actions = (extra?: ReactNode, copy = true) => (
    <div className="btnrow">
      {extra}
      {copy && <button className="sbtn" type="button" onClick={duplicate}><Ic k="copy" />{t('Duplicar')}</button>}
      <button className="sbtn danger" type="button" onClick={removeSelected}><Ic k="trash" />{t('Eliminar')}</button>
    </div>
  );

  let body: ReactNode;
  if (tab === 'els') {
    const row = (kind: 'node' | 'edge' | 'zone', id: string, glyph: ReactNode, text: string) => (
      <button key={id} className="erow" type="button" aria-pressed={selection?.id === id} onClick={() => select({ kind, id })}>
        {glyph}<span>{text}</span>
      </button>
    );
    const zs = Object.entries(zones), ns = Object.entries(elements), cs = Object.entries(connectors);
    body = (
      <div className="elist">
        {zs.length > 0 && <h6>{t('Zonas')} <small>{zs.length}</small></h6>}
        {zs.map(([id, z]) => row('zone', id, <ZoneGlyph kind={z.kind} w={22} h={22} />, z.title))}
        {ns.length > 0 && <h6>{t('Nodos')} <small>{ns.length}</small></h6>}
        {ns.map(([id, el]) => row('node', id, <ElementGlyph stereotype={el.stereotype} />, el.name || t('sin nombre')))}
        {cs.length > 0 && <h6>{t('Conectores')} <small>{cs.length}</small></h6>}
        {cs.map(([id, c]) => row('edge', id, <EdgeGlyph type={c.type} />, `${elements[c.from]?.name ?? '?'} a ${elements[c.to]?.name ?? '?'}`))}
        {!zs.length && !ns.length && <p className="stats">{t('El lienzo está vacío. Arrastra un elemento desde la biblioteca.')}</p>}
      </div>
    );
  } else if (group) {
    // Varias piezas elegidas con el recuadro: cuántas son y la opción de borrarlas juntas.
    const n = group.nodes.length + group.zones.length + group.edges.length;
    const parts = [[group.nodes.length, t('nodo'), t('nodos')], [group.zones.length, t('zona'), t('zonas')], [group.edges.length, t('conector'), t('conectores')]] as const;
    body = (
      <>
        <Head glyph={<ElementGlyph stereotype="package" />} title={`${n} piezas elegidas`} sub={parts.filter(([k]) => k).map(([k, one, many]) => `${k} ${k === 1 ? one : many}`).join(', ')} />
        {(() => {
          // Presentación y trazo de todo lo elegido: si todos coinciden se marca la opción; si no, ninguna.
          const st = useEditor.getState();
          const nodes = group.nodes.filter((id) => elements[id] && elements[id]!.stereotype !== 'note' && presentationsFor(elements[id]!.stereotype).length > 1);
          const choices = presentationsForAll(nodes.map((id) => elements[id]!.stereotype));
          const own = nodes.map((id) => view.nodes[id]?.presentation);
          const same = own.every((p) => p === own[0]);
          const inherited = view.presentation ?? 'icon';
          const routesOf = group.edges.map((id) => view.edges[id]?.route ?? 'auto');
          const route = routesOf.every((r) => r === routesOf[0]) ? routesOf[0] : null;
          return (
            <>
              {nodes.length > 0 && (
                <Section title={t('Presentación')}>
                  <Switch checked={own.every((p) => !p)} onChange={(follow) => st.setPresentationMany(nodes, follow ? undefined : (same && own[0]) || inherited)}>{t('Igual que el diagrama')}</Switch>
                  <PresentationPicker value={(same && own[0]) || inherited} muted={!same || !own[0]} options={choices} onChange={(p) => st.setPresentationMany(nodes, p)} />
                  <p className="hint">{same ? t('Se aplica a los {0} nodos elegidos.', nodes.length) : t('Los nodos elegidos tienen presentaciones distintas; elige una para todos.')}</p>
                </Section>
              )}
              {group.edges.length > 0 && view.kind !== 'sequence' && (
                <Section title={t('Trazo')}>
                  <div className="segc" role="group" aria-label={t('Trazo')}>
                    <button type="button" aria-pressed={route === 'auto'} onClick={() => st.setRouteMany(group.edges, 'auto')}>{t('Automático')}</button>
                    <button type="button" aria-pressed={route === 'direct'} onClick={() => st.setRouteMany(group.edges, 'direct')}>{t('Directo')}</button>
                  </div>
                  <p className="hint">{route ? t('Se aplica a los {0} conectores elegidos.', group.edges.length) : t('Hay conectores de los dos trazos; elige uno para todos.')}</p>
                </Section>
              )}
            </>
          );
        })()}
        <Section>
          <p className="hint">{t('Arrastra cualquiera de ellas para moverlas juntas. Mayúsculas y clic suma o quita una pieza.')}</p>
          {actions(undefined, false)}
        </Section>
      </>
    );
  } else if (!selection) {
    const mode = view.presentation ?? 'icon';
    body = (
      <>
        <Head glyph={<ElementGlyph stereotype="package" />} title={t('Diagrama')} sub={t('{0} nodos, {1} conectores, {2} zonas', Object.keys(elements).length, Object.keys(connectors).length, Object.keys(zones).length)} />
        <Section>
          <Field label={t('Nombre')} value={doc.title} onChange={(v) => edit((d) => { d.title = v; })} />
        </Section>
        <Section title={t('Presentación de los símbolos')}>
          <PresentationPicker value={mode} onChange={(p) => change((_, v) => { v.presentation = p === 'icon' ? undefined : p; })} />
          <p className="hint">{PRESENTATION_HINT[mode]} {t('No cambia el modelo.')}</p>
        </Section>
        <Section title={t('Lienzo')}>
          <div className="fld">
            <span>{t('Tipo de lienzo')}</span>
            <Select label={t('Tipo de lienzo')} value={view.kind ?? 'free'} options={CANVAS_OPTIONS}
              onChange={(k) => change((_, v) => { v.kind = k === 'free' ? undefined : k; })} />
          </div>
          <p className="hint">{CANVAS_HINT[view.kind ?? 'free']}</p>
          <Switch checked={legend} onChange={(on) => set({ panels: { ...panels, legend: on } })}>{t('Leyenda')}</Switch>
        </Section>
      </>
    );
  } else if (selection.kind === 'node' && elements[selection.id]) {
    const el = elements[selection.id]!;
    const def = symbolOf(el.stereotype);
    const id = selection.id;
    const own = view.nodes[id]?.presentation;
    const inherited = view.presentation ?? 'icon';
    const setOwn = (p: Presentation | undefined) => change((_, v) => { const n = v.nodes[id]; if (n) n.presentation = p; });
    // Solo las presentaciones que se ven distinto en este elemento; si hay una sola, no hay nada que elegir.
    const choices = presentationsFor(el.stereotype);
    const appearance = def?.shape !== 'note' && choices.length > 1 && (
      <Section title={t('Presentación')}>
        <Switch checked={!own} onChange={(follow) => setOwn(follow ? undefined : canonicalPresentation(el.stereotype, inherited))}>{t('Igual que el diagrama')}</Switch>
        <PresentationPicker value={canonicalPresentation(el.stereotype, own ?? inherited)} muted={!own} options={choices} onChange={setOwn} />
        <p className="hint">{own ? PRESENTATION_HINT[own] : t('Sigue al diagrama: {0}. Elige otra para cambiar solo este nodo.', PRESENTATION_NAMES[inherited].toLowerCase())}</p>
      </Section>
    );
    const head = <Head glyph={<ElementGlyph stereotype={el.stereotype} />} title={def?.name ?? t('Nodo')} sub={def?.origin === 'uml' ? `UML, ${def.extends}` : `«${el.stereotype}» extiende ${def?.extends ?? 'Component'}`} />;

    body = def?.shape === 'note' ? (
      <>
        {head}
        <Section>
          <Lines label={t('Texto')} value={el.name.split('\n')} placeholder={t('Solo pagos con tarjeta')}
            onChange={(v) => edit((d) => { d.model.elements[id]!.name = (v ?? []).join('\n'); })} />
          <p className="hint">{t('Únela a lo que explica con el conector Enlace de nota.')}</p>
        </Section>
        {actions()}
      </>
    ) : def?.shape === 'classifier' || def?.shape === 'usecase' ? (
      <>
        {head}
        <Section>
          <Field label={t('Nombre')} value={el.name} onChange={(v) => edit((d) => { d.model.elements[id]!.name = v; })} />
          {(el.stereotype === 'class' || el.stereotype === 'interface') && (
            <Switch checked={!!el.abstract} onChange={(on) => change((d) => { d.model.elements[id]!.abstract = on || undefined; })}>{t('Abstracta')}</Switch>
          )}
        </Section>
        {appearance}
        {(def.compartments ?? []).length > 0 && (
          <Section title={t('Compartimentos')}>
            {(def.compartments ?? []).map((k) => {
              const text = () => <Lines label="" value={el[k] ?? []} placeholder={PLACEHOLDER[k]} onChange={(v) => edit((d) => { d.model.elements[id]![k] = v; })} />;
              if (k !== 'attributes' && k !== 'operations') return <Lines key={k} label={COMPARTMENT_NAMES[k]} value={el[k] ?? []} placeholder={PLACEHOLDER[k]} onChange={(v) => edit((d) => { d.model.elements[id]![k] = v; })} />;
              return (
                <MemberList key={k} label={COMPARTMENT_NAMES[k]} value={el[k] ?? []} operation={k === 'operations'} Text={text}
                  onChange={(v) => edit((d) => { d.model.elements[id]![k] = v; })}
                  toAssociation={(m, index) => {
                    // El tipo nombra otra clase del diagrama: el atributo pasa a ser el extremo de una asociación dirigida.
                    const typeName = m.type.replace(/[.*]$/, '').trim();
                    const target = Object.entries(elements).find(([tid, e]) => tid !== id && e.name.trim() === typeName && symbolOf(e.stereotype)?.shape === 'classifier');
                    if (!typeName || !target) return null;
                    const many = /[(.*)]$/.exec(m.type)?.[1];
                    return () => change((d) => {
                      const list = d.model.elements[id]!.attributes ?? [];
                      list.splice(index, 1);
                      d.model.elements[id]!.attributes = list.length ? list : undefined;
                      let n = Object.keys(d.model.connectors).length + 1;
                      while (`c${n}` in d.model.connectors) n++;
                      d.model.connectors[`c${n}`] = { type: 'navigation', from: id, to: target[0], toEnd: `${m.vis}${m.name}${many ? ` [${many}]` : ''}` };
                    });
                  }} />
              );
            })}
            <p className="hint">{t('Clic en el símbolo cambia la visibilidad (+ público, - privado, # protegido, ~ paquete). Enter agrega otro renglón.')}</p>
          </Section>
        )}
        <Section title={t('Notación')}>
          <Info label={t('Id')}>{id}</Info>
        </Section>
        {actions()}
      </>
    ) : (
      <>
        {head}
        <Section>
          <Field label={t('Nombre')} value={el.name} onChange={(v) => edit((d) => { d.model.elements[id]!.name = v; })} />
          <Field label={t('Host o identificador')} mono value={el.host ?? ''} placeholder="api.acme.ai" onChange={(v) => edit((d) => { d.model.elements[id]!.host = v || undefined; })} />
          <Field
            label={t('Notas, separadas con punto y coma')}
            value={(el.notes ?? []).join('; ')}
            placeholder={t('hasta dos líneas')}
            onChange={(v) => edit((d) => {
              const notes = v.split(';').map((s) => s.trim()).filter(Boolean).slice(0, 2);
              d.model.elements[id]!.notes = notes.length ? notes : undefined;
            })}
          />
          {view.kind === 'sequence' && (
            <Switch checked={!!el.destroy} onChange={(on) => change((d) => { d.model.elements[id]!.destroy = on || undefined; })}>{t('Termina con una X')}</Switch>
          )}
          {def?.stereotype === 'ai:agent' && (
            <Switch checked={!!el.loop} onChange={(on) => change((d) => { d.model.elements[id]!.loop = on || undefined; })}>{t('Bucle de razonamiento')}</Switch>
          )}
        </Section>
        {appearance}
        <Section title={t('Notación')}>
          <div className="pair">
            <Info label={t('Estereotipo')}>«{el.stereotype}»</Info>
            <Info label={t('Id')}>{id}</Info>
          </div>
        </Section>
        {actions()}
      </>
    );
  } else if (selection.kind === 'edge' && connectors[selection.id]) {
    const c = connectors[selection.id]!;
    const id = selection.id;
    const def = connectorOf(c.type);
    body = (
      <>
        <Head glyph={<EdgeGlyph type={c.type} w={36} h={14} />} title={def?.name ?? t('Conector')} sub={`${elements[c.from]?.name ?? '?'} a ${elements[c.to]?.name ?? '?'}`} />
        <Section>
          <div className="fld">
            <span>{t('Tipo de línea')}</span>
            <Select label={t('Tipo de línea')} value={c.type} options={CONNECTOR_OPTIONS} onChange={(t) => change((d) => { d.model.connectors[id]!.type = t; })} />
          </div>
          {def?.description && <p className="hint">{def.description}</p>}
          <Field label={t('Etiqueta')} value={c.label ?? ''} placeholder={def?.keyword ?? t('en minúsculas')} onChange={(v) => edit((d) => { d.model.connectors[id]!.label = v || undefined; })} />
        </Section>
        {view.kind !== 'sequence' && (
          <Section title={t('Trazo')}>
            <div className="segc" role="group" aria-label={t('Trazo')}>
              <button type="button" aria-pressed={view.edges[id]?.route !== 'direct'} onClick={() => useEditor.getState().setRoute(id, 'auto')}>{t('Automático')}</button>
              <button type="button" aria-pressed={view.edges[id]?.route === 'direct'} onClick={() => useEditor.getState().setRoute(id, 'direct')}>{t('Directo')}</button>
            </div>
            <p className="hint">{view.edges[id]?.route === 'direct' ? t('Línea recta hacia el elemento, sin importar dónde esté.') : t('Tramos horizontales y verticales que buscan su camino.')} {t('Arrastra la línea para doblarla; un doblez se quita con doble clic o al soltarlo sobre otro.')}</p>
          </Section>
        )}
        {view.kind === 'sequence' && (() => {
          // Orden de los mensajes: el mismo que usa el lienzo (order, y si falta, el de creación).
          const list = Object.entries(connectors).map(([k, x], i) => ({ k, x, i }))
            .sort((p, q) => (p.x.order ?? Infinity) - (q.x.order ?? Infinity) || p.i - q.i).map((m) => m.k);
          const at = list.indexOf(id);
          const move = (dir: -1 | 1) => change((d) => {
            const ids = [...list];
            [ids[at], ids[at + dir]] = [ids[at + dir]!, ids[at]!];
            ids.forEach((k, n) => { d.model.connectors[k]!.order = n + 1; });
          });
          return (
            <Section title={t('Orden en la secuencia')}>
              <div className="btnrow">
                <button className="sbtn" type="button" disabled={at <= 0} onClick={() => move(-1)}><Ic k="chevron-down" className="uic up" />{t('Antes')}</button>
                <button className="sbtn" type="button" disabled={at >= list.length - 1} onClick={() => move(1)}><Ic k="chevron-down" />{t('Después')}</button>
                <span className="hint ord">{t('Mensaje')} {at + 1} {t('de')} {list.length}</span>
              </div>
            </Section>
          );
        })()}
        {def?.ends && (
          <Section title={t('Extremos')}>
            <div className="pair">
              <Field label={elements[c.from]?.name ?? t('Origen')} mono value={c.fromEnd ?? ''} placeholder="1" onChange={(v) => edit((d) => { d.model.connectors[id]!.fromEnd = v || undefined; })} />
              <Field label={elements[c.to]?.name ?? t('Destino')} mono value={c.toEnd ?? ''} placeholder="0..*" onChange={(v) => edit((d) => { d.model.connectors[id]!.toEnd = v || undefined; })} />
            </div>
            <p className="hint">{t('Multiplicidad o rol, como 1, 0..* o +pedidos.')}</p>
          </Section>
        )}
        {actions(
          <>
            <button className="sbtn" type="button" onClick={() => change((d) => { const k = d.model.connectors[id]!; [k.from, k.to, k.fromEnd, k.toEnd] = [k.to, k.from, k.toEnd, k.fromEnd]; })}><Ic k="swap" />{t('Invertir')}</button>
            {(view.edges[id]?.waypoints?.length || view.edges[id]?.label) && (
              <button className="sbtn" type="button" onClick={() => useEditor.getState().clearBends(id)}><Ic k="connect" />{t('Quitar dobleces')}</button>
            )}
          </>,
          false,
        )}
      </>
    );
  } else if (selection.kind === 'zone' && zones[selection.id]) {
    const z = zones[selection.id]!;
    const id = selection.id;
    body = (
      <>
        <Head glyph={<ZoneGlyph kind={z.kind} w={36} h={36} />} title={ZONES[z.kind]} sub={`Contiene ${z.contains.length} ${z.contains.length === 1 ? t('elemento') : t('elementos')}`} />
        <Section>
          <div className="fld">
            <span>{t('Tipo de zona')}</span>
            <Select label={t('Tipo de zona')} value={z.kind} options={ZONE_OPTIONS} onChange={(k) => change((d) => { d.model.zones[id]!.kind = k; })} />
          </div>
          <p className="hint">{ZONE_INFO[z.kind].description}</p>
          <Field label={t('Título')} value={z.title} onChange={(v) => edit((d) => { d.model.zones[id]!.title = v; })} />
          <Field label={t('Subtítulo')} value={z.subtitle ?? ''} onChange={(v) => edit((d) => { d.model.zones[id]!.subtitle = v || undefined; })} />
        </Section>
        {actions(undefined, false)}
      </>
    );
  }

  return (
    <aside className="isl props" aria-label={t('Propiedades')}>
      <div className="segc" role="tablist">
        <button type="button" aria-pressed={tab === 'props'} onClick={() => setTab('props')}>{t('Propiedades')}</button>
        <button type="button" aria-pressed={tab === 'els'} onClick={() => setTab('els')}>{t('Elementos')}</button>
      </div>
      <div className="pb">{body}</div>
    </aside>
  );
}
