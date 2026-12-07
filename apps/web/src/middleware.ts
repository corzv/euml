// Idioma de cada página: antes de renderizar se pone el catálogo (@euml/core) en su idioma; después, la versión en
// inglés se traduce con el diccionario y la española lleva /es en sus enlaces internos (src/i18n).
// Con I18N_REPORT=1 el build anota en i18n-missing.jsonl lo que quedó sin traducir (scripts/i18n-missing.mjs lo resume).
import { appendFileSync } from 'node:fs';
import { defineMiddleware } from 'astro:middleware';
import { setCatalogLang } from '@euml/core';
import { langOf } from './i18n';
import { EN } from './i18n/en';
import { prefixLinks, translateHtml } from './i18n/html';

const REPORT = process.env.I18N_REPORT === '1';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const lang = langOf(ctx.url.pathname);
  setCatalogLang(lang);
  const res = await next();
  if (!(res.headers.get('content-type') ?? '').includes('text/html')) return res;
  // Las tarjetas de /og son la fuente de las imágenes para compartir (scripts/og.mjs): se quedan como están.
  if (ctx.url.pathname.startsWith('/og/')) return res;
  const html = await res.text();
  let out: string;
  if (lang === 'en') {
    const missing = REPORT ? new Set<string>() : undefined;
    out = translateHtml(html, EN, missing);
    if (missing?.size) appendFileSync('i18n-missing.jsonl', `${JSON.stringify({ path: ctx.url.pathname, keys: [...missing] })}\n`);
  } else out = prefixLinks(html);
  return new Response(out, { status: res.status, headers: res.headers });
});
