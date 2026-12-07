// Idiomas del sitio: inglés en la raíz (euml.dev/pricing) y español con prefijo (euml.dev/es/pricing). Las páginas
// viven en src/pages/[...lang] y se generan dos veces; el middleware (src/middleware.ts) traduce la versión en inglés con
// el diccionario de ./en.ts y en la española agrega /es a los enlaces internos.
export type Lang = 'en' | 'es';
export const LANGS: readonly Lang[] = ['en', 'es'];

/** getStaticPaths de una página fija: la versión en inglés (sin prefijo) y la española. */
export const langPaths = () => [{ params: { lang: undefined } }, { params: { lang: 'es' } }];

/** Duplica los paths de una página dinámica para los dos idiomas. */
export const withLangs = <P extends { params: Record<string, string | undefined> }>(paths: P[]): P[] =>
  paths.flatMap((p) => [{ ...p, params: { ...p.params, lang: undefined } }, { ...p, params: { ...p.params, lang: 'es' } }]);

/** Idioma de una ruta: /es y lo que cuelga de /es/ son español; lo demás, inglés. */
export const langOf = (pathname: string): Lang => (pathname === '/es' || pathname.startsWith('/es/') ? 'es' : 'en');

/** La ruta sin el prefijo de idioma. */
export const stripLang = (pathname: string) => pathname.replace(/^\/es(?=\/|$)/, '') || '/';

/** La misma ruta en otro idioma. */
export const pathIn = (lang: Lang, pathname: string) => {
  const p = stripLang(pathname);
  return lang === 'es' ? (p === '/' ? '/es' : `/es${p}`) : p;
};
