// De dónde sale el diagrama al abrir el editor, en este orden:
// 0. `/s/<id>`: un link para compartir (share.ts). De ver: solo lectura. De editar: con sesión se edita el original.
// 0. `?d=<id>`: un diagrama del hub (proyectos y sueltos guardados en este navegador, hub/workspace.ts).
// 1. `#d=...`: documento comprimido en la URL (links compartidos). Se guarda como diagrama suelto.
// Sin nada de esto en la URL se abre el hub en lugar del editor (main.tsx).
// 2. `?library=tcp`: un diagrama del catálogo (euml.dev/library/tcp.json, o /es/library en español).
// 3. `?pattern=p-01` (antes `?patron=`): un patrón publicado, que se descarga de la web (euml.dev/patterns/p-01.json).
//    `?demo=acme`: la demo de la landing (el Asistente Acme, el mismo diagrama de ejemplo); no pisa lo guardado.
// 4. Lo último que se editó en este navegador.
// 5. El diagrama de ejemplo, que se puede borrar sin confirmación.
import { decodeDocument, parseDocument, type EumlDocument } from '@euml/core';
import exampleJson from './example.euml.json';
import { localizeDoc } from '@euml/patterns';
import { BlockedError, currentScope, loadDoc, useWorkspace } from './hub/workspace';
import { cloudEnabled } from './cloud/client';
import { useSession } from './cloud/session';
import { t, lang } from './i18n';
import { openShareLink, openedShare, saveShared, shareIdFromPath, type OpenedShare } from './share';
import { messageOf } from './cloud/errors';

/** Sin cuenta (con la nube disponible): el editor se prueba, y para guardar hay que entrar. */
export const isGuest = () => cloudEnabled && !useSession.getState().user;
// ¿Dibujó algo sin cuenta? Entonces salir pide guardar (entrar) o descartar.
let touched = false;
export const guestTouched = () => touched;
// Al salir a propósito (ya se eligió descartar o guardar) el navegador no vuelve a preguntar.
let away = false;
export const leaving = () => away;
export const leave = (href: string) => { away = true; location.href = href; };

/** El diagrama del hub que está abierto; el editor guarda ahí. Sin valor (la demo), no se guarda. */
export let currentId: string | null = new URLSearchParams(location.search).get('d');
/** `?d=` que no se pudo abrir sin sesión: el editor pide entrar y deja ese id en la URL para abrirlo al volver. */
export let signInFor: string | null = null;
/** Raíz de la app: un link compartido vive en /s/<id>, pero el editor y el hub van en la raíz. */
export const APP_BASE = import.meta.env.BASE_URL;
/** URL del editor para un diagrama del hub, y del hub mismo. */
export const editorHref = (id: string) => `${APP_BASE}?d=${id}`;
// Con ?s=home el hub se abre aunque todavía no haya nada guardado.
export const hubHref = () => `${APP_BASE}?s=home`;
/**
 * ¿Abre el editor o el hub? El editor, si la URL trae un diagrama (?d=, un patrón, una ficha del catálogo, la demo o un link compartido) o si
 * todavía no hay nada guardado: quien llega por primera vez (el botón de la landing) empieza dibujando, no en un hub vacío.
 */
export const opensEditor = () => {
  const p = new URLSearchParams(location.search);
  if (shareIdFromPath()) return true;
  if (p.has('d') || p.has('demo') || p.has('pattern') || p.has('patron') || p.has('library') || new URLSearchParams(location.hash.slice(1)).has('d')) return true;
  if (p.has('p') || p.has('s')) return false;
  const ws = useWorkspace.getState();
  return !ws.projects.length && !ws.diagrams.some((d) => !d.deletedAt);
};
/** Guarda un documento que llegó de fuera (patrón o link) como diagrama suelto y lo vuelve el abierto. */
function adopt(doc: EumlDocument) {
  const q = new URLSearchParams(location.search);
  const origin = q.has('pattern') || q.has('patron') || q.has('library') ? 'pattern' : q.has('demo') ? 'example' : 'link';
  try {
    const meta = useWorkspace.getState().createDiagram({ title: doc.title, doc, origin });
    currentId = meta.id;
    signInFor = null;
  } catch (e) {
    // Sin lugar en el plan (o sin permiso): se abre igual, pero sin guardar; el aviso ya salió.
    if (!(e instanceof BlockedError)) throw e;
    currentId = null;
  }
  return doc;
}

export type Origin = 'example' | 'pattern' | 'own';

export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://euml.dev';
// En desarrollo, mismo origen y proxy de Vite (vite.config.ts).
const PATTERNS_URL = import.meta.env.DEV ? '/patterns' : `${SITE_URL}/patterns`;
const LIBRARY_URL = `${import.meta.env.DEV ? '' : SITE_URL}${lang === 'es' ? '/es' : ''}/library`;

// El ejemplo y los patrones están escritos en español; en inglés se abre su copia traducida.
export const example = () => localizeDoc(parseDocument(exampleJson), lang);
/** Demo de la landing (`?demo=acme`): se explora y edita, pero nada se guarda en este navegador. */
export const isDemo = new URLSearchParams(location.search).get('demo') === 'acme';

