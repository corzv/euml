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

Cada app tiene su `.env.example`. El sitio y el editor se enlazan entre sí por URL, porque viven en dominios distintos:

| App | Variable | Local | Producción |
|---|---|---|---|
| web | `PUBLIC_EDITOR_URL` | `http://localhost:5173` | `https://app.euml.dev` |
| editor | `VITE_SITE_URL` | `http://localhost:4321` | `https://euml.dev` |

## Desplegar

Dos proyectos de Vercel conectados a este mismo repositorio. En cada uno, el **Root Directory** es la carpeta de la app; el `vercel.json` de cada una ya trae el comando de build (`turbo run build`) y la carpeta de salida.

| Proyecto | Root Directory | Dominio |
|---|---|---|
| web | `apps/web` | `euml.dev` |
| editor | `apps/editor` | `app.euml.dev` |

Indexación: el sitio genera `sitemap.xml`, `robots.txt` y `llms.txt`. El editor no se indexa (`<meta name="robots" content="noindex">` en `apps/editor/index.html`).

## Archivos generados

- `packages/svg/src/icons.generated.ts`: los íconos de los símbolos de la notación como datos. Se edita con cuidado; cada ícono es un árbol SVG.
- `apps/web/public/og/`: las imágenes para compartir. Se regeneran con `apps/web/scripts/og.mjs` (instrucciones al inicio del archivo) al agregar símbolos, conectores, patrones o herramientas.
- `brand/`: el logo en uso. Los favicons de las dos apps salen del mismo dibujo.

## Publicar en npm

Los paquetes se publican bajo el alcance `@euml`. Antes de publicar uno, quitar `"private": true` de su `package.json`, darle versión y `"license": "MIT"`. Publicar pide OTP, así que lo corre el dueño de la cuenta:

```bash
pnpm --filter @euml/<paquete> publish --access public
```
