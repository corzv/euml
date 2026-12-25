// Escenas isométricas del panel (src/iso): las grandes de cada sección, con sus etiquetas encima, y las de los estados
// vacíos, donde lo que falta va punteado en el lugar que ocuparía. Se piden aparte, solo cuando hacen falta.
import { useEffect, useState, type ReactNode } from 'react';
import './iso/iso.css';

const FILES = import.meta.glob<string>('./iso/{empty,scene}/*.svg', { query: '?raw', import: 'default' });
const ready = new Map<string, string>();

function useSvg(file: string) {
  const [svg, setSvg] = useState(ready.get(file) ?? '');
  useEffect(() => {
    const got = ready.get(file);
    if (got !== undefined) { setSvg(got); return; }
    let on = true;
    FILES[file]?.().then((s) => { ready.set(file, s); if (on) setSvg(s); }, () => {});
    return () => { on = false; };
  }, [file]);
  return svg;
}

export type EmptyArt = 'people' | 'search' | 'mail' | 'money' | 'calm' | 'unplugged' | 'canvas' | 'visits' | 'claude' | 'error'
  | 'origins' | 'release' | 'places' | 'gallery' | 'pairs' | 'back' | 'charges' | 'plans' | 'agenda' | 'speed' | 'screens';

/** Un estado vacío: qué falta, por qué y qué hacer. `row` pone la escena al lado del texto en tarjetas anchas. */
export function Empty({ art, title, children, action, row, tone }: { art: EmptyArt; title: ReactNode; children?: ReactNode; action?: ReactNode; row?: boolean; tone?: 'ok' }) {
  const svg = useSvg(`./iso/empty/${art}.svg`);
  return (
    <div className={`empty${row ? ' row' : ''}`} role="status">
      <span className="iso art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      <div><h3 className={tone}>{title}</h3>{children && <div className="why">{children}</div>}{action && <div className="acts">{action}</div>}</div>
    </div>
  );
}

const SCENES = {
  journey: { w: 1400, h: 560, label: 'El camino de una persona: visita el sitio, abre el editor, crea su cuenta, hace un diagrama y paga.', at: {} as Record<string, [number, number]> },
  workshop: { w: 900, h: 600, label: 'Un taller: los diagramas empiezan, se dibujan, se conectan y se terminan; algunos se quedan en el camino.', at: { start: [400, 59.7], draw: [635, 176.1], join: [325, 264.8], drop: [148, 238.6], end: [566, 313.5] } as Record<string, [number, number]> },
  system: { w: 1200, h: 680, label: 'El sistema de eUML como maqueta.', at: { sitio: [471, 49.6], sentry: [730.9, 81], editor: [396.6, 196], api: [644.6, 171.5], db: [942.3, 301.2], claude: [277.6, 155.5], mcp: [381.8, 374.7], stripe: [838.1, 422.2], resend: [642.6, 572.4] } as Record<string, [number, number]> },
  filter: { w: 900, h: 460, label: 'Un filtro aparta las visitas que parecen rastreadores y deja pasar a las personas.', at: { came: [215.7, 66.2], drop: [244.3, 349.9], pass: [761.4, 225] } as Record<string, [number, number]> },
};
export function Scene({ name, tags = {}, className = '', children }: { name: keyof typeof SCENES; tags?: Record<string, ReactNode>; className?: string; children?: ReactNode }) {
  const s = SCENES[name], svg = useSvg(`./iso/scene/${name}.svg`);
  return (
    <div className={`scn iso ${className}`} style={{ aspectRatio: `${s.w}/${s.h}` }}>
      <span role="img" aria-label={s.label} dangerouslySetInnerHTML={{ __html: svg }} />
      {Object.entries(tags).map(([k, t]) => { const p = s.at[k]; return p && t ? <div key={k} className="tag" style={{ left: `${(p[0] / s.w) * 100}%`, top: `${(p[1] / s.h) * 100}%` }}>{t}</div> : null; })}
      {children}
    </div>
  );
}
