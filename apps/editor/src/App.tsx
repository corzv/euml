// Editor eUML con interfaz estilo Excalidraw: islas flotantes sobre el lienzo (doc/decisiones.md, sección 7).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONNECTORS, encodeDocument, parseDocument, toNotation, ZONE_KINDS, ZONES, emptyDocument } from '@euml/core';
import { bounds, exportSvg } from '@euml/svg';
import { Legend, LegendSample } from '@euml/react';
import { Canvas, zoomAt } from './Canvas';
import { Ic, type IconName } from './icons';
import { Library, ZoneGlyph } from './Library';
import { Properties } from './Properties';
import { example, loadInitial, save, SITE_URL } from './load';
import { useEditor, type Tool } from './store';
import logo from '../../../brand/euml-icono.svg';
import { applyTheme, readTheme, THEMES, type ThemeChoice } from './theme';

type Pop = 'menu' | 'conn' | 'zone' | 'motion' | 'help' | 'export' | null;

const SHORTCUTS: [string, string][] = [
  ['Seleccionar', 'V'], ['Mano', 'H'], ['Conector', 'C'], ['Zona', 'F'], ['Biblioteca', 'L'], ['Movimiento', 'M'],
  ['Eliminar', 'Supr'], ['Duplicar', 'Ctrl D'], ['Deshacer', 'Ctrl Z'], ['Rehacer', 'Ctrl Shift Z'],
  ['Guardar archivo', 'Ctrl S'], ['Ajustar a la pantalla', 'Shift 1'], ['Mover el lienzo', 'Espacio'], ['Acercar y alejar', '+ y -'],
];

const HINTS: Record<Tool, (c: string, z: string) => string> = {
  select: () => 'Arrastra para mover. Rueda para desplazarte, Ctrl y rueda para zoom.',
  hand: () => 'Arrastra para mover el lienzo.',
  connect: (c) => `Arrastra desde un nodo hasta otro para crear: ${c}.`,
  zone: (_, z) => `Arrastra en el lienzo para dibujar: ${z}.`,
};

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (title: string) =>
  title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'diagrama';

