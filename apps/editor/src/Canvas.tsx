// Lienzo: el diagrama con su cuadrícula y todas las interacciones de puntero.
// Mover nodos y zonas (la zona arrastra lo que contiene), redimensionar zonas, crear conectores
// arrastrando de un nodo a otro, dibujar zonas, soltar símbolos de la biblioteca, desplazar y hacer zoom.
// Con la herramienta de selección, arrastrar sobre el lienzo vacío dibuja un recuadro que elige varias piezas;
// la vista se mueve con Ctrl y arrastre, la mano (H), el espacio sostenido, el botón central, el clic derecho sostenido o Mayúsculas y rueda. La rueda hace zoom.
// Con el dedo: uno mueve la vista (o la pieza ya elegida), dos hacen zoom, un toque elige, dos toques renombran y
// mantener presionado abre el menú.
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { AmbientPackets, Diagram, useClock } from '@euml/react';
import { routes } from '@euml/svg';
import { VISIBILITIES, formatMember, parseMember, type View, type Visibility } from '@euml/core';
import { isTouch } from './compact';
import { snap, syncZones, useEditor, type Camera, type Group } from './store';

type Act =
  | { type: 'pan'; sx: number; sy: number; camera: Camera }
  | {
      type: 'move';
      start: { x: number; y: number };
      nodes: [string, number, number][];
      zones: [string, number, number][];
      /** Puntos de paso y etiquetas fijas de los conectores tocados, como estaban al empezar. */
      edges: [string, View['edges'][string], boolean][];
      moved: boolean;
    }
  | { type: 'resize'; id: string; moved: boolean }
  | { type: 'box'; add: boolean }
  /**
   * Doblez de un conector: index es el punto de paso que se arrastra; -1 hasta que el arrastre lo crea en el tramo tocado.
   * ends son el inicio y el final de la línea al empezar a arrastrar: soltar el doblez sobre uno de ellos también lo quita.
   */
  | { type: 'bend'; id: string; index: number; start: { x: number; y: number }; moved: boolean; ends?: [number, number][] };

/** Pieza bajo el dedo. */
type Hit = { kind: 'node' | 'zone' | 'edge'; id: string } | null;

export const LIB_DRAG = 'application/x-euml';

