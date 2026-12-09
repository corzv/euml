// Editor eUML con interfaz estilo Excalidraw: islas flotantes sobre el lienzo.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CONNECTORS, encodeDocument, parseDocument, toNotation, ZONE_KINDS, ZONES, emptyDocument } from '@euml/core';
import { bounds, exportSvg } from '@euml/svg';
import { Legend, LegendSample } from '@euml/react';
import { Canvas, zoomAt } from './Canvas';
import { Ic, type IconName } from './icons';
import { Library, ZoneGlyph } from './Library';
import { ContextMenu } from './ContextMenu';
import { Properties } from './Properties';
import { track } from './track';
import { currentId, editorHref, example, guestTouched, hubHref, isDemo, isGuest, keepForSignIn, leave, loadInitial, save } from './load';
import { BlockedError, flushSync, pullDoc, useWorkspace } from './hub/workspace';
import { cloudEnabled } from './cloud/client';
import { CloudLayer, GuestSaveDialog, openAuth, openUpgrade } from './cloud/CloudUI';
import { ShareDialog } from './cloud/Share';
import { ClaudeDialog } from './cloud/Claude';
import { ClaudeMark } from './cloud/brands';
import { flushShared, shareUrl, type OpenedShare } from './share';
import { isPaid, useSession } from './cloud/session';
import { useEditor, type Tool } from './store';
import { applyTheme, nextTheme, readTheme, themeFrom, THEMES, type ThemeChoice } from './theme';
import { t } from './i18n';

type Pop = 'menu' | 'conn' | 'zone' | 'motion' | 'help' | 'export' | null;

const SHORTCUTS: [string, string][] = [
  [t('Seleccionar'), 'V'], [t('Mano'), 'H'], [t('Conector'), 'C'], [t('Zona'), 'F'], [t('Biblioteca'), 'L'], [t('Movimiento'), 'M'],
  [t('Eliminar'), t('Supr')], [t('Duplicar'), 'Ctrl D'], [t('Deshacer'), 'Ctrl Z'], [t('Rehacer'), 'Ctrl Shift Z'],
  [t('Guardar'), 'Ctrl S'], [t('Mostrar u ocultar los paneles'), 'Ctrl \\'], [t('Ajustar a la pantalla'), 'Shift 1'], [t('Mover el lienzo'), t('Espacio o clic derecho')], [t('Acercar y alejar'), t('+ y -')],
];

// Con la herramienta de elegir (la de siempre) no hay pista: el lienzo queda limpio.
const HINTS: Record<Tool, (c: string, z: string) => string> = {
  select: () => '',
  hand: () => t('Arrastra para mover el lienzo.'),
  connect: (c) => t('Arrastra desde un nodo hasta otro para crear: {0}.', c),
  zone: (_, z) => t('Arrastra en el lienzo para dibujar: {0}.', z),
};

