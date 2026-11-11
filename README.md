<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/euml-logo-oscuro.png">
    <img src="brand/euml-logo.png" alt="eUML" width="400">
  </picture>
</p>

**eUML** (Extended Unified Modeling Language) is a UML 2.5 profile for drawing layered systems and AI architectures. Agents, models, tools, MCP and RAG sit next to the UML symbols you already know, and every symbol is a stereotype that extends a UML metaclass, so a diagram stays valid UML.

This repository holds everything that ships:

- **The site** at [euml.dev](https://euml.dev): the specification, the catalog of AI patterns and the docs.
- **The editor** at [app.euml.dev](https://app.euml.dev): open it and draw, no install and no account.
- **The libraries** both are built on, MIT-licensed and released on npm under the `@euml` scope.

*Leer en español: [README.es.md](docs/README.es.md)*

---

## The notation

A diagram is a `.euml` file: JSON with the model and its views kept apart, so the same elements can appear in more than one diagram. A textual notation reads and writes the same model, which is what you paste into an AI assistant or keep next to the code.

| Piece | What it covers |
|---|---|
| **Symbols** | AI agents, models, tools, MCP servers, vector stores and embeddings, plus the UML classifiers, components and nodes. |
| **Connectors** | Sync calls, webhooks, data access, async events, tool calls, retrieval, token streams and delegation, plus the UML relationships. Each one has its own line and its own text operator (`->`, `-tool->`, `=>`, `->>`). |
| **Zones** | Layers, boundaries and deployment targets that group the nodes of a system. |
| **Motion** | Optional packets that travel along connectors to show how a request moves through the system. |

The full reference lives at [euml.dev/specification](https://euml.dev/specification), and every page has a Markdown version listed in [euml.dev/llms.txt](https://euml.dev/llms.txt).

## Open source

Everything under `packages/` is MIT. The editor and the site use the same packages you install.

| Package | What it is |
|---|---|
| [**@euml/core**](packages/core) | The profile catalog, the `.euml` schema, the parser and the textual notation. No dependencies on the DOM. |
| [**@euml/svg**](packages/svg) | The renderer: document to scene to SVG tree, as a string on the server or as DOM in the browser. No framework. |
| [**@euml/react**](packages/react) | React components on top of `@euml/svg`: `<Diagram>`, legends and motion. |
| [**@euml/icons**](packages/icons) | The interface icons of the editor, rounded on a 24 grid, as SVG files, strings or React components. |
| [**@euml/tokens**](packages/tokens) | Color, type and spacing as CSS variables. Monochrome, light and dark. |
| [**@euml/patterns**](packages/patterns) | The diagrams of the pattern catalog, as `.euml` documents. |

```bash
pnpm add @euml/react
```

```tsx
import { Diagram } from '@euml/react';
import doc from './system.euml.json';

<Diagram doc={doc} />
```

## Apps

| App | Where | Built with |
|---|---|---|
| [**web**](apps/web) | [euml.dev](https://euml.dev) | Astro, static, every page in the HTML so search engines and assistants can read it. |
| [**editor**](apps/editor) | [app.euml.dev](https://app.euml.dev) | Vite and React. A blank canvas on load, saved in the browser until you sign in. |

They deploy separately, from the same repository, as two Vercel projects.

## Run it locally

Node 22.22 or later and pnpm 10.

```bash
pnpm install
pnpm dev          # site on :4321, editor on :5173
pnpm build
pnpm test
```

`pnpm dev:web` and `pnpm dev:editor` start one at a time. More in [docs/MANTENIMIENTO.md](docs/MANTENIMIENTO.md).

## Contributing

Issues and pull requests are welcome, on the notation as much as on the code. If you are proposing a new symbol or connector, open an issue first with the system you are trying to draw: the profile grows from real diagrams.

- Site: [euml.dev](https://euml.dev)
- Editor: [app.euml.dev](https://app.euml.dev)
- Security: open a private security advisory on this repository

## License

MIT, see [LICENSE](LICENSE). The eUML name and logo are not covered by the license.
