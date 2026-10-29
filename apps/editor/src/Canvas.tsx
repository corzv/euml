// Lienzo: el diagrama con su cuadrícula y todas las interacciones de puntero.
// Mover nodos y zonas (la zona arrastra lo que contiene), redimensionar zonas, crear conectores
// arrastrando de un nodo a otro, dibujar zonas, soltar símbolos de la biblioteca, desplazar y hacer zoom.
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent, type RefObject } from 'react';
import { AmbientPackets, Diagram, useClock } from '@euml/react';
import type { View } from '@euml/core';
import { snap, syncZones, useEditor, type Camera } from './store';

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
  | { type: 'resize'; id: string; moved: boolean };

export const LIB_DRAG = 'application/x-euml';

export function Canvas({ box }: { box: RefObject<HTMLDivElement | null> }) {
  const doc = useEditor((s) => s.doc);
  const viewId = useEditor((s) => s.viewId);
  const camera = useEditor((s) => s.camera);
  const selection = useEditor((s) => s.selection);
  const tool = useEditor((s) => s.tool);
  const motion = useEditor((s) => s.motion);
  const ed = useEditor.getState;
  const view = doc.views[viewId]!;
  const act = useRef<Act | null>(null);
  const [pending, setPending] = useState<{ from: string; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x: number; y: number } | null>(null);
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

  // Espacio sostenido: mano temporal.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('input, textarea, select')) { e.preventDefault(); setSpace(true); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  }, []);

  // Rueda: desplaza; Ctrl o pellizco: zoom hacia el cursor. Se registra a mano para poder cancelar el zoom del navegador.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.isl')) return;
      e.preventDefault();
      const c = ed().camera;
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(c, Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
      } else {
        ed().set({ camera: { ...c, x: c.x + e.deltaX / c.zoom, y: c.y + e.deltaY / c.zoom } });
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [box]);

  const world = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: camera.x + (e.clientX - r.left) / camera.zoom, y: camera.y + (e.clientY - r.top) / camera.zoom };
  };

  const startPan = (e: PointerEvent) => {
    act.current = { type: 'pan', sx: e.clientX, sy: e.clientY, camera };
    setPanning(true);
  };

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

  const onNodeDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || tool === 'hand') return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
    if (tool === 'connect') {
      const w = world(e);
      setPending({ from: id, x: w.x, y: w.y });
      return;
    }
    if (tool !== 'select') return;
    ed().select({ kind: 'node', id });
    startMove(e, [id], []);
  };

  const onEdgeDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || tool !== 'select') return;
    e.stopPropagation();
    ed().select({ kind: 'edge', id });
  };

  const onZoneDown = (id: string, e: PointerEvent<SVGElement>) => {
    if (e.button !== 0 || space || tool !== 'select') return;
    e.stopPropagation();
    box.current?.setPointerCapture(e.pointerId);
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

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.isl')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (e.button === 1 || space || tool === 'hand') { startPan(e); return; }
    if (tool === 'zone') { const w = world(e); setDraft({ x0: w.x, y0: w.y, x: w.x, y: w.y }); return; }
    ed().select(null);
    startPan(e);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (pending) { const w = world(e); setPending({ ...pending, x: w.x, y: w.y }); return; }
    if (draft) { const w = world(e); setDraft({ ...draft, x: w.x, y: w.y }); return; }
    const a = act.current;
    if (!a) return;
    if (a.type === 'pan') {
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
          if (!both) { delete v.edges[id]; continue; }
          v.edges[id] = {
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
    setPanning(false);
    if (pending) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>('[data-node]');
      const to = el?.dataset.node;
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
    act.current = null;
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
  const selected = new Set(selection ? [selection.id] : []);
  const grid = 20 * camera.zoom;
  const cursor = panning ? 'grabbing' : space || tool === 'hand' ? 'grab' : tool === 'connect' || tool === 'zone' ? 'crosshair' : 'default';

  return (
    <div
      ref={box}
      className="canvas"
      data-tool={tool}
      style={{ '--gs': `${grid}px`, '--gx': `${-camera.x * camera.zoom}px`, '--gy': `${-camera.y * camera.zoom}px`, cursor } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={(e) => { if (e.dataTransfer.types.includes(LIB_DRAG)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
      onDrop={onDrop}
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
          <path className="e" style={{ strokeDasharray: '4 4' }} d={`M${view.nodes[pending.from]!.x} ${view.nodes[pending.from]!.y}L${pending.x} ${pending.y}`} />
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
    </div>
  );
}

/** Zoom con un punto fijo en pantalla (el cursor o el centro). */
export function zoomAt(c: Camera, factor: number, px: number, py: number) {
  const zoom = Math.min(3, Math.max(0.25, c.zoom * factor));
  useEditor.getState().set({ camera: { zoom, x: c.x + px / c.zoom - px / zoom, y: c.y + py / c.zoom - py / zoom } });
}
