# Mantenimiento

Monorepo con pnpm y Turborepo. Dos aplicaciones que se despliegan por separado y los paquetes que comparten.

```
apps/
  web/            euml.dev: especificación, patrones, herramientas y precios (Astro, estático)
  editor/         app.euml.dev: el editor (Vite y React, una sola página)
packages/
  core/           catálogo del perfil, esquema .euml, lector y notación textual
  svg/            motor de dibujo, sin framework
  react/          componentes de React sobre svg
  icons/          íconos de interfaz; un SVG por archivo en svg/
  tokens/         variables CSS y fuentes
  patterns/       diagramas del catálogo de patrones (el texto vive en apps/web/src/content/patterns)
brand/            logo y lockups (SVG y PNG) y avatar para npm
docs/             este archivo y el README en español
```

## Comandos

```bash
pnpm install
pnpm dev            # web en :4321 y editor en :5173
pnpm dev:web
pnpm dev:editor
pnpm build          # todo, en orden de dependencias
pnpm check          # tipos (tsc y astro check)
pnpm test           # vitest
pnpm icons          # regenera @euml/icons desde packages/icons/svg
```

Node 22.22 o posterior (`.nvmrc`). Astro va fijo en 7.4.1 por esa versión de Node.

## Variables de entorno

Cada app lee su `.env` (`apps/web/.env` y `apps/editor/.env`). Ningún `.env` se sube al repositorio, con ninguna variación de nombre:
las variables que lleva cada uno están en esta tabla, y en producción se cargan en cada proyecto de Vercel.
El sitio y el editor se enlazan entre sí por URL, porque viven en dominios distintos:

| App | Variable | Local | Producción |
|---|---|---|---|
| web | `PUBLIC_EDITOR_URL` | `http://localhost:5173` | `https://app.euml.dev` |
| editor | `VITE_SITE_URL` | `http://localhost:4321` | `https://euml.dev` |
| editor | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | proyecto de Supabase | el mismo |
| editor (servidor) | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | proyecto de Supabase | el mismo |
| editor (servidor) | `STRIPE_SECRET_KEY` | `sk_test_…` | `sk_live_…` al cobrar de verdad |
| editor (servidor) | `STRIPE_WEBHOOK_SECRET` | el de `stripe listen` | el de `stripe-setup.mjs --webhook` |
| editor (servidor) | `APP_URL`, `ALLOWED_ORIGINS` | `http://localhost:5173` | `https://app.euml.dev`, `https://app.euml.dev,https://euml.dev` |

Lo que lleva `VITE_` termina en el navegador: solo valores públicos. Las llaves de servicio y de Stripe van sin prefijo y solo
las lee la función `/api`. Sin las variables de Supabase el editor funciona como antes, todo en el navegador y sin cuentas.

## Cuentas, planes y cobro

- **Base de datos** (Supabase): `supabase/migrations/`. Tablas en inglés con RLS; el plan vive en cada espacio de trabajo
  (`workspaces.plan`: `free`, `pro`, `team`) y solo lo escribe el webhook de Stripe. Gratis guarda 3 diagramas en la nube
  (lo hace cumplir un trigger), Team invita sin pasar de sus asientos.
- **API** (`apps/editor/server/`, una sola función de Vercel en `apps/editor/api/[...path].ts`): `POST /api/billing/checkout`,
  `/billing/portal`, `/billing/seats`, `/stripe/webhook`, `/keys`; `/api/mcp` reservada. Usa `Request`/`Response` de la API web.
  En local la atiende el mismo `pnpm dev` (plugin en `apps/editor/vite.config.ts`).
- **Editor** (`apps/editor/src/cloud/`): sesión (GitHub, Google, correo y contraseña), espacios, diálogos de planes y equipos.
  El hub sigue usando `hub/workspace.ts`; con sesión es la caché del espacio de la nube y sube cada cambio en orden.

Aplicar la migración a la base (pide la contraseña de la base al enlazar):

```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push
```

Stripe (productos, precios y portal; se puede repetir sin duplicar):

```bash
cd apps/editor
node --env-file=.env scripts/stripe-setup.mjs
stripe listen --forward-to localhost:5173/api/stripe/webhook     # en local; copia el whsec_ a STRIPE_WEBHOOK_SECRET
node --env-file=.env scripts/stripe-setup.mjs --webhook https://app.euml.dev/api/stripe/webhook   # producción
```

En Supabase → Authentication: activar GitHub y Google (callback `https://<ref>.supabase.co/auth/v1/callback`), correo con
contraseña, y en URL Configuration poner `https://app.euml.dev` como Site URL y `http://localhost:5173/**` en Redirect URLs.

## Desplegar

Dos proyectos de Vercel conectados a este mismo repositorio. En cada uno, el **Root Directory** es la carpeta de la app; el `vercel.json` de cada una ya trae el comando de build (`turbo run build`) y la carpeta de salida.

| Proyecto | Root Directory | Dominio |
|---|---|---|
| web | `apps/web` | `euml.dev` |
| editor | `apps/editor` | `app.euml.dev` |

El plan Hobby de Vercel es solo para uso no comercial: para cobrar con Stripe en vivo hace falta Pro (o mover la función
`/api`, que no depende de Vercel, a otro proveedor).

Indexación: el sitio genera `sitemap.xml`, `robots.txt` y `llms.txt`. El editor no se indexa (`<meta name="robots" content="noindex">` en `apps/editor/index.html`).

## Archivos generados

- `packages/svg/src/icons.generated.ts`: los íconos de los símbolos de la notación como datos. Se edita con cuidado; cada ícono es un árbol SVG.
- `apps/web/public/og/`: las imágenes para compartir. Se regeneran con `apps/web/scripts/og.mjs` (instrucciones al inicio del archivo) al agregar símbolos, conectores, patrones o herramientas.
- `brand/`: el logo en uso. Los favicons de las dos apps salen del mismo dibujo.

## Publicar en npm

Los paquetes se publican bajo el alcance `@euml` (organización en npmjs.com). En el repo se consumen como TypeScript desde `src/`; al publicar, `publishConfig.exports` apunta a `dist/`, que genera `tsdown` (`tsdown.config.ts` en cada paquete) con `pnpm build`. `@euml/tokens` publica sus CSS tal cual. pnpm cambia `workspace:*` por la versión exacta.

Para sacar una versión: subir `version` en los paquetes que cambian (y en los que dependen de ellos), y luego, con sesión en npm (`npm login`), desde la raíz:

```bash
pnpm build
pnpm -r publish --access public   # publica solo los que no están en npm con esa versión; pide OTP
```

Para revisar qué lleva cada paquete antes: `pnpm --filter @euml/<paquete> pack`.
