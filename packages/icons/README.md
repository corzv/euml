# @euml/icons

The eUML interface icons: rounded, on a 24 grid, with a solid version for the active state.

```tsx
import { Connect, Icon } from '@euml/icons/react';

<Connect size={18} />
<Icon name="select" size={18} filled />
```

Without React:

```ts
import { iconSvg } from '@euml/icons';

iconSvg('connect', { size: 18, class: 'ui' });
```

Options: `size` (24), `strokeWidth` (1.75), `color` (`currentColor`) and `filled`. The standalone SVGs are at `@euml/icons/svg/<name>.svg`.

## Editing or adding an icon

Edit or create `svg/<name>.svg` and run `pnpm icons`. Inside the SVG, the `solid` class marks what gets filled with `filled`, `cut` what is cut out of the fill, and `dot` what is always filled.

## License

The icons are MIT. The eUML name and logo are not covered by this license.
