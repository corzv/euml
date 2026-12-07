# @euml/react

React components for eUML, built on `@euml/svg`: `<Diagram>`, legends and motion.

```bash
pnpm add @euml/react
```

```tsx
import { parseDocument } from '@euml/core';
import { Diagram } from '@euml/react';
import json from './system.euml.json';

<Diagram doc={parseDocument(json)} />
```

Add `@euml/tokens` for the typography and the light and dark themes.

## License

MIT. The eUML name and logo are not covered by this license.