export function App() {
  const s = useEditor();
  const ed = useEditor.getState;
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [pop, setPop] = useState<{ kind: Pop; x: number; y: number; up?: boolean }>({ kind: null, x: 0, y: 0 });
  const [confirm, setConfirm] = useState<{ text: string; ok: () => void } | null>(null);
  const [theme, setTheme] = useState<ThemeChoice>(readTheme());
  const fileInput = useRef<HTMLInputElement>(null);
  const view = s.doc.views[s.viewId]!;
  const narrow = () => (box.current?.clientWidth ?? 1000) < 760;

  const center = () => {
    const el = box.current!;
    const c = ed().camera;
    return { x: c.x + el.clientWidth / 2 / c.zoom, y: c.y + el.clientHeight / 2 / c.zoom };
  };

  const fit = () => {
    const el = box.current;
    if (!el) return;
    const { panels, doc, viewId } = ed();
    const b = bounds(doc, doc.views[viewId]!, { pad: 20 });
    const n = narrow();
    const L = !n && panels.library ? 286 : 12, R = !n && panels.properties ? 292 : 12, T = n ? 120 : 84, B = 64;
    const zoom = Math.max(0.3, Math.min(1.1, (el.clientWidth - L - R) / b.w, (el.clientHeight - T - B) / b.h));
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ed().set({ camera: { zoom, x: cx - (L + (el.clientWidth - L - R) / 2) / zoom, y: cy - (T + (el.clientHeight - T - B) / 2) / zoom } });
  };

  useEffect(() => {
    loadInitial().then(({ doc, origin, note }) => {
      ed().load(doc, origin);
      if (narrow()) ed().set({ panels: { library: false, properties: false, legend: true } });
      if (note) ed().notify(note);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    requestAnimationFrame(fit);
    // Sin parámetros en la URL: recargar no debe volver a abrir el patrón encima de lo editado.
    history.replaceState(null, '', location.pathname);
  }, [ready]);

  useEffect(() => { if (ready && s.origin !== 'example') save(s.doc); }, [s.doc, s.origin, ready]);
  useEffect(() => { document.title = `${s.doc.title || 'Sin título'} | Editor eUML`; }, [s.doc.title]);
  useEffect(() => applyTheme(theme), [theme]);

  const openPop = (kind: Pop, anchor: HTMLElement, up = false) => {
    if (pop.kind === kind) { setPop({ kind: null, x: 0, y: 0 }); return; }
    const r = anchor.getBoundingClientRect();
    setPop({ kind, x: up ? r.right : r.left, y: up ? innerHeight - r.top + 8 : r.bottom + 8, up });
  };
  const closePop = () => setPop({ kind: null, x: 0, y: 0 });

  // El ejemplo se borra sin preguntar; un diagrama propio pide confirmación (ideas.docx).
  const ask = (text: string, ok: () => void) => (ed().origin === 'example' ? ok() : setConfirm({ text, ok }));

  const clear = () => ask('¿Vaciar el lienzo? Se borra todo el diagrama; puedes recuperarlo con Ctrl Z mientras no cierres el editor.', () => {
    ed().change((d) => { const e = emptyDocument(d.title); d.model = e.model; d.views = e.views; });
    ed().select(null);
    ed().notify('Lienzo vacío. Ctrl Z para recuperarlo.');
  });

  const newDiagram = () => ask('¿Empezar un diagrama nuevo? El actual se reemplaza y no se puede deshacer.', () => {
    ed().load(emptyDocument('Sin título'), 'own');
    requestAnimationFrame(fit);
  });

  const saveSvg = () =>
    download(`${fileName(ed().doc.title)}.svg`, new Blob([exportSvg(ed().doc)], { type: 'image/svg+xml' }));

  const exportPng = async () => {
    const svg = exportSvg(ed().doc);
    const vb = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number);
    const scale = 2;
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: vb[2]! * scale, height: vb[3]! * scale });
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(img.src);
    canvas.toBlob((b) => b && download(`${fileName(ed().doc.title)}.png`, b), 'image/png');
  };

  const exportJson = () =>
    download(`${fileName(ed().doc.title)}.euml.json`, new Blob([JSON.stringify(ed().doc, null, 2)], { type: 'application/json' }));

  const copyNotation = () =>
    navigator.clipboard.writeText(toNotation(ed().doc)).then(
      () => ed().notify('Notación eUML copiada. Pégala en tu asistente de IA.'),
      () => ed().notify('No se pudo copiar.'),
    );

  const share = async () => {
    const link = `${location.origin}${location.pathname}#d=${await encodeDocument(ed().doc)}`;
    navigator.clipboard.writeText(link).then(
      () => ed().notify('Link copiado. Quien lo abra verá una copia de este diagrama.'),
      () => ed().notify('No se pudo copiar el link.'),
    );
  };

  const importFile = async (file: File) => {
    try {
      const doc = parseDocument(JSON.parse(await file.text()));
      ask(`¿Abrir "${doc.title}"? Reemplaza el diagrama actual.`, () => {
        ed().load(doc, 'own');
        requestAnimationFrame(fit);
        ed().notify(`Abierto: ${doc.title}`);
      });
    } catch {
      ed().notify('Ese archivo no es un diagrama eUML válido.');
    }
  };

  const toggleMotion = () => {
    const on = !ed().motion.on;
    ed().setMotion({ on });
    ed().notify(on ? 'Movimiento activado. Ajusta las capas en la flecha de al lado.' : 'Movimiento desactivado.');
  };
  const togglePanel = (k: 'library' | 'properties') => {
    const p = { ...ed().panels, [k]: !ed().panels[k] };
    if (p[k] && narrow()) p[k === 'library' ? 'properties' : 'library'] = false;
    ed().set({ panels: p });
  };
  const zoomBy = (f: number) => { const el = box.current!; zoomAt(ed().camera, f, el.clientWidth / 2, el.clientHeight / 2); };

  // Teclado (doc/decisiones.md, sección 7).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || confirm) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? ed().redo() : ed().undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); ed().redo(); return; }
      if (mod && k === 'd') { e.preventDefault(); ed().duplicate(); return; }
      if (mod && k === 's') { e.preventDefault(); exportJson(); return; }
      if (mod) return;
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); ed().removeSelected(); return; }
      if (k === 'escape') { ed().select(null); ed().setTool('select'); closePop(); return; }
      if (e.shiftKey && e.code === 'Digit1') { fit(); return; }
      if (k === 'm') { toggleMotion(); return; }
      if (k === 'l') { togglePanel('library'); return; }
      if (k === '+' || k === '=') { zoomBy(1.2); return; }
      if (k === '-') { zoomBy(1 / 1.2); return; }
      const tool = ({ v: 'select', h: 'hand', c: 'connect', f: 'zone' } as Record<string, Tool>)[k];
      if (tool) ed().setTool(tool);
    };
    addEventListener('keydown', down);
    return () => removeEventListener('keydown', down);
  });

  useEffect(() => {
    const onFs = () => setTimeout(fit, 60);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const connName = CONNECTORS.find((c) => c.type === s.connectorType)!.name.toLowerCase();
  const toolBtn = (tool: Tool, icon: IconName, label: string, key: string) => (
    <button className="ib" type="button" aria-pressed={s.tool === tool} aria-label={`${label} (${key})`} title={`${label} (${key})`} onClick={() => ed().setTool(tool)}>
      <Ic k={icon} /><kbd>{key}</kbd>
    </button>
  );
  const prow = (key: string, icon: ReactNode, label: ReactNode, onClick: () => void, pressed?: boolean, kbdText?: string) => (
    <button key={key} className="prow" type="button" aria-pressed={pressed} onClick={onClick}>{icon}{label}{kbdText && <kbd>{kbdText}</kbd>}</button>
  );

  return (
    <div className="ed" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.pop, [data-pop]')) closePop(); }}>
      <Canvas box={box} />

      <div className="isl tl">
        <button className="ib" type="button" data-pop aria-label="Menú" aria-expanded={pop.kind === 'menu'} onClick={(e) => openPop('menu', e.currentTarget)}><Ic k="menu" /></button>
        <a className="brand" href={SITE_URL} title="Ir al sitio de eUML" aria-label="eUML, ir al sitio"><img src={logo} width={22} height={22} alt="" /><span>e</span>UML</a>
        <input className="docname" value={s.doc.title} aria-label="Nombre del diagrama" onFocus={() => ed().checkpoint()} onChange={(e) => ed().change((d) => { d.title = e.target.value; }, false)} />
      </div>

      <div className="isl tb" role="toolbar" aria-label="Herramientas">
        <button className="ib" type="button" aria-pressed={s.lockTool} aria-label="Mantener herramienta activa" title="Mantener herramienta activa" onClick={() => ed().set({ lockTool: !s.lockTool })}>
          <Ic k={s.lockTool ? 'lock' : 'unlock'} />
        </button>
        <span className="sep" />
        {toolBtn('hand', 'hand', 'Mano', 'H')}
        {toolBtn('select', 'select', 'Seleccionar', 'V')}
        <span className="sep" />
        {toolBtn('connect', 'connect', 'Conector', 'C')}
        <button className="ib caret" type="button" data-pop aria-label="Tipo de conector" onClick={(e) => openPop('conn', e.currentTarget)}><Ic k="chevron-down" /></button>
        {toolBtn('zone', 'zone', 'Zona', 'F')}
        <button className="ib caret" type="button" data-pop aria-label="Tipo de zona" onClick={(e) => openPop('zone', e.currentTarget)}><Ic k="chevron-down" /></button>
        <span className="sep" />
        <button className="ib" type="button" aria-pressed={s.panels.library} aria-label="Biblioteca (L)" title="Biblioteca (L)" onClick={() => togglePanel('library')}><Ic k="library" /><kbd>L</kbd></button>
        <button className="ib" type="button" aria-pressed={s.motion.on} aria-label="Movimiento (M)" title="Movimiento (M)" onClick={toggleMotion}><Ic k="motion" /><kbd>M</kbd></button>
        <button className="ib caret" type="button" data-pop aria-label="Opciones de movimiento" onClick={(e) => openPop('motion', e.currentTarget)}><Ic k="chevron-down" /></button>
      </div>
      <p className="ed-hint">{HINTS[s.tool](connName, ZONES[s.zoneKind].toLowerCase())}</p>

      <div className="tr">
        <button className="pbtn ghost" type="button" data-pop onClick={(e) => openPop('export', e.currentTarget)}><Ic k="download" />Exportar</button>
        <button className="pbtn" type="button" onClick={share}>Compartir</button>
        <div className="isl"><button className="ib" type="button" aria-label="Pantalla completa" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Ic k="fullscreen" /></button></div>
        <div className="isl"><button className="ib" type="button" aria-pressed={s.panels.properties} aria-label="Panel de propiedades" onClick={() => togglePanel('properties')}><Ic k="properties" /></button></div>
      </div>

      {s.panels.library && <Library center={center} />}
      {s.panels.properties && <Properties />}

      <div className="bl">
        <div className="isl">
          <button className="ib" type="button" aria-label="Alejar" onClick={() => zoomBy(1 / 1.2)}><Ic k="minus" /></button>
          <button className="zoomv" type="button" aria-label="Restablecer zoom" onClick={() => zoomBy(1 / s.camera.zoom)}>{Math.round(s.camera.zoom * 100)}%</button>
          <button className="ib" type="button" aria-label="Acercar" onClick={() => zoomBy(1.2)}><Ic k="plus" /></button>
        </div>
        <div className="isl">
          <button className="ib" type="button" aria-label="Deshacer" disabled={!s.past.length} onClick={s.undo}><Ic k="undo" /></button>
          <button className="ib" type="button" aria-label="Rehacer" disabled={!s.future.length} onClick={s.redo}><Ic k="redo" /></button>
        </div>
        <div className="isl"><button className="ib" type="button" aria-label="Ajustar a la pantalla" title="Ajustar (Shift 1)" onClick={fit}><Ic k="fit" /></button></div>
      </div>
      <div className="br">
        <div className="isl"><button className="ib" type="button" aria-pressed={s.panels.legend} aria-label="Leyenda" onClick={() => ed().set({ panels: { ...s.panels, legend: !s.panels.legend } })}><Ic k="legend" /></button></div>
        <div className="isl"><button className="ib" type="button" data-pop aria-label="Atajos de teclado" onClick={(e) => openPop('help', e.currentTarget, true)}><Ic k="help" /></button></div>
      </div>
      {s.panels.legend && Object.keys(s.doc.model.connectors).length > 0 && (
        <div className="isl keyf"><Legend doc={s.doc} view={view} /></div>
      )}

      {pop.kind && (
        <div className="isl pop" style={pop.up ? { right: innerWidth - pop.x, bottom: pop.y } : { left: Math.min(pop.x, innerWidth - 260), top: pop.y }}>
          {pop.kind === 'menu' && (
            <>
              {prow('new', <Ic k="file" />, 'Diagrama nuevo', () => { closePop(); newDiagram(); })}
              {prow('open', <Ic k="upload" />, 'Abrir archivo eUML', () => { closePop(); fileInput.current?.click(); })}
              {prow('save', <Ic k="download" />, 'Guardar archivo', () => { closePop(); exportJson(); }, undefined, 'Ctrl S')}
              <hr />
              {prow('fit', <Ic k="fit" />, 'Ajustar a la pantalla', () => { closePop(); fit(); }, undefined, 'Shift 1')}
              {prow('example', <Ic k="undo" />, 'Restaurar ejemplo', () => { closePop(); ask('¿Volver al diagrama de ejemplo? El actual se reemplaza.', () => { ed().load(example(), 'example'); requestAnimationFrame(fit); }); })}
              {prow('clear', <Ic k="trash" />, 'Vaciar lienzo', () => { closePop(); clear(); })}
              <hr />
              {THEMES.map(([value, label]) => prow(value, <Ic k="theme" />, `Tema: ${label}`, () => setTheme(value), theme === value))}
              <hr />
              {prow('home', <Ic k="home" />, 'Ir al sitio de eUML', () => { location.href = SITE_URL; })}
            </>
          )}
          {pop.kind === 'conn' && ([['eUML', false], ['UML', true]] as const).map(([group, uml]) => [
            <h6 key={group} className="poph">{group}</h6>,
            ...CONNECTORS.filter((c) => !!c.uml === uml).map((c) => prow(
              c.type,
              <svg className="euml cs" viewBox="0 0 48 16" aria-hidden="true"><LegendSample item={c.type} /></svg>,
              c.name,
              () => { ed().set({ connectorType: c.type }); ed().setTool('connect'); closePop(); },
              c.type === s.connectorType,
            )),
          ])}
          {pop.kind === 'zone' && ZONE_KINDS.map((k) => prow(
            k,
            <ZoneGlyph kind={k} w={44} h={14} />,
            ZONES[k],
            () => { ed().set({ zoneKind: k }); ed().setTool('zone'); closePop(); },
            k === s.zoneKind,
          ))}
          {pop.kind === 'motion' && (
            <>
              {prow('on', <Ic k="motion" />, `Movimiento ${s.motion.on ? 'activado' : 'desactivado'}`, toggleMotion, s.motion.on, 'M')}
              <hr />
              {prow('g', <Ic k="gesture" />, 'Gestos de símbolos', () => ed().setMotion({ gestures: !s.motion.gestures, on: true }), s.motion.gestures)}
              {prow('p', <Ic k="packet" />, 'Paquetes en conectores', () => ed().setMotion({ packets: !s.motion.packets, on: true }), s.motion.packets)}
            </>
          )}
          {pop.kind === 'export' && (
            <>
              {prow('svg', <Ic k="download" />, <span>Imagen SVG<small>Limpia, sin cuadrícula y con su leyenda.</small></span>, () => { closePop(); saveSvg(); })}
              {prow('png', <Ic k="download" />, <span>Imagen PNG<small>Al doble de resolución, fondo blanco.</small></span>, () => { closePop(); exportPng(); })}
              {prow('json', <Ic k="file" />, <span>Archivo eUML<small>Para volver a abrirlo en el editor.</small></span>, () => { closePop(); exportJson(); })}
              <hr />
              {prow('notation', <Ic k="code" />, <span>Copiar notación eUML<small>Texto para tu asistente de IA.</small></span>, () => { closePop(); copyNotation(); })}
              {prow('link', <Ic k="link" />, <span>Copiar link<small>Una copia del diagrama en la URL.</small></span>, () => { closePop(); share(); })}
            </>
          )}
          {pop.kind === 'help' && SHORTCUTS.map(([a, k]) => <div key={a} className="prow static">{a}<kbd>{k}</kbd></div>)}
        </div>
      )}

      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile(f); e.target.value = ''; }} />

      {confirm && (
        <div className="modal" role="dialog" aria-modal="true" onPointerDown={(e) => e.target === e.currentTarget && setConfirm(null)}>
          <div className="isl dialog">
            <p>{confirm.text}</p>
            <div className="btnrow end">
              <button className="sbtn" type="button" autoFocus onClick={() => setConfirm(null)}>Cancelar</button>
              <button className="pbtn" type="button" onClick={() => { confirm.ok(); setConfirm(null); }}>Continuar</button>
            </div>
          </div>
        </div>
      )}
      {s.toast && <div className="toast" role="status">{s.toast}</div>}
    </div>
  );
}
