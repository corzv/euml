// Idioma de la app: inglés por defecto y español. Se decide una vez al cargar (antes de pintar nada) y se recuerda en la
// cookie euml_lang, compartida con euml.dev (dominio .euml.dev), y en localStorage; con sesión también va al perfil.
// t() recibe el texto en español (la clave, estilo gettext) y devuelve el del idioma actual. Cambiar de idioma recarga
// la app: así cada texto, también los que se calculan al importar un módulo, sale en el idioma nuevo.
import { DEFAULT_LANG, isLang, setCatalogLang, type Lang } from '@euml/core';
import { EN } from './en';

export type { Lang };
const COOKIE = 'euml_lang';
const KEY = 'euml.lang';

function readCookie(): string | null {
  const m = document.cookie.match(/(?:^|;\s*)euml_lang=([^;]+)/);
  return m ? decodeURIComponent(m[1]!) : null;
}

/** El idioma elegido (cookie, luego este navegador); si nunca se eligió, inglés. */
function initial(): Lang {
  const c = readCookie();
  if (isLang(c)) return c;
  try { const l = localStorage.getItem(KEY); if (isLang(l)) return l; } catch { /* sin almacenamiento */ }
  return DEFAULT_LANG;
}

/** ¿La persona eligió idioma alguna vez (en este navegador o en el sitio)? Si no, manda el de su perfil. */
export const chosen = () => { try { return isLang(readCookie()) || isLang(localStorage.getItem(KEY)); } catch { return false; } };

export const lang: Lang = initial();
setCatalogLang(lang);
document.documentElement.lang = lang;

/** Texto en el idioma actual; {0}, {1}… se reemplazan por los valores en orden. */
export function t(es: string, ...args: unknown[]): string {
  const s = lang === 'es' ? es : (EN[es] ?? es);
  return args.length ? s.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)] ?? '')) : s;
}

/** Locale para fechas y números ("en-US" / "es-MX"). */
export const locale = lang === 'es' ? 'es-MX' : 'en-US';

/** Guarda el idioma (cookie de un año para euml.dev y app.euml.dev, y este navegador). */
export function rememberLang(next: Lang) {
  const domain = /(^|\.)euml\.dev$/.test(location.hostname) ? '; domain=.euml.dev' : '';
  document.cookie = `${COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${domain}`;
  try { localStorage.setItem(KEY, next); } catch { /* nada */ }
}

/** Cambia el idioma de la app: lo guarda, avisa (el perfil lo escucha para guardarlo en la nube) y recarga. */
export function setLang(next: Lang, { reload = true } = {}) {
  rememberLang(next);
  dispatchEvent(new CustomEvent<Lang>('euml:lang', { detail: next }));
  if (reload && next !== lang) location.reload();
}
