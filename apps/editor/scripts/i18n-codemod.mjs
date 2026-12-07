// Envuelve los textos de la interfaz del editor con t() (src/i18n). Los textos en español son la clave del mensaje, al
// estilo gettext: src/i18n/en.ts los traduce al inglés. Sirve para mantener: corre en seco para listar lo que falta.
//
//   node scripts/i18n-codemod.mjs --list            # textos candidatos que todavía no pasan por t()
//   node scripts/i18n-codemod.mjs --missing         # claves usadas en t() sin traducción en en.ts
//   node scripts/i18n-codemod.mjs --write           # aplica el cambio en los archivos
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../src/', import.meta.url));
const SKIP_FILES = new Set(['i18n/index.ts', 'i18n/en.ts', 'hub/iso.ts', 'tooltip.ts', 'themeWipe.ts']);
const mode = process.argv[2] ?? '--list';

// Atributos JSX que nunca son texto para leer.
const TECH_ATTRS = new Set(['className', 'class', 'style', 'key', 'href', 'src', 'type', 'role', 'id', 'inputMode', 'autoComplete', 'name', 'rel', 'target',
  'd', 'viewBox', 'fill', 'stroke', 'k', 'icon', 'method', 'lang', 'dir', 'htmlFor', 'tabIndex', 'kind', 'variant', 'size', 'align', 'mode', 'autoCapitalize',
  'spellCheck', 'pattern', 'accept', 'form', 'xmlns', 'preserveAspectRatio', 'transform', 'points', 'download', 'value', 'defaultValue', 'width', 'height',
  'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'fillRule', 'clipRule', 'enterKeyHint', 'encType', 'wrap', 'dataKey', 'glyph', 'scope']);

const SPANISH = /[áéíóúñÁÉÍÓÚÑ¿¡]|\b(de|la|el|los|las|del|que|en|con|para|por|un|una|unos|se|tu|tus|su|sus|sin|al|no|ya|es|está|más|o|y|lo|le|te|mi|aquí|este|esta|cada|todo|todos|nada|hay|sí|nuevo|nueva)\b/i;
const CODEY = /^[\w.:/#@\-[\]()*+?=&%$!|<>^~,;'"`\\{}]*$/;
// Palabras sueltas en inglés que son código (teclas, metaclases, protocolos), no texto.
const EN_TOKENS = new Set(['Control', 'Meta', 'Space', 'Escape', 'Enter', 'Tab', 'Shift', 'Alt', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft',
  'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Bearer', 'POST', 'GET', 'PATCH', 'DELETE', 'Class', 'Node', 'Actor', 'Component', 'Interface', 'Package',
  'Artifact', 'Constraint', 'UML', 'eUML', 'SVG', 'PNG', 'PDF', 'JSON', 'Markdown', 'HTML', 'GitHub', 'Google', 'Stripe', 'Claude', 'MCP', 'API', 'OK', 'Key']);
const UI_PROPS = /^(label|title|text|note|name|hint|help|sub|subtitle|placeholder|kicker|kick|description|desc|caption|empty|msg|message|tip|tooltip|group|heading|confirm|cancel|action|cta|detail|summary|unit|plural|singular)$/;
const isUiText = (s, ctx = 'str') => {
  const v = s.trim();
  if (!v || !/[a-záéíóúñ]/i.test(v) || v.length < 2) return false;
  // Atajos de teclado tal como se muestran (iguales en los dos idiomas) y valores de atributos booleanos.
  if (/^((Ctrl|Shift|Alt|Cmd|Esc)( \S+)*|[A-Z0-9+\-=]|true|false|NFD|NFC)$/.test(v)) return false;
  if (/^(https?:|mailto:|data:|\/|\.\/|#|euml\.|--|@)/.test(v)) return false;
  const accent = /[áéíóúñÁÉÍÓÚÑ¿¡]/.test(v);
  if (/[<>{}]/.test(v) && !accent) return false;
  if (ctx === 'tpl') return accent || SPANISH.test(v) || /^[A-ZÁÉÍÓÚ¿¡][a-záéíóúñ]+[\s:]/.test(v);
  if (/\s/.test(v)) return accent || SPANISH.test(v) || /^[A-ZÁÉÍÓÚ¿¡]/.test(v) || ctx !== 'str';
  // Una sola palabra.
  if (accent) return true;
  if (!/^[A-Za-zñ]+[.:…]?$/.test(v)) return false;
  if (/^[A-Z]/.test(v)) return !EN_TOKENS.has(v.replace(/[.:…]$/, ''));
  return ctx !== 'str';
};
const SKIP_KEYS = new Set(['package', 'behavior', 'note', 'userSpaceOnUse', 'middle', 'stroke', 'M0,0 V-34']);
// Palabras sueltas en minúscula que se muestran (plurales, unidades); en cualquier contexto que no sea código.
export const UI_WORDS = new Set(['activado', 'desactivado', 'el equipo', 'diagrama guardado', 'diagramas guardados', 'cupo', 'cupieron', 'diagrama', 'diagramas', 'sin piezas', 'diagrama va', 'diagramas van', 'sin proyecto', 'ninguna', 'elemento', 'elementos', 'nodo', 'nodos', 'zona', 'zonas', 'conector', 'conectores', 'elegido', 'elegidos', 'archivo', 'archivos']);
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : [];
  });
}

// ¿El literal está en un lugar que es código y no texto?
function codeContext(node) {
  const p = node.parent;
  if (!p) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p)) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p) || ts.isEnumMember(p)) && p.name === node) return true;
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isCaseClause(p)) return true;
  if (ts.isCallExpression(p)) {
    const callee = p.expression.getText();
    if (/^(t|tx|\w+\.normalize|console\.\w+|localStorage\.\w+|sessionStorage\.\w+|document\.\w+|\w+\.(querySelector|querySelectorAll|closest|getAttribute|setAttribute|startsWith|endsWith|includes|split|replace|match|test|addEventListener|removeEventListener|dispatchEvent|from|rpc|select|eq|order|in|is|gt|lt|neq)|new URL|URLSearchParams|fetch|api|CustomEvent|RegExp)$/.test(callee)) return true;
  }
  if (ts.isNewExpression(p) && /^(RegExp|URL|URLSearchParams|CustomEvent|Intl\.\w+)$/.test(p.expression.getText())) return true;
  if (ts.isJsxAttribute(p)) { const n = p.name.getText(); return TECH_ATTRS.has(n) || /^data-/.test(n) || (/^aria-/.test(n) && !/^aria-(label|description|roledescription|placeholder|valuetext)$/.test(n)); }
  return false;
}

