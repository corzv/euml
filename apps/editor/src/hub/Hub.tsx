// Hub de diagramas. Todas las páginas siguen el mismo esquema:
// cabecera con rótulo, título condensado y datos en mono; una barra con lo que falta y el
// modo (tarjetas o lista); pestañas cuando hay vistas; y el contenido, con selección múltiple y barra flotante.
// Arriba la ruta, la búsqueda (Ctrl K), Nuevo y la cuenta; a la izquierda el espacio y los proyectos con su huella.
// Sin sesión todo vive en este navegador; con sesión, en el espacio de la nube abierto (workspace.ts y cloud/).
import { createContext, useContext, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { emptyDocument, parseDocument, type DiagramType } from '@euml/core';
import { Diagram } from '@euml/react';
import { bounds } from '@euml/svg';
import { Ic, type IconName } from '../icons';
import { editorHref, SITE_URL } from '../load';
import { applyTheme, nextTheme, readTheme, themeFrom, THEMES, type ThemeChoice } from '../theme';
import { FRAMEWORKS, AI_VIEW, frameworkOf, type Framework, type ViewDef } from './frameworks';
import { avatarUri, useAccount } from './account';
import { emptyDiagramScene, emptyProjectsScene, emptySlotScene, IsoArt, projectScene, trashScene } from './scenes';
import { newTitleOf, TYPE_NAMES, TypeArt } from './types';
import { diagramTypeOf, flushSync, loadDoc, relatedDiagrams, sharedElements, useWorkspace, viewFor, type DiagramMeta, type Project } from './workspace';
import { cloudEnabled } from '../cloud/client';
import { askConfirm, CloudLayer, openAuth, openTeam, openUpgrade } from '../cloud/CloudUI';
import { SettingsPage } from './SettingsPage';
import { Keys, Palette, ShortcutsDialog, type Action } from './Palette';
import { assignTramas, ProjectMark } from './ProjectMark';
import { match } from './search';
import { TitleBlock } from './TitleBlock';
import { PLAN_NAMES, ROLE_NAMES, useSession } from '../cloud/session';
import './hub.css';

// ---------------------------------------------------------------- navegación y utilidades

/** En un proyecto, sin vista son todas las pestañas. */
type Route = { page: 'home' } | { page: 'project'; id: string; view?: string } | { page: 'diagrams' } | { page: 'trash' } | { page: 'settings' };
// Las rutas van en inglés (?s=home, diagrams, trash, settings). Los valores de antes siguen abriendo lo mismo.
const LEGACY_S: Record<string, string> = { inicio: 'home', sueltos: 'diagrams', loose: 'diagrams', papelera: 'trash', config: 'settings' };
const readRoute = (): Route => {
  const q = new URLSearchParams(location.search);
  if (q.get('p')) return { page: 'project', id: q.get('p')!, view: q.get('v') ?? undefined };
  const raw = q.get('s') ?? '', s = LEGACY_S[raw] ?? raw;
  return s === 'diagrams' ? { page: 'diagrams' } : s === 'trash' ? { page: 'trash' } : s === 'settings' ? { page: 'settings' } : { page: 'home' };
};
const hrefOf = (r: Route) =>
  r.page === 'project' ? `?p=${r.id}${r.view ? `&v=${r.view}` : ''}` : r.page === 'diagrams' ? '?s=diagrams' : r.page === 'trash' ? '?s=trash' : r.page === 'settings' ? '?s=settings' : '?s=home';
function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => { const on = () => setRoute(readRoute()); addEventListener('popstate', on); return () => removeEventListener('popstate', on); }, []);
  const go = (r: Route) => { history.pushState(null, '', hrefOf(r)); setRoute(r); };
  return [route, go] as const;
}

const ago = (t?: number) => {
  if (!t) return 'nunca';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  if (s < 86400 * 7) return `hace ${Math.round(s / 86400)} días`;
  return new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' });
};
// Antes de ir al editor se sube lo pendiente (un diagrama recién creado debe existir en la nube al abrirlo).
const open = (id: string) => { void flushSync().then(() => { location.href = editorHref(id); }); };
const DRAG = 'application/x-euml-diagram';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };

/** Modo del contenido, recordado por lugar (cada proyecto, todos los diagramas). */
type Mode = 'cards' | 'list';
function useMode(scope: string) {
  const key = `euml.hub.mode.${scope}`;
  const [mode, setMode] = useState<Mode>(() => (store.get(key) === 'list' ? 'list' : 'cards'));
  useEffect(() => setMode(store.get(key) === 'list' ? 'list' : 'cards'), [key]);
  return [mode, (m: Mode) => { setMode(m); store.set(key, m); }] as const;
}
type Sort = 'recent' | 'name' | 'code';
const SORTS: Record<Sort, string> = { recent: 'Recientes', name: 'A a Z', code: 'Por número' };
function useSort() {
  const [sort, setSort] = useState<Sort>(() => (store.get('euml.hub.sort') as Sort | null) ?? 'recent');
  return [sort, (s: Sort) => { setSort(s); store.set('euml.hub.sort', s); }] as const;
}
const sortList = (list: DiagramMeta[], sort: Sort, code?: Map<string, string>) => [...list].sort((a, b) =>
  Number(!!b.pinned) - Number(!!a.pinned)
  || (sort === 'name' ? a.title.localeCompare(b.title, 'es') : sort === 'code' && code ? (code.get(a.id) ?? '').localeCompare(code.get(b.id) ?? '', 'es', { numeric: true }) : b.updatedAt - a.updatedAt));

/** Número de lámina de cada diagrama del proyecto: la etiqueta de su vista y su orden de creación (L-01, P-02). */
function codesOf(project: Project, live: DiagramMeta[]) {
  const out = new Map<string, string>();
  for (const v of project.views) {
    live.filter((d) => d.projectId === project.id && d.viewKey === v.key).sort((a, b) => a.createdAt - b.createdAt)
      .forEach((d, i) => out.set(d.id, `${v.short}-${String(i + 1).padStart(2, '0')}`));
  }
  return out;
}
/** Tipo de cada diagrama según lo que tiene dibujado. */
function useTypes(list: DiagramMeta[]) {
  const sig = list.map((d) => d.id + d.updatedAt).join();
  return useMemo(() => new Map(list.map((d) => { const doc = loadDoc(d.id); return [d.id, doc ? diagramTypeOf(doc) : null] as const; })), [sig]);
}
const typeLabel = (t: DiagramType | null | undefined) => (t ? TYPE_NAMES[t] : 'sin piezas');

// Menú de acciones (botón ≡ o clic derecho), renombrar en el lugar y mover, compartidos por toda la pantalla.
interface MenuItem { label: string; icon?: IconName; run: () => void; note?: string; sep?: boolean; head?: boolean }
interface HubCtx { menu: (e: { clientX: number; clientY: number }, items: MenuItem[]) => void; renaming: string | null; rename: (key: string | null) => void; move: (ids: string[]) => void; go: (r: Route) => void }
const Ctx = createContext<HubCtx>(null!);
const anchor = (e: MouseEvent) => { const r = (e.currentTarget as Element).getBoundingClientRect(); return { clientX: r.left, clientY: r.bottom + 6 }; };