export async function loadInitial(): Promise<{ doc: EumlDocument; origin: Origin; note?: string; share?: OpenedShare }> {
  const shareId = shareIdFromPath();
  if (shareId) {
    currentId = null;
    try {
      const { doc, share } = await openShareLink(shareId);
      const note = share.access === 'view' ? t('Diagrama compartido en solo lectura.')
        : share.canEdit ? t('Editas el diagrama original: tus cambios se guardan para todos los que lo tienen.')
        : t('Te compartieron este diagrama para editarlo. Entra con tu cuenta para hacer cambios.');
      return { doc, origin: 'own', note, share };
    } catch (e) {
      const code = (e as { code?: string }).code;
      return { ...fallback(), note: code === 'share_not_found' ? t('Ese link ya no está activo o no existe.') : messageOf(e) };
    }
  }
  if (currentId) {
    // En la nube, un diagrama que todavía no está en la caché de este navegador se trae antes de abrir.
    if (!loadDoc(currentId) && currentScope().kind === 'cloud') await useWorkspace.getState().pull().catch(() => {});
    const doc = loadDoc(currentId);
    if (doc) { useWorkspace.getState().opened(currentId); return { doc, origin: 'own' }; }
    const id = currentId;
    currentId = null;
    // Sin sesión, `?d=` es el link privado de un diagrama de la nube (el del conector, el del hub): no es que se haya
    // borrado, es que hay que entrar. La URL lo conserva para que al volver de entrar se abra solo.
    if (isGuest()) {
      signInFor = id;
      return { ...fallback(), note: t('Este diagrama es privado. Entra con tu cuenta para abrirlo.') };
    }
    return { ...fallback(), note: t('Ese diagrama ya no está en este navegador.') };
  }
  const hash = new URLSearchParams(location.hash.slice(1)).get('d');
  if (hash) {
    try {
      return { doc: adopt(await decodeDocument(hash)), origin: 'own', note: t('Abriste una copia de un diagrama compartido; quedó en tus diagramas, sin proyecto.') };
    } catch {
      return { ...fallback(), note: t('El link del diagrama está incompleto o dañado.') };
    }
  }

  // La demo abre el ejemplo; se puede explorar y editar, y no reemplaza lo que la persona tenía guardado.
  if (isDemo) {
    return { doc: example(), origin: 'example', note: t('Demo: el Asistente Acme. Explóralo y edítalo; los cambios de la demo no se guardan.') };
  }

  // `?pattern=` es el nombre vigente; `?patron=` se acepta para que los enlaces anteriores sigan funcionando.
  const params = new URLSearchParams(location.search);
  const topicId = params.get('library');
  if (topicId) {
    const doc = await fetchDoc(LIBRARY_URL, topicId);
    if (doc) return { doc: adopt(doc), origin: 'own', note: t('Abriste el diagrama «{0}» del catálogo. Cámbialo con libertad: tus cambios se guardan en este navegador.', doc.title) };
    return { ...fallback(), note: t('No se encontró ese diagrama del catálogo.') };
  }
  const patternId = params.get('pattern') ?? params.get('patron');
  if (patternId) {
    const doc = await fetchDoc(PATTERNS_URL, patternId);
    if (doc) return { doc: adopt(doc), origin: 'own', note: t('Patrón {0} abierto como diagrama sin proyecto. Tus cambios se guardan en este navegador.', patternId.toUpperCase()) };
    return { ...fallback(), note: t('No se encontró el patrón {0}.', patternId) };
  }

  return fallback();
}

function fallback(): { doc: EumlDocument; origin: Origin } {
  return { doc: example(), origin: 'example' };
}

async function fetchDoc(base: string, id: string): Promise<EumlDocument | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  try {
    const res = await fetch(`${base}/${id}.json`);
    return res.ok ? localizeDoc(parseDocument(await res.json()), lang) : null;
  } catch {
    return null;
  }
}

/** Al pulsar Guardar sin cuenta: deja el diagrama abierto guardado en este navegador aunque no se haya cambiado nada
 *  (el ejemplo o la demo todavía no son un diagrama propio), para que al entrar haya algo que subir. */
export function keepForSignIn(doc: EumlDocument) {
  const ws = useWorkspace.getState();
  // Si el abierto ya no está en la lista (la sesión se cerró con un diagrama de la nube abierto), se guarda como nuevo.
  if (currentId && ws.diagrams.some((m) => m.id === currentId)) { ws.saveDoc(currentId, doc); return; }
  adopt(doc);
  if (currentId) history.replaceState(null, '', editorHref(currentId));
}

/** Guarda en el diagrama abierto del hub. Sin uno (primera vez, sobre el ejemplo), el primer cambio lo crea como suelto. */
// Si el plan no dejó crearlo, se sigue editando sin guardar y no se vuelve a intentar en cada cambio.
let blocked = false;
export function save(doc: EumlDocument) {
  if (isDemo || blocked) return;
  // Abierto desde un link: se guarda en el original (si es de editar y hay sesión) y nunca como diagrama propio.
  if (openedShare()) { saveShared(doc); return; }
  if (isGuest()) touched = true;
  if (!currentId) {
    adopt(doc);
    if (!currentId) { blocked = true; return; }
    history.replaceState(null, '', editorHref(currentId));
    return;
  }
  useWorkspace.getState().saveDoc(currentId, doc);
}
