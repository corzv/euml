// Diagrama con movimiento opcional (gestos y paquetes), para la portada y la especificación.
// Arranca en movimiento solo si la persona no pidió reducirlo; siempre se puede apagar.
import { useEffect, useState } from 'react';
import type { EumlDocument } from '@euml/core';
import { AmbientPackets, Diagram, useClock } from '@euml/react';
import type { Lang } from '../i18n';
import { useLang } from './tr';

interface Props {
  doc: EumlDocument;
  legend?: boolean;
  caption?: string;
  lang?: Lang;
}

export default function LiveDiagram({ doc, legend = false, caption, lang }: Props) {
  const t = useLang(lang);
  const [on, setOn] = useState(false);
  useEffect(() => setOn(!matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  const now = useClock(on);

  return (
    <figure className="live">
      <Diagram doc={doc} legend={legend} gestures={on} embedStyles={false}>
        {on && <AmbientPackets doc={doc} now={now} />}
      </Diagram>
      <figcaption>
        {caption && <span>{caption}</span>}
        <button type="button" className="tbtn" aria-pressed={on} onClick={() => setOn(!on)}>
          {on ? t('Pausar movimiento') : t('Ver en movimiento')}
        </button>
      </figcaption>
    </figure>
  );
}