function Rename({ value, onDone, className }: { value: string; onDone: (v: string | null) => void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const end = (v: string | null) => { if (!done.current) { done.current = true; onDone(v); } };
  return (
    <input ref={ref} className={`hrename ${className ?? ''}`} defaultValue={value} aria-label="Nombre" onClick={(e) => e.stopPropagation()} onBlur={(e) => end(e.target.value)}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') end((e.target as HTMLInputElement).value); if (e.key === 'Escape') end(null); }} />
  );
}

/** La misma escena para todos los diagramas vacíos, como los proyectos sin diagramas. */
const EMPTY_DIAGRAM = emptyDiagramScene();

/** Miniatura: el diagrama con el mismo motor del lienzo, encuadrado sin agrandar de más uno chico. */
function Thumb({ id, stamp }: { id: string; stamp: number }) {
  const doc = useMemo(() => loadDoc(id), [id, stamp]);
  if (!doc || !Object.keys(doc.model.elements).length) return <span className="th empty"><IsoArt svg={EMPTY_DIAGRAM} label="Diagrama sin piezas" pad={8} /><small>Sin piezas todavía</small></span>;
  const b = bounds(doc, doc.views.main ?? Object.values(doc.views)[0]!, { pad: 12 });
  const w = Math.max(b.w, 300, b.h * 1.5), h = Math.max(b.h, 200, w / 1.6);
  const vb = { x: b.x - (w - b.w) / 2, y: b.y - (h - b.h) / 2, w, h };
  return <span className="th"><Diagram doc={doc} viewBox={vb} legend={false} /></span>;
}

/** Acciones de un diagrama, iguales en tarjetas, renglones y panel. */
function diagramItems(d: DiagramMeta, ctx: HubCtx): MenuItem[] {
  const ws = useWorkspace.getState();
  return [
    { label: 'Abrir', icon: 'edit', run: () => open(d.id) },
    { label: 'Renombrar', icon: 'type', run: () => ctx.rename(`d:${d.id}`) },
    { label: d.pinned ? 'Quitar fijado' : 'Fijar arriba', icon: 'pin', run: () => ws.update(d.id, { pinned: !d.pinned }) },
    { label: 'Duplicar', icon: 'copy', run: () => ws.duplicate(d.id) },
    { label: 'Mover a…', icon: 'move', run: () => ctx.move([d.id]) },
    { label: 'Mover a la papelera', icon: 'trash', sep: true, run: () => ws.trash(d.id) },
  ];
}
function projectItems(p: Project, ctx: HubCtx): MenuItem[] {
  const ws = useWorkspace.getState();
  return [
    { label: 'Abrir', icon: 'library', run: () => ctx.go({ page: 'project', id: p.id }) },
    { label: 'Renombrar', icon: 'type', run: () => ctx.rename(`p:${p.id}`) },
    { label: p.pinned ? 'Quitar fijado' : 'Fijar arriba', icon: 'pin', run: () => ws.updateProject(p.id, { pinned: !p.pinned }) },
    { label: 'Borrar proyecto', icon: 'trash', sep: true, run: () => { void confirmDelete(p).then((ok) => { if (ok) { ws.deleteProject(p.id); ctx.go({ page: 'home' }); } }); } },
  ];
}
const confirmDelete = (p: Project) => {
  const n = useWorkspace.getState().diagrams.filter((d) => d.projectId === p.id && !d.deletedAt).length;
  return n ? askConfirm({ title: `¿Borrar ${p.name}?`, text: `Sus ${n} ${n === 1 ? 'diagrama va' : 'diagramas van'} a la papelera y se pueden restaurar.`, confirm: 'Borrar proyecto' }) : Promise.resolve(true);
};

// ---------------------------------------------------------------- pantalla

export function Hub() {
  const session = useSession();
  const ws = useWorkspace();
  const [route, go] = useRoute();
  const [palette, setPalette] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  // Barra lateral contraída (solo íconos), recordada en este navegador.
  const [slim, setSlim] = useState(() => store.get('euml.hub.slim') === '1');
  const toggleSlim = () => setSlim((v) => { store.set('euml.hub.slim', v ? '0' : '1'); return !v; });
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>(readTheme());
  useEffect(() => applyTheme(theme), [theme]);
  const [newMenu, setNewMenu] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [pop, setPop] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [renaming, rename] = useState<string | null>(null);
  const [moving, setMoving] = useState<string[] | null>(null);
  useEffect(() => { document.title = 'Mis diagramas | eUML'; }, []);
  useEffect(() => {
    if (!pop) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.('.hpop')) setPop(null); };
    addEventListener('pointerdown', close, true); addEventListener('wheel', close, true);
    return () => { removeEventListener('pointerdown', close, true); removeEventListener('wheel', close, true); };
  }, [pop]);

  const ctx: HubCtx = { move: setMoving, menu: (e, items) => setPop({ x: Math.min(e.clientX, innerWidth - 270), y: Math.max(8, Math.min(e.clientY, innerHeight - 36 * items.length - 24)), items }), renaming, rename, go };
  const live = ws.diagrams.filter((d) => !d.deletedAt);
  const projects = [...ws.projects].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt);
  assignTramas(ws.projects);
  const loose = live.filter((d) => !d.projectId);
  const trash = ws.diagrams.filter((d) => d.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!);
  const newLoose = () => { const m = ws.createDiagram({ title: 'Diagrama sin título', doc: emptyDocument('Diagrama sin título') }); open(m.id); };
  const allow = (e: DragEvent) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } };
  const drop = (projectId?: string, viewKey?: string) => (e: DragEvent) => { const id = e.dataTransfer.getData(DRAG); if (id) { e.preventDefault(); ws.move(id, projectId, viewKey); } };

  const project = route.page === 'project' ? ws.projects.find((p) => p.id === route.id) : undefined;
  const view = project && route.page === 'project' ? project.views.find((v) => v.key === route.view) : undefined;
  /** Diagrama nuevo en una vista de un proyecto. */
  const newIn = (p: Project, v: ViewDef) => { const m = ws.createDiagram({ title: 'Diagrama sin título', projectId: p.id, viewKey: v.key, doc: emptyDocument('Diagrama sin título') }); open(m.id); };
  /** N: en la vista abierta; en un proyecto sin vista elegida, el menú Nuevo para escoger la vista; fuera, sin proyecto. */
  const newDiagram = () => { if (project && view) newIn(project, view); else if (project) setNewMenu(true); else newLoose(); };

  // Acciones de la paleta y atajos de teclado (los de una tecla, solo fuera de campos de texto).
  const whereOf = (d: DiagramMeta) => { const p = ws.projects.find((x) => x.id === d.projectId); return p ? `${p.name} / ${p.views.find((v) => v.key === d.viewKey)?.name ?? ''}` : 'Sin proyecto'; };
  const flipTheme = () => setTheme((t) => nextTheme(t));
  const actions: Action[] = [
    { id: 'new-loose', label: project ? `Nuevo diagrama en ${project.name}` : 'Nuevo diagrama', note: project ? (view ? `En ${view.name.toLowerCase()}` : 'Eliges la vista') : 'Sin proyecto todavía; lo ordenas después', icon: 'file', keys: ['N'], run: newDiagram, also: 'crear agregar añadir dibujar plano lamina new diagram' },
    { id: 'new-project', label: 'Nuevo proyecto', note: 'Con marco de vistas', icon: 'library', keys: ['P'], run: () => setWizard(true), also: 'crear agregar sistema carpeta new project' },
    { id: 'home', label: 'Ir al inicio', icon: 'home', keys: ['G', 'I'], run: () => go({ page: 'home' }), also: 'home portada principal' },
    { id: 'loose', label: 'Ir a todos los diagramas', icon: 'diagram', keys: ['G', 'D'], run: () => go({ page: 'diagrams' }), also: 'lista todos sin proyecto sueltos all diagrams' },
    { id: 'trash', label: 'Ir a la papelera', icon: 'trash', keys: ['G', 'P'], run: () => go({ page: 'trash' }), also: 'borrados eliminados restaurar trash' },
    { id: 'settings', label: 'Abrir configuración', note: 'Perfil, plan, equipo y datos', icon: 'properties', keys: [','], run: () => go({ page: 'settings' }), also: 'ajustes preferencias cuenta perfil plan facturacion equipo llaves api settings' },
    { id: 'theme', label: 'Cambiar el tema', note: `Ahora: ${THEMES.find(([t]) => t === theme)![1]}`, icon: 'theme', keys: ['T'], run: flipTheme, also: 'modo oscuro claro noche dia apariencia dark light' },
    { id: 'slim', label: slim ? 'Abrir la barra lateral' : 'Contraer la barra lateral', icon: slim ? 'chevron-right' : 'chevron-left', keys: ['['], run: toggleSlim, also: 'menu lateral sidebar ocultar mostrar colapsar' },
    { id: 'keys', label: 'Ver los atajos de teclado', icon: 'help', keys: ['?'], run: () => setKeysOpen(true), also: 'teclado shortcuts ayuda teclas' },
  ];
  const latest = useRef(actions);
  latest.current = actions;
  useEffect(() => {
    let chord = '';
    let chordAt = 0;
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((v) => !v); return; }
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, [contenteditable="true"], .hpal-back, .hmodal')) return;
      const run = (id: string) => { e.preventDefault(); latest.current.find((a) => a.id === id)?.run(); };
      // Dos teclas seguidas: G y luego I, S o P.
      if (chord === 'g' && Date.now() - chordAt < 900) {
        chord = '';
        const to = ({ i: 'home', d: 'loose', p: 'trash' } as Record<string, string>)[e.key.toLowerCase()];
        if (to) run(to);
        return;
      }
      switch (e.key) {
        case '/': e.preventDefault(); setPalette(true); break;
        case '?': run('keys'); break;
        case 'n': case 'N': run('new-loose'); break;
        case 'p': case 'P': run('new-project'); break;
        case 't': case 'T': run('theme'); break;
        case '[': run('slim'); break;
        case ',': run('settings'); break;
        case 'g': case 'G': chord = 'g'; chordAt = Date.now(); break;
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const crumbs: [string, Route | null][] = route.page === 'project' && project
    ? [[project.name, view ? { page: 'project', id: project.id } : null], ...(view ? [[view.name, null] as [string, null]] : [])]
    : route.page === 'diagrams' ? [['Todos los diagramas', null]] : route.page === 'trash' ? [['Papelera', null]] : route.page === 'settings' ? [['Configuración', null]] : [];

  return (
    <Ctx.Provider value={ctx}>
      <div className={slim ? 'hub slim' : 'hub'}>
        <nav className="hside" aria-label="Navegación">
          <div className="hside-top">
            <a className="hlogo" href="?s=home" onClick={(e) => { e.preventDefault(); go({ page: 'home' }); }} aria-label="eUML, inicio" title="eUML">
              <svg className="hmark" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="var(--ink)" /><g fill="none" stroke="var(--sheet)" strokeWidth="2.4" strokeLinejoin="round"><rect x="10" y="10" width="12" height="12" rx="3.4" /><rect x="26" y="10" width="12" height="12" rx="3.4" /><rect x="10" y="26" width="12" height="12" rx="3.4" /></g><circle cx="32" cy="32" r="6.4" fill="var(--sheet)" /></svg>
            </a>
            <SpaceSwitcher go={go} />
            <button type="button" className="hcollapse" aria-label={slim ? 'Abrir la barra' : 'Contraer la barra'} title={`${slim ? 'Abrir' : 'Contraer'} la barra  [`} onClick={toggleSlim}><Ic k={slim ? 'chevron-right' : 'chevron-left'} /></button>
          </div>
          <button type="button" className={route.page === 'home' ? 'hit on' : 'hit'} title="Inicio" onClick={() => go({ page: 'home' })}><Ic k="home" /><span className="t">Inicio</span></button>
          <button type="button" className={route.page === 'diagrams' ? 'hit on' : 'hit'} title="Todos los diagramas" onClick={() => go({ page: 'diagrams' })}><Ic k="diagram" /><span className="t">Todos los diagramas</span><small>{live.length || ''}</small></button>
          <div className="hsec"><span>Proyectos</span><button type="button" className="hadd" aria-label="Nuevo proyecto" title="Nuevo proyecto  P" onClick={() => setWizard(true)}><Ic k="plus" /></button></div>
          {projects.map((p) => (
            renaming === `p:${p.id}`
              ? <Rename key={p.id} value={p.name} className="side" onDone={(v) => { if (v?.trim()) ws.updateProject(p.id, { name: v.trim() }); rename(null); }} />
              : <button key={p.id} type="button" title={p.name} className={route.page === 'project' && route.id === p.id ? 'hit proj on' : 'hit proj'} onDragOver={allow} onDrop={drop(p.id)}
                  onClick={() => go({ page: 'project', id: p.id })} onContextMenu={(e) => { e.preventDefault(); ctx.menu(e, projectItems(p, ctx)); }}>
                  <ProjectMark id={p.id} name={p.name} size={20} /><span className="t">{p.name}</span>
                  {p.pinned ? <Ic k="pin" className="uic pinned" /> : <small>{live.filter((d) => d.projectId === p.id).length || ''}</small>}
                </button>
          ))}
          {!projects.length && <button type="button" className="hit ghost" title="Crear un proyecto" onClick={() => setWizard(true)}><Ic k="plus" /><span className="t">Crear un proyecto</span></button>}
          <div className="hgrow" />
          <button type="button" title="Papelera" className={route.page === 'trash' ? 'hit on' : 'hit'} onClick={() => go({ page: 'trash' })}><Ic k="trash" /><span className="t">Papelera</span><small>{trash.length || ''}</small></button>
          <div className="hfootn"><AccountMenu go={go} theme={theme} setTheme={setTheme} /></div>
        </nav>

        <div className="hcolm">
          <header className={scrolled ? 'hbar scrolled' : 'hbar'}>
            <nav className="crumbs" aria-label="Ruta">
              <button type="button" onClick={() => go({ page: 'home' })}>{session.current()?.name ?? 'Personal'}</button>
              {(crumbs.length ? crumbs : [['Inicio', null] as [string, null]]).map(([label, to], i) => (
                <span key={i}><i>/</i>{to ? <button type="button" onClick={() => go(to)}>{label}</button> : <b>{label}</b>}</span>
              ))}
            </nav>
            <button type="button" className="hsearch" onClick={() => setPalette(true)} aria-label="Buscar y acciones">
              <Ic k="search" /><span>{project ? `Buscar en ${project.name} y en todo` : 'Buscar diagramas, piezas o acciones'}</span><Keys keys={['Ctrl', 'K']} />
            </button>
            <div className="htools">
              <button type="button" className="htool" title={`Tema: ${THEMES.find(([t]) => t === theme)![1]}  T`} aria-label="Cambiar el tema" onClick={(e) => { themeFrom(e); setTheme(nextTheme(theme)); }}><Ic k={theme === 'hour' ? 'clock' : 'theme'} /></button>
              <button type="button" className="htool" title="Atajos de teclado  ?" aria-label="Atajos de teclado" onClick={() => setKeysOpen(true)}><Ic k="help" /></button>
              <div className="hwrap">
                <button className="hbtn" type="button" aria-expanded={newMenu} onClick={() => setNewMenu(!newMenu)}><Ic k="plus" />Nuevo</button>
                {newMenu && (
                  <div className="hfloat hmenu right wide" onMouseLeave={() => setNewMenu(false)}>
                    {project && <>
                      <h6 className="msec">Diagrama en {project.name}</h6>
                      {project.views.map((v) => (
                        <button key={v.key} type="button" className={view?.key === v.key ? 'on' : ''} onClick={() => { setNewMenu(false); newIn(project, v); }}>
                          <span className="lay">{v.short}</span><span><b>{v.name}</b><small>{v.question}</small></span>{view?.key === v.key && <Keys keys={['N']} />}
                        </button>
                      ))}
                      <hr />
                    </>}
                    <button type="button" onClick={() => { setNewMenu(false); newLoose(); }}><Ic k="file" /><span><b>{project ? 'Diagrama sin proyecto' : 'Diagrama'}</b><small>Lo ordenas después</small></span>{!project && <Keys keys={['N']} />}</button>
                    <button type="button" onClick={() => { setNewMenu(false); setWizard(true); }}><Ic k="library" /><span><b>Proyecto</b><small>Con marco de vistas</small></span><Keys keys={['P']} /></button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="hmain" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
            {route.page === 'home' && <Home projects={projects} live={live} loose={loose} newLoose={newLoose} newProject={() => setWizard(true)} />}
            {route.page === 'project' && (project
              ? <ProjectPage key={project.id} project={project} live={live} view={view} />
              : <div className="epage"><Empty scene={emptySlotScene()} label="Hueco vacío" title="Ese proyecto ya no existe" text="Puede que se haya borrado. Sus diagramas están en la papelera." action={['Ir al inicio', () => go({ page: 'home' })]} /></div>)}
            {route.page === 'diagrams' && <AllDiagrams live={live} projects={projects} newLoose={newLoose} />}
            {route.page === 'trash' && <TrashPage list={trash} />}
            {route.page === 'settings' && <SettingsPage />}
          </main>
        </div>

        {pop && (
          <div className="hfloat hmenu hpop" style={{ left: pop.x, top: pop.y }} role="menu">
            {pop.items.map((it, k) => (
              <div key={k}>
                {it.sep && k > 0 && <hr />}
                {it.head
                  ? <h6 className="msec">{it.label}</h6>
                  : <button type="button" role="menuitem" onClick={() => { setPop(null); it.run(); }}>{it.icon && <Ic k={it.icon} />}<span><b>{it.label}</b>{it.note && <small>{it.note}</small>}</span></button>}
              </div>
            ))}
          </div>
        )}
        {moving && <MoveDialog ids={moving} onClose={() => setMoving(null)} />}
        <CloudLayer />
        {wizard && <NewProject onClose={() => setWizard(false)} onCreated={(p) => { setWizard(false); go({ page: 'project', id: p.id }); }} />}
        {palette && <Palette diagrams={live} projects={projects} actions={actions} where={whereOf} openDiagram={open} openProject={(id) => go({ page: 'project', id })}
          thumb={(d) => <Thumb id={d.id} stamp={d.updatedAt} />} onClose={() => setPalette(false)} />}
        {keysOpen && <ShortcutsDialog onClose={() => setKeysOpen(false)} groups={[
          ['General', [[['Ctrl', 'K'], 'Buscar y acciones'], [['/'], 'Buscar'], [['?'], 'Esta lista'], [['T'], 'Cambiar el tema'], [['['], 'Contraer o abrir la barra']]],
          ['Crear', [[['N'], 'Diagrama'], [['P'], 'Proyecto']]],
          ['Ir a', [[['G', 'I'], 'Inicio'], [['G', 'D'], 'Todos los diagramas'], [['G', 'P'], 'Papelera'], [[','], 'Configuración']]],
          ['En la búsqueda', [[['↑', '↓'], 'Moverse'], [['Enter'], 'Abrir'], [['Tab'], 'Cambiar el filtro'], [['Esc'], 'Cerrar']]],
        ]} />}
      </div>
    </Ctx.Provider>
  );
}

// ---------------------------------------------------------------- cuenta y espacio de trabajo

/** La cuenta, abajo a la izquierda: avatar, nombre y plan; el menú se abre hacia arriba. */
function AccountMenu({ go, theme, setTheme }: { go: (r: Route) => void; theme: ThemeChoice; setTheme: (t: ThemeChoice) => void }) {
  const acc = useAccount(), session = useSession();
  const [openMenu, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  // Fijo a la ventana: la barra lateral (que se desplaza y se contrae) no lo recorta.
  const at = openMenu ? btn.current?.getBoundingClientRect() : undefined;
  const label = THEMES.find(([t]) => t === theme)![1];
  const cur = session.current();
  const plan = cur ? PLAN_NAMES[cur.plan] : 'Gratis';
  const where = !cloudEnabled ? 'Plan Gratis, guardado en este navegador'
    : session.user ? `Plan ${plan} con ${session.user.email}` : 'Sin cuenta: guardado en este navegador';
  const name = acc.name.trim() || session.user?.email?.split('@')[0] || 'Tu cuenta';
  useEffect(() => {
    if (!openMenu) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.('.hacct-wrap')) setOpen(false); };
    addEventListener('pointerdown', close, true);
    return () => removeEventListener('pointerdown', close, true);
  }, [openMenu]);
  return (
    <div className="hwrap hacct-wrap">
      <button ref={btn} type="button" className="hacct" aria-label="Cuenta" title={name} aria-expanded={openMenu} onClick={() => setOpen(!openMenu)}>
        <span className="havatar"><img src={avatarUri(acc.seed)} alt="" /></span>
        <span className="t"><b>{name}</b><small>{session.user ? `Plan ${plan}` : 'Sin cuenta'}</small></span>
        <Ic k="chevron-down" />
      </button>
      {openMenu && (
        <div className="hfloat hmenu up acc" style={at ? { position: 'fixed', left: at.left, bottom: innerHeight - at.top + 6 } : undefined}>
          <div className="acchead"><span className="havatar big"><img src={avatarUri(acc.seed)} alt="" /></span><span><b>{name}</b><small>{where}</small></span></div>
          <hr />
          <button type="button" onClick={() => { setOpen(false); go({ page: 'settings' }); }}><Ic k="properties" /><span><b>Configuración</b></span><Keys keys={[',']} /></button>
          <button type="button" onClick={(e) => { themeFrom(e); setTheme(nextTheme(theme)); }}><Ic k={theme === 'hour' ? 'clock' : 'theme'} /><span><b>Tema</b><small>{label[0]!.toUpperCase() + label.slice(1)}</small></span><Keys keys={['T']} /></button>
          {cloudEnabled && cur?.plan === 'free' && session.user && <button type="button" onClick={() => { setOpen(false); openUpgrade(); }}><Ic k="plus" /><span><b>Mejorar el plan</b><small>Diagramas ilimitados, PNG, SVG y PDF</small></span></button>}
          <button type="button" onClick={() => { location.href = SITE_URL; }}><Ic k="home" /><span><b>Ir al sitio de eUML</b></span></button>
          <hr />
          {!cloudEnabled
            ? <button type="button" disabled><Ic k="link" /><span><b>Iniciar sesión</b><small>Pronto: tus diagramas en la nube</small></span></button>
            : session.user
              ? <button type="button" onClick={() => { setOpen(false); void session.signOut(); }}><Ic k="link" /><span><b>Cerrar sesión</b><small>Tus diagramas siguen en la nube</small></span></button>
              : <button type="button" onClick={() => { setOpen(false); openAuth(); }}><Ic k="link" /><span><b>Iniciar sesión</b><small>Tus diagramas en la nube, en cualquier computadora</small></span></button>}
        </div>
      )}
    </div>
  );
}

/** Espacios: este navegador sin cuenta; con cuenta, Personal y los equipos, cada uno con su plan. */
function SpaceSwitcher({ go }: { go: (r: Route) => void }) {
  const session = useSession();
  const [openMenu, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const at = openMenu ? btn.current?.getBoundingClientRect() : undefined;
  const cur = session.current();
  const letter = (name: string) => name.trim()[0]?.toUpperCase() ?? 'P';
  const sub = (w: { kind: string; plan: keyof typeof PLAN_NAMES; role: keyof typeof ROLE_NAMES }) => `Plan ${PLAN_NAMES[w.plan]}${w.kind === 'team' ? ` como ${ROLE_NAMES[w.role].toLowerCase()}` : ''}`;
  return (
    <div className="hwrap space">
      <button ref={btn} type="button" className="hspace" aria-expanded={openMenu} onClick={() => setOpen(!openMenu)}>
        <span><b>{cur?.name ?? 'Personal'}</b><small>{cur ? `Plan ${PLAN_NAMES[cur.plan]}` : session.user || !cloudEnabled ? 'Plan Gratis' : 'En este navegador'}</small></span><Ic k="chevron-down" />
      </button>
      {openMenu && (
        <div className="hfloat hmenu wide" style={at ? { left: Math.max(8, at.left - 40), top: at.bottom + 8 } : undefined} onMouseLeave={() => setOpen(false)}>
          <h6 className="msec">Espacios</h6>
          {session.user ? session.workspaces.map((w) => (
            <button key={w.id} type="button" className={w.id === cur?.id ? 'on' : ''} onClick={() => { setOpen(false); void session.switchTo(w.id).then(() => go({ page: 'home' })); }}>
              <span className="sq">{letter(w.name)}</span><span><b>{w.name}</b><small>{w.kind === 'personal' ? `Solo tú en plan ${PLAN_NAMES[w.plan]}` : sub(w)}</small></span>{w.id === cur?.id && <Ic k="check" />}
            </button>
          )) : <button type="button" className="on" onClick={() => setOpen(false)}><span className="sq">P</span><span><b>Personal</b><small>En este navegador</small></span><Ic k="check" /></button>}
          {cloudEnabled
            ? <button type="button" onClick={() => { setOpen(false); session.user ? openTeam() : openAuth('Entra para crear un equipo.'); }}><span className="sq ghost"><Ic k="plus" /></span><span><b>Crear un equipo</b><small>Proyectos compartidos con el plan Team</small></span></button>
            : <button type="button" disabled><span className="sq ghost"><Ic k="plus" /></span><span><b>Crear un equipo</b><small>Proyectos compartidos con el plan Team</small></span></button>}
          <hr />
          <button type="button" onClick={() => { setOpen(false); go({ page: 'settings' }); }}><Ic k="properties" /><span><b>Configuración del espacio</b></span></button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- piezas comunes de las páginas

function Empty({ scene, title, text, action, label }: { scene: string; title: string; text: string; action?: [string, () => void]; label: string }) {
  return (
    <div className="hblank">
      <IsoArt svg={scene} label={label} className="bart" />
      <b>{title}</b>
      <p>{text}</p>
      {action && <button type="button" className="hbtn" onClick={action[1]}><Ic k="plus" />{action[0]}</button>}
    </div>
  );
}

/** Cabecera de página: rótulo en mono, título condensado, datos en fichas y las acciones a la derecha. */
function PageHead({ kick, title, chips, children }: { kick: string; title: ReactNode; chips?: [string, ReactNode][]; children?: ReactNode }) {
  return (
    <div className="ehead">
      <div className="et"><span className="kick">{kick}</span>{title}</div>
      {!!chips?.length && <TitleBlock items={chips} label="Datos" />}
      <span className="sp" />
      {children}
    </div>
  );
}

/** Barra bajo la cabecera: lo que hay o lo que falta a la izquierda; orden y modo a la derecha. */
function InfoBar({ children, sort, setSort, sorts, mode, setMode }: { children: ReactNode; sort?: Sort; setSort?: (s: Sort) => void; sorts?: Sort[]; mode?: Mode; setMode?: (m: Mode) => void }) {
  const ctx = useContext(Ctx);
  return (
    <div className="ebar">
      <div className="einfo">{children}</div>
      {sort && setSort && sorts && (
        <button type="button" className="fchip" onClick={(e) => ctx.menu(anchor(e), sorts.map((s) => ({ label: SORTS[s], icon: s === sort ? 'check' : undefined, run: () => setSort(s) })))}><Ic k="swap" />{SORTS[sort]}</button>
      )}
      {mode && setMode && (
        <span className="eseg" role="group" aria-label="Modo">
          <button type="button" aria-pressed={mode === 'cards'} onClick={() => setMode('cards')}><Ic k="view-grid" />Tarjetas</button>
          <button type="button" aria-pressed={mode === 'list'} onClick={() => setMode('list')}><Ic k="view-list" />Lista</button>
        </span>
      )}
    </div>
  );
}

/** Barra flotante cuando hay varios elegidos. */
function BulkBar({ count, actions, onClear }: { count: number; actions: { label: string; icon: IconName; run: () => void; main?: boolean }[]; onClear: () => void }) {
  return (
    <div className="bulk" role="toolbar" aria-label="Acciones de lo elegido">
      <b>{plural(count, 'elegido', 'elegidos')}</b>
      {actions.map((a) => <button key={a.label} type="button" className={a.main ? 'hi' : ''} onClick={a.run}><Ic k={a.icon} />{a.label}</button>)}
      <i />
      <button type="button" aria-label="Quitar selección" onClick={onClear}><Ic k="close" /></button>
    </div>
  );
}

/** Tarjeta de diagrama: miniatura, nombre, tipo y número; casilla para elegir varias. */
function DCard({ d, sub, code, checked, selecting, onToggle, placed }: { d: DiagramMeta; sub: string; code?: string; checked?: boolean; selecting?: boolean; onToggle?: () => void; placed?: boolean }) {
  const ctx = useContext(Ctx), ws = useWorkspace();
  const editing = ctx.renaming === `d:${d.id}`;
  const click = (e: MouseEvent) => {
    if (editing) return;
    if (onToggle && (e.ctrlKey || e.metaKey || e.shiftKey || selecting)) onToggle(); else open(d.id);
  };
  return (
    <div className={`fc${checked ? ' sel' : ''}${selecting ? ' picking' : ''}`} role="button" tabIndex={0} draggable={!editing}
      onDragStart={(e) => { e.dataTransfer.setData(DRAG, d.id); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={click} onKeyDown={(e) => { if (e.key === 'Enter' && !editing) open(d.id); if (e.key === ' ' && onToggle) { e.preventDefault(); onToggle(); } }}
      onContextMenu={(e) => { e.preventDefault(); ctx.menu(e, diagramItems(d, ctx)); }}>
      {onToggle && <button type="button" className="ck" aria-label={checked ? 'Quitar de lo elegido' : 'Elegir'} aria-pressed={checked} onClick={(e) => { e.stopPropagation(); onToggle(); }}>{checked && <Ic k="check" />}</button>}
      {d.pinned && <span className="pinb">fijado</span>}
      <Thumb id={d.id} stamp={d.updatedAt} />
      <div className="fb">
        {editing ? <Rename value={d.title} onDone={(v) => { if (v) ws.renameDiagram(d.id, v); ctx.rename(null); }} /> : <b>{d.title}</b>}
        {code && <span className="lay">{code}</span>}
        {placed && <Place d={d} />}
        <small className="meta">{sub}</small>
        <button type="button" className="more" aria-label="Acciones del diagrama" onClick={(e) => { e.stopPropagation(); ctx.menu(anchor(e), diagramItems(d, ctx)); }}><Ic k="menu" /></button>
      </div>
    </div>
  );
}

/** Dónde vive un diagrama: la seña y el nombre de su proyecto con la vista, o "Sin proyecto" punteado. */
function Place({ d }: { d: DiagramMeta }) {
  const p = useWorkspace((x) => x.projects.find((q) => q.id === d.projectId));
  if (!p) return <span className="fplace none"><i className="nomark" />Sin proyecto</span>;
  const v = p.views.find((x) => x.key === d.viewKey);
  return <span className="fplace"><ProjectMark id={p.id} name={p.name} size={16} /><b>{p.name}</b>{v && <em>{v.short}</em>}</span>;
}

interface Group { view: ViewDef; items: DiagramMeta[]; onNew: () => void; onPick: () => void }

/**
 * El contenido de una colección de diagramas en sus dos modos. Tarjetas: miniaturas grandes. Lista: el registro de
 * láminas con número, tipo y cifras en columnas y, a la derecha, la lámina elegida con su cajetín y con qué comparte
 * elementos. En los dos, Ctrl o la casilla eligen varias y la barra flotante actúa sobre ellas.
 */
function Browser({ items, groups, mode, code, place, newTile, empty, placed }: {
  items: DiagramMeta[]; groups?: Group[]; mode: Mode; code?: Map<string, string>; placed?: boolean;
  place: (d: DiagramMeta) => { project: string; view: string };
  newTile?: [string, () => void]; empty: ReactNode;
}) {
  const ws = useWorkspace(), ctx = useContext(Ctx);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const types = useTypes(items);
  const ids = items.map((d) => d.id).join();
  useEffect(() => { setSel((s) => new Set([...s].filter((id) => items.some((d) => d.id === id)))); }, [ids]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, textarea')) return;
      if (e.key === 'Escape') setSel(new Set());
      if (e.key === 'Delete' && sel.size) { sel.forEach((id) => ws.trash(id)); setSel(new Set()); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [sel]);
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const sub = (d: DiagramMeta) => `${typeLabel(types.get(d.id))}, ${d.stats.nodes} el., ${ago(d.updatedAt)}`;
  const card = (d: DiagramMeta) => <DCard key={d.id} d={d} sub={sub(d)} code={code?.get(d.id)} checked={sel.has(d.id)} selecting={sel.size > 0} onToggle={() => toggle(d.id)} placed={placed} />;
  const bulk = sel.size > 0 && (
    <BulkBar count={sel.size} onClear={() => setSel(new Set())} actions={[
      { label: 'Mover a…', icon: 'move', main: true, run: () => ctx.move([...sel]) },
      { label: 'Duplicar', icon: 'copy', run: () => { sel.forEach((id) => ws.duplicate(id)); setSel(new Set()); } },
      { label: 'Papelera', icon: 'trash', run: () => { sel.forEach((id) => ws.trash(id)); setSel(new Set()); } },
    ]} />
  );
  const total = groups ? groups.reduce((n, g) => n + g.items.length, 0) : items.length;
  if (!total && !groups) return <div className="eempty">{empty}</div>;

  if (mode === 'cards') return (
    <div className="ebody">
      {groups ? groups.map((g) => (
        <section key={g.view.key} className="egroup">
          <div className="ghead">
            <span className="lay">{g.view.short}</span><b>{g.view.name}</b><small>{g.view.question}</small><em>{g.items.length}</em>
            <span className="sp" /><button type="button" className="glink" onClick={g.onPick}>Ver la vista<Ic k="chevron-right" /></button>
          </div>
          {g.items.length
            ? <div className="egrid">{g.items.map(card)}</div>
            : <button type="button" className="gempty" onClick={g.onNew}><span>{g.view.name} sin diagramas.{g.view.diagrams.length ? ` Aquí suelen ir ${g.view.diagrams.map((t) => TYPE_NAMES[t]).join(', ')}.` : ''}</span><b><Ic k="plus" />Diagrama</b></button>}
        </section>
      )) : (
        <div className="egrid">
          {items.map(card)}
          {newTile && <button type="button" className="fc newc" onClick={newTile[1]}><span><Ic k="plus" />{newTile[0]}</span></button>}
        </div>
      )}
      {bulk}
    </div>
  );

  const flat = groups ? groups.flatMap((g) => g.items) : items;
  const picked = flat.find((d) => d.id === focus) ?? flat[0];
  const row = (d: DiagramMeta) => (
    ctx.renaming === `d:${d.id}`
      ? <tr key={d.id} className="on"><td className="c" /><td className="n">{code?.get(d.id)}</td><td className="t" colSpan={5}><Rename value={d.title} onDone={(v) => { if (v) ws.renameDiagram(d.id, v); ctx.rename(null); }} /></td></tr>
      : <tr key={d.id} className={`${picked?.id === d.id ? 'on' : ''}${sel.has(d.id) ? ' sel' : ''}`} draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG, d.id); e.dataTransfer.effectAllowed = 'move'; }}
          onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) toggle(d.id); else setFocus(d.id); }} onDoubleClick={() => open(d.id)}
          onContextMenu={(e) => { e.preventDefault(); ctx.menu(e, diagramItems(d, ctx)); }}>
          <td className="c"><button type="button" className="ck" aria-label="Elegir" aria-pressed={sel.has(d.id)} onClick={(e) => { e.stopPropagation(); toggle(d.id); }}>{sel.has(d.id) && <Ic k="check" />}</button></td>
          {code && <td className="n">{code.get(d.id)}</td>}
          <td className="t"><span className="mini"><Thumb id={d.id} stamp={d.updatedAt} /></span><b>{d.title}</b>{d.pinned && <Ic k="pin" />}</td>
          {placed && <td><Place d={d} /></td>}
          <td>{typeLabel(types.get(d.id))}</td>
          <td className="m">{d.stats.nodes}</td>
          <td className="m">{d.stats.edges}</td>
          <td className="m">{ago(d.updatedAt)}</td>
        </tr>
  );
  const cols = (code ? 7 : 6) + (placed ? 1 : 0);
  return (
    <div className="ebody list">
      <div className="elist">
        <div className="etable">
          <table className="reg">
            <thead><tr><th className="c" />{code && <th>N.º</th>}<th>Diagrama</th>{placed && <th>Proyecto</th>}<th>Tipo</th><th className="m">Elem.</th><th className="m">Conex.</th><th className="m">Cambio</th></tr></thead>
            <tbody>
              {groups ? groups.map((g) => [
                <tr key={`g-${g.view.key}`} className="g"><td colSpan={cols}><span><span className="lay">{g.view.short}</span><button type="button" className="glink" onClick={g.onPick}>{g.view.name}</button><small>{g.view.question}</small><em>{g.items.length}</em></span></td></tr>,
                ...(g.items.length ? g.items.map(row) : [<tr key={`e-${g.view.key}`} className="empty"><td colSpan={cols}><button type="button" onClick={g.onNew}>Sin diagramas.{g.view.diagrams.length ? ` Aquí suelen ir ${g.view.diagrams.map((t) => TYPE_NAMES[t]).join(', ')}.` : ''}<b><Ic k="plus" />Diagrama</b></button></td></tr>]),
              ]) : items.map(row)}
            </tbody>
          </table>
          {!groups && newTile && <button type="button" className="mnew" onClick={newTile[1]}><Ic k="plus" />{newTile[0]}</button>}
        </div>
        {picked ? <Inspector d={picked} code={code?.get(picked.id)} type={types.get(picked.id)} place={place(picked)} codes={code} /> : <div className="insp none"><p className="hint">Elige un diagrama para ver su lámina.</p></div>}
      </div>
      {bulk}
    </div>
  );
}

/** La lámina elegida en la lista: el dibujo, su cajetín y los diagramas que comparten elementos con ella. */
function Inspector({ d, code, type, place, codes }: { d: DiagramMeta; code?: string; type?: DiagramType | null; place: { project: string; view: string }; codes?: Map<string, string> }) {
  const ws = useWorkspace(), ctx = useContext(Ctx);
  const related = useMemo(() => relatedDiagrams(d.id, ws.diagrams, ws.projects), [d.id, d.updatedAt, ws.diagrams, ws.projects]);
  return (
    <aside className="insp">
      <div className="itop">{code && <span className="lay">{code}</span>}<b>{d.title}</b><span className="sp" />{d.pinned && <Ic k="pin" />}</div>
      <div className="isheet" onDoubleClick={() => open(d.id)} title="Doble clic para abrir">
        <Thumb id={d.id} stamp={d.updatedAt} />
        <div className="cajetin">
          <div className="big"><small>Diagrama</small><span>{d.title}</span></div><div><small>Número</small><span>{code ?? 'sin número'}</span></div><div><small>Tipo</small><span>{typeLabel(type)}</span></div>
          <div><small>Proyecto</small><span>{place.project}</span></div><div><small>Vista</small><span>{place.view}</span></div><div><small>Cambio</small><span>{ago(d.updatedAt)}</span></div>
        </div>
      </div>
      <div className="trace">
        <span className="kick">Comparte elementos con</span>
        {related.length ? related.slice(0, 4).map((r) => (
          <button key={r.meta.id} type="button" className="trow2" onClick={() => open(r.meta.id)}>
            <code>{codes?.get(r.meta.id) ?? (r.meta.projectId ? '...' : 'sin proy.')}</code><span>{r.meta.title}</span><small>{plural(r.count, 'elemento', 'elementos')}</small>
          </button>
        )) : <p className="hint">Ningún otro diagrama usa sus elementos.</p>}
      </div>
      <div className="acts">
        <button type="button" className="hbtn" onClick={() => open(d.id)}>Abrir</button>
        <button type="button" className="hbtn ghost" onClick={() => ctx.move([d.id])}><Ic k="move" />Mover</button>
        <button type="button" className="hbtn ghost icon" aria-label="Acciones del diagrama" onClick={(e) => ctx.menu(anchor(e), diagramItems(d, ctx))}><Ic k="menu" /></button>
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------- páginas

/** Proyecto como clase UML, igual que los planes de la landing: la escena con sus vistas, «proyecto», atributos y operaciones. */
function ProjectCard({ p, live }: { p: Project; live: DiagramMeta[] }) {
  const ws = useWorkspace(), ctx = useContext(Ctx);
  const own = live.filter((d) => d.projectId === p.id);
  const empty = p.views.filter((v) => !own.some((d) => d.viewKey === v.key));
  const scene = useMemo(() => projectScene(p.views.map((v) => ({ short: v.short, count: own.filter((d) => d.viewKey === v.key).length })), !!p.pinned), [p, own.length, own.map((d) => d.viewKey).join()]);
  const go = () => ctx.renaming !== `p:${p.id}` && ctx.go({ page: 'project', id: p.id });
  return (
    <article className={p.pinned ? 'pclass rec' : 'pclass'} role="button" tabIndex={0} onClick={go} onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
      onContextMenu={(e) => { e.preventDefault(); ctx.menu(e, projectItems(p, ctx)); }}>
      <div className="pc-art"><IsoArt svg={scene} label={`Vistas de ${p.name}`} /></div>
      <div className="pc-h">
        <ProjectMark id={p.id} name={p.name} size={30} className="pc-mark" />
        <small>«proyecto»</small>
        {ctx.renaming === `p:${p.id}` ? <Rename value={p.name} onDone={(v) => { if (v?.trim()) ws.updateProject(p.id, { name: v.trim() }); ctx.rename(null); }} /> : <b>{p.name}</b>}
        <em>{p.pinned ? '{fijado}' : ' '}</em>
      </div>
      <ul className="pc-a">
        <li><b>+ marco:</b> {frameworkOf(p.framework).name}</li>
        <li><b>+ diagramas:</b> {own.length}</li>
        <li><b>+ cambio:</b> {ago(p.updatedAt)}</li>
        <li className="inh">{!own.length ? 'sin diagramas todavía' : empty.length ? `falta: ${empty.map((v) => v.short).join(', ')}` : 'todas las vistas con diagramas'}</li>
      </ul>
      <div className="pc-o"><code>operaciones</code><span>abrir()</span><button type="button" className="more" aria-label="Acciones del proyecto" onClick={(e) => { e.stopPropagation(); ctx.menu(anchor(e), projectItems(p, ctx)); }}><Ic k="menu" /></button></div>
    </article>
  );
}

function Home({ projects, live, loose, newLoose, newProject }: { projects: Project[]; live: DiagramMeta[]; loose: DiagramMeta[]; newLoose: () => void; newProject: () => void }) {
  const ws = useWorkspace(), acc = useAccount(), ctx = useContext(Ctx);
  // Recientes: lo último que se abrió (o, si nada se ha abierto, lo último que cambió).
  const opened = [...live].filter((d) => d.openedAt).sort((a, b) => b.openedAt! - a.openedAt!);
  const recent = (opened.length ? opened : sortList(live, 'recent')).slice(0, 6);
  const shared = useMemo(() => sharedElements(ws.projects, ws.diagrams).slice(0, 6), [ws.projects, ws.diagrams]);
  const cta = useMemo(() => emptyProjectsScene(), []);
  const first = acc.name.trim().split(' ')[0];
  // Primera vez, sin nada: el cierre de la landing (una plataforma lista para su primer diagrama) como bienvenida.
  if (!projects.length && !live.length) return (
    <div className="epage">
      <section className="welcome">
        <div><span className="kick">Mis proyectos y diagramas</span><h1>{first ? `Hola, ${first}. ` : ''}Tu primer plano empieza aquí.</h1>
          <p>Un proyecto ordena los diagramas de un sistema en vistas estándar, como el modelo 4+1. Si solo quieres dibujar, empieza con un diagrama y lo ordenas después.</p>
          <div className="acts"><button type="button" className="hbtn" onClick={newProject}><Ic k="plus" />Crear un proyecto</button><button type="button" className="hbtn ghost" onClick={newLoose}>Dibujar un diagrama</button></div></div>
        <IsoArt svg={cta} label="Una plataforma lista para su primer diagrama" className="wart" />
      </section>
    </div>
  );
  return (
    <div className="epage">
      <PageHead kick="Mis proyectos y diagramas" title={<h1>{first ? `Hola, ${first}` : 'Inicio'}</h1>}
        chips={[['Proyectos', projects.length], ['Diagramas', live.length], ...(loose.length ? [['Sin proyecto', loose.length] as [string, number]] : [])]} />
      <div className={shared.length ? 'ebody home with-aside' : 'ebody home'}>
        <div className="hcol">
          <section className="block">
            <div className="bhead">
              <span className="bico"><Ic k="library" /></span><h2>Proyectos</h2><em>{projects.length}</em>
              <small>cada uno con su seña; la escena muestra sus vistas, más alta la que tiene más diagramas</small>
            </div>
            {projects.length ? (
              <div className="pgrid">
                {projects.map((p) => <ProjectCard key={p.id} p={p} live={live} />)}
                <button type="button" className="pclass add" onClick={newProject}><Ic k="plus" />Nuevo proyecto</button>
              </div>
            ) : (
              <div className="pnone">
                <IsoArt svg={cta} label="Plataforma vacía" className="pnone-art" />
                <span><b>Ordena tus diagramas en proyectos</b><small>Un proyecto agrupa los diagramas de un sistema en vistas estándar (4+1, C4, arc42).{loose.length ? ` Tienes ${plural(loose.length, 'diagrama', 'diagramas')} sin proyecto esperando uno.` : ''}</small></span>
                <button type="button" className="hbtn" onClick={newProject}><Ic k="plus" />Crear un proyecto</button>
              </div>
            )}
          </section>
          <section className="block">
            <div className="bhead">
              <span className="bico"><Ic k="diagram" /></span><h2>Diagramas recientes</h2><em>{live.length}</em>
              <small>cada tarjeta dice a qué proyecto pertenece</small>
              <span className="sp" /><button type="button" className="glink" onClick={() => ctx.go({ page: 'diagrams' })}>Ver todos<Ic k="chevron-right" /></button>
            </div>
            <div className="egrid">
              {recent.map((d) => <DCard key={d.id} d={d} sub={d.openedAt ? `abierto ${ago(d.openedAt)}` : `cambio ${ago(d.updatedAt)}`} placed />)}
              <button type="button" className="fc newc" onClick={newLoose}><span><Ic k="plus" />Diagrama</span></button>
            </div>
          </section>
        </div>
        {shared.length > 0 && (
          <aside className="paside">
            <span className="kick">En más de un proyecto</span>
            <p className="hint">El mismo elemento en varios proyectos. Si cambia en uno, revisa los otros.</p>
            {shared.map((e) => <div key={`${e.stereotype}|${e.name}`} className="xe"><span><small>«{e.stereotype}»</small><b>{e.name}</b><small>{e.projectNames.join(', ')}</small></span><em>{e.projects.size}</em></div>)}
          </aside>
        )}
      </div>
    </div>
  );
}

function ProjectPage({ project, live, view }: { project: Project; live: DiagramMeta[]; view?: ViewDef }) {
  const ws = useWorkspace(), ctx = useContext(Ctx);
  const [mode, setMode] = useMode(project.id);
  const [sort, setSort] = useSort();
  const [hideTips, setHideTips] = useState(() => store.get('euml.hub.suggest') === 'off');
  const own = live.filter((d) => d.projectId === project.id);
  const code = useMemo(() => codesOf(project, live), [project, live.map((d) => d.id + d.projectId + d.viewKey).join()]);
  const count = (key: string) => own.filter((d) => d.viewKey === key).length;
  const missing = project.views.filter((v) => !count(v.key));
  const create = (v: ViewDef, t?: DiagramType) => {
    const title = t ? newTitleOf(t) : 'Diagrama sin título';
    const m = ws.createDiagram({ title, projectId: project.id, viewKey: v.key, doc: emptyDocument(title) }); open(m.id);
  };
  const pick = (key?: string) => ctx.go({ page: 'project', id: project.id, view: key });
  const dropOn = (key: string) => (e: DragEvent) => { const id = e.dataTransfer.getData(DRAG); if (id) { e.preventDefault(); ws.move(id, project.id, key); } };
  const items = sortList(view ? own.filter((d) => d.viewKey === view.key) : own, sort, code);
  const groups: Group[] | undefined = view ? undefined : project.views.map((v) => ({ view: v, items: items.filter((d) => d.viewKey === v.key), onNew: () => create(v), onPick: () => pick(v.key) }));
  const place = (d: DiagramMeta) => ({ project: project.name, view: project.views.find((v) => v.key === d.viewKey)?.name ?? '' });
  return (
    <div className="epage">
      <PageHead kick="«proyecto»" chips={[['Marco', frameworkOf(project.framework).name], ['Diagramas', own.length], ['Último cambio', ago(project.updatedAt)]]}
        title={ctx.renaming === `p:${project.id}`
          ? <Rename value={project.name} className="h1" onDone={(val) => { if (val?.trim()) ws.updateProject(project.id, { name: val.trim() }); ctx.rename(null); }} />
          : <h1 onDoubleClick={() => ctx.rename(`p:${project.id}`)} title="Doble clic para renombrar">{project.name}</h1>}>
        <button type="button" className="hbtn ghost" onClick={(e) => ctx.menu(anchor(e), projectItems(project, ctx))}><Ic k="menu" />Acciones del proyecto</button>
      </PageHead>
      <InfoBar sort={sort} setSort={setSort} sorts={['recent', 'name', 'code']} mode={mode} setMode={setMode}>
        <span className="cover" aria-hidden="true">{project.views.map((v) => <i key={v.key} className={count(v.key) ? '' : 'o'} title={v.name} />)}</span>
        <span><b>{project.views.length - missing.length} de {project.views.length} vistas</b> con diagramas.{missing.length ? ` Falta${missing.length > 1 ? 'n' : ''} ${missing.map((v) => v.name.replace(/^Vista (de |)/, '').toLowerCase()).join(', ')}.` : ' Todas las vistas tienen diagramas.'}</span>
      </InfoBar>
      <div className="etabs" role="tablist" aria-label="Vistas">
        <button type="button" role="tab" aria-selected={!view} className={!view ? 'tab on' : 'tab'} onClick={() => pick()}>Todas<em>{own.length}</em></button>
        {project.views.map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={view?.key === v.key} className={`tab${view?.key === v.key ? ' on' : ''}${count(v.key) ? '' : ' void'}`}
            onClick={() => pick(v.key)} onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG)) e.preventDefault(); }} onDrop={dropOn(v.key)} title={v.question}>
            <span className="lay">{v.short}</span>{v.name.replace(/^Vista (de |)/, '').replace(/^./, (c) => c.toUpperCase())}<em>{count(v.key)}</em>
          </button>
        ))}
      </div>
      {view && !hideTips && view.diagrams.length > 0 && (
        <div className="suggest">
          <small>{view.question} Suele llevar:</small>
          {view.diagrams.map((t) => <button key={t} type="button" className="tpl" onClick={() => create(view, t)} title={`Nuevo ${newTitleOf(t).toLowerCase()}`}><TypeArt t={t} />{TYPE_NAMES[t][0]!.toUpperCase() + TYPE_NAMES[t].slice(1)}</button>)}
          <span className="sp" /><button type="button" className="glink" onClick={() => { setHideTips(true); store.set('euml.hub.suggest', 'off'); }}>Ocultar</button>
        </div>
      )}
      <Browser items={items} groups={groups} mode={mode} code={code} place={place}
        newTile={view ? [`Diagrama en ${view.name.toLowerCase()}`, () => create(view)] : undefined}
        empty={view && <Empty scene={emptySlotScene()} label="Una pieza por bajar a su hueco" title={`${view.name} sin diagramas`} text={`${view.question}${view.diagrams.length ? ` Aquí van diagramas de ${view.diagrams.map((t) => TYPE_NAMES[t]).join(', ')}.` : ''}`} action={['Nuevo diagrama', () => create(view)]} />} />
    </div>
  );
}

