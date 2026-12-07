# @euml/core

El catálogo del perfil eUML, el esquema del documento `.euml`, el lector y la notación textual. No depende del DOM.

```ts
import { parseDocument, toNotation } from '@euml/core';

const doc = parseDocument(json); // valida con Zod y lanza si no es un .euml válido
toNotation(doc);                 // el mismo modelo como texto
```

La especificación completa está en [euml.dev/specification](https://euml.dev/specification).

## Licencia

MIT. El nombre eUML y su logo no están incluidos en esa licencia.
