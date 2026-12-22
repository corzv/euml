// Imágenes para compartir (og:image): una por página, 1200 x 630. La plantilla vive en /og/<ruta> (src/pages/og/[...path].astro)
// y scripts/og.mjs la captura a public/og/<ruta>.png. Así la imagen usa el mismo motor y las mismas fuentes que el sitio.
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { PATTERNS } from '@euml/patterns';
import { connectorHref, KIND_NAMES, symbolHref } from './spec';
import { TOOLS, say, statusName, toolHref } from './tools';
import { AREA_META, HOME_META, TOPIC_META, areaPath, topicPath } from '../library/meta.mjs';
import type { Lang } from '../i18n';

export type OgVisual =
  | { kind: 'diagram'; doc: 'acme' | string }
  | { kind: 'icon'; icon: string }
  | { kind: 'edge'; type: string }
  | { kind: 'tool'; visual: string }
  | { kind: 'library'; id: string };

export interface OgCard { path: string; lang?: Lang; kicker: string; title: string; subtitle: string; visual: OgVisual }

export const OG_CARDS: OgCard[] = [
  { path: '/', kicker: 'Extended Unified Modeling Language', title: 'Dibuja tus sistemas con IA como realmente se construyen.', subtitle: 'Un perfil de UML 2.5 para agentes, modelos, tools y RAG.', visual: { kind: 'diagram', doc: 'acme' } },
  { path: '/specification', kicker: 'Especificación', title: 'El estándar eUML', subtitle: 'Símbolos, conectores, zonas, el archivo .euml y la notación textual.', visual: { kind: 'diagram', doc: 'acme' } },
  { path: '/specification/symbols', kicker: 'Especificación', title: `Los ${SYMBOLS.length} símbolos de eUML`, subtitle: 'Cada uno es un estereotipo que extiende una metaclase de UML 2.5.', visual: { kind: 'icon', icon: 'agent' } },
  { path: '/specification/connectors', kicker: 'Especificación', title: 'Conectores', subtitle: 'Cada tipo de trazo dice cómo se hablan dos piezas.', visual: { kind: 'edge', type: 'stream' } },
  { path: '/library/ai-patterns', kicker: 'Patrones', title: 'Patrones de IA, contados como una escena', subtitle: 'Arquitecturas que se repiten, con su diagrama y su notación.', visual: { kind: 'diagram', doc: 'p-01' } },
  { path: '/tools', kicker: 'Herramientas', title: 'Todo lo que haces con un diagrama eUML', subtitle: 'Editor online, exportar, documentación, librerías y MCP.', visual: { kind: 'tool', visual: 'editor' } },
  { path: '/pricing', kicker: 'Precios', title: 'Un plano para ti o para tu equipo', subtitle: 'Gratis, Pro Personal $8 USD al mes y Team $12 USD por usuario.', visual: { kind: 'diagram', doc: 'acme' } },
  ...SYMBOLS.map((s) => ({ path: symbolHref(s), kicker: `Símbolo, ${KIND_NAMES[s.kind]}`, title: s.name, subtitle: `«${s.stereotype}» ${s.description}`, visual: { kind: 'icon', icon: s.icon } as OgVisual })),
  ...CONNECTORS.map((c) => ({ path: connectorHref(c), kicker: 'Conector', title: c.name, subtitle: `${c.op}  ${c.description}`, visual: { kind: 'edge', type: c.type } as OgVisual })),
  ...PATTERNS.map((p) => ({ path: `/patterns/${p.id}`, kicker: `${p.id.toUpperCase()} / ${p.category}`, title: p.title, subtitle: 'Patrón de arquitectura de IA dibujado con eUML.', visual: { kind: 'diagram', doc: p.id } as OgVisual })),
  ...TOOLS.map((t) => ({ path: toolHref(t), kicker: `Herramienta, ${statusName(t.status, 'es').toLowerCase()}`, title: say(t.name, 'es'), subtitle: say(t.tag, 'es'), visual: { kind: 'tool', visual: t.visual } as OgVisual })),
];

// El catálogo tiene una imagen por idioma: /og/library/tcp.png y /og/es/library/tcp.png.
const brief = (s: string) => s.split(/:| \(/)[0]!;
for (const lang of ['en', 'es'] as const) {
  const lib = lang === 'es' ? 'Catálogo' : 'Library', card = (path: string, title: string, subtitle: string, id: string): OgCard => ({ path: lang === 'es' ? `/es${path}` : path, lang, kicker: lib, title: brief(title), subtitle, visual: { kind: 'library', id } });
  OG_CARDS.push(
    { ...card('/library', HOME_META.title[lang], HOME_META.description[lang], 'hexagonal'), title: HOME_META.title[lang].replace(/^Library: /, '') },
    ...AREA_META.map((a) => card(areaPath(a), a.title[lang], a.description[lang], TOPIC_META.find((t) => t.area === a.id)!.id)),
    ...TOPIC_META.map((t) => card(topicPath(t), t.title[lang], t.description[lang], t.id)),
  );
}

/** Nombre del archivo: '/' es index.png; '/patterns/p-01' es patterns/p-01.png. */
export const ogFile = (path: string) => (path === '/' ? 'index' : path.replace(/^\//, '').replace(/\/$/, '')) + '.png';

/** URL pública de la imagen de una página; las que no tienen tarjeta usan la de la portada. */
const CARD_PATHS = new Set(OG_CARDS.map((c) => c.path));
export function ogImageFor(path: string, lang: Lang = 'en'): string {
  const base = path === '/' ? '/' : path.replace(/\/$/, '');
  const clean = lang === 'es' && CARD_PATHS.has(`/es${base}`) ? `/es${base}` : base;
  return `/og/${CARD_PATHS.has(clean) ? ogFile(clean) : 'index.png'}`;
}