/** Todos los diagramas del espacio, con filtros por proyecto (también "Sin proyecto") y por tipo. */
function AllDiagrams({ live, projects, newLoose }: { live: DiagramMeta[]; projects: Project[]; newLoose: () => void }) {
  const ctx = useContext(Ctx);
  const [mode, setMode] = useMode('all');
  const [sort, setSort] = useSort();
  const [where, setWhere] = useState<string>('all'); // 'all', 'none' o el id de un proyecto
  const [type, setType] = useState<string>('all');
  const types = useTypes(live);
  const inScope = live.filter((d) => where === 'all' || (where === 'none' ? !d.projectId : d.projectId === where));
  const typeKeys = [...new Set(inScope.map((d) => types.get(d.id) ?? ''))];
  const items = sortList(inScope.filter((d) => type === 'all' || (types.get(d.id) ?? '') === type), sort === 'code' ? 'recent' : sort);
  const none = live.filter((d) => !d.projectId).length;
  const proj = projects.find((p) => p.id === where);
  const place = (d: DiagramMeta) => { const p = projects.find((x) => x.id === d.projectId); return { project: p?.name ?? 'sin proyecto', view: p?.views.find((v) => v.key === d.viewKey)?.name ?? 'ninguna' }; };
  const pickType = (e: MouseEvent) => ctx.menu(anchor(e), [
    { label: 'Todos los tipos', icon: type === 'all' ? 'check' : undefined, run: () => setType('all') },
    ...typeKeys.map((k) => ({ label: typeLabel((k || null) as DiagramType | null), icon: (type === k ? 'check' : undefined) as IconName | undefined, run: () => setType(k) })),
  ]);
  return (
    <div className="epage">
      <PageHead kick="En este espacio" title={<h1>Todos los diagramas</h1>} chips={[['Diagramas', live.length], ['En proyectos', live.length - none], ['Sin proyecto', none]]} />
      <div className="dfilter" role="tablist" aria-label="Proyecto">
        <button type="button" role="tab" aria-selected={where === 'all'} className={where === 'all' ? 'on' : ''} onClick={() => setWhere('all')}>Todos<em>{live.length}</em></button>
        {projects.map((p) => {
          const n = live.filter((d) => d.projectId === p.id).length;
          return <button key={p.id} type="button" role="tab" aria-selected={where === p.id} className={where === p.id ? 'on' : ''} onClick={() => setWhere(p.id)}><ProjectMark id={p.id} name={p.name} size={18} />{p.name}<em>{n}</em></button>;
        })}
        {none > 0 && <button type="button" role="tab" aria-selected={where === 'none'} className={where === 'none' ? 'on' : ''} onClick={() => setWhere('none')}><i className="nomark" />Sin proyecto<em>{none}</em></button>}
      </div>
      <InfoBar sort={sort === 'code' ? 'recent' : sort} setSort={setSort} sorts={['recent', 'name']} mode={mode} setMode={setMode}>
        <button type="button" className="fchip" onClick={pickType}><Ic k="filter" />{type === 'all' ? 'Todos los tipos' : typeLabel((type || null) as DiagramType | null)}</button>
        <span>{where === 'none' ? 'Sin proyecto todavía: elige varios y usa Mover a, o arrástralos a un proyecto de la barra lateral.' : proj ? <>Los de <b>{proj.name}</b>. <button type="button" className="glink" onClick={() => ctx.go({ page: 'project', id: proj.id })}>Abrir el proyecto con sus vistas</button></> : 'Cada tarjeta dice a qué proyecto pertenece.'}</span>
      </InfoBar>
      <Browser items={items} mode={mode} place={place} placed={where === 'all' || where === 'none'} newTile={where === 'none' || where === 'all' ? ['Diagrama', newLoose] : undefined}
        empty={<Empty scene={emptySlotScene()} label="Una pieza por bajar a su hueco" title="Ningún diagrama aquí" text={type !== 'all' ? 'Ninguno de ese tipo con este filtro.' : 'Crea un diagrama; puedes ordenarlo en un proyecto después.'} action={['Nuevo diagrama', newLoose]} />} />
    </div>
  );
}

