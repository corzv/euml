// Función de Vercel para todo /api/*: vercel.json reescribe /api/<ruta> a /api/handler?__path=<ruta> y el enrutador
// (server/router.ts) recupera la ruta original. Los imports relativos llevan .js porque Vercel los corre como ESM de Node.
import { handle } from '../server/router.js';

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