function download(name: string, blob: Blob) {
  track('export', { format: name.endsWith('.euml.json') ? 'euml' : name.split('.').pop() ?? '?' });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (title: string) =>
  title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || t('diagrama');

export function App() {
  const s = useEditor();
  const ed = useEditor.getState;
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [pop, setPop] = useState<{ kind: Pop; x: number; y: number; up?: boolean }>({ kind: null, x: 0, y: 0 });
  const [confirm, setConfirm] = useState<{ text: string; ok: () => void } | null>(null);
  // Sin cuenta: el aviso de guardar (al pulsar Guardar o al salir con cambios).
  const [guestSave, setGuestSave] = useState<{ discard?: () => void; share?: boolean } | null>(null);
  // El diálogo de Compartir, y el link con que se abrió el editor (/s/<id>), si se abrió con uno.
  const [sharing, setSharing] = useState(false);
  // Dibujar con Claude: el conector MCP y el prompt que apunta a este diagrama.
  const [claude, setClaude] = useState(false);
  // El último documento que llegó de la nube (Claude por MCP u otra persona): ese no se vuelve a subir.
  const fromCloud = useRef<unknown>(null);
  const [link, setLink] = useState<OpenedShare | null>(null);
  const ro = s.readOnly;
  const user = useSession((x) => x.user);
  const guest = cloudEnabled && !user;
  /** Salir del editor: sin cuenta y con cambios, primero el aviso de guardar; si se descarta, se borra el borrador. */
  const exitTo = (href: string) => {
    if (!isGuest()) { void Promise.all([flushSync(), flushShared()]).then(() => { location.href = href; }); return; }
    if (!guestTouched()) { leave(href); return; }
    setGuestSave({ discard: () => { if (currentId) useWorkspace.getState().purge(currentId); leave(href); } });
  };
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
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
    loadInitial().then(({ doc, origin, note, share }) => {
      ed().load(doc, origin);
      track('editor_open', { origin: share ? `share_${share.access}` : isDemo ? 'demo' : origin, nodes: Object.keys(doc.model.elements).length });
      if (share) {
        setLink(share);
        // Solo lectura: sin biblioteca ni propiedades, que son para cambiar el diagrama.
        if (!share.canEdit) ed().set({ readOnly: true, panels: { library: false, properties: false, legend: true } });
      }
      if (narrow()) ed().set({ panels: { library: false, properties: false, legend: true } });
      if (note) ed().notify(note);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    requestAnimationFrame(fit);
    // La URL queda con el diagrama abierto (?d=), así recargar vuelve a él y no a un patrón o link de origen.
    history.replaceState(null, '', currentId ? editorHref(currentId) : isDemo ? `${location.pathname}?demo=acme` : location.pathname);
  }, [ready]);

  // En la demo de la landing no se guarda: el diagrama propio de este navegador queda intacto.
  useEffect(() => { if (ready && s.origin !== 'example' && !isDemo && s.doc !== fromCloud.current) save(s.doc); }, [s.doc, s.origin, ready]);
  // Con un diagrama de la nube abierto, se pregunta seguido si alguien más lo guardó (Claude por el conector MCP, otra
  // pestaña o alguien del equipo) y el cambio entra al lienzo sin recargar; Ctrl Z lo deshace como cualquier cambio.
  useEffect(() => {
    if (!ready || !cloudEnabled || !user || link || isDemo) return;
    let busy = false;
    const check = async () => {
      const id = currentId;
      if (busy || !id || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const doc = await pullDoc(id);
        if (!doc || id !== currentId) return;
        const before = ed().doc, empty = !Object.keys(before.model.elements).length;
        fromCloud.current = doc;
        useEditor.setState((st) => ({ doc, viewId: doc.views[st.viewId] ? st.viewId : Object.keys(doc.views)[0] ?? 'main', past: [...st.past, before].slice(-100), future: [], selection: null, group: null }));
        ed().notify(t('El diagrama cambió en la nube; ya tienes la última versión.'));
        if (empty) requestAnimationFrame(fit);
      } catch { /* sin red: se vuelve a intentar en la siguiente vuelta */ } finally { busy = false; }
    };
    const timer = setInterval(check, 3000);
    const now = () => { void check(); };
    addEventListener('focus', now);
    document.addEventListener('visibilitychange', now);
    return () => { clearInterval(timer); removeEventListener('focus', now); document.removeEventListener('visibilitychange', now); };
  }, [ready, user, link]);
  // Abierto con un link de editar sin sesión: al entrar (sin salir de la página, con correo) se vuelve a abrir, ya editable.
  useEffect(() => { if (user && link?.access === 'edit' && !link.canEdit) location.reload(); }, [user, link]);
  useEffect(() => { document.title = `${s.doc.title || t('Sin título')} | Editor eUML`; }, [s.doc.title]);
  useEffect(() => applyTheme(theme), [theme]);
  const themeLabel = (t: ThemeChoice) => THEMES.find(([v]) => v === t)![1];
  const themeTitle = t('Tema: {0}', themeLabel(theme));

  const openPop = (kind: Pop, anchor: HTMLElement, up = false) => {
    if (pop.kind === kind) { setPop({ kind: null, x: 0, y: 0 }); return; }
    const r = anchor.getBoundingClientRect();
    setPop({ kind, x: up ? r.right : r.left, y: up ? innerHeight - r.top + 8 : r.bottom + 8, up });
  };
  const closePop = () => setPop({ kind: null, x: 0, y: 0 });

  // El ejemplo se borra sin preguntar; un diagrama propio pide confirmación (ideas.docx).
  const ask = (text: string, ok: () => void) => (ed().origin === 'example' ? ok() : setConfirm({ text, ok }));

  const clear = () => ask(t('¿Vaciar el lienzo? Se borra todo el diagrama; puedes recuperarlo con Ctrl Z mientras no cierres el editor.'), () => {
    ed().change((d) => { const e = emptyDocument(d.title); d.model = e.model; d.views = e.views; });
    ed().select(null);
    ed().notify(t('Lienzo vacío. Ctrl Z para recuperarlo.'));
  });

  // Un diagrama nuevo va al mismo proyecto y vista que el abierto (o queda suelto) y se abre; el actual ya está guardado.
  const newDiagram = () => {
    const ws = useWorkspace.getState(), meta = ws.diagrams.find((m) => m.id === currentId);
    const n = ws.createDiagram({ title: t('Diagrama sin título'), projectId: meta?.projectId, viewKey: meta?.viewKey, doc: emptyDocument(t('Diagrama sin título')) });
    void flushSync().then(() => { location.href = editorHref(n.id); });
  };

  // Exportar imágenes es de Pro Personal y Team (la página de precios); el archivo .euml se exporta en cualquier plan.
  const imagesAllowed = () => { if (!cloudEnabled || isPaid()) return true; openUpgrade('export'); return false; };

  const saveSvg = () => {
    if (!imagesAllowed()) return;
    download(`${fileName(ed().doc.title)}.svg`, new Blob([exportSvg(ed().doc)], { type: 'image/svg+xml' }));
  };

  const proTag = cloudEnabled && !isPaid() ? t('Pro y Team. ') : '';

  const exportPng = async () => {
    if (!imagesAllowed()) return;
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

  // Ctrl S: el diagrama ya se guarda solo; esto sube ya lo pendiente y lo confirma, sin descargar nada.
  const saveNow = () => {
    if (isDemo) { ed().notify(t('Este ejemplo no se guarda. Crea un diagrama para guardar tus cambios.')); return; }
    if (isGuest()) { ed().notify(t('Guardado en este navegador. Entra con tu cuenta para tenerlo en la nube.')); return; }
    void Promise.all([flushSync(), flushShared()]).then(() => ed().notify(t('Guardado.')));
  };
  const copyNotation = () =>
    navigator.clipboard.writeText(toNotation(ed().doc)).then(
      () => ed().notify(t('Notación eUML copiada. Pégala en tu asistente de IA.')),
      () => ed().notify(t('No se pudo copiar.')),
    );

  const copyLink = (url: string, done: string) =>
    navigator.clipboard.writeText(url).then(() => ed().notify(done), () => ed().notify(t('No se pudo copiar el link.')));

  // Con la nube, un link corto (/s/<id>) para ver o para editar el original; sin cuenta, primero hay que guardarlo.
  // Sin nube (el editor solo en este navegador), el link de siempre: una copia del diagrama dentro de la URL.
  const share = async () => {
    if (link) { void copyLink(shareUrl(link.id), t('Link copiado.')); return; }
    if (!cloudEnabled) { void copyLink(`${location.origin}${location.pathname}#d=${await encodeDocument(ed().doc)}`, t('Link copiado. Quien lo abra verá una copia de este diagrama.')); return; }
    if (guest) { setGuestSave({ share: true }); return; }
    if (!currentId) keepForSignIn(ed().doc);
    if (currentId) setSharing(true);
  };

  /** Dibujar con Claude: hace falta cuenta (el conector trabaja con los diagramas de la nube) y que el diagrama sea propio. */
  const askClaude = () => {
    if (guest) { openAuth(t('Entra con tu cuenta para dibujar con Claude: el conector trabaja con tus diagramas de la nube.')); return; }
    if (!currentId) keepForSignIn(ed().doc);
    if (currentId) { void flushSync(); setClaude(true); }
  };

  /** Desde un link: el diagrama pasa a los diagramas propios (sin proyecto) y se abre ahí. */
  const makeCopy = async () => {
    try {
      const doc = ed().doc;
      const n = useWorkspace.getState().createDiagram({ title: doc.title, doc });
      await flushSync();
      location.href = editorHref(n.id);
    } catch (e) {
      if (!(e instanceof BlockedError)) ed().notify(t('No se pudo hacer la copia.'));
    }
  };

  const importFile = async (file: File) => {
    try {
      const doc = parseDocument(JSON.parse(await file.text()));
      // El archivo se agrega como diagrama nuevo (suelto) y se abre; el actual no se toca.
      const n = useWorkspace.getState().createDiagram({ title: doc.title, doc });
      await flushSync();
      location.href = editorHref(n.id);
    } catch (e) {
      if (!(e instanceof BlockedError)) ed().notify(t('Ese archivo no es un diagrama eUML válido.'));
    }
  };

  const toggleMotion = () => {
    const on = !ed().motion.on;
    ed().setMotion({ on });
    ed().notify(on ? t('Movimiento activado. Ajusta las capas en la flecha de al lado.') : t('Movimiento desactivado.'));
  };
  const togglePanel = (k: 'library' | 'properties') => {
    const p = { ...ed().panels, [k]: !ed().panels[k] };
    if (p[k] && narrow()) p[k === 'library' ? 'properties' : 'library'] = false;
    ed().set({ panels: p, panelsHidden: false });
  };
  // Ocultar o mostrar todos los paneles a la vez (Ctrl \): al volver se abren los que estaban abiertos.
  const shownPanels = useRef<typeof s.panels | null>(null);
  const anyPanel = s.panels.library || s.panels.properties || s.panels.legend;
  const toggleAllPanels = () => {
    const p = ed().panels;
    if (p.library || p.properties || p.legend) {
      shownPanels.current = p;
      ed().set({ panels: { library: false, properties: false, legend: false }, panelsHidden: true });
    } else {
      const back = shownPanels.current ?? { library: true, properties: true, legend: true };
      ed().set({ panels: narrow() && back.library && back.properties ? { ...back, library: false } : back, panelsHidden: false });
      shownPanels.current = null;
    }
  };
  // Al elegir una pieza (o varias) se abre el panel de propiedades aunque se haya cerrado con su botón.
  const picked = s.selection ? `${s.selection.kind}:${s.selection.id}` : s.group ? `g:${s.group.nodes.length + s.group.zones.length + s.group.edges.length}` : '';
  useEffect(() => {
    if (!picked || ed().panels.properties || ed().panelsHidden) return;
    const p = { ...ed().panels, properties: true };
    if (narrow()) p.library = false;
    ed().set({ panels: p });
  }, [picked]);
  const zoomBy = (f: number) => { const el = box.current!; zoomAt(ed().camera, f, el.clientWidth / 2, el.clientHeight / 2); };

  // Teclado.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select') || confirm) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      // Solo lectura: nada de deshacer, duplicar, borrar ni herramientas de dibujo.
      if (ed().readOnly && (mod ? ['z', 'y', 'd'].includes(k) || e.code.startsWith('Bracket') : ['delete', 'backspace', 'c', 'f', 'l'].includes(k))) return;
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? ed().redo() : ed().undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); ed().redo(); return; }
      if (mod && k === 'd') { e.preventDefault(); ed().duplicate(); return; }
      // Capas: Ctrl ] adelante, Ctrl [ atrás; con Mayúsculas, hasta el frente o el fondo (por posición de tecla, sirve en cualquier distribución).
      if (mod && (e.code === 'BracketRight' || e.code === 'BracketLeft')) { e.preventDefault(); ed().reorder(e.code === 'BracketRight' ? (e.shiftKey ? 'front' : 'forward') : (e.shiftKey ? 'back' : 'backward')); return; }
      if (mod && k === 'a') { e.preventDefault(); const st = ed(), v = st.doc.views[st.viewId]!; st.selectGroup({ nodes: Object.keys(v.nodes), zones: Object.keys(v.zones), edges: Object.keys(st.doc.model.connectors) }); return; }
      if (mod && k === 's') { e.preventDefault(); saveNow(); return; }
      if (mod && e.code === 'Backslash' && !ed().readOnly) { e.preventDefault(); toggleAllPanels(); return; }
      if (mod) return;
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); ed().removeSelected(); return; }
      if (k === 'escape') { ed().set({ stamp: null }); ed().select(null); ed().setTool('select'); closePop(); return; }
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
  // Lo que se está por hacer (una pieza o un conector de la biblioteca, o la herramienta elegida), bajo la barra.
  const hint = s.stamp?.kind === 'edge' ? t('Arrastra de un nodo a otro para unirlos con {0}. Esc o clic en la biblioteca para terminar.', s.stamp.name.toLowerCase()) : s.stamp ? t('Clic en el lienzo para poner {0}. Esc o clic en la biblioteca para terminar.', s.stamp.name.toLowerCase()) : HINTS[s.tool](connName, ZONES[s.zoneKind].toLowerCase());
  const prow = (key: string, icon: ReactNode, label: ReactNode, onClick: () => void, pressed?: boolean, kbdText?: string) => (
    <button key={key} className="prow" type="button" aria-pressed={pressed} onClick={onClick}>{icon}{label}{kbdText && <kbd>{kbdText}</kbd>}</button>
  );

  return (
    <div className="ed" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.pop, [data-pop]')) closePop(); }}>
      <Canvas box={box} onMenu={(x, y) => { closePop(); setMenu({ x, y }); }} />
      {menu && !ro && <ContextMenu x={menu.x} y={menu.y} onClose={closeMenu} onFit={fit} />}

      <div className="isl tl">
        <button className="ib" type="button" data-pop aria-label={t('Menú')} aria-expanded={pop.kind === 'menu'} onClick={(e) => openPop('menu', e.currentTarget)}><Ic k="menu" /></button>
        {!ro && <button className="ib" type="button" aria-pressed={s.panels.library} aria-label={t('Biblioteca (L)')} title={t('Biblioteca (L)')} onClick={() => togglePanel('library')}><Ic k="library" /><kbd>L</kbd></button>}
      </div>

      {ro && link && (
        <div className="isl shared-bar" role="status">
          <span className="shared-tag"><Ic k="eye" />{t('Solo lectura')}</span>
          {link.access === 'edit'
            ? <button className="pbtn" type="button" onClick={() => openAuth(t('Entra con tu cuenta para editar este diagrama. Tus cambios se guardan en el original.'))}><Ic k="edit" />{t('Entrar para editar')}</button>
            : <button className="pbtn ghost" type="button" title={t('Guarda una copia en tus diagramas para editarla')} onClick={makeCopy}><Ic k="copy" />{t('Hacer una copia')}</button>}
        </div>
      )}

      {!ro && <div className="isl tb" role="toolbar" aria-label={t('Herramientas')}>
        <button className="ib" type="button" aria-pressed={s.lockTool} aria-label={t('Mantener herramienta activa')} title={t('Mantener herramienta activa')} onClick={() => ed().set({ lockTool: !s.lockTool })}>
          <Ic k={s.lockTool ? 'lock' : 'unlock'} />
        </button>
        <span className="sep" />
        {toolBtn('hand', 'hand', t('Mano'), 'H')}
        {toolBtn('select', 'select', t('Seleccionar'), 'V')}
        <span className="sep" />
        {toolBtn('connect', 'connect', t('Conector'), 'C')}
        <button className="ib caret" type="button" data-pop aria-label={t('Tipo de conector')} onClick={(e) => openPop('conn', e.currentTarget)}><Ic k="chevron-down" /></button>
        {toolBtn('zone', 'zone', t('Zona'), 'F')}
        <button className="ib caret" type="button" data-pop aria-label={t('Tipo de zona')} onClick={(e) => openPop('zone', e.currentTarget)}><Ic k="chevron-down" /></button>
        <span className="sep" />
        <button className="ib" type="button" aria-pressed={s.motion.on} aria-label={t('Movimiento (M)')} title={t('Movimiento (M)')} onClick={toggleMotion}><Ic k="motion" /><kbd>M</kbd></button>
        <button className="ib caret" type="button" data-pop aria-label={t('Opciones de movimiento')} onClick={(e) => openPop('motion', e.currentTarget)}><Ic k="chevron-down" /></button>
      </div>}
      {!ro && hint && <p className="ed-hint">{hint}</p>}

      <div className="tr">
        {cloudEnabled && !ro && !link && !isDemo && <div className="isl"><button className="ib" type="button" aria-label={t('Dibujar con Claude')} title={t('Dibujar con Claude')} onClick={askClaude}><ClaudeMark /></button></div>}
        <button className="pbtn ghost" type="button" data-pop onClick={(e) => openPop('export', e.currentTarget)}><Ic k="download" />{t('Exportar')}</button>
        <button className={guest || ro ? 'pbtn ghost' : 'pbtn'} type="button" title={link ? t('Copiar el link con que abriste este diagrama') : undefined} onClick={share}>{link ? <><Ic k="link" />{t('Copiar link')}</> : t('Compartir')}</button>
        {guest && !link && <button className="pbtn" type="button" title={t('Entra o crea una cuenta para guardar este diagrama')} onClick={() => setGuestSave({})}><Ic k="upload" />{t('Guardar')}</button>}
        <div className="isl"><button className="ib" type="button" aria-label={themeTitle} title={themeTitle} onClick={(e) => { themeFrom(e); setTheme(nextTheme(theme)); }}><Ic k="theme" /></button></div>
        <div className="isl"><button className="ib" type="button" aria-label={t('Pantalla completa')} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}><Ic k="fullscreen" /></button></div>
        {!ro && <div className="isl"><button className="ib" type="button" aria-pressed={s.panels.properties} aria-label={t('Panel de propiedades')} onClick={() => togglePanel('properties')}><Ic k="properties" /></button></div>}
      </div>

      {s.panels.library && !ro && <Library center={center} />}
      {s.panels.properties && !ro && <Properties />}

      <div className="bl">
        <div className="isl">
          <button className="ib" type="button" aria-label={t('Alejar')} onClick={() => zoomBy(1 / 1.2)}><Ic k="minus" /></button>
          <button className="zoomv" type="button" aria-label={t('Restablecer zoom')} onClick={() => zoomBy(1 / s.camera.zoom)}>{Math.round(s.camera.zoom * 100)}%</button>
          <button className="ib" type="button" aria-label={t('Acercar')} onClick={() => zoomBy(1.2)}><Ic k="plus" /></button>
        </div>
        {!ro && <div className="isl">
          <button className="ib" type="button" aria-label={t('Deshacer')} disabled={!s.past.length} onClick={s.undo}><Ic k="undo" /></button>
          <button className="ib" type="button" aria-label={t('Rehacer')} disabled={!s.future.length} onClick={s.redo}><Ic k="redo" /></button>
        </div>}
        <div className="isl"><button className="ib" type="button" aria-label={t('Ajustar a la pantalla')} title={t('Ajustar (Shift 1)')} onClick={fit}><Ic k="fit" /></button></div>
      </div>
      <div className="br">
        <div className="isl"><button className="ib" type="button" aria-pressed={s.panels.legend} aria-label={t('Leyenda')} onClick={() => ed().set({ panels: { ...s.panels, legend: !s.panels.legend }, panelsHidden: false })}><Ic k="legend" /></button></div>
        <div className="isl"><button className="ib" type="button" data-pop aria-label={t('Atajos de teclado')} onClick={(e) => openPop('help', e.currentTarget, true)}><Ic k="help" /></button></div>
        {!ro && <div className="isl"><button className="ib" type="button" aria-label={anyPanel ? t('Ocultar los paneles (Ctrl \\)') : t('Mostrar los paneles (Ctrl \\)')} title={anyPanel ? t('Ocultar los paneles (Ctrl \\)') : t('Mostrar los paneles (Ctrl \\)')} onClick={toggleAllPanels}><Ic k="panels" /></button></div>}
      </div>
      {s.panels.legend && Object.keys(s.doc.model.connectors).length > 0 && (
        <div className="isl keyf"><Legend doc={s.doc} view={view} /></div>
      )}

      {pop.kind && (
        <div className="isl pop" style={pop.up ? { right: innerWidth - pop.x, bottom: pop.y } : { left: Math.min(pop.x, innerWidth - 260), top: pop.y }}>
          {pop.kind === 'menu' && (
            <>
              <label className="mname"><small>{t('Nombre del diagrama')}</small><input className="docname" readOnly={ro} value={s.doc.title} onFocus={() => ed().checkpoint()} onChange={(e) => ed().change((d) => { d.title = e.target.value; }, false)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') closePop(); }} /></label>
              <hr />
              {prow('new', <Ic k="file" />, t('Diagrama nuevo'), () => { closePop(); newDiagram(); })}
              {prow('open', <Ic k="folder" />, t('Importar diagrama'), () => { closePop(); fileInput.current?.click(); })}
              {prow('save', <Ic k="download" />, t('Descargar'), () => { closePop(); exportJson(); })}
              <hr />
              {prow('fit', <Ic k="fit" />, t('Ajustar a la pantalla'), () => { closePop(); fit(); }, undefined, 'Shift 1')}
              {/* Abierto con un link no se reemplaza ni se vacía: es el diagrama de otra persona. */}
              {!link && prow('example', <Ic k="undo" />, t('Restaurar todo'), () => { closePop(); ask(t('¿Restaurar todo? El diagrama actual se reemplaza.'), () => { ed().load(example(), 'example'); requestAnimationFrame(fit); }); })}
              {!link && prow('clear', <Ic k="trash" />, t('Vaciar lienzo'), () => { closePop(); clear(); })}
              {link && prow('copy', <Ic k="copy" />, t('Hacer una copia'), () => { closePop(); void makeCopy(); })}
              <hr />
              {prow('hub', <Ic k="catalog" />, guest ? t('Entrar a mis proyectos') : t('Mis proyectos y diagramas'), () => { closePop(); exitTo(hubHref()); })}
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
              {/* Prender y apagar el movimiento es el botón de al lado (M); aquí solo se eligen sus capas. */}
              <h6 className="poph">{t('Movimiento')}</h6>
              {prow('g', <Ic k="gesture" />, t('Gestos de símbolos'), () => ed().setMotion({ gestures: !s.motion.gestures, on: true }), s.motion.gestures)}
              {prow('p', <Ic k="packet" />, t('Paquetes en conectores'), () => ed().setMotion({ packets: !s.motion.packets, on: true }), s.motion.packets)}
            </>
          )}
          {pop.kind === 'export' && (
            <>
              {prow('svg', <Ic k="download" />, <span>{t('Imagen SVG')}<small>{proTag}{t('Limpia, sin cuadrícula y con su leyenda.')}</small></span>, () => { closePop(); saveSvg(); })}
              {prow('png', <Ic k="download" />, <span>{t('Imagen PNG')}<small>{proTag}{t('Al doble de resolución, fondo blanco.')}</small></span>, () => { closePop(); exportPng(); })}
              {prow('json', <Ic k="file" />, <span>{t('Archivo eUML')}<small>{t('Para volver a abrirlo en el editor.')}</small></span>, () => { closePop(); exportJson(); })}
              <hr />
              {prow('notation', <Ic k="code" />, <span>{t('Copiar notación eUML')}<small>{t('Texto para tu asistente de IA.')}</small></span>, () => { closePop(); copyNotation(); })}
              {prow('link', <Ic k="link" />, <span>{link ? t('Copiar link') : t('Compartir link')}<small>{link ? t('El link con que abriste este diagrama.') : cloudEnabled ? t('Para ver o editar, con vista previa en redes.') : t('Una copia del diagrama en la URL.')}</small></span>, () => { closePop(); void share(); })}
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
              <button className="pbtn ghost" type="button" autoFocus onClick={() => setConfirm(null)}>{t('Cancelar')}</button>
              <button className="pbtn" type="button" onClick={() => { confirm.ok(); setConfirm(null); }}>{t('Continuar')}</button>
            </div>
          </div>
        </div>
      )}
      {s.toast && <div className="toast" role="status">{s.toast}</div>}
      <CloudLayer />
      {guestSave && <GuestSaveDialog share={guestSave.share} onClose={() => setGuestSave(null)} onDiscard={guestSave.discard} onSave={() => keepForSignIn(ed().doc)} />}
      {claude && currentId && <ClaudeDialog target={{ id: currentId, title: s.doc.title }} onClose={() => setClaude(false)} />}
      {sharing && currentId && <ShareDialog diagramId={currentId} doc={ed().doc} onClose={() => setSharing(false)} />}
    </div>
  );
}
