// Textos de los diagramas de patrones y ejemplos en inglés. Los JSON están en español; localizeDoc() devuelve una copia
// con los nombres, notas, etiquetas, títulos y subtítulos traducidos. Lo que no está aquí (dominios, nombres propios) se queda igual.
import type { EumlDocument } from '@euml/core';

type Lang = 'en' | 'es';

const DOC_EN: Record<string, string> = {
  'Agente en su loop': 'Agent in its loop', 'Usuario': 'User', 'agente': 'agent', 'Índice': 'Index', 'índice': 'index', 'pregunta': 'question',
  'Principal': 'Main',
  'Asistente de soporte con RAG': 'Support assistant with RAG', 'Clientes': 'Customers', 'web y WhatsApp': 'web and WhatsApp',
  'Equipo de soporte': 'Support team', 'aprueba reembolsos': 'approves refunds', 'App de chat': 'Chat app',
  'Panel de aprobación': 'Approval panel', 'clasifica intención': 'classifies intent', 'agente-soporte': 'support-agent',
  'loop ReAct': 'ReAct loop', 'PII y políticas': 'PII and policies', 'reembolsar': 'refund', 'requiere aprobación': 'requires approval',
  'Centro de ayuda': 'Help center', 'Markdown y PDFs': 'Markdown and PDFs', 'chunks de 512': '512-token chunks', 'memoria': 'memory',
  'hilos y perfil': 'threads and profile', 'pedidos y CRM': 'orders and CRM', 'valida entrada': 'validates input', 'delega': 'delegates',
  'lee y escribe': 'reads and writes', 'Messages API en stream': 'streamed Messages API', 'pide aprobación': 'asks for approval',
  'aprueba': 'approves', 'API de embeddings': 'embeddings API', 'Asistente Acme': 'Acme Assistant', 'front y panel': 'front end and panel',
  'Runtime de agentes': 'Agent runtime', 'Python, siempre encendido': 'Python, always on', 'ingesta nocturna': 'nightly ingestion',
  'datos y memoria': 'data and memory', 'Servicios externos': 'External services', 'APIs de terceros': 'third-party APIs',
  'Agente con tools': 'Agent with tools', 'usuario': 'user', 'buscar': 'search', 'pide': 'asks', 'RAG básico': 'Basic RAG',
  'Supervisor multi-agente': 'Multi-agent supervisor', 'investigador': 'researcher', 'redactor': 'writer', 'revisor': 'reviewer',
  'Aprobación humana': 'Human approval', 'panel': 'panel', 'soporte': 'support', 'pendiente': 'pending',
  'Router de intención': 'Intent router', 'ventas': 'sales', 'mensaje': 'message', 'compra': 'purchase', 'problema': 'issue',
  'Memoria a largo plazo': 'Long-term memory', 'conversa': 'chats', 'recupera': 'retrieves',
  'Evaluación con LLM-judge': 'LLM-as-judge evaluation', 'evaluador': 'evaluator', 'juez': 'judge', 'trazas': 'traces', 'califica': 'scores',
  'Guardrails de entrada y salida': 'Input and output guardrails', 'entrada': 'input', 'salida': 'output', 'limpio': 'clean', 'respuesta': 'answer',
};

/** Nombres de las categorías de patrones en cada idioma (los códigos se quedan en español: son parte de los enlaces). */
export const CATEGORY_NAMES: Record<Lang, Record<string, string>> = {
  es: { agentes: 'agentes', 'recuperación': 'recuperación', 'multi-agente': 'multi-agente', control: 'control', memoria: 'memoria', calidad: 'calidad' },
  en: { agentes: 'agents', 'recuperación': 'retrieval', 'multi-agente': 'multi-agent', control: 'control', memoria: 'memory', calidad: 'quality' },
};

/** Un texto de diagrama en el idioma pedido. */
export const docText = (s: string, lang: Lang) => (lang === 'en' ? DOC_EN[s] ?? s : s);

const FIELDS = new Set(['title', 'name', 'subtitle', 'label']);
/** Copia del documento con sus textos en el idioma pedido (en español devuelve el mismo). */
export function localizeDoc(doc: EumlDocument, lang: Lang): EumlDocument {
  if (lang === 'es') return doc;
  const walk = (v: unknown, key = ''): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    if (typeof v === 'string' && (FIELDS.has(key) || key === 'notes')) return DOC_EN[v] ?? v;
    return v;
  };
  return walk(doc) as EumlDocument;
}
