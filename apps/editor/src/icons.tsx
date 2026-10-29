// Íconos de la interfaz del editor: vienen de @euml/icons; aquí solo se fija la clase de tamaño.
import { Icon, type IconName } from '@euml/icons/react';

export type { IconName };

export const Ic = ({ k, filled, className }: { k: IconName; filled?: boolean; className?: string }) => (
  <Icon name={k} filled={filled} className={className ?? 'uic'} />
);
