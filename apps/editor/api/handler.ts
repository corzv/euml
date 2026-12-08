// Función de Vercel para todo /api/* (y /mcp): vercel.json reescribe /api/<ruta> a /api/handler?__path=<ruta> y el
// enrutador (server/router.ts) recupera la ruta original. Corre el enrutador ya empaquetado (tsdown.server.config.ts,
// en el build): así @euml/core y @euml/svg, que exportan TypeScript, llegan compilados a la función.
import type { handle as Handle } from '../server/router.js';
// @ts-ignore: lo genera `pnpm build` (tsdown -c tsdown.server.config.ts) antes de que Vercel arme la función.
import { handle as built } from './_server/router.js';

const handle: typeof Handle = built;
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
