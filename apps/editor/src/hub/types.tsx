// Tipos de diagrama en el hub: su nombre en minúsculas (en el idioma de la app) y un dibujo chico para las sugerencias de cada vista.
import type { DiagramType } from '@euml/core';
import { t as tx } from '../i18n';

export const TYPE_NAMES: Record<DiagramType, string> = {
  architecture: tx('arquitectura'), deployment: tx('despliegue'), component: tx('componentes'), usecase: tx('casos de uso'), ai: tx('agentes e IA'),
  class: tx('clases'), sequence: tx('secuencia'), activity: tx('actividad'), state: tx('estados'), robustness: tx('robustez'),
};

/** Nombre para un diagrama nuevo de ese tipo: "Diagrama de clases". */
export const newTitleOf = (t: DiagramType) => tx('Diagrama de {0}', TYPE_NAMES[t]);

const B = (x: number, y: number, w: number, h: number, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const DRAW: Record<DiagramType, string> = {
  usecase: `<circle cx="16" cy="24" r="3"/><path d="M16 27v8M11 30h10M16 35l-4 6M16 35l4 6"/><ellipse cx="52" cy="18" rx="15" ry="6"/><ellipse cx="52" cy="38" rx="15" ry="6"/><ellipse cx="84" cy="28" rx="13" ry="5"/><path d="M21 28L37 20M21 31L37 37M67 20l5 4" stroke-dasharray="2 2"/>`,
  activity: `<circle cx="14" cy="28" r="3" fill="currentColor"/><path d="M17 28h8"/>${B(25, 22, 22, 12, 6)}<path d="M47 28h8"/><path d="M62 21l7 7-7 7-7-7z"/><path d="M69 28h8"/>${B(77, 22, 18, 12, 6)}<path d="M62 35v10H86V34"/>`,
  class: `${B(8, 8, 30, 38)}<path d="M8 17h30M8 30h30"/>${B(60, 6, 30, 22)}<path d="M60 14h30"/>${B(60, 34, 30, 16)}<path d="M60 41h30"/><path d="M38 20h22M38 40h22"/><path d="M56 36l4 4-4 4"/>`,
  sequence: `${B(8, 6, 22, 8)}${B(40, 6, 22, 8)}${B(72, 6, 22, 8)}<path d="M19 14v38M51 14v38M83 14v38" stroke-dasharray="2 2"/><path d="M19 22h32M51 30h32M83 38H51M51 46H19"/>`,
  state: `${B(10, 10, 26, 14, 7)}${B(56, 10, 30, 14, 7)}${B(34, 34, 30, 14, 7)}<path d="M36 17h20M70 24L58 34M36 41l-14-17"/>`,
  architecture: `${B(4, 4, 92, 48, 3)}<rect x="10" y="12" width="22" height="34" rx="2" stroke-dasharray="2 2"/><rect x="38" y="12" width="30" height="34" rx="5" stroke-dasharray="3 2"/><rect x="74" y="12" width="16" height="34" rx="2" stroke-dasharray="2 2"/><circle cx="21" cy="24" r="4"/><circle cx="53" cy="22" r="4"/><circle cx="53" cy="38" r="4"/><circle cx="82" cy="30" r="4"/><path d="M25 24h24M53 26v8M57 22h21"/>`,
  ai: `${B(26, 6, 48, 44, 10)}<rect x="40" y="18" width="20" height="14" rx="4"/><circle cx="46" cy="25" r="1.4" fill="currentColor"/><circle cx="54" cy="25" r="1.4" fill="currentColor"/><path d="M50 18v-4"/><circle cx="12" cy="28" r="5"/><circle cx="88" cy="20" r="5"/><circle cx="88" cy="38" r="5"/><path d="M17 28h9M74 20h9M74 38h9"/>`,
  deployment: `<path d="M10 14l6-6h34l-6 6zM44 14l6-6v34l-6 6z"/>${B(10, 14, 34, 34, 1)}<path d="M56 18l5-5h30l-5 5zM86 18l5-5v28l-5 5z"/>${B(56, 18, 30, 28, 1)}<rect x="17" y="24" width="20" height="14" rx="2"/><rect x="62" y="26" width="18" height="12" rx="2"/><path d="M44 31h12"/>`,
  component: `${B(14, 10, 32, 22)}<path d="M10 15h8M10 21h8"/>${B(60, 26, 30, 22)}<path d="M56 31h8M56 37h8"/><path d="M46 21h7v16h3"/><circle cx="53" cy="21" r="2.5"/>`,
  robustness: `<circle cx="14" cy="26" r="3"/><path d="M14 29v8M10 32h8"/><circle cx="40" cy="28" r="8"/><path d="M33 28h-4M33 22v12"/><circle cx="66" cy="28" r="8"/><path d="M66 18l3 2-3 2"/><circle cx="90" cy="34" r="6"/><path d="M84 42h12M18 28h11M48 28h10M74 30l10 3"/>`,
};

export function TypeArt({ t, className }: { t: DiagramType; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 56" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: DRAW[t] }} />
  );
}
