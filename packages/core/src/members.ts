// Miembros de un clasificador (atributos y operaciones) como se escriben en UML: `+ pagar(monto: Money): void`.
// El archivo guarda cada miembro como ese texto; aquí se separa en partes para editarlo y se vuelve a unir.
// Modificadores: `{static}` y `{abstract}` al inicio (se dibujan subrayado y en cursiva) y `{readOnly}` al final.

export const VISIBILITIES = ['+', '-', '#', '~'] as const;
export type Visibility = (typeof VISIBILITIES)[number];
export const VISIBILITY_NAMES: Record<Visibility, string> = { '+': 'público', '-': 'privado', '#': 'protegido', '~': 'paquete' };

export interface Member {
  vis: Visibility | '';
  name: string;
  /** Parámetros de una operación, sin los paréntesis. Los atributos no llevan. */
  params?: string;
  type: string;
  isStatic: boolean;
  isAbstract: boolean;
  readOnly: boolean;
}

export const emptyMember = (operation = false): Member =>
  ({ vis: '+', name: '', ...(operation ? { params: '' } : {}), type: '', isStatic: false, isAbstract: false, readOnly: false });

export function parseMember(line: string, operation = false): Member {
  let s = line.trim();
  let isStatic = false, isAbstract = false, readOnly = false;
  for (;;) {
    const m = /^\{(static|abstract)\}\s*/i.exec(s);
    if (!m) break;
    if (m[1]!.toLowerCase() === 'static') isStatic = true; else isAbstract = true;
    s = s.slice(m[0].length);
  }
  const ro = /\s*\{readOnly\}$/i.exec(s);
  if (ro) { readOnly = true; s = s.slice(0, ro.index); }
  let vis: Member['vis'] = '';
  if ((VISIBILITIES as readonly string[]).includes(s[0] ?? '')) { vis = s[0] as Visibility; s = s.slice(1).trim(); }
  if (operation) {
    const open = s.indexOf('(');
    if (open >= 0) {
      const close = s.lastIndexOf(')');
      const name = s.slice(0, open).trim();
      const params = s.slice(open + 1, close > open ? close : undefined).trim();
      const rest = close > open ? s.slice(close + 1).trim() : '';
      return { vis, name, params, type: rest.replace(/^:\s*/, '').trim(), isStatic, isAbstract, readOnly };
    }
  }
  const colon = s.indexOf(':');
  const name = (colon >= 0 ? s.slice(0, colon) : s).trim();
  const type = colon >= 0 ? s.slice(colon + 1).trim() : '';
  return { vis, name, ...(operation ? { params: '' } : {}), type, isStatic, isAbstract, readOnly };
}

export function formatMember(m: Member, operation = false): string {
  const parts = [
    m.isStatic ? '{static} ' : '',
    m.isAbstract ? '{abstract} ' : '',
    m.vis ? `${m.vis} ` : '',
    m.name.trim(),
    operation ? `(${(m.params ?? '').trim()})` : '',
    m.type.trim() ? `: ${m.type.trim()}` : '',
    m.readOnly ? ' {readOnly}' : '',
  ];
  return parts.join('');
}

/** Cómo se dibuja un miembro: el texto sin `{static}` ni `{abstract}` (que pasan a subrayado y cursiva). */
export function memberDisplay(line: string): { text: string; isStatic: boolean; isAbstract: boolean } {
  let s = line.trim(), isStatic = false, isAbstract = false;
  for (;;) {
    const m = /^\{(static|abstract)\}\s*/i.exec(s);
    if (!m) break;
    if (m[1]!.toLowerCase() === 'static') isStatic = true; else isAbstract = true;
    s = s.slice(m[0].length);
  }
  return { text: s, isStatic, isAbstract };
}
