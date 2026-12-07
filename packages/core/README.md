# @euml/core

The eUML profile catalog, the `.euml` document schema, the reader and the text notation. No DOM required.

```ts
import { parseDocument, toNotation } from '@euml/core';

const doc = parseDocument(json); // validates with Zod and throws if it is not a valid .euml document
toNotation(doc);                 // the same model as text
```

The full specification is at [euml.dev/specification](https://euml.dev/specification).

## License

MIT. The eUML name and logo are not covered by this license.
