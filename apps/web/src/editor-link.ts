// Links hacia el editor, que vive en otro dominio (app.euml.dev). Un patrón publicado viaja
// por su código (`?patron=p-01`); el editor lo carga desde @euml/patterns.
const EDITOR_URL = import.meta.env.PUBLIC_EDITOR_URL ?? 'https://app.euml.dev';

export const editorUrl = (patternId?: string) =>
  patternId ? `${EDITOR_URL}/?patron=${encodeURIComponent(patternId)}` : EDITOR_URL;
