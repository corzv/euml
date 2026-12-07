// Panel de diagrama de la documentación: fijo a la derecha, con zoom, arrastre, pestaña de notación,
// pantalla completa, reproducción del flujo, movimiento opcional y "Abrir en el editor".
// Se comunica con el texto de la página por eventos: `euml:highlight` (resaltar nodos) y `euml:step`.
import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import type { EumlDocument } from '@euml/core';
import { AmbientPackets, Diagram, Legend, useClock } from '@euml/react';
import { bounds } from '@euml/svg';
import { Icon, type IconName } from '@euml/icons/react';
import type { Lang } from '../i18n';
import { useLang } from './tr';

interface Props {
  doc: EumlDocument;
  steps: string[][];
  editorHref: string;
  notationHtml: string;
  notationText: string;
  fileName: string;
  /** Idioma de la página. */
  lang?: Lang;
}

type Box = { x: number; y: number; w: number; h: number };

const Ui = ({ k }: { k: IconName }) => <Icon name={k} className="ui" />;

const STEP_MS = 1700;

export default function DiagramPanel({ doc, steps, editorHref, notationHtml, notationText, fileName, lang }: Props) {
  const t = useLang(lang);
  const base = bounds(doc, doc.views.main!, { pad: 30 });
  const [tab, setTab] = useState<'dg' | 'code'>('dg');
  const [labels, setLabels] = useState(true);
  const [stereos, setStereos] = useState(true);
  const [motion, setMotion] = useState(false);
  const [vb, setVb] = useState<Box>(base);
  const [highlight, setHighlight] = useState<string[] | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [grab, setGrab] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; s: number } | null>(null);
  const now = useClock(motion);

  // Pasos y filas de la tabla resaltan nodos desde el texto de la página.
  useEffect(() => {
    const on = (e: Event) => { if (playing === null) setHighlight((e as CustomEvent<string[] | null>).detail); };
    addEventListener('euml:highlight', on);
    return () => removeEventListener('euml:highlight', on);
  }, [playing]);

  // Reproducción del flujo: avanza un paso cada 1.7 s y avisa a la página para marcar el paso.
  useEffect(() => {
    dispatchEvent(new CustomEvent('euml:step', { detail: playing }));
    if (playing === null) { setHighlight(null); return; }
    setHighlight(steps[playing] ?? null);
    const t = setTimeout(() => setPlaying(playing + 1 < steps.length ? playing + 1 : null), STEP_MS);
    return () => clearTimeout(t);
  }, [playing, steps]);

  const zoom = (f: number) => setVb((v) => {
    const w = Math.min(base.w * 3, Math.max(base.w * 0.3, v.w * f));
    const h = v.h * (w / v.w);
    return { x: v.x + v.w / 2 - w / 2, y: v.y + v.h / 2 - h / 2, w, h };
  });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y, s: Math.max(vb.w / r.width, vb.h / r.height) };
    e.currentTarget.setPointerCapture(e.pointerId);
    setGrab(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) setVb((v) => ({ ...v, x: d.vx - (e.clientX - d.x) * d.s, y: d.vy - (e.clientY - d.y) * d.s }));
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12);
  };
  // React registra `wheel` como pasivo; para poder hacer preventDefault con Ctrl se agrega a mano.
  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const stop = (e: globalThis.WheelEvent) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); };
    el.addEventListener('wheel', stop, { passive: false });
    return () => el.removeEventListener('wheel', stop);
  }, [tab]);

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else panel.current?.requestFullscreen?.().catch(() => {});
  };

  const copy = () => {
    navigator.clipboard?.writeText(notationText).then(
      () => dispatchEvent(new CustomEvent('euml:toast', { detail: t('Notación eUML copiada.') })),
      () => dispatchEvent(new CustomEvent('euml:toast', { detail: t('No se pudo copiar. Selecciona el texto y cópialo.') })),
    );
  };

  return (
    <div className="dp-sticky" ref={panel}>
      <div className="dtop">
        <div className="seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'dg'} onClick={() => setTab('dg')}>{t('Diagrama')}</button>
          <button type="button" role="tab" aria-selected={tab === 'code'} onClick={() => { setTab('code'); setPlaying(null); }}>{t('Notación eUML')}</button>
        </div>
        <div className="tbtns">
          {tab === 'dg' ? (
            <>
              <button className="tb2" type="button" aria-pressed={labels} title={t('Etiquetas de conectores')} onClick={() => setLabels(!labels)}><Ui k="type" /></button>
              <button className="tb2" type="button" aria-pressed={stereos} title={t('Estereotipos')} onClick={() => setStereos(!stereos)}><Ui k="tag" /></button>
              <span className="sep2" />
              <button className="tb2" type="button" aria-label={t('Alejar')} onClick={() => zoom(1.25)}><Ui k="minus" /></button>
              <button className="tb2" type="button" aria-label={t('Restablecer vista')} onClick={() => setVb(base)}><Ui k="fit" /></button>
              <button className="tb2" type="button" aria-label={t('Acercar')} onClick={() => zoom(1 / 1.25)}><Ui k="plus" /></button>
            </>
          ) : (
            <button className="tb2" type="button" onClick={copy}><Ui k="copy" />{t('Copiar')}</button>
          )}
          <button className="tb2" type="button" aria-label={t('Pantalla completa')} onClick={fullscreen}><Ui k="fullscreen" /></button>
        </div>
      </div>

      {tab === 'dg' ? (
        <div
          ref={view}
          className={`dview${grab ? ' grab' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => { drag.current = null; setGrab(false); }}
          onWheel={onWheel}
        >
          <Diagram
            doc={doc}
            viewBox={vb}
            highlight={highlight}
            hideLabels={!labels}
            hideStereotypes={!stereos}
            gestures={motion}
            embedStyles={false}
          >
            {motion && <AmbientPackets doc={doc} now={now} only={highlight} />}
          </Diagram>
          <span className="dv-hint">{t('Arrastra para mover. Ctrl y rueda para zoom.')}</span>
        </div>
      ) : (
        <div className="codeblk dcode">
          <div className="ch"><span>{fileName}</span><span>{Object.keys(doc.model.connectors).length} relaciones</span></div>
          <pre className="hlc" dangerouslySetInnerHTML={{ __html: notationHtml }} />
        </div>
      )}

      <div className="dfoot">
        <div className="dkey"><Legend doc={doc} className="wide" /></div>
        <div className="dacts">
          <button
            className="abtn"
            type="button"
            onClick={() => { if (playing !== null) setPlaying(null); else { setTab('dg'); setPlaying(0); } }}
          >
            <Ui k={playing !== null ? 'stop' : 'play'} />{playing !== null ? t('Detener') : t('Reproducir flujo')}
          </button>
          <button className="abtn" type="button" aria-pressed={motion} title={t('Movimiento opcional: gestos y paquetes')} onClick={() => setMotion(!motion)}>
            <Ui k="packet" />{t('Movimiento')}
          </button>
          <a className="abtn primary" href={editorHref}><Ui k="edit" />{t('Abrir en el editor')}</a>
        </div>
      </div>
    </div>
  );
}
