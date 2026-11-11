<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../brand/euml-logo-oscuro.png">
    <img src="../brand/euml-logo.png" alt="eUML" width="400">
  </picture>
</p>

**eUML** (Extended Unified Modeling Language) es un perfil de UML 2.5 para dibujar sistemas por capas y arquitecturas de IA. Agentes, modelos, tools, MCP y RAG conviven con los símbolos de UML de siempre, y cada símbolo es un estereotipo que extiende una metaclase de UML, así que el diagrama sigue siendo UML válido.

Este repositorio tiene todo lo que se despliega:

- **El sitio** en [euml.dev](https://euml.dev): la especificación, el catálogo de patrones de IA y la documentación.
- **El editor** en [app.euml.dev](https://app.euml.dev): lo abres y dibujas, sin instalar nada ni crear cuenta.
- **Las librerías** sobre las que están hechos los dos, con licencia MIT y en npm bajo el alcance `@euml`.

*Read in English: [README.md](../README.md)*

---

## La notación

Un diagrama es un archivo `.euml`: JSON con el modelo y sus vistas por separado, para que los mismos elementos aparezcan en más de un diagrama. Una notación textual lee y escribe el mismo modelo; es lo que pegas en un asistente de IA o guardas junto al código.

| Pieza | Qué cubre |
|---|---|
| **Símbolos** | Agentes, modelos, tools, servidores MCP, almacenes vectoriales y embeddings, más los clasificadores, componentes y nodos de UML. |
| **Conectores** | Llamadas síncronas, webhooks, acceso a datos, eventos asíncronos, llamadas a tool, recuperación, stream de tokens y delegación, más las relaciones de UML. Cada uno tiene su línea y su operador de texto (`->`, `-tool->`, `=>`, `->>`). |
| **Zonas** | Capas, límites y destinos de despliegue que agrupan los nodos de un sistema. |
| **Movimiento** | Paquetes opcionales que recorren los conectores para mostrar cómo viaja una petición por el sistema. |

La referencia completa está en [euml.dev/specification](https://euml.dev/specification), y cada página tiene versión en Markdown listada en [euml.dev/llms.txt](https://euml.dev/llms.txt).

## Código abierto

Todo lo que está en `packages/` es MIT. El editor y el sitio usan los mismos paquetes que tú instalas.

| Paquete | Qué es |
|---|---|
| [**@euml/core**](../packages/core) | El catálogo del perfil, el esquema `.euml`, el lector y la notación textual. No depende del DOM. |
| [**@euml/svg**](../packages/svg) | El motor de dibujo: documento a escena a árbol SVG, como texto en el servidor o como DOM en el navegador. Sin framework. |
| [**@euml/react**](../packages/react) | Componentes de React sobre `@euml/svg`: `<Diagram>`, leyendas y movimiento. |
| [**@euml/icons**](../packages/icons) | Los íconos de interfaz del editor, redondeados en una retícula de 24, como SVG, texto o componentes de React. |
| [**@euml/tokens**](../packages/tokens) | Color, tipografía y espaciado como variables CSS. Monocromo, claro y oscuro. |
| [**@euml/patterns**](../packages/patterns) | Los diagramas del catálogo de patrones, como documentos `.euml`. |

```bash
pnpm add @euml/react
```

```tsx
import { Diagram } from '@euml/react';
import doc from './sistema.euml.json';

<Diagram doc={doc} />
```

## Aplicaciones

| App | Dónde | Hecha con |
|---|---|---|
| [**web**](../apps/web) | [euml.dev](https://euml.dev) | Astro, estático, con cada página en el HTML para que buscadores y asistentes la lean. |
| [**editor**](../apps/editor) | [app.euml.dev](https://app.euml.dev) | Vite y React. Abre con el lienzo en blanco y guarda en el navegador hasta que inicias sesión. |

Se despliegan por separado, desde el mismo repositorio, como dos proyectos de Vercel.

## Correrlo en local

Node 22.22 o posterior y pnpm 10.

```bash
pnpm install
pnpm dev          # sitio en :4321, editor en :5173
pnpm build
pnpm test
```

`pnpm dev:web` y `pnpm dev:editor` levantan uno a la vez. Más en [MANTENIMIENTO.md](MANTENIMIENTO.md).

## Contribuir

Issues y pull requests son bienvenidos, tanto en la notación como en el código. Si propones un símbolo o conector nuevo, abre primero un issue con el sistema que intentas dibujar: el perfil crece desde diagramas reales.

- Sitio: [euml.dev](https://euml.dev)
- Editor: [app.euml.dev](https://app.euml.dev)
- Seguridad: abre un aviso de seguridad privado en este repositorio

## Licencia

MIT, ver [LICENSE](../LICENSE). El nombre y el logo de eUML no están cubiertos por la licencia.
