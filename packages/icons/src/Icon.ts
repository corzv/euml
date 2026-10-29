import { createElement, useId, type ReactElement, type SVGProps } from 'react';
import { iconTree, type IconElement, type IconName, type IconOptions } from './index';

export type IconProps = IconOptions & Omit<SVGProps<SVGSVGElement>, 'color' | 'strokeWidth' | 'fill'> & { name: IconName };

// Atributos con guion que React espera en camelCase.
const camel = (k: string) => (k === 'class' ? 'className' : k.includes('-') ? k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()) : k);

const toReact = (e: IconElement, key?: number): ReactElement =>
  createElement(e.tag, { key, ...Object.fromEntries(Object.entries(e.attrs).map(([k, v]) => [camel(k), v])) }, ...e.children.map(toReact));

export function Icon({ name, size, strokeWidth, color, filled, ...rest }: IconProps) {
  const id = `euml-cut-${useId().replace(/[^\w-]/g, '')}`;
  const tree = iconTree(name, { size, strokeWidth, color, filled }, id);
  const { xmlns: _, ...attrs } = tree.attrs;
  const label = rest['aria-label'];
  return createElement('svg', { ...Object.fromEntries(Object.entries(attrs).map(([k, v]) => [camel(k), v])), 'aria-hidden': label ? undefined : true, ...rest },
    ...tree.children.map(toReact));
}

/** Componente con nombre propio, al estilo de Lucide: <Connect size={18} />. */
export const named = (name: IconName) => {
  const C = (props: Omit<IconProps, 'name'>) => createElement(Icon, { name, ...props });
  C.displayName = name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());
  return C;
};
