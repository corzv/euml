// Traducciones de textos armados con plantilla (fechas, títulos y descripciones de cada símbolo o conector): en lugar de
// una entrada por página, una regla. `tr` traduce un pedazo con el diccionario y da undefined si no lo encuentra; una
// regla que no puede traducir su parte devuelve undefined, para que el tramo cuente como pendiente.
type Tr = (s: string) => string | undefined;
type Rule = [RegExp, (m: RegExpMatchArray, tr: Tr) => string | undefined];
const wrap = (v: string | undefined, f: (v: string) => string) => (v === undefined ? undefined : f(v));

const MONTHS: Record<string, string> = {
  ene: 'Jan', feb: 'Feb', mar: 'Mar', abr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', ago: 'Aug', sep: 'Sep', sept: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dec',
  enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August',
  septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December',
};

export const RULES: Rule[] = [
  [/^Publicado el (\d+) (\w+)\.? (\d{4})$/, (m) => `Published ${MONTHS[m[2]!] ?? m[2]} ${m[1]}, ${m[3]}`],
  [/^(\d+) de (\w+) de (\d{4})$/, (m) => `${MONTHS[m[2]!] ?? m[2]} ${m[1]}, ${m[3]}`],
  [/^(\d+) min de lectura$/, (m) => `${m[1]} min read`],
  [/^(.+) \(metaclase de UML 2\.5\)$/, (m) => `${m[1]} (UML 2.5 metaclass)`],
  [/^(.+) Con diagrama eUML para abrir en el editor\.$/, (m, t) => (t(m[1]!) ? `${t(m[1]!)} With an eUML diagram to open in the editor.` : undefined)],
  [/^(.*?) ?Estereotipo «([^»]+)» que extiende (\w+) de UML 2\.5, con su notación y ejemplos\.$/,
    (m) => `${m[1] ? `${m[1]} ` : ''}The «${m[2]}» stereotype extends the UML 2.5 ${m[3]} metaclass, with its notation and examples.`],
  [/^(.*?) ?Cómo se dibuja el conector «([^»]+)» en eUML, su operador (.+) y un ejemplo\.$/,
    (m) => `${m[1] ? `${m[1]} ` : ''}How the «${m[2]}» connector is drawn in eUML, its ${m[3]} operator and an example.`],
  [/^Símbolo, (.+)$/, (m, tr) => wrap(tr(m[1]!), (v) => `Symbol, ${v}`)],
  [/^<small>(\d+)<\/small>(.+)$/, (m, tr) => wrap(tr(m[2]!), (v) => `<small>${m[1]}</small>${v}`)],
  [/^(.+?)<small>(\d+)<\/small>$/, (m, tr) => wrap(tr(m[1]!), (v) => `${v}<small>${m[2]}</small>`)],
  [/^<b>([\d.]+)<\/b>(.+)$/, (m, tr) => wrap(tr(m[2]!), (v) => `<b>${m[1]}</b>${v}`)],
  [/^<b data-n="(\d+)">(\d+)<\/b>(.+)$/, (m, tr) => wrap(tr(m[3]!), (v) => `<b data-n="${m[1]}">${m[2]}</b>${v}`)],
  [/^extiende (\w+)$/, (m) => `extends ${m[1]}`],
  [/^(P-\d+) (.+)$/, (m, tr) => wrap(tr(m[2]!), (v) => `${m[1]} ${v}`)],
  // Una sola etiqueta en línea alrededor del texto: se traduce lo de adentro.
  [/^<(span|b|strong|em|small)(\s[^>]*)?>([^<]*)<\/\1>$/, (m, tr) => wrap(tr(m[3]!), (v) => `<${m[1]}${m[2] ?? ''}>${v}</${m[1]}>`)],
];
