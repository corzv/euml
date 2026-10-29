// Documento comprimido para pasarlo por URL (`#d=...`), como los links de Excalidraw.
// Funciona entre dominios distintos: la web y el editor se despliegan por separado.
import { parseDocument, type EumlDocument } from './schema';

const toBase64Url = (bytes: Uint8Array) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const pipe = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encodeDocument(doc: EumlDocument): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(doc));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeDocument(text: string): Promise<EumlDocument> {
  const json = await pipe(fromBase64Url(text), new DecompressionStream('deflate-raw'));
  return parseDocument(JSON.parse(new TextDecoder().decode(json)));
}