function collect(sf) {
  const out = [];
  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const jsxAttr = ts.isJsxAttribute(node.parent);
      const uiProp = ts.isPropertyAssignment(node.parent) && node.parent.initializer === node && UI_PROPS.test(node.parent.name.getText());
      if (!SKIP_KEYS.has(node.text) && (isUiText(node.text, jsxAttr || uiProp ? 'ui' : 'str') || UI_WORDS.has(node.text)) && !codeContext(node)) {
        out.push({ node, start: node.getStart(sf), end: node.getEnd(), key: node.text, kind: jsxAttr ? 'attr' : 'str' });
      }
    } else if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(' ').trim();
      if (isUiText(parts, 'tpl') && !codeContext(node)) {
        let key = node.head.text;
        node.templateSpans.forEach((s, i) => { key += `{${i}}` + s.literal.text; });
        out.push({ node, start: node.getStart(sf), end: node.getEnd(), key, kind: 'tpl' });
      }
    } else if (ts.isJsxText(node)) {
      const raw = node.getFullText(sf);
      const text = raw.replace(/\s+/g, ' ').trim();
      if (text && isUiText(text, 'jsx')) out.push({ node, start: node.getStart(sf), end: node.getEnd(), key: text, kind: 'jsx', raw });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function rewrite(src, cands, from, to) {
  // Solo los de primer nivel dentro del rango; los que quedan dentro de una plantilla los resuelve la plantilla.
  const inRange = cands.filter((c) => c.start >= from && c.end <= to).sort((a, b) => a.start - b.start);
  const top = inRange.filter((c) => !inRange.some((o) => o !== c && o.start <= c.start && o.end >= c.end && (o.start !== c.start || o.end !== c.end)));
  let out = '', at = from;
  for (const c of top) {
    out += src.slice(at, c.start);
    if (c.kind === 'str') out += `t(${q(c.key)})`;
    else if (c.kind === 'attr') out += `{t(${q(c.key)})}`;
    else if (c.kind === 'jsx') {
      const lead = c.raw.match(/^\s*/)[0], trail = c.raw.match(/\s*$/)[0];
      // getStart salta el espacio inicial: lo que se reemplaza es el texto entre start y end.
      const body = src.slice(c.start, c.end);
      const l = body.match(/^\s*/)[0], r = body.match(/\s*$/)[0];
      out += `${l}{t(${q(c.key)})}${r}`;
      void lead; void trail;
    } else {
      const args = c.node.templateSpans.map((s) => rewrite(src, cands, s.expression.getStart(), s.expression.getEnd()));
      out += `t(${q(c.key)}, ${args.join(', ')})`;
    }
    at = c.end;
  }
  return out + src.slice(at, to);
}

const keys = new Map();
let changed = 0;
for (const file of files(ROOT)) {
  const rel = relative(ROOT, file).replace(/\\/g, '/');
  if (SKIP_FILES.has(rel) || rel.startsWith('i18n/')) continue;
  const src = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const cands = collect(sf);
  for (const c of cands) keys.set(c.key, (keys.get(c.key) ?? []).concat(rel));
  if (mode === '--list') for (const c of cands) console.log(`${rel}:${sf.getLineAndCharacterOfPosition(c.start).line + 1}\t${c.kind}\t${c.key}`);
  if (mode === '--write' && cands.length) {
    let next = rewrite(src, cands, 0, src.length);
    if (!/from '(\.\.\/|\.\/)+i18n'/.test(next)) {
      const imp = relative(dirname(file), join(ROOT, 'i18n')).replace(/\\/g, '/');
      const spec = imp.startsWith('.') ? imp : `./${imp}`;
      // Después del último import.
      const lastImport = [...next.matchAll(/^import [^;]+;\s*$/gm)].pop();
      const line = `import { t } from '${spec}';\n`;
      next = lastImport ? next.slice(0, lastImport.index + lastImport[0].length) + line + next.slice(lastImport.index + lastImport[0].length) : line + next;
    }
    writeFileSync(file, next);
    changed++;
  }
}
if (mode === '--lower') {
  for (const file of files(ROOT)) {
    const rel = relative(ROOT, file).replace(/\\/g, '/');
    if (SKIP_FILES.has(rel) || rel.startsWith('i18n/')) continue;
    const src = readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const seen = new Set();
    const v = (n) => {
      if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && /^[a-záéíóúñ]+( [a-záéíóúñ]+)?$/.test(n.text) && !codeContext(n) && ts.isConditionalExpression(n.parent)) seen.add(n.text);
      ts.forEachChild(n, v);
    };
    v(sf);
    if (seen.size) console.log(rel, [...seen].join(' | '));
  }
}
if (mode === '--keys') console.log(JSON.stringify([...keys.keys()], null, 1));
if (mode === '--missing') {
  const en = readFileSync(join(ROOT, 'i18n/en.ts'), 'utf8');
  const used = new Set();
  for (const file of files(ROOT)) for (const m of readFileSync(file, 'utf8').matchAll(/\b(?:t|tx)\('((?:[^'\\]|\\.)*)'/g)) used.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n').replace(/\\\\/g, '\\'));
  const missing = [...used].filter((k) => !en.includes(q(k)) && !en.includes(JSON.stringify(k)));
  console.log(missing.join('\n'), `\n${missing.length} sin traducir`);
}
if (mode === '--write') console.log(`${changed} archivos`);
if (mode === '--list') console.error(`${keys.size} textos distintos`);
