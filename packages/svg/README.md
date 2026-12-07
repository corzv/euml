# @euml/svg

El motor de dibujo de eUML: documento a árbol SVG, como texto en el servidor o como DOM en el navegador. Sin framework.

```ts
import { parseDocument } from '@euml/core';
import { exportSvg, paint, toDom } from '@euml/svg';

const doc = parseDocument(json);
const svg = exportSvg(doc, { legend: true }); // texto SVG autocontenido
document.body.append(toDom(paint(doc)));       // o el árbol como DOM
```

## Licencia

MIT. El nombre eUML y su logo no están incluidos en esa licencia.
