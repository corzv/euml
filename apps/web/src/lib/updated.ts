// Cuándo cambió por última vez el contenido de cada página (sitemap y JSON-LD). Se anota a mano porque la fecha de git
// también cambia con un ajuste de estilo, y los buscadores dejan de creer en un lastmod que se mueve sin contenido nuevo.
// Gana la ruta más larga: al revisar una sola ficha se agrega su renglón.
const DATES: Record<string, string> = {
  '/': '2026-12-22',
  '/library': '2026-12-22',
  '/patterns': '2026-12-22',
  '/pricing': '2026-12-22',
  '/privacy': '2026-12-07',
  '/specification': '2026-12-22',
  '/specification/connectors': '2026-12-22',
  '/specification/symbols': '2026-12-22',
  '/terms': '2026-12-07',
  '/tools': '2026-12-22',
};

export function lastmod(path: string): string {
  const key = Object.keys(DATES).filter((k) => k !== '/' && (path === k || path.startsWith(`${k}/`))).sort((a, b) => b.length - a.length)[0];
  return DATES[key ?? '/']!;
}
