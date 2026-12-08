// El formato del MCP: del compacto al documento y de vuelta, los errores que lee Claude y las respuestas sin sesión.
import { describe, expect, it } from 'vitest';
import { fromDocument, readSpec, toDocument } from './spec';
import { notationReference } from './guide';
import { handle } from '../router';

const spec = {
  title: 'Asistente',
  elements: [
    { id: 'user', stereotype: 'actor', name: 'Cliente' },
    { id: 'web', stereotype: 'client:web', name: 'Web' },
    { id: 'agent', stereotype: 'ai:agent', name: 'Agente', loop: true },
    { id: 'llm', stereotype: 'ai:llm', name: 'Claude' },
    { id: 'db', stereotype: 'datastore', name: 'Postgres' },
  ],
  connectors: [
    { type: 'sync', from: 'user', to: 'web' }, { type: 'sync', from: 'web', to: 'agent', label: 'HTTPS' },
    { type: 'sync', from: 'agent', to: 'llm' }, { type: 'data', from: 'agent', to: 'db' }, { type: 'reply', from: 'llm', to: 'web' },
  ],
  zones: [{ id: 'vercel', kind: 'provider', title: 'Vercel', contains: ['web', 'agent'] }, { id: 'acme', kind: 'platform', title: 'Acme', contains: ['vercel', 'db'] }],
};

describe('spec', () => {
  it('builds a valid document with layout and zones', () => {
    const doc = toDocument(readSpec(spec));
    const v = doc.views.main!;
    expect(Object.keys(v.nodes)).toHaveLength(5);
    expect(v.nodes.agent!.x).toBeGreaterThan(v.nodes.web!.x);
    const z = v.zones.vercel!, a = v.zones.acme!;
    expect(a.x).toBeLessThan(z.x); expect(a.x + a.w).toBeGreaterThan(z.x + z.w);
    const back = fromDocument(doc);
    // reenviar sin posiciones conserva las anteriores
    const again = toDocument(readSpec({ ...spec, elements: spec.elements }), doc);
    expect(again.views.main!.nodes.agent).toEqual(v.nodes.agent);
    expect(back.elements.find((e) => e.id === 'agent')!.x).toBe(v.nodes.agent!.x);
  });
  it('explains errors', () => {
    expect(() => readSpec({ ...spec, elements: [{ id: 'x', stereotype: 'nope', name: 'x' }] })).toThrow(/estereotipo desconocido/);
    expect(() => readSpec({ ...spec, connectors: [{ type: 'sync', from: 'user', to: 'ghost' }] })).toThrow(/ghost/);
  });
  it('reference', () => { expect(notationReference()).toContain('ai:agent'); });
  it('401 with resource metadata', async () => {
    const res = await handle(new Request('http://localhost:5173/api/mcp', { method: 'POST', headers: { host: 'localhost:5173' }, body: '{}' }));
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toContain('resource_metadata="http://localhost:5173/.well-known/oauth-protected-resource/mcp"');
    process.env.SUPABASE_URL = 'https://x.supabase.co';
    const md = await (await handle(new Request('http://localhost:5173/api/handler?__path=well-known/oauth-protected-resource', { headers: { host: 'localhost:5173' } }))).json();
    expect(md.authorization_servers[0]).toBe('https://x.supabase.co/auth/v1');
    const opt = await handle(new Request('http://localhost:5173/api/mcp', { method: 'OPTIONS', headers: { origin: 'https://claude.ai' } }));
    expect(opt.headers.get('access-control-allow-origin')).toBe('*');
  });
});
