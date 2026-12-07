# @euml/svg

The eUML rendering engine: document to SVG tree, as a string on the server or as DOM in the browser. Framework-free.

```ts
import { parseDocument } from '@euml/core';
import { exportSvg, paint, toDom } from '@euml/svg';

const doc = parseDocument(json);
const svg = exportSvg(doc, { legend: true }); // self-contained SVG string
document.body.append(toDom(paint(doc)));       // or the tree as DOM
```

## License

MIT. The eUML name and logo are not covered by this license.
