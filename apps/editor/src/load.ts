// De dónde sale el diagrama al abrir el editor, en este orden:
// 1. `#d=...`: documento comprimido en la URL (links compartidos).
// 2. `?patron=p-01`: un patrón publicado, que se descarga de la web (euml.dev/patrones/p-01.json).
// 3. Lo último que se editó en este navegador.
// 4. El diagrama de ejemplo, que se puede borrar sin confirmación.
import { decodeDocument, parseDocument, type EumlDocument } from '@euml/core';
import exampleJson from './example.euml.json';

export type Origin = 'example' | 'pattern' | 'own';

const STORAGE_KEY = 'euml.editor.doc';
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://euml.dev';
// En desarrollo, mismo origen y proxy de Vite (vite.config.ts).
const PATTERNS_URL = import.meta.env.DEV ? '/patrones' : `${SITE_URL}/patrones`;

export const example = () => parseDocument(exampleJson);

export async function loadInitial(): Promise<{ doc: EumlDocument; origin: Origin; note?: string }> {
  const hash = new URLSearchParams(location.hash.slice(1)).get('d');
  if (hash) {
    try {
      return { doc: await decodeDocument(hash), origin: 'own', note: 'Abriste una copia de un diagrama compartido.' };
    } catch {
      return { ...fallback(), note: 'El link del diagrama está incompleto o dañado.' };
    }
  }

  const patternId = new URLSearchParams(location.search).get('patron');
  if (patternId) {
    const doc = await fetchPattern(patternId);
    if (doc) return { doc, origin: 'pattern', note: `Patrón ${patternId.toUpperCase()} abierto. Tus cambios se guardan en este navegador.` };
    return { ...fallback(), note: `No se encontró el patrón ${patternId}.` };
  }

  return fallback();
}

function fallback(): { doc: EumlDocument; origin: Origin } {
  const saved = readSaved();
  return saved ? { doc: saved, origin: 'own' } : { doc: example(), origin: 'example' };
}

async function fetchPattern(id: string): Promise<EumlDocument | null> {
  if (!/^[\w-]+$/.test(id)) return null;
  try {
    const res = await fetch(`${PATTERNS_URL}/${id}.json`);
    return res.ok ? parseDocument(await res.json()) : null;
  } catch {
    return null;
  }
}

function readSaved(): EumlDocument | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseDocument(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function save(doc: EumlDocument) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Sin almacenamiento (modo privado o lleno): el diagrama sigue en memoria.
  }
}
