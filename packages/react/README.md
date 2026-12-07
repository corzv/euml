# @euml/react

Componentes de React para eUML sobre `@euml/svg`: `<Diagram>`, leyendas y movimiento.

```bash
pnpm add @euml/react
```

```tsx
import { parseDocument } from '@euml/core';
import { Diagram } from '@euml/react';
import json from './sistema.euml.json';

<Diagram doc={parseDocument(json)} />
```

Para la tipografía y el tema claro u oscuro, agrega `@euml/tokens`.

## Licencia

MIT. El nombre eUML y su logo no están incluidos en esa licencia.
