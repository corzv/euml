// Carga de datos (también paginada en el servidor), ancho de una tarjeta, avisos y código de país.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText } from './api';

/** Ancho de un elemento, al día: las gráficas se dibujan a su medida en vez de inflarse. */
export function useWidth<T extends HTMLElement>(initial = 600) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(120, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Ancho y alto: para lo que llena el hueco que le deja su tarjeta. */
export function useSize<T extends HTMLElement>(w0: number, h0: number) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<readonly [number, number]>([w0, h0]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize([Math.max(120, Math.round(e!.contentRect.width)), Math.max(80, Math.round(e!.contentRect.height))]));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size[0], size[1]] as const;
}

/** Carga una lectura del panel y la vuelve a pedir cuando cambian sus argumentos (o cada `every` ms). */
export function useLoad<T>(path: string, body: Record<string, unknown>, every?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(body);
  const seq = useRef(0);
  const load = useCallback(async (quiet = false) => {
    const n = ++seq.current;
    if (!quiet) setLoading(true);
    try {
      const out = await api<T>(path, JSON.parse(key));
      // Una respuesta vieja (de otra página o filtro) no pisa la nueva.
      if (n === seq.current) { setData(out); setError(null); }
    } catch (e) { if (n === seq.current) setError(errorText(e)); }
    if (n === seq.current) setLoading(false);
  }, [path, key]);
  useEffect(() => {
    void load();
    if (!every) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, every);
    return () => clearInterval(t);
  }, [load, every]);
  return { data, error, loading, reload: () => load(true) };
}

export interface Paged<R> { total: number; rows: R[] }

/**
 * Una lista paginada en el servidor (/admin/list): guarda la página y vuelve a la primera cuando cambian los filtros.
 * Mientras llega la página nueva se sigue viendo la anterior (sin saltos de alto).
 */
export function usePaged<R, X = object>(kind: string, filters: Record<string, unknown>, size = 20, every?: number) {
  const [page, setPage] = useState(0);
  const fkey = JSON.stringify(filters);
  useEffect(() => setPage(0), [fkey]);
  const res = useLoad<Paged<R> & X>(kind === 'person' ? '/admin/person' : '/admin/list', { ...(kind === 'person' ? {} : { kind }), ...filters, limit: size, offset: page * size }, every);
  return { ...res, page, setPage, size };
}

interface Toast { id: number; text: string; bad: boolean }
let push: ((t: Toast) => void) | null = null;
export const toast = (text: string, bad = false) => push?.({ id: Date.now() + Math.random(), text, bad });
export function Toasts() {
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    push = (t) => { setList((l) => [...l, t]); setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), 3800); };
    return () => { push = null; };
  }, []);
  return <div className="toasts" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`}>{t.text}</div>)}</div>;
}

/** Ejecuta una acción con aviso de éxito o de error. */
export async function act(fn: () => Promise<unknown>, ok: string) {
  try { await fn(); toast(ok); return true; } catch (e) { toast(errorText(e), true); return false; }
}

/** Código de país en una ficha (las banderas emoji no se dibujan en Windows). */
export const CC = ({ c }: { c: string | null | undefined }) => (c && /^[A-Z]{2}$/.test(c) ? <span className="cc">{c}</span> : null);
