/** Un elemento del ícono tal como sale del SVG fuente: etiqueta, atributos e hijos. */
export type IconNode = readonly [tag: string, attrs: Readonly<Record<string, string>>, children?: readonly IconNode[]];

/** Un elemento listo para pintar, ya con el estado (relleno, recortes) resuelto. */
export interface IconElement {
  tag: string;
  attrs: Record<string, string>;
  children: IconElement[];
}

export interface IconOptions {
  /** Ancho y alto; por defecto 24. */
  size?: number | string;
  /** Grosor del trazo en unidades de la retícula de 24; por defecto 1.75. */
  strokeWidth?: number | string;
  /** Color del trazo y los rellenos; por defecto currentColor. */
  color?: string;
  /** Versión sólida, para el estado activo. */
  filled?: boolean;
}