function TrashPage({ list }: { list: DiagramMeta[] }) {
  const ws = useWorkspace();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const was = (d: DiagramMeta) => { const p = ws.projects.find((x) => x.id === d.projectId); return p ? `${p.name} / ${p.views.find((v) => v.key === d.viewKey)?.name ?? ''}` : 'sin proyecto'; };
  const empty = () => { void askConfirm({ title: `¿Vaciar la papelera?`, text: `Se borran para siempre ${plural(list.length, 'diagrama', 'diagramas')}. No se puede deshacer.`, confirm: 'Vaciar papelera' }).then((ok) => { if (ok) list.forEach((d) => ws.purge(d.id)); }); };
  return (
    <div className="epage">
      <PageHead kick="Papelera" title={<h1>Papelera</h1>} chips={[['Diagramas', list.length]]}>
        {list.length > 0 && <button type="button" className="hbtn ghost" onClick={empty}><Ic k="trash" />Vaciar papelera</button>}
      </PageHead>
      <InfoBar>Restaura un diagrama a donde estaba (si su proyecto ya no existe, queda sin proyecto) o bórralo para siempre.</InfoBar>
      {list.length ? (
        <div className="ebody list">
          <div className="elist one">
            <div className="etable">
              <table className="reg">
                <thead><tr><th className="c" /><th>Diagrama</th><th>Estaba en</th><th className="m">Elem.</th><th className="m">A la papelera</th><th /></tr></thead>
                <tbody>
                  {list.map((d) => (
                    <tr key={d.id} className={sel.has(d.id) ? 'sel' : ''} onClick={() => toggle(d.id)}>
                      <td className="c"><button type="button" className="ck" aria-label="Elegir" aria-pressed={sel.has(d.id)} onClick={(e) => { e.stopPropagation(); toggle(d.id); }}>{sel.has(d.id) && <Ic k="check" />}</button></td>
                      <td className="t"><span className="mini"><Thumb id={d.id} stamp={d.updatedAt} /></span><b>{d.title}</b></td>
                      <td>{was(d)}</td>
                      <td className="m">{d.stats.nodes}</td>
                      <td className="m">{ago(d.deletedAt)}</td>
                      <td className="a"><button type="button" className="hbtn ghost sm" onClick={(e) => { e.stopPropagation(); ws.restore(d.id); }}>Restaurar</button><button type="button" className="hbtn ghost sm" onClick={(e) => { e.stopPropagation(); ws.purge(d.id); }}>Borrar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {sel.size > 0 && <BulkBar count={sel.size} onClear={() => setSel(new Set())} actions={[
            { label: 'Restaurar', icon: 'undo', main: true, run: () => { sel.forEach((id) => ws.restore(id)); setSel(new Set()); } },
            { label: 'Borrar para siempre', icon: 'trash', run: () => { sel.forEach((id) => ws.purge(id)); setSel(new Set()); } },
          ]} />}
        </div>
      ) : <div className="eempty"><Empty scene={trashScene()} label="Papelera vacía" title="La papelera está vacía" text="Lo que mandes a la papelera aparece aquí y se puede restaurar." /></div>}
    </div>
  );
}

// ---------------------------------------------------------------- proyecto nuevo

function NewProject({ onClose, onCreated }: { onClose: () => void; onCreated: (p: Project) => void }) {
  const ws = useWorkspace(), acc = useAccount();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [fw, setFw] = useState<Framework['id']>(acc.framework);
  const [ai, setAi] = useState(false);
  const [start, setStart] = useState<'empty' | 'file'>('empty');
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const views = [...frameworkOf(fw).views, ...(ai ? [AI_VIEW] : [])];
  const steps = ['Nombre', 'Marco de vistas', 'Cómo empezar', 'Personas'];
  const create = async () => {
    const p = ws.createProject({ name, framework: fw, aiView: ai });
    if (start === 'file') for (const f of files) {
      try { const doc = parseDocument(JSON.parse(await f.text())); ws.createDiagram({ title: doc.title, projectId: p.id, viewKey: viewFor(p, doc), doc }); } catch { /* se salta lo que no es eUML */ }
    }
    onCreated(p);
  };
  let body: ReactNode;
  if (step === 1) body = (<><h3>¿Cómo se llama el proyecto?</h3><p>El sistema o producto que vas a describir. Se puede cambiar después.</p>
    <input className="hinput big" autoFocus value={name} placeholder="Asistente de soporte" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) setStep(2); }} /></>);
  else if (step === 2) body = (<><h3>¿Cómo se organizan las vistas?</h3><p>Las carpetas de primer nivel del proyecto. Se pueden renombrar o agregar después.</p>
    <div className="fws">{FRAMEWORKS.map((f) => <button key={f.id} type="button" className={fw === f.id ? 'fwc on' : 'fwc'} aria-pressed={fw === f.id} onClick={() => setFw(f.id)}><b>{f.name}</b><span>{f.summary}</span><small>{f.note}</small></button>)}</div>
    <label className="chk"><input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} />Agregar una vista de IA para agentes, modelos y evaluación</label></>);
  else if (step === 3) body = (<><h3>¿Cómo empiezas?</h3><p>Puedes dejar las vistas vacías o traer diagramas que ya tengas.</p>
    <div className="fws"><button type="button" className={start === 'empty' ? 'fwc on' : 'fwc'} onClick={() => setStart('empty')}><b>Vacío</b><span>Las vistas listas para tu primer diagrama</span></button>
      <button type="button" className={start === 'file' ? 'fwc on' : 'fwc'} onClick={() => { setStart('file'); fileRef.current?.click(); }}><b>Con archivos .euml</b><span>{files.length ? `${plural(files.length, 'archivo', 'archivos')}; cada uno va a la vista de su tipo` : 'Cada diagrama va a la vista que corresponde a su tipo'}</span></button></div>
    <input ref={fileRef} type="file" accept=".json,.euml,application/json" multiple hidden onChange={(e) => setFiles([...(e.target.files ?? [])])} />
    <p className="hint">Pronto: empezar con un patrón del catálogo o pegando notación eUML.</p></>);
  else body = (<><h3>Personas</h3><p>Invitar a otras personas como lector, comentarista o editor llega con el plan Team. Por ahora el proyecto vive en este navegador.</p></>);
  return (
    <div className="hmodal" role="dialog" aria-modal="true" aria-label="Nuevo proyecto" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="wiz">
        <div className="steps">{steps.map((s, i) => <span key={s} className={i + 1 === step ? 'st on' : i + 1 < step ? 'st done' : 'st'}><i>{i + 1}</i>{s}</span>)}<span className="sp" /><button type="button" className="more" aria-label="Cerrar" onClick={onClose}><Ic k="close" /></button></div>
        <div className="wbody">
          <div className="wleft">{body}</div>
          <div className="wright">
            <small className="kick">Se va a crear</small>
            <div className="tree">
              <div className="tn root"><Ic k="library" /><b>{name.trim() || 'Proyecto sin nombre'}</b></div>
              {views.map((v) => <div key={v.key} className={v.key === 'ai' ? 'tn new' : 'tn'}><span className="lay">{v.short}</span><span>{v.name}</span></div>)}
            </div>
          </div>
        </div>
        <div className="wfoot">
          {step > 1 && <button type="button" className="hbtn ghost" onClick={() => setStep(step - 1)}>Atrás</button>}
          <span className="sp" /><small className="hint">Paso {step} de 4</small>
          {step < 4 ? <button type="button" className="hbtn" disabled={step === 1 && !name.trim()} onClick={() => setStep(step + 1)}>Siguiente</button> : <button type="button" className="hbtn" onClick={create}>Crear proyecto</button>}
        </div>
      </div>
    </div>
  );
}

