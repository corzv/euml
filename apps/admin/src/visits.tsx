// Lo que varias secciones dicen de una visita: equipo, tipo de red, lugar, ruta y origen.
import { countryName } from './api';
import { CC } from './ui';

export const DEVICE: Record<string, string> = { desktop: 'Escritorio', mobile: 'Celular', tablet: 'Tableta' };
/** Tipos de red, como los guarda la base. */
export const KIND: Record<string, string> = { edu: 'Escuela o universidad', isp: 'Casa u oficina', mobile: 'Datos móviles', hosting: 'Servidor o VPN', '?': 'Sin identificar' };
export const source = (s: string | null | undefined, r: string | null | undefined) => s || r || 'Directo';

export const ORIGIN: Record<string, string> = { example: 'Ejemplo', pattern: 'Patrón de la galería', own: 'Diagrama propio', demo: 'Demo', share_view: 'Link para ver', share_edit: 'Link para editar' };

interface Where { country: string | null; city: string | null; network: string | null; network_kind: string | null }
export const PlaceCell = ({ p }: { p: Where }) => (
  <span className="lu"><CC c={p.country} /><span>{p.city ?? countryName(p.country)}<small>{p.network_kind === 'hosting' ? 'Servidor o VPN' : p.network ?? 'Red sin identificar'}</small></span></span>
);
export const GearCell = ({ p }: { p: { device: string | null; browser: string | null; os: string | null } }) => (
  <span className="eq">{DEVICE[p.device ?? ''] ?? 'Sin dato'}<small>{p.browser && p.browser !== 'Otro' ? p.browser : 'Otro navegador'}{p.os ? `, ${p.os}` : ''}</small></span>
);
export const PathTag = ({ path, app }: { path: string; app?: boolean }) => (app ? <span className="ru ed">Editor</span> : <code className="ru" title={path}>{path}</code>);
export const fromText = (s: string | null | undefined) => (s ? `Desde ${s}` : 'Escribió la dirección');
