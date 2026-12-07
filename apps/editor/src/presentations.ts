// Qué presentaciones tienen sentido para cada elemento: las que se dibujan distinto. Una clase, por ejemplo, ya es
// una caja UML; Etiqueta y Sin marca se ven igual que Decoración y no se ofrecen. Se calcula dibujando el elemento
// en cada presentación con el mismo motor del lienzo y quitando las que repiten un dibujo anterior.
import { PRESENTATIONS, emptyDocument, type Presentation } from '@euml/core';
import { paint, stringify } from '@euml/svg';
import { t } from './i18n';

interface Options { list: Presentation[]; canon: Record<Presentation, Presentation> }
const cache = new Map<string, Options>();

function options(stereotype: string): Options {
  const hit = cache.get(stereotype);
  if (hit) return hit;
  const seen = new Map<string, Presentation>();
  const canon = {} as Record<Presentation, Presentation>;
  for (const p of PRESENTATIONS) {
    const doc = emptyDocument();
    doc.model.elements.x = { stereotype, name: t('Pedido') };
    doc.views.main!.nodes.x = { x: 0, y: 0, ...(p === 'icon' ? {} : { presentation: p }) };
    const svg = stringify(paint(doc, { legend: false, embedStyles: false }));
    const first = seen.get(svg);
    if (first) canon[p] = first;
    else { seen.set(svg, p); canon[p] = p; }
  }
  const out = { list: [...seen.values()], canon };
  cache.set(stereotype, out);
  return out;
}

/** Presentaciones distintas de un elemento, en el orden de siempre. */
export const presentationsFor = (stereotype: string) => options(stereotype).list;

/** La presentación que se ve igual y sí se ofrece (Etiqueta en una clase se marca como Decoración). */
export const canonicalPresentation = (stereotype: string, p: Presentation) => options(stereotype).canon[p];

/** Para varios elementos: las que tiene al menos uno, en el orden de siempre. */
export const presentationsForAll = (stereotypes: readonly string[]) => {
  const any = new Set(stereotypes.flatMap(presentationsFor));
  return PRESENTATIONS.filter((p) => any.has(p));
};
