// Pantallas chicas (teléfonos en cualquier posición y tabletas en vertical): el editor cambia de distribución.
// Las herramientas van abajo, al alcance del pulgar, y la biblioteca y las propiedades se abren como hojas.
// El mismo ancho está en editor.css (@media (max-width: 1000px)).
import { useSyncExternalStore } from 'react';

const QUERY = matchMedia('(max-width: 1000px)');
const subscribe = (f: () => void) => { QUERY.addEventListener('change', f); return () => QUERY.removeEventListener('change', f); };

export const isCompact = () => QUERY.matches;
export const useCompact = () => useSyncExternalStore(subscribe, isCompact);
/** El puntero principal es un dedo: asas más grandes y campos de 16 px (con menos, iOS acerca la página al escribir). */
export const isTouch = () => matchMedia('(pointer: coarse)').matches;
