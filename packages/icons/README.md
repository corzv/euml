# @euml/icons

Íconos de interfaz de eUML: redondeados, en una retícula de 24, con versión sólida para el estado activo.

```tsx
import { Connect, Icon } from '@euml/icons/react';

<Connect size={18} />
<Icon name="select" size={18} filled />
```

Sin React:

```ts
import { iconSvg } from '@euml/icons';

iconSvg('connect', { size: 18, class: 'ui' });
```

Opciones: `size` (24), `strokeWidth` (1.75), `color` (`currentColor`) y `filled`. Los SVG sueltos están en `@euml/icons/svg/<nombre>.svg`.

## Ajustar o agregar un ícono

Edita o crea `svg/<nombre>.svg` y corre `pnpm icons`. Dentro del SVG, la clase `solid` marca lo que se rellena con `filled`, `cut` lo que se recorta del relleno y `dot` lo que siempre va lleno.

## Licencia

Los íconos son MIT. El nombre eUML y su logo no están incluidos en esa licencia.
