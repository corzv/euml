// Función de Vercel para todo /api/*: entrega cada petición al enrutador (server/router.ts).
import { handle } from '../server/router';

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
