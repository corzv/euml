// También los ejemplos de la especificación: /library/symbol-ai-rag.json y /library/connector-sync.json.
// Los diagramas de cada ficha como documentos eUML: /library/tcp.json (el principal) y /library/tcp-2.json (los demás).
// El editor los abre con ?library=tcp y pide la versión de su idioma (/es/library/tcp.json en español).
import type { APIRoute } from 'astro';
import { langOf, withLangs } from '../../../i18n';
import { library } from '../../../library/engine.mjs';
import { exampleDocs } from '../../../reference/render.mjs';

const docs = (lang: 'en' | 'es') => [...library(lang).topics.flatMap((t) => t.docs), ...exampleDocs(lang)];
export const getStaticPaths = () => withLangs(docs('es').map((d) => ({ params: { slug: d.name } })));
export const GET: APIRoute = ({ params, url }) =>
  new Response(JSON.stringify(docs(langOf(url.pathname)).find((d) => d.name === params.slug)!.doc, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } });
