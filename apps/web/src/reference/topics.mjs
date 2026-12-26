// Cómo se reparten las búsquedas los símbolos y conectores con las fichas del catálogo. La página de un símbolo contesta
// «cómo se dibuja»; la ficha, «qué es y cómo funciona». Si las dos prometen lo mismo en el título compiten en el buscador,
// así que checkTitles detiene el build cuando un título se sale de su papel.
import { TOPIC_META, topicPath } from '../library/meta.mjs';

/** Símbolos y conectores con una ficha que explica lo mismo que dibujan. Los demás enlazan a la primera de su lista g. */
const SAME = {
  'ai:rag': 'rag', 'ai:mcp': 'model-context-protocol', 'ai:orchestrator': 'multi-agent-supervisor', 'ai:memory': 'agent-long-term-memory',
  'ai:guardrail': 'llm-guardrails', 'ai:judge': 'llm-as-a-judge', retrieve: 'rag',
};
const topic = (slug) => { const x = TOPIC_META.find((q) => q.slug === slug); if (!x) throw new Error(`No existe la ficha ${slug} (src/reference)`); return x; };

/** La ficha que se ofrece arriba de la página; same dice si explica lo mismo o solo está relacionada. */
export function mainTopic(key, related) {
  const slug = SAME[key] ?? related.find((x) => TOPIC_META.some((q) => q.slug === x));
  if (!slug) throw new Error(`Falta una ficha del catálogo en la lista g de ${key} (src/reference)`);
  return { ...topic(slug), same: key in SAME };
}

/** Cómo se nombra cada ficha dentro de un texto: [ficha, en español, en inglés]. */
const TERMS = [
  ['reranking', /\b(?:reordenamiento|reranking)\b/i, /\breranking\b/i],
  ['rag', /\bRAG\b/, /\bRAG\b/],
  ['model-context-protocol', /\bMCP\b/, /\bMCP\b/],
  ['llm-guardrails', /\bguardrails\b/i, /\bguardrails\b/i],
  ['agent-harness', /\bharness\b/i, /\bharness\b/i],
  ['cosine-similarity', /\bsimilitud de coseno\b/i, /\bcosine similarity\b/i],
  ['oauth-2', /\bOAuth(?: 2\.0)?\b/, /\bOAuth(?: 2\.0)?\b/],
  ['jwt', /\bJWT\b/, /\bJWT\b/],
  ['websocket', /\bWebSocket\b/, /\bWebSocket\b/],
  ['server-sent-events', /\b(?:SSE|Server-Sent Events)\b/, /\b(?:SSE|Server-Sent Events)\b/],
  ['graphql', /\bGraphQL\b/, /\bGraphQL\b/],
  ['rest-api', /\b(?:API REST|REST)\b/, /\b(?:REST API|REST)\b/],
  ['dns', /\bDNS\b/, /\bDNS\b/],
  ['tls', /\bTLS\b/, /\bTLS\b/],
  ['http', /\bHTTP\b/, /\bHTTP\b/],
  ['cqrs', /\bCQRS\b/, /\bCQRS\b/],
  ['saga-pattern', /\bsagas?\b/i, /\bsagas?\b/i],
  ['circuit-breaker', /\bcircuit breaker\b/i, /\bcircuit breaker\b/i],
  ['microservices', /\bmicroservicios?\b/i, /\bmicroservices?\b/i],
  ['hexagonal-architecture', /\barquitectura hexagonal\b/i, /\bhexagonal architecture\b/i],
  ['layered-architecture', /\barquitectura en capas\b/i, /\blayered architecture\b/i],
  ['coupling-and-cohesion', /\bacoplamiento\b/i, /\bcoupling\b/i],
].map(([slug, es, en]) => ({ path: topicPath(topic(slug)), es, en }));

/** Enlaza la primera mención de cada ficha en los textos de una página. No toca código, enlaces ni «estereotipos». */
export function topicLinker(lang) {
  const seen = new Set();
  return (html) => {
    let out = html;
    for (const { path, [lang]: re } of TERMS) {
      if (seen.has(path)) continue;
      out = out.split(/(<a\b.*?<\/a>|<code\b.*?<\/code>|<[^>]+>|«[^»]*»)/).map((x, i) => (i % 2 || seen.has(path) ? x : x.replace(re, (m) => { seen.add(path); return `<a href="${path}">${m}</a>`; }))).join('');
    }
    return out;
  };
}

const HEAD = { es: /símbolo/i, en: /symbol/i };
const LINE = { es: /flecha|línea|conector|notación|rombo/i, en: /arrow|line|connector|notation|diamond|relationship/i };
const TOPIC_WORDS = /diagram|arquitectura|architecture|cómo funciona|how it works|qué es|what it is/i;
/** pages: [{ kind: 'symbol' | 'connector', key, title: { es, en } }] */
export function checkTitles(pages) {
  const errors = [], used = new Map();
  for (const { kind, key, title } of pages) for (const lang of ['es', 'en']) {
    const x = title[lang], bad = (why) => errors.push(`${key} (${lang}): ${why}: ${x}`);
    if (kind === 'symbol' && !HEAD[lang].test(x.split(': ')[0])) bad('el título debe decir «símbolo» o «symbol» antes de los dos puntos');
    if (kind === 'connector' && !LINE[lang].test(x)) bad('el título debe decir que es una línea, flecha, conector o notación');
    if (key in SAME && TOPIC_WORDS.test(x)) bad(`eso le toca al título de la ficha ${SAME[key]}`);
    if (x.length > 65) bad(`mide ${x.length} caracteres y el buscador corta en 65`);
    if (used.has(`${lang}${x}`)) bad(`repite el título de ${used.get(`${lang}${x}`)}`);
    used.set(`${lang}${x}`, key);
  }
  for (const t of TOPIC_META) for (const lang of ['es', 'en']) if (HEAD[lang].test(t.title[lang])) errors.push(`${t.slug} (${lang}): una ficha no promete el símbolo: ${t.title[lang]}`);
  if (errors.length) throw new Error(`Títulos que compiten o no caben:\n${errors.join('\n')}`);
}
