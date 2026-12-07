// Gramática de movimiento: el gesto de cada símbolo y el paquete de cada conector.
import { useEffect, useState } from 'react';
import { CONNECTORS, SYMBOLS } from '@euml/core';
import { EdgePath, Icon, Packets, useClock } from '@euml/react';
import type { Lang } from '../i18n';
import { useLang } from './tr';

const GESTURE: Record<string, string> = {
  actor: 'Se balancea: alguien inicia la acción.', user: 'Las líneas aparecen: está escribiendo.', terminal: 'El cursor parpadea.',
  web: 'Los indicadores de carga se encienden en secuencia.', mobile: 'Vibra al recibir algo.', store: 'El toldo se mece.',
  component: 'Las pestañas se acoplan: está procesando.', db: 'Los datos corren por los anillos.', queue: 'Los mensajes avanzan en la cola.',
  storage: 'La carpeta se entreabre.', package: 'La tapa se levanta: se publica o se importa.', auth: 'La cerradura late mientras verifica.',
  cdn: 'El globo gira.', cloud: 'Flota a la deriva: está fuera de tu control.', chat: 'Llega una respuesta.', clock: 'La manecilla da la vuelta.',
  agent: 'Parpadea y la antena late: está pensando.', llm: 'Los pines transmiten: el modelo genera.', tool: 'La llave gira: se ejecuta una acción.',
  mcp: 'El conector entra y sale: se enchufa.', router: 'Las ramas se encienden una a una: elige un destino.', prompt: 'Se escribe la instrucción.',
  memory: 'Las capas se apilan: guarda un recuerdo.', rag: 'La lupa recorre los documentos.', vector: 'Los puntos se reordenan: busca por similitud.',
  embed: 'Las celdas cambian de valor: calcula el vector.', knowledge: 'Se pasa la página.', guard: 'La pluma se levanta y baja: deja pasar o bloquea.',
  judge: 'Se marcan las casillas: califica.', human: 'Aparece la aprobación.',
};

const PACKET: Record<string, string> = {
  sync: 'Un paquete sólido viaja hacia quien recibe.', webhook: 'Un paquete hueco entra desde afuera.', data: 'Un pulso va y viene: lee y escribe.',
  event: 'Tres puntos huecos en ráfaga, sin esperar respuesta.', external: 'Un rombo sale hacia el tercero.', publish: 'Una caja: algo se empaqueta y se publica.',
  tool: 'Un chevrón parte del punto de quien decide.', retrieve: 'Un documento sube con el contexto.', stream: 'Una fila de tokens fluye sin pausa.',
  delegate: 'Un doble chevrón: la tarea cambia de manos.',
};

const LINE: [number, number][] = [[8, 20], [172, 20]];

export default function MotionGrammar({ lang }: { lang?: Lang }) {
  const t = useLang(lang);
  const [on, setOn] = useState(false);
  useEffect(() => setOn(!matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  const now = useClock(on);

  return (
    <div className="grammar">
      <div className="mv-sub">
        <div>
          <h3>{t('Símbolos')}</h3>
          <p>{t('Cada símbolo tiene un gesto propio que comunica lo que hace. En un flujo, solo se anima el que está activo.')}</p>
        </div>
        <button type="button" className="tbtn" aria-pressed={on} onClick={() => setOn(!on)}>{on ? t('Pausar') : t('Animar')}</button>
      </div>
      <div className="mgrid">
        {SYMBOLS.map((s) => (
          <div className="mvc" key={s.stereotype}>
            <Icon id={s.icon} className={on ? 'gestures' : undefined} />
            <div><b>{s.name}</b><span>{t(GESTURE[s.icon] ?? '')}</span><code>«{s.stereotype}»</code></div>
          </div>
        ))}
      </div>

      <div className="mv-sub">
        <div>
          <h3>{t('Conectores')}</h3>
          <p>{t('Lo que viaja por cada conector. La forma del paquete basta para saber el tipo de comunicación sin leer la leyenda.')}</p>
        </div>
      </div>
      <div className="pgrid2">
        {CONNECTORS.map((c, k) => {
          const per = c.type === 'stream' ? 2200 : 1800;
          const u = on ? (now / per + k * 0.11) % 1 : 0.5;
          return (
            <div className="prow3" key={c.type}>
              <svg className="euml" viewBox="0 0 180 40" aria-hidden="true">
                <EdgePath type={c.type} points={LINE} />
                <Packets type={c.type} points={LINE} u={c.type === 'data' ? u : Math.min(1, u * 1.15)} />
              </svg>
              <div><b>{c.name}</b><span>{t(PACKET[c.type] ?? '')}</span></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