export function Canvas({ box, onMenu }: { box: RefObject<HTMLDivElement | null>; onMenu?: (x: number, y: number) => void }) {
  const doc = useEditor((s) => s.doc);
  const viewId = useEditor((s) => s.viewId);
  const camera = useEditor((s) => s.camera);
  const selection = useEditor((s) => s.selection);
  const group = useEditor((s) => s.group);
  const stamp = useEditor((s) => s.stamp);
  const tool = useEditor((s) => s.tool);
  const linkFrom = useEditor((s) => s.linkFrom);
  const motion = useEditor((s) => s.motion);
  const ed = useEditor.getState;
  const view = doc.views[viewId]!;
  const act = useRef<Act | null>(null);
  const [pending, setPending] = useState<{ from: string; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  // Renombrar en el lienzo (doble clic): un campo encima del nombre de la pieza.
  const [rename, setRename] = useState<({ kind: 'node' | 'zone' | 'edge' | 'member'; id: string; ref?: string; value: string; multi: boolean } & Spot) | null>(null);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const [size, setSize] = useState({ w: 1000, h: 700 });
  const now = useClock(motion.on && motion.packets);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [box]);

  // Espacio o Ctrl (Cmd en Mac) sostenidos: mano temporal.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Control' || e.key === 'Meta') { setSpace(true); return; }
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('input, textarea, select')) { e.preventDefault(); setSpace(true); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' || e.key === 'Control' || e.key === 'Meta') setSpace(false); };
    const blur = () => setSpace(false);
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', blur);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); };
  }, []);

  // Rueda (o pellizco): zoom hacia el cursor; con Mayúsculas desplaza. Se registra a mano para poder cancelar el zoom del navegador.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.isl')) return;
      e.preventDefault();
      const c = ed().camera;
      if (e.shiftKey) {
        // Mayúsculas y rueda: desplaza (la rueda vertical mueve en horizontal, como en los editores de diseño).
        const dx = e.deltaX || e.deltaY, dy = e.deltaX ? e.deltaY : 0;
        ed().set({ camera: { ...c, x: c.x + dx / c.zoom, y: c.y + dy / c.zoom } });
      } else {
        const r = el.getBoundingClientRect();
        // Las ruedas de mouse dan saltos grandes y los trackpads pasos finos: se limita cada paso para que el zoom sea parejo.
        const d = Math.max(-60, Math.min(60, e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY));
        zoomAt(c, Math.exp(-d * 0.0025), e.clientX - r.left, e.clientY - r.top);
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [box]);

  const world = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: camera.x + (e.clientX - r.left) / camera.zoom, y: camera.y + (e.clientY - r.top) / camera.zoom };
  };

  const startPan = (e: PointerEvent, quiet = false) => {
    act.current = { type: 'pan', sx: e.clientX, sy: e.clientY, camera: ed().camera };
    if (!quiet) setPanning(true);
  };

  // Clic derecho sostenido: mueve la vista como la mano. Si no se arrastra, es un clic derecho y abre el menú.
  // En Windows el menú del sistema llega al soltar; en Mac y Linux al presionar, y entonces se guarda hasta soltar.
  const right = useRef<{ x: number; y: number; down: boolean; moved: boolean; menu?: { x: number; y: number } } | null>(null);

  const startMove = (e: PointerEvent, nodeIds: string[], zoneIds: string[]) => {
    const moving = new Set(nodeIds);
    const edges = Object.entries(doc.model.connectors)
      .filter(([id, c]) => view.edges[id] && (moving.has(c.from) || moving.has(c.to)))
      .map(([id, c]): [string, View['edges'][string], boolean] => [id, view.edges[id]!, moving.has(c.from) && moving.has(c.to)]);
    act.current = {
      type: 'move',
      start: world(e),
      nodes: nodeIds.map((id) => [id, view.nodes[id]!.x, view.nodes[id]!.y]),
      zones: zoneIds.map((id) => [id, view.zones[id]!.x, view.zones[id]!.y]),
      edges,
      moved: false,
    };
  };

  const moveGroup = (e: PointerEvent, g: NonNullable<Group>) => {
    const nodes = new Set(g.nodes), zones = new Set(g.zones);
    for (const zid of g.zones) {
      const r = view.zones[zid];
      if (!r) continue;
      for (const [nid, n] of Object.entries(view.nodes)) if (n.x > r.x && n.x < r.x + r.w && n.y > r.y && n.y < r.y + r.h) nodes.add(nid);
      for (const [qid, q] of Object.entries(view.zones)) if (q.x >= r.x && q.y >= r.y && q.x + q.w <= r.x + r.w && q.y + q.h <= r.y + r.h) zones.add(qid);
    }
    startMove(e, [...nodes].filter((n) => view.nodes[n]), [...zones].filter((z) => view.zones[z]));
  };

  /** Mayúsculas y clic: suma o quita una pieza de lo elegido. */
  const toggle = (kind: 'node' | 'zone' | 'edge', id: string) => {
    const cur: NonNullable<Group> = group ? structuredClone(group) : { nodes: [], zones: [], edges: [] };
    if (selection) cur[`${selection.kind}s` as 'nodes' | 'zones' | 'edges'].push(selection.id);
    const list = cur[`${kind}s` as 'nodes' | 'zones' | 'edges'];
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    ed().selectGroup(cur);
  };

  const onNodeDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || e.ctrlKey || e.metaKey || tool === 'hand') return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    if (tool === 'connect') {
      const w = world(e);
      setPending({ from: id, x: w.x, y: w.y });
      return;
    }
    if (tool !== 'select') return;
    if (e.shiftKey) { toggle('node', id); return; }
    if (group?.nodes.includes(id)) { moveGroup(e, group); return; }
    ed().select({ kind: 'node', id });
    startMove(e, [id], []);
  };

  const onEdgeDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || e.ctrlKey || e.metaKey || tool !== 'select') return;
    e.stopPropagation();
    if (e.shiftKey) { toggle('edge', id); return; }
    ed().select({ kind: 'edge', id });
    box.current?.setPointerCapture(e.pointerId);
    act.current = { type: 'bend', id, index: -1, start: world(e), moved: false };
  };

  // Puntos de control de un conector: su inicio, sus dobleces y su final, como se dibuja ahora.
  const controls = (id: string) => {
    const r = routes(doc, view).find((x) => x.id === id);
    if (!r) return null;
    const wps = view.edges[id]?.waypoints ?? [];
    return [r.points[0]!, ...wps, r.points[r.points.length - 1]!] as [number, number][];
  };
  /** En qué tramo de los puntos de control cae (x, y): ahí se inserta un doblez nuevo. */
  const nearestSegment = (pts: [number, number][], x: number, y: number) => {
    let best = 0, dist = Infinity;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k]!, [bx, by] = pts[k + 1]!;
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
      const d = (ax + t * (bx - ax) - x) ** 2 + (ay + t * (by - ay) - y) ** 2;
      if (d < dist) { dist = d; best = k; }
    }
    return best;
  };
  const onBendDown = (id: string, index: number, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    act.current = { type: 'bend', id, index, start: world(e), moved: false };
  };
  const removeBend = (id: string, index: number, checkpoint = true) => ed().change((_, v) => {
    const wps = v.edges[id]?.waypoints;
    if (!wps) return;
    wps.splice(index, 1);
    if (!wps.length) delete v.edges[id]!.waypoints;
    if (!Object.keys(v.edges[id]!).length) delete v.edges[id];
  }, checkpoint);
  /**
   * Otro punto de la misma línea (un doblez o uno de sus extremos) a menos de 10 px en pantalla de (x, y). El doblez que
   * se arrastra se pega a él y, al soltarlo ahí, los dos se fusionan: no quedan dobleces que no doblan nada.
   */
  const mergeTarget = (id: string, index: number, ends: [number, number][], x: number, y: number) => {
    const r = 10 / camera.zoom;
    const wps = view.edges[id]?.waypoints ?? [];
    return [...ends, ...wps.filter((_, k) => k !== index)].find(([px, py]) => Math.hypot(px - x, py - y) <= r) ?? null;
  };

  const onZoneDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || e.ctrlKey || e.metaKey || tool !== 'select') return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    if (e.shiftKey) { toggle('zone', id); return; }
    if (group?.zones.includes(id)) { moveGroup(e, group); return; }
    ed().select({ kind: 'zone', id });
    const r = view.zones[id]!;
    const inside = (x: number, y: number) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
    const nested = Object.entries(view.zones)
      .filter(([, q]) => q.x >= r.x && q.y >= r.y && q.x + q.w <= r.x + r.w && q.y + q.h <= r.y + r.h)
      .map(([zid]) => zid);
    startMove(e, Object.entries(view.nodes).filter(([, n]) => inside(n.x, n.y)).map(([nid]) => nid), nested);
  };

  const onResizeDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    act.current = { type: 'resize', id, moved: false };
  };

  // Con una pieza fija de la biblioteca, cada clic izquierdo pone una donde cae el puntero (antes que mover o elegir).
  // Clic en el símbolo de visibilidad de un atributo u operación (+ - # ~) dentro de una caja: pasa al siguiente.
  const onVisDown = (e: PointerEvent<HTMLDivElement>) => {
    if (tool !== 'select' || stamp || e.button !== 0 || space || e.ctrlKey || e.metaKey || e.shiftKey) return false;
    const vis = (e.target as Element).closest?.('[data-vis]');
    const nodeId = vis?.closest('[data-node]')?.getAttribute('data-node');
    if (!vis || !nodeId) return false;
    e.stopPropagation();
    const [key, k] = vis.getAttribute('data-vis')!.split(':') as ['attributes' | 'operations', string];
    const op = key === 'operations';
    ed().select({ kind: 'node', id: nodeId });
    ed().change((d) => {
      const list = d.model.elements[nodeId]?.[key];
      const line = list?.[Number(k)];
      if (!list || line === undefined) return;
      const m = parseMember(line, op);
      m.vis = VISIBILITIES[(VISIBILITIES.indexOf(m.vis as Visibility) + 1) % VISIBILITIES.length]!;
      list[Number(k)] = formatMember(m, op);
    });
    return true;
  };

  // ------------------------------------------------------------------ dedo
  // El lienzo atiende el toque antes que las piezas: así un arrastre sobre un nodo sin elegir mueve la vista y no el
  // diagrama, y el segundo dedo siempre pasa a zoom.
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; x: number; y: number; camera: Camera } | null>(null);
  const tap = useRef<{ x: number; y: number; hit: Hit; moved: boolean; long: boolean } | null>(null);
  const lastTap = useRef({ at: 0, x: 0, y: 0 });
  const lastTouch = useRef(0);
  const longPress = useRef(0);
  useEffect(() => () => clearTimeout(longPress.current), []);

  /** Pieza bajo el dedo, con margen: el nodo a menos de 22 px o el conector a menos de 10 px ganan a la zona de atrás. */
  const hitAt = (x: number, y: number): Hit => {
    const at = (px: number, py: number): Hit => {
      const el = document.elementFromPoint(px, py);
      if (!el || !box.current?.contains(el)) return null;
      for (const [kind, attr] of [['node', 'data-node'], ['edge', 'data-edge'], ['edge', 'data-label'], ['zone', 'data-zone']] as const) {
        const id = el.closest(`[${attr}]`)?.getAttribute(attr);
        if (id) return { kind, id };
      }
      return null;
    };
    const direct = at(x, y);
    if (direct && direct.kind !== 'zone') return direct;
    const w = world({ clientX: x, clientY: y });
    let near: Hit = null, best = 22 / camera.zoom;
    for (const [id, n] of Object.entries(view.nodes)) {
      const d = Math.hypot(n.x - w.x, n.y - w.y);
      if (d < best) { best = d; near = { kind: 'node', id }; }
    }
    if (near) return near;
    for (const [dx, dy] of [[0, -10], [0, 10], [-10, 0], [10, 0]] as const) {
      const h = at(x + dx, y + dy);
      if (h?.kind === 'edge') return h;
    }
    return direct;
  };
  const isPicked = (h: Hit) => !!h && ((selection?.kind === h.kind && selection.id === h.id) || !!group?.[`${h.kind}s`].includes(h.id));
  /** Deja de lado lo que estuviera a medias; una pieza que ya se había movido regresa a su lugar. */
  const cancelAct = () => {
    const a = act.current;
    if (a && 'moved' in a && a.moved) ed().undo();
    act.current = null;
    setPending(null); setDraft(null); setMarquee(null); setPanning(false);
  };

  /** Regresa true si el toque ya quedó atendido aquí. */
  const touchDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || (e.target as HTMLElement).closest('.isl, .rename')) return false;
    // Sin los eventos de mouse que el navegador inventa después del toque; el campo que estuviera abierto se cierra aquí.
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur?.();
    lastTouch.current = Date.now();
    clearTimeout(longPress.current);
    box.current?.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size > 1) {
      if (touches.current.size === 2) {
        cancelAct();
        tap.current = null;
        const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, camera: ed().camera };
      }
      return true;
    }
    const hit = hitAt(e.clientX, e.clientY);
    tap.current = { x: e.clientX, y: e.clientY, hit, moved: false, long: false };
    const placing = stamp && stamp.kind !== 'edge';
    const picking = tool === 'select' && !placing && !ed().readOnly;
    if (picking) {
      longPress.current = window.setTimeout(() => {
        const p = tap.current;
        if (!p || p.moved) return;
        p.long = true;
        cancelAct();
        navigator.vibrate?.(8);
        if (!p.hit) ed().select(null);
        else if (!isPicked(p.hit)) ed().select(p.hit);
        onMenu?.(p.x, p.y);
      }, 480);
    }
    if (tool === 'zone' && !placing) return false;
    if (tool === 'connect' && hit?.kind === 'node') {
      const w = world(e);
      setPending({ from: hit.id, x: w.x, y: w.y });
      return true;
    }
    if (picking) {
      // Las asas de lo elegido (dobleces y esquina de la zona) siguen su camino normal.
      if ((e.target as Element).closest('.bends, [data-resize]')) return false;
      if (hit && isPicked(hit)) {
        if (group) moveGroup(e, group);
        else if (hit.kind === 'node') startMove(e, [hit.id], []);
        else if (hit.kind === 'zone') onZoneDown(hit.id, e as unknown as PointerEvent<SVGElement>);
        else act.current = { type: 'bend', id: hit.id, index: -1, start: world(e), moved: false };
        return true;
      }
    }
    startPan(e, true);
    return true;
  };

  const touchMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !touches.current.has(e.pointerId)) return false;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pinch.current;
    if (p) {
      const [a, b] = [...touches.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const r = box.current!.getBoundingClientRect();
      const zoom = clampZoom((p.camera.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / p.d);
      // El punto del diagrama que quedó entre los dedos sigue entre ellos: el mismo gesto acerca y desplaza.
      const wx = p.camera.x + (p.x - r.left) / p.camera.zoom, wy = p.camera.y + (p.y - r.top) / p.camera.zoom;
      ed().set({ camera: { zoom, x: wx - ((a.x + b.x) / 2 - r.left) / zoom, y: wy - ((a.y + b.y) / 2 - r.top) / zoom } });
      return true;
    }
    const t = tap.current;
    if (!t) return false;
    if (t.long) return true;
    // El dedo tiembla: menos de 8 px todavía es un toque.
    if (!t.moved && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 8) return true;
    if (!t.moved) { t.moved = true; clearTimeout(longPress.current); }
    return false;
  };

  const touchUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' || !touches.current.delete(e.pointerId)) return false;
    lastTouch.current = Date.now();
    clearTimeout(longPress.current);
    if (pinch.current) {
      if (touches.current.size < 2) {
        pinch.current = null;
        // Queda un dedo: sigue moviendo la vista desde donde está, sin saltos.
        const rest = [...touches.current.values()][0];
        act.current = rest ? { type: 'pan', sx: rest.x, sy: rest.y, camera: ed().camera } : null;
      }
      return true;
    }
    const p = tap.current;
    tap.current = null;
    if (!p) { act.current = null; return true; }
    if (p.long) return true;
    if (e.type === 'pointercancel') { cancelAct(); return true; }
    if (p.moved) return false;
    // Un toque.
    cancelAct();
    const w = world({ clientX: p.x, clientY: p.y });
    if (stamp && stamp.kind !== 'edge') {
      if (stamp.kind === 'node') ed().addNode(stamp.value, w.x, w.y);
      else ed().addZone(stamp.value as never, { x: w.x - 160, y: w.y - 100, w: 320, h: 200 });
      return true;
    }
    if (tool === 'connect') {
      if (p.hit?.kind !== 'node') { ed().set({ linkFrom: null }); return true; }
      if (linkFrom && linkFrom !== p.hit.id && view.nodes[linkFrom]) {
        ed().addConnector(linkFrom, p.hit.id);
        ed().set({ linkFrom: null });
        ed().toolDone();
      } else ed().set({ linkFrom: linkFrom === p.hit.id ? null : p.hit.id });
      return true;
    }
    if (tool === 'zone') { ed().addZone(ed().zoneKind, { x: w.x - 160, y: w.y - 100, w: 320, h: 200 }); ed().toolDone(); return true; }
    if (tool !== 'select') return true;
    const last = lastTap.current, now = Date.now();
    lastTap.current = { at: now, x: p.x, y: p.y };
    if (now - last.at < 340 && Math.hypot(p.x - last.x, p.y - last.y) < 28) {
      lastTap.current.at = 0;
      renameAt(p.x, p.y);
      return true;
    }
    if (!isPicked(p.hit)) ed().select(p.hit);
    return true;
  };

  const onStampDown = (e: PointerEvent<HTMLDivElement>) => {
    if (touchDown(e)) { e.stopPropagation(); return; }
    if (e.pointerType !== 'touch' && onVisDown(e)) return;
    if (!stamp || stamp.kind === 'edge' || e.button !== 0 || space || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('.isl')) return;
    e.stopPropagation();
    const w = world(e);
    if (stamp.kind === 'node') ed().addNode(stamp.value, w.x, w.y);
    else ed().addZone(stamp.value as never, { x: w.x - 160, y: w.y - 100, w: 320, h: 200 });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.isl')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.button === 2) {
      // Se deja de lado lo que estuviera a medio hacer (un conector o una zona sin soltar).
      setPending(null); setDraft(null); setMarquee(null);
      right.current = { x: e.clientX, y: e.clientY, down: true, moved: false };
      startPan(e, true);
      return;
    }
    right.current = null;
    if (e.button === 1 || space || e.ctrlKey || e.metaKey || tool === 'hand') { startPan(e); return; }
    if (tool === 'zone') { const w = world(e); setDraft({ x0: w.x, y0: w.y, x: w.x, y: w.y }); return; }
    if (tool !== 'select') { startPan(e); return; }
    // Recuadro de selección; con mayúsculas suma a lo que ya estaba elegido.
    const w = world(e);
    if (!e.shiftKey) ed().select(null);
    act.current = { type: 'box', add: e.shiftKey };
    setMarquee({ x0: w.x, y0: w.y, x: w.x, y: w.y });
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (touchMove(e)) return;
    if (pending) { const w = world(e); setPending({ ...pending, x: w.x, y: w.y }); return; }
    if (draft) { const w = world(e); setDraft({ ...draft, x: w.x, y: w.y }); return; }
    const a = act.current;
    if (!a) return;
    if (a.type === 'box') { const w = world(e); setMarquee((m) => m && { ...m, x: w.x, y: w.y }); return; }
    if (a.type === 'bend') {
      const w = world(e);
      if (!a.moved && Math.hypot(w.x - a.start.x, w.y - a.start.y) * camera.zoom < 4) return;
      if (!a.moved) {
        ed().checkpoint();
        a.moved = true;
        const pts = controls(a.id);
        a.ends = pts ? [pts[0]!, pts[pts.length - 1]!] : [];
        if (a.index < 0) {
          if (!pts) return;
          a.index = nearestSegment(pts, a.start.x, a.start.y);
          const at = a.index;
          ed().change((_, v) => {
            const edge = v.edges[a.id] ?? (v.edges[a.id] = {});
            edge.waypoints = [...(edge.waypoints ?? [])];
            edge.waypoints.splice(at, 0, [snap(w.x), snap(w.y)]);
          }, false);
          return;
        }
      }
      const at = a.index;
      const p = mergeTarget(a.id, at, a.ends ?? [], w.x, w.y) ?? [snap(w.x), snap(w.y)];
      ed().change((_, v) => {
        const wps = v.edges[a.id]?.waypoints;
        if (wps?.[at]) wps[at] = [p[0], p[1]];
      }, false);
      return;
    }
    if (a.type === 'pan') {
      const r = right.current;
      if (r?.down && !r.moved) {
        // Menos de 4 px todavía es un clic derecho: la vista no se mueve.
        if (Math.hypot(e.clientX - r.x, e.clientY - r.y) < 4) return;
        r.moved = true;
        setPanning(true);
      }
      ed().set({ camera: { ...a.camera, x: a.camera.x - (e.clientX - a.sx) / a.camera.zoom, y: a.camera.y - (e.clientY - a.sy) / a.camera.zoom } });
      return;
    }
    const w = world(e);
    if (a.type === 'move') {
      const dx = snap(w.x - a.start.x), dy = snap(w.y - a.start.y);
      if (!dx && !dy && !a.moved) return;
      if (!a.moved) { ed().checkpoint(); a.moved = true; }
      ed().change((d, v) => {
        for (const [id, x, y] of a.nodes) { const n = v.nodes[id]; if (n) { n.x = x + dx; n.y = y + dy; } }
        for (const [id, x, y] of a.zones) { const z = v.zones[id]; if (z) { z.x = x + dx; z.y = y + dy; } }
        // Si los dos extremos se mueven juntos, la ruta fija se mueve con ellos; si no, se vuelve automática.
        for (const [id, e, both] of a.edges) {
          if (!both) continue;
          v.edges[id] = {
            ...(e.route && { route: e.route }),
            waypoints: e.waypoints?.map(([x, y]) => [x + dx, y + dy]),
            label: e.label && [e.label[0] + dx, e.label[1] + dy],
          };
        }
        syncZones(d, v);
      }, false);
      return;
    }
    if (!a.moved) { ed().checkpoint(); a.moved = true; }
    ed().change((d, v) => {
      const z = v.zones[a.id];
      if (z) { z.w = Math.max(120, snap(w.x - z.x)); z.h = Math.max(80, snap(w.y - z.y)); }
      syncZones(d, v);
    }, false);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (touchUp(e)) return;
    setPanning(false);
    const r = right.current;
    if (r?.down) {
      r.down = false;
      act.current = null;
      // Mac y Linux: el menú se pidió al presionar y se abre ahora, si no hubo arrastre.
      if (r.menu && !r.moved) { openMenu(r.menu.x, r.menu.y); right.current = null; }
      return;
    }
    if (pending) {
      // El destino es el nodo bajo el puntero. Si se suelta en el hueco entre el ícono y el nombre (o cerca del borde),
      // vale el nodo más cercano a menos de 56 unidades, para que no haya que repetir el trazo.
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>('[data-node]');
      let to = el?.dataset.node;
      if (!to) {
        const w = world(e);
        let best = 56 * 56;
        for (const [id, n] of Object.entries(view.nodes)) {
          const d = (n.x - w.x) ** 2 + (n.y - w.y) ** 2;
          if (d < best) { best = d; to = id; }
        }
      }
      if (to && to !== pending.from) { ed().addConnector(pending.from, to); ed().toolDone(); }
      setPending(null);
      return;
    }
    if (draft) {
      const x = Math.min(draft.x0, draft.x), y = Math.min(draft.y0, draft.y);
      const w = Math.abs(draft.x - draft.x0), h = Math.abs(draft.y - draft.y0);
      if (w > 60 && h > 40) { ed().addZone(ed().zoneKind, { x, y, w, h }); ed().toolDone(); }
      setDraft(null);
      return;
    }
    if (act.current?.type === 'box' && marquee) {
      const x0 = Math.min(marquee.x0, marquee.x), y0 = Math.min(marquee.y0, marquee.y), x1 = Math.max(marquee.x0, marquee.x), y1 = Math.max(marquee.y0, marquee.y);
      // Un arrastre de menos de 4 px en pantalla es un clic: solo quita la selección.
      if ((x1 - x0) * camera.zoom > 4 || (y1 - y0) * camera.zoom > 4) {
        const nodes = Object.entries(view.nodes).filter(([, n]) => n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1).map(([id]) => id);
        const zones = Object.entries(view.zones).filter(([, z]) => z.x >= x0 && z.y >= y0 && z.x + z.w <= x1 && z.y + z.h <= y1).map(([id]) => id);
        const inside = new Set(nodes);
        const edges = Object.entries(doc.model.connectors).filter(([, c]) => inside.has(c.from) && inside.has(c.to)).map(([id]) => id);
        const g: NonNullable<Group> = { nodes, zones, edges };
        if (act.current.add) {
          const prev = ed().group ?? { nodes: [], zones: [], edges: [] };
          const sel = ed().selection;
          const merge = (k: 'nodes' | 'zones' | 'edges') => [...new Set([...prev[k], ...(sel && `${sel.kind}s` === k ? [sel.id] : []), ...g[k]])];
          ed().selectGroup({ nodes: merge('nodes'), zones: merge('zones'), edges: merge('edges') });
        } else ed().selectGroup(g);
      }
      setMarquee(null);
    }
    // Un doblez soltado sobre otro de la misma línea (o sobre un extremo) se fusiona con él: el que se arrastraba se quita.
    const a = act.current;
    if (a?.type === 'bend' && a.moved && a.index >= 0) {
      const p = view.edges[a.id]?.waypoints?.[a.index];
      if (p && mergeTarget(a.id, a.index, a.ends ?? [], p[0], p[1])) removeBend(a.id, a.index, false);
    }
    act.current = null;
  };

  // Clic derecho: elige la pieza bajo el puntero (si no es parte de lo ya elegido) y abre el menú.
  const onContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    // Android lo manda al mantener presionado; ese menú ya lo abre el propio toque.
    if (Date.now() - lastTouch.current < 1500) return;
    const r = right.current;
    if (r?.down) { r.menu = { x: e.clientX, y: e.clientY }; return; }
    right.current = null;
    if (r?.moved) return;
    openMenu(e.clientX, e.clientY);
  };
  const openMenu = (x: number, y: number) => {
    // Se busca por coordenadas: mientras se arrastra, el lienzo captura el puntero y el destino del evento es él.
    const t = document.elementFromPoint(x, y);
    if (!t || !box.current?.contains(t)) return;
    const hit = ([['node', 'data-node'], ['zone', 'data-zone'], ['edge', 'data-edge'], ['edge', 'data-label']] as const)
      .map(([kind, attr]) => [kind, t.closest(`[${attr}]`)?.getAttribute(attr)] as const).find(([, id]) => id);
    if (hit) {
      const [kind, id] = hit as ['node' | 'zone' | 'edge', string];
      if (!group?.[`${kind}s`].includes(id)) ed().select({ kind, id });
    } else if (!group) ed().select(null);
    onMenu?.(x, y);
  };

  const onDoubleClick = (e: MouseEvent<HTMLDivElement>) => { if (Date.now() - lastTouch.current > 800) renameAt(e.clientX, e.clientY); };
  const renameAt = (clientX: number, clientY: number) => {
    if (tool !== 'select' || stamp || ed().readOnly) return;
    // Al tocar una pieza el lienzo captura el puntero, así que el destino real se busca por coordenadas.
    const t = document.elementFromPoint(clientX, clientY);
    if (!t) return;
    // Doble clic en un doblez lo quita (el lienzo captura el puntero, por eso se busca aquí y no en el asa).
    const bend = t.closest('[data-bend]');
    if (bend && selection?.kind === 'edge') { removeBend(selection.id, Number(bend.getAttribute('data-bend'))); return; }
    const host = box.current!.getBoundingClientRect();
    // Se escribe en el lugar del texto: misma posición, letra, tamaño y alineación; el texto original se oculta mientras.
    const place = (g: Element | null | undefined, text: string, multi = false): Spot => {
      const lines = text.split('\n').map((l) => l.trim());
      const texts = g ? [...g.querySelectorAll('text')] : [];
      const label = g instanceof SVGTextElement ? g : texts.find((x) => x.textContent?.trim() === lines[0]);
      const hide = multi ? texts.filter((x) => lines.includes(x.textContent?.trim() ?? '')) : label ? [label] : [];
      const r = (label ?? g)?.getBoundingClientRect();
      const cs = label ? getComputedStyle(label) : null;
      const left = cs?.textAnchor === 'start';
      // Posición y tamaño en unidades del lienzo, para que el campo siga al texto si cambia el zoom o la vista mientras se escribe.
      const font = cs ? `${cs.fontStyle} ${cs.fontWeight}` : '500', family = cs?.fontFamily ?? 'var(--sans)', size = cs ? parseFloat(cs.fontSize) : 11;
      const toWorld = (sx: number, sy: number) => ({ x: camera.x + (sx - host.left) / camera.zoom, y: camera.y + (sy - host.top) / camera.zoom });
      if (!r) return { ...toWorld(clientX, clientY), left: false, font, family, size, color: '', hide };
      return { ...toWorld(left ? r.left : r.left + r.width / 2, r.top + (multi ? 0 : r.height / 2)), left, font, family, size, color: cs?.fill ?? '', hide, top: multi };
    };
    // Un atributo u operación de una caja se edita en su renglón, con su texto UML completo.
    const memberEl = t.closest('[data-member]'), owner = memberEl?.closest('[data-node]')?.getAttribute('data-node');
    if (memberEl && owner) {
      const ref = memberEl.getAttribute('data-member')!;
      const [key, k] = ref.split(':') as ['attributes' | 'operations' | 'literals' | 'activities', string];
      const line = doc.model.elements[owner]?.[key]?.[Number(k)];
      if (line !== undefined) { setRename({ kind: 'member', id: owner, ref, value: line, multi: false, ...place(memberEl, line) }); return; }
    }
    const nodeEl = t.closest('[data-node]'), zoneEl = t.closest('[data-zone]'), edgeEl = t.closest('[data-edge], [data-label]');
    if (nodeEl) {
      const id = nodeEl.getAttribute('data-node')!, el = doc.model.elements[id];
      if (!el) return;
      setRename({ kind: 'node', id, value: el.name, multi: el.stereotype === 'note', ...place(nodeEl, el.name, el.stereotype === 'note') });
    } else if (edgeEl) {
      const id = edgeEl.getAttribute('data-edge') ?? edgeEl.getAttribute('data-label')!, c = doc.model.connectors[id];
      if (!c) return;
      const label = box.current!.querySelector('[data-label="' + id + '"]');
      setRename({ kind: 'edge', id, value: c.label ?? '', multi: false, ...place(label ?? edgeEl, c.label ?? '') });
    } else if (zoneEl) {
      const id = zoneEl.getAttribute('data-zone')!, z = doc.model.zones[id];
      if (!z) return;
      setRename({ kind: 'zone', id, value: z.title, multi: false, ...place(zoneEl, z.title) });
    }
  };
  const commitRename = (value: string) => {
    const r = rename;
    setRename(null);
    if (!r || value === r.value) return;
    ed().change((d) => {
      const el = d.model.elements[r.id], z = d.model.zones[r.id], c = d.model.connectors[r.id];
      if (r.kind === 'node' && el) el.name = value.trim() || el.name;
      if (r.kind === 'zone' && z) z.title = value.trim() || z.title;
      if (r.kind === 'edge' && c) c.label = value.trim() || undefined;
      if (r.kind === 'member' && el && r.ref) {
        // Vacío borra el renglón.
        const [key, k] = r.ref.split(':') as ['attributes' | 'operations' | 'literals' | 'activities', string];
        const list = el[key];
        if (!list) return;
        if (value.trim()) list[Number(k)] = value.trim(); else list.splice(Number(k), 1);
        if (!list.length) el[key] = undefined;
      }
    });
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    const raw = e.dataTransfer.getData(LIB_DRAG);
    if (!raw) return;
    e.preventDefault();
    const item = JSON.parse(raw) as { kind: 'node' | 'zone'; value: string };
    const w = world(e);
    if (item.kind === 'node') ed().addNode(item.value, w.x, w.y);
    else ed().addZone(item.value as never, { x: w.x - 160, y: w.y - 100, w: 320, h: 200 });
  };

  const viewBox = { x: camera.x, y: camera.y, w: size.w / camera.zoom, h: size.h / camera.zoom };
  const selected = new Set([...(selection ? [selection.id] : []), ...(linkFrom ? [linkFrom] : []), ...(group ? [...group.nodes, ...group.zones, ...group.edges] : [])]);
  const grid = 20 * camera.zoom;
  const cursor = panning ? 'grabbing' : space || tool === 'hand' ? 'grab' : stamp && stamp.kind !== 'edge' ? 'copy' : tool === 'connect' || tool === 'zone' ? 'crosshair' : 'default';

  return (
    <div
      ref={box}
      className="canvas"
      data-tool={tool}
      style={{ '--gs': `${grid}px`, '--gx': `${-camera.x * camera.zoom}px`, '--gy': `${-camera.y * camera.zoom}px`, cursor } as CSSProperties}
      onPointerDownCapture={onStampDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={(e) => { if (e.dataTransfer.types.includes(LIB_DRAG)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
      onDrop={onDrop}
      onContextMenu={onContextMenu}
      onDoubleClick={onDoubleClick}
    >
      <Diagram
        doc={doc}
        view={view}
        viewBox={viewBox}
        legend={false}
        selected={selected}
        gestures={motion.on && motion.gestures}
        onNodePointerDown={onNodeDown}
        onEdgePointerDown={onEdgeDown}
        onZonePointerDown={onZoneDown}
        onZoneResizePointerDown={onResizeDown}
        title={doc.title}
      >
        {motion.on && motion.packets && <AmbientPackets doc={doc} view={view} now={now} />}
        {pending && view.nodes[pending.from] && (
          <path className="e" style={{ strokeDasharray: '4 4', pointerEvents: 'none' }} d={`M${view.nodes[pending.from]!.x} ${view.nodes[pending.from]!.y}L${pending.x} ${pending.y}`} />
        )}
        {selection?.kind === 'edge' && tool === 'select' && (() => {
          const pts = controls(selection.id);
          if (!pts) return null;
          const r = (isTouch() ? 10 : 5) / camera.zoom, sw = 1.5 / camera.zoom;
          return (
            <g className="bends">
              {pts.slice(0, -1).map(([ax, ay], k) => {
                const [bx, by] = pts[k + 1]!;
                return <circle key={`m${k}`} className="bend-mid" cx={(ax + bx) / 2} cy={(ay + by) / 2} r={r * 0.75} strokeWidth={sw}
                  onPointerDown={(e) => { e.stopPropagation(); box.current?.setPointerCapture(e.pointerId); act.current = { type: 'bend', id: selection.id, index: -1, start: { x: (ax + bx) / 2, y: (ay + by) / 2 }, moved: false }; }} />;
              })}
              {pts.slice(1, -1).map(([x, y], k) => (
                <circle key={`w${k}`} className="bend" data-bend={k} cx={x} cy={y} r={r} strokeWidth={sw}
                  onPointerDown={(e) => onBendDown(selection.id, k, e)} />
              ))}
            </g>
          );
        })()}
        {marquee && (
          <rect
            className="marquee"
            x={Math.min(marquee.x0, marquee.x)}
            y={Math.min(marquee.y0, marquee.y)}
            width={Math.abs(marquee.x - marquee.x0)}
            height={Math.abs(marquee.y - marquee.y0)}
            style={{ strokeDasharray: `${4 / camera.zoom} ${3 / camera.zoom}` }}
          />
        )}
        {draft && (
          <rect
            className="draft"
            x={Math.min(draft.x0, draft.x)}
            y={Math.min(draft.y0, draft.y)}
            width={Math.abs(draft.x - draft.x0)}
            height={Math.abs(draft.y - draft.y0)}
            rx={4}
          />
        )}
      </Diagram>
      {rename && <RenameField {...rename} x={(rename.x - camera.x) * camera.zoom} y={(rename.y - camera.y) * camera.zoom} size={Math.max(isTouch() ? 16 : 0, rename.size * camera.zoom)} onDone={commitRename} onCancel={() => setRename(null)} />}
    </div>
  );
}

/** Dónde y cómo se escribe al renombrar: sobre el texto original, con su letra. */
interface Spot { x: number; y: number; left: boolean; font: string; family: string; size: number; color: string; hide: Element[]; top?: boolean }

/** Edición en el lugar del texto: Enter o salir guarda, Esc cancela. Las notas aceptan varios renglones (Ctrl Enter guarda). */
function RenameField({ x, y, left, font, family, size, color, hide, top, value, multi, onDone, onCancel }: Spot & { value: string; multi: boolean; onDone: (v: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
    for (const el of hide) (el as SVGElement).style.opacity = '0';
    return () => { for (const el of hide) (el as SVGElement).style.opacity = ''; };
  }, [hide]);
  const finish = (save: boolean) => { if (done.current) return; done.current = true; if (save) onDone(ref.current?.value ?? value); else onCancel(); };
  const props = {
    ref,
    className: left ? 'rename left' : top ? 'rename top' : 'rename',
    defaultValue: value,
    spellCheck: false,
    style: { left: x, top: y, font: `${font} ${size}px ${family}`, color: color || undefined },
    onPointerDown: (e: PointerEvent) => e.stopPropagation(),
    onDoubleClick: (e: MouseEvent) => e.stopPropagation(),
    onBlur: () => finish(true),
    onKeyDown: (e: ReactKeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') finish(false);
      else if (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(true); }
    },
  };
  return multi ? <textarea {...props} rows={Math.max(2, value.split('\n').length)} /> : <input type="text" {...props} />;
}

/** De 10 % (un sistema grande completo en un teléfono) a 300 %. */
export const MIN_ZOOM = 0.1;
const clampZoom = (z: number) => Math.min(3, Math.max(MIN_ZOOM, z));

/** Zoom con un punto fijo en pantalla (el cursor o el centro). */
export function zoomAt(c: Camera, factor: number, px: number, py: number) {
  const zoom = clampZoom(c.zoom * factor);
  useEditor.getState().set({ camera: { zoom, x: c.x + px / c.zoom - px / zoom, y: c.y + py / c.zoom - py / zoom } });
}
