// Notación textual eUML. Por ahora solo se genera desde el modelo;
// el parser para "pegar desde IA" queda pendiente hasta validar la sintaxis.
import { connectorOf } from './catalog';
import { TERMS } from './i18n';
import type { EumlDocument } from './schema';

const quote = (s: string) => `"${s.replace(/"/g, '\\"')}"`;

export function toNotation(doc: EumlDocument, category?: string): string {
  const { elements, connectors } = doc.model;
  // Las palabras clave siguen el idioma del catálogo (setCatalogLang): pattern, category, notation o su versión en español.
  const lines = [`${TERMS.pattern} ${quote(doc.title)} {`];
  if (category) lines.push(`  ${TERMS.category}: ${category}`);
  lines.push(`  ${`${TERMS.notation}:`.padEnd(11)}eUML ${doc.euml}`, '');

  const width = Math.max(0, ...Object.values(elements).map((e) => e.stereotype.length));
  for (const [id, el] of Object.entries(elements)) {
    // Las cajas UML llevan sus miembros entre llaves, un renglón cada uno, como en UML.
    const members = [...(el.attributes ?? []), ...(el.operations ?? []), ...(el.literals ?? [])];
    lines.push(`  ${el.stereotype.padEnd(width)} ${id}${members.length ? ' {' : ''}`);
    if (members.length) lines.push(...members.map((m) => `    ${m}`), '  }');
  }

  const conns = Object.values(connectors);
  if (conns.length) lines.push('');
  for (const c of conns) {
    const op = connectorOf(c.type)?.op ?? '->';
    const from = c.fromEnd ? ` ${quote(c.fromEnd)}` : '', to = c.toEnd ? `${quote(c.toEnd)} ` : '';
    lines.push(`  ${c.from}${from} ${op} ${to}${c.to}${c.label ? ` : ${quote(c.label)}` : ''}`);
  }
  lines.push('}');
  return lines.join('\n');
}
