// Función de Vercel en euml.dev/api/e: recibe la analítica de la landing en su mismo dominio y la reenvía a la API del
// editor (app.euml.dev/api/e) con la IP, la ubicación aproximada y el navegador que vio aquí, firmado con
// TRACK_RELAY_SECRET (la misma llave en los dos proyectos). Sin la llave no reenvía nada.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

export async function POST(req: Request): Promise<Response> {
  const secret = env.TRACK_RELAY_SECRET;
  if (!secret) return new Response(null, { status: 204 });
  const body = await req.text();
  if (body.length > 32 * 1024) return new Response(null, { status: 413 });
  const h = req.headers;
  const headers: Record<string, string> = {
    'content-type': 'text/plain',
    origin: h.get('origin') ?? 'https://euml.dev',
    'x-euml-relay': secret,
    'x-euml-ip': (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim(),
    'x-euml-ua': h.get('user-agent') ?? '',
    'x-euml-lang': h.get('accept-language') ?? '',
  };
  for (const k of ['country', 'country-region', 'city', 'latitude', 'longitude', 'timezone']) {
    const v = h.get(`x-vercel-ip-${k}`);
    if (v) headers[`x-euml-${k}`] = v;
  }
  try {
    const res = await fetch(env.TRACK_ENDPOINT ?? 'https://app.euml.dev/api/e', { method: 'POST', headers, body, signal: AbortSignal.timeout(5000) });
    return new Response(res.status === 204 ? null : await res.text(), {
      status: res.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 204 });
  }
}