/**
 * Mover uno o varios diagramas: buscador de proyectos a la izquierda y las vistas del elegido a la derecha, como el
 * "Mover a" de un administrador de archivos. Escala a muchos proyectos y marca la vista que corresponde al tipo.
 */
function MoveDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const ws = useWorkspace();
  const ds = ids.map((id) => ws.diagrams.find((x) => x.id === id)).filter((x): x is DiagramMeta => !!x);
  const d = ds[0];
  const [q, setQ] = useState('');
  const [pid, setPid] = useState<string | null>(d?.projectId ?? null);
  const [vkey, setVkey] = useState<string | null>(null);
  if (!d) return null;
  const many = ds.length > 1;
  const doc = loadDoc(d.id);
  const list = ws.projects.filter((p) => !q.trim() || match(q, [{ text: p.name, weight: 1 }])).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedAt - a.updatedAt);
  const target = ws.projects.find((p) => p.id === pid);
  const suggested = target && !many ? viewFor(target, doc) : null;
  const chosen = pid === '' ? '' : vkey ?? suggested ?? (many ? null : null);
  const here = (p?: string, v?: string | null) => ds.every((x) => (p ?? '') === (x.projectId ?? '') && (v || undefined) === x.viewKey);
  const now = ws.projects.find((p) => p.id === d.projectId);
  // Varios sin vista elegida: cada uno va a la vista de su tipo.
  const done = () => { ds.forEach((x) => ws.move(x.id, pid || undefined, pid ? chosen ?? undefined : undefined)); onClose(); };
  const dest = pid === '' ? 'Destino: sin proyecto' : target ? `Destino: ${target.name} / ${target.views.find((v) => v.key === chosen)?.name ?? 'la vista de su tipo'}` : '';
  return (
    <div className="hmodal" role="dialog" aria-modal="true" aria-label="Mover" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="mvd">
        <div className="mvhead">
          <span><small className="kick">Mover</small><b>{many ? plural(ds.length, 'diagrama', 'diagramas') : d.title}</b><small>{many ? ds.map((x) => x.title).join(', ') : `${now ? `Ahora en ${now.name} / ${now.views.find((v) => v.key === d.viewKey)?.name ?? ''}` : 'Ahora sin proyecto'}`}</small></span>
          <span className="sp" /><button type="button" className="more" aria-label="Cerrar" onClick={onClose}><Ic k="close" /></button>
        </div>
        <div className="mvbody">
          <div className="mvcol">
            <div className="mvsearch"><Ic k="search" /><input autoFocus placeholder="Buscar proyecto" aria-label="Buscar proyecto" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="mvlist">
              {!q && <button type="button" className={pid === '' ? 'hrow on' : 'hrow'} onClick={() => { setPid(''); setVkey(null); }}><span className="pico"><Ic k="file" /></span><span><b>Sin proyecto</b><small>lo ordenas después</small></span></button>}
              {list.map((p) => (
                <button key={p.id} type="button" className={pid === p.id ? 'hrow on' : 'hrow'} onClick={() => { setPid(p.id); setVkey(null); }}>
                  <span className="pico"><Ic k={p.pinned ? 'pin' : 'library'} /></span>
                  <span><b>{p.name}</b><small>{frameworkOf(p.framework).name}, {plural(ws.diagrams.filter((x) => x.projectId === p.id && !x.deletedAt).length, 'diagrama', 'diagramas')}</small></span>
                  <Ic k="chevron-right" />
                </button>
              ))}
              {!list.length && <p className="hint">Ningún proyecto se llama así.</p>}
            </div>
          </div>
          <div className="mvcol views">
            {pid === '' ? <p className="hint">{many ? 'Quedan' : 'Queda'} sin proyecto ni vista.</p> : target ? (
              <>
                <small className="kick">Vistas de {target.name}</small>
                {target.views.map((v) => (
                  <button key={v.key} type="button" className={chosen === v.key ? 'hrow on' : 'hrow'} disabled={here(target.id, v.key)} onClick={() => setVkey(v.key)}
                    onDoubleClick={() => { ds.forEach((x) => ws.move(x.id, target.id, v.key)); onClose(); }}>
                    <span className="lay">{v.short}</span><span><b>{v.name}</b><small>{here(target.id, v.key) ? 'aquí está ahora' : v.key === suggested ? 'sugerida por su tipo' : v.question}</small></span>
                  </button>
                ))}
                {many && <p className="hint">Sin elegir vista, cada uno va a la que corresponde a su tipo.</p>}
              </>
            ) : <p className="hint">Elige un proyecto.</p>}
          </div>
        </div>
        <div className="wfoot">
          <span className="hint">{dest}</span><span className="sp" />
          <button type="button" className="hbtn ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="hbtn" disabled={pid === null || here(pid || undefined, pid ? chosen : null)} onClick={done}>Mover aquí</button>
        </div>
      </div>
    </div>
  );
}
