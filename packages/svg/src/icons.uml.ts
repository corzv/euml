// Íconos eUML de los elementos del estándar UML, en la retícula de 64 de los demás símbolos.
// Se usan en la presentación de ícono; en las demás, cada elemento toma su forma UML.
// Mismas clases que el kit: a, b y w rellenan con f1, f2 y la hoja; i n es tinta sin trazo.
import { h, type SvgNode } from './tree';

export const UML_ICONS: Record<string, readonly SvgNode[]> = {
  'uml-class': [
    h('rect', { class: 'a', x: 10, y: 11, width: 44, height: 42, rx: 3 }),
    h('path', { d: 'M10 23H54M10 38H54' }),
    h('path', { d: 'M23 17H41M17 30.5H37M17 45.5H33' }),
  ],
  'uml-interface': [
    h('path', { d: 'M32 22V31' }),
    h('circle', { class: 'a', cx: 32, cy: 15, r: 7 }),
    h('rect', { class: 'w', x: 11, y: 31, width: 42, height: 22, rx: 3 }),
    h('path', { d: 'M11 40H53M18 46.5H38' }),
  ],
  'uml-enumeration': [
    h('rect', { class: 'a', x: 12, y: 9, width: 40, height: 46, rx: 3 }),
    h('path', { d: 'M12 21H52M22 15H42M25 30.5H43M25 38.5H39M25 46.5H41' }),
    h('circle', { class: 'i n', cx: 19, cy: 30.5, r: 2 }),
    h('circle', { class: 'i n', cx: 19, cy: 38.5, r: 2 }),
    h('circle', { class: 'i n', cx: 19, cy: 46.5, r: 2 }),
  ],
  'uml-datatype': [
    h('rect', { class: 'a', x: 11, y: 14, width: 42, height: 36, rx: 3 }),
    h('path', { d: 'M11 26H53M23 20H41' }),
    h('text', { class: 'tx', x: 32, y: 42 }, '0.00'),
  ],
  'uml-object': [
    h('rect', { class: 'w', x: 10, y: 15, width: 44, height: 34, rx: 3 }),
    h('path', { d: 'M10 30H54M21 20.5H43M17 40.5H39' }),
    h('path', { d: 'M21 24.5H43', style: 'stroke-width:1.6' }),
  ],
  'uml-boundary': [
    h('path', { d: 'M9 18V46M9 32H20' }),
    h('circle', { class: 'a', cx: 37, cy: 32, r: 17 }),
  ],
  'uml-control': [
    h('circle', { class: 'a', cx: 32, cy: 34, r: 18 }),
    h('path', { d: 'M38 11L31 16L38 21' }),
  ],
  'uml-entity': [
    h('circle', { class: 'a', cx: 32, cy: 27, r: 17 }),
    h('path', { d: 'M13 51H51' }),
  ],
  'uml-usecase': [
    h('ellipse', { class: 'a', cx: 32, cy: 32, rx: 26, ry: 16 }),
  ],
  'uml-action': [
    h('rect', { class: 'a', x: 8, y: 18, width: 48, height: 28, rx: 12 }),
    h('path', { d: 'M20 32H40M35 27l5 5-5 5' }),
  ],
  'uml-objectnode': [
    h('rect', { class: 'w', x: 10, y: 18, width: 44, height: 28, rx: 2 }),
    h('path', { d: 'M19 29H45M23 37H41' }),
  ],
  'uml-state': [
    h('rect', { class: 'a', x: 9, y: 13, width: 46, height: 38, rx: 10 }),
    h('path', { d: 'M9 26H55M22 19.5H42M17 34.5H38M17 42.5H33' }),
  ],
  'uml-initial': [
    h('circle', { class: 'c', cx: 32, cy: 32, r: 13 }),
  ],
  'uml-final': [
    h('circle', { class: 'w', cx: 32, cy: 32, r: 17 }),
    h('circle', { class: 'c', cx: 32, cy: 32, r: 10 }),
  ],
  'uml-flowfinal': [
    h('circle', { class: 'w', cx: 32, cy: 32, r: 17 }),
    h('path', { d: 'M20 20L44 44M44 20L20 44' }),
  ],
  'uml-decision': [
    h('path', { class: 'a', d: 'M32 12L52 32L32 52L12 32Z' }),
  ],
  'uml-fork': [
    h('path', { d: 'M32 8V26M18 34V56M32 34V56M46 34V56' }),
    h('rect', { class: 'c', x: 9, y: 26, width: 46, height: 8, rx: 2 }),
  ],
  'uml-history': [
    h('circle', { class: 'a', cx: 32, cy: 32, r: 18 }),
    h('path', { d: 'M25 23V41M39 23V41M25 32H39' }),
  ],
  'uml-note': [
    h('path', { class: 'a', d: 'M16 9H42L52 19V53a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z' }),
    h('path', { class: 'w', d: 'M42 9V17a2 2 0 0 0 2 2H52' }),
    h('path', { d: 'M21 30H45M21 38H45M21 46H36' }),
  ],
};
