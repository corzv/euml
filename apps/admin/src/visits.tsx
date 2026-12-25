// Lo que varias secciones dicen de una visita: equipo, tipo de red, lugar, origen, eventos y estado de un correo.
import { countryName } from './api';
import { Breakdown } from './charts';
import { Avatar, personName } from './people';
import { openPerson } from './nav';
import { CC, Pill } from './ui';

export const DEVICE: Record<string, string> = { desktop: 'Escritorio', mobile: 'Celular', tablet: 'Tableta' };
export const KIND: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'muted']> = {
  edu: ['Escuela o universidad', 'ok'], isp: ['Casa u oficina', ''], mobile: ['Datos móviles', ''], hosting: ['Servidor o VPN', 'warn'], '?': ['Sin identificar', 'muted'],
};
export const place = (city: string | null | undefined, country: string | null | undefined) =>
  country ? <span className="place"><CC c={country} /> {city ? `${city}, ` : ''}{countryName(country)}</span> : 'Lugar desconocido';
export const source = (s: string | null | undefined, r: string | null | undefined) => s || r || 'Directo';

/** Abre la ficha de un visitante o de su cuenta. */
export const openVisitor = openPerson;

/** Persona en una fila: avatar, nombre y una línea de contexto. */
export function Who({ id, seed, name, email, sub, live, size = 32 }: { id: string; seed?: string | null; name?: string | null; email?: string | null; sub?: React.ReactNode; live?: boolean; size?: number }) {
  const known = !!(name || email);
  return (
    <span className="who">
      <Avatar seed={seed ?? id} size={size} live={live} />
      <span><b className={known ? '' : 'anon'}>{personName({ id, name, email })}</b>{sub !== undefined ? <small>{sub}</small> : email && <small>{email}</small>}</span>
    </span>
  );
}

export const EVENT: Record<string, string> = {
  editor_open: 'Abrió el editor', diagram_create: 'Creó un diagrama', project_create: 'Creó un proyecto', export: 'Exportó',
  sign_in: 'Entró', sign_up: 'Creó su cuenta', sign_out: 'Salió', click: 'Hizo clic',
};
export const ORIGIN: Record<string, string> = { example: 'Ejemplo', pattern: 'Patrón de la galería', own: 'Diagrama propio', demo: 'Demo', share_view: 'Link para ver', share_edit: 'Link para editar' };
export const eventText = (name: string | null, props: Record<string, unknown>) =>
  `${EVENT[name ?? ''] ?? name}${props.format ? ` ${String(props.format).toUpperCase()}` : ''}${props.origin ? `: ${ORIGIN[String(props.origin)] ?? props.origin}` : ''}${props.label ? `: ${String(props.label).replace(/\s+/g, ' ').slice(0, 60)}${String(props.label).length > 60 ? '…' : ''}` : ''}`;

/** Lo que el resumen y tráfico muestran de los visitantes: un donut por tipo de red, para no repetir la tabla. */
export const KindDonut = ({ rows }: { rows: { k: string; visitors: number }[] }) => (
  <Breakdown rows={rows.map((n) => ({ key: n.k, label: KIND[n.k]?.[0] ?? n.k, value: n.visitors }))} />
);

export const EmailStatus = ({ s }: { s: string }) => {
  const map: Record<string, [string, '' | 'ok' | 'warn' | 'crit' | 'muted']> = {
    sent: ['Enviado', 'muted'], delivered: ['Entregado', 'ok'], opened: ['Abierto', 'ok'], clicked: ['Con clic', 'ok'], delivery_delayed: ['Demorado', 'warn'],
    bounced: ['Rebotó', 'crit'], complained: ['Spam', 'crit'], failed: ['Falló', 'crit'],
  };
  const [label, tone] = map[s] ?? [s, ''];
  return <Pill tone={tone}>{label}</Pill>;
};

export interface VisitorRow {
  /** La persona: su cuenta o, sin cuenta, su id de visitante. */
  who: string; ids: number; devices: number;
  id: string; first_seen: string; visits: number; user_id: string | null; email: string | null; name: string | null;
  first_source: string | null; first_referrer: string | null; first_path: string | null;
  pv: number; sessions: number; time_ms: number; last_at: string; first_at: string; sites: string[];
  country: string | null; region: string | null; city: string | null; device: string | null; browser: string | null; os: string | null;
  network: string | null; network_kind: string | null; lang: string | null; last_path: string | null; last_site: string | null; live: boolean;
}

// ---------------------------------------------------------------- celdas de las tablas nuevas

interface Where { country: string | null; city: string | null; network: string | null; network_kind: string | null }
export const PlaceCell = ({ p }: { p: Where }) => (
  <span className="lu"><CC c={p.country} /><span>{p.city ?? countryName(p.country)}<small>{p.network_kind === 'hosting' ? 'Servidor o VPN' : p.network ?? 'Red sin identificar'}</small></span></span>
);
export const GearCell = ({ p }: { p: { device: string | null; browser: string | null; os: string | null } }) => (
  <span className="eq">{DEVICE[p.device ?? ''] ?? 'Sin dato'}<small>{p.browser && p.browser !== 'Otro' ? p.browser : 'Otro navegador'}{p.os ? `, ${p.os}` : ''}</small></span>
);
export const PathTag = ({ path, app }: { path: string; app?: boolean }) => (app ? <span className="ru ed">Editor</span> : <code className="ru" title={path}>{path}</code>);
export const fromText = (s: string | null | undefined) => (s ? `Desde ${s}` : 'Escribió la dirección');
