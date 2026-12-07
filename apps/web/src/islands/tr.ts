// Textos de las islas de React. Se dibujan en el servidor y se vuelven a dibujar en el navegador, así que no pasan por el
// middleware: reciben el idioma como prop y traducen aquí, con el catálogo de @euml/core en el mismo idioma (si no, la
// hidratación no coincide con el HTML del servidor).
import { setCatalogLang } from '@euml/core';
import type { Lang } from '../i18n';

const EN: Record<string, string> = {
  'Notación eUML copiada.': 'eUML notation copied.',
  'No se pudo copiar. Selecciona el texto y cópialo.': "Couldn't copy. Select the text and copy it.",
  'Diagrama': 'Diagram',
  'Notación eUML': 'eUML notation',
  'Etiquetas de conectores': 'Connector labels',
  'Estereotipos': 'Stereotypes',
  'Alejar': 'Zoom out',
  'Restablecer vista': 'Reset view',
  'Acercar': 'Zoom in',
  'Copiar': 'Copy',
  'Arrastra para mover. Ctrl y rueda para zoom.': 'Drag to pan. Ctrl and scroll to zoom.',
  'Detener': 'Stop',
  'Reproducir flujo': 'Play flow',
  'Abrir en el editor': 'Open in the editor',
  'Movimiento': 'Motion',
  'Movimiento opcional: gestos y paquetes': 'Optional motion: gestures and packets',
  'Vista del diagrama': 'Diagram view',
  'Pantalla completa': 'Full screen',
  'Salir de pantalla completa': 'Exit full screen',
  'Pausar movimiento': 'Pause motion',
  'Ver en movimiento': 'See it move',
  'Símbolos': 'Symbols',
  'Conectores': 'Connectors',
  'Pausar': 'Pause',
  'Animar': 'Animate',
  'Cada símbolo tiene un gesto propio que comunica lo que hace. En un flujo, solo se anima el que está activo.':
    'Each symbol has its own gesture that tells what it does. In a flow, only the active one moves.',
  'Lo que viaja por cada conector. La forma del paquete basta para saber el tipo de comunicación sin leer la leyenda.':
    "What travels along each connector. The packet's shape is enough to tell the kind of communication without reading the legend.",
  // Gestos de cada símbolo.
  'Se balancea: alguien inicia la acción.': 'It sways: someone starts the action.',
  'Las líneas aparecen: está escribiendo.': "Lines appear: it's typing.",
  'El cursor parpadea.': 'The cursor blinks.',
  'Los indicadores de carga se encienden en secuencia.': 'The loading dots light up in sequence.',
  'Vibra al recibir algo.': 'It buzzes when something arrives.',
  'El toldo se mece.': 'The awning sways.',
  'Las pestañas se acoplan: está procesando.': "The tabs plug in: it's processing.",
  'Los datos corren por los anillos.': 'Data runs through the rings.',
  'Los mensajes avanzan en la cola.': 'Messages move along the queue.',
  'La carpeta se entreabre.': 'The folder opens a little.',
  'La tapa se levanta: se publica o se importa.': "The lid lifts: it's published or imported.",
  'La cerradura late mientras verifica.': 'The lock pulses while it verifies.',
  'El globo gira.': 'The globe spins.',
  'Flota a la deriva: está fuera de tu control.': "It drifts: it's out of your control.",
  'Llega una respuesta.': 'A reply arrives.',
  'La manecilla da la vuelta.': 'The hand goes around.',
  'Parpadea y la antena late: está pensando.': "It blinks and the antenna pulses: it's thinking.",
  'Los pines transmiten: el modelo genera.': 'The pins transmit: the model generates.',
  'La llave gira: se ejecuta una acción.': 'The wrench turns: an action runs.',
  'El conector entra y sale: se enchufa.': 'The plug goes in and out: it connects.',
  'Las ramas se encienden una a una: elige un destino.': 'The branches light up one by one: it picks a destination.',
  'Se escribe la instrucción.': 'The instruction gets written.',
  'Las capas se apilan: guarda un recuerdo.': 'The layers stack up: it stores a memory.',
  'La lupa recorre los documentos.': 'The magnifier scans the documents.',
  'Los puntos se reordenan: busca por similitud.': 'The dots rearrange: it searches by similarity.',
  'Las celdas cambian de valor: calcula el vector.': 'The cells change value: it computes the vector.',
  'Se pasa la página.': 'The page turns.',
  'La pluma se levanta y baja: deja pasar o bloquea.': 'The barrier lifts and lowers: it lets through or blocks.',
  'Se marcan las casillas: califica.': 'Boxes get checked: it grades.',
  'Aparece la aprobación.': 'The approval appears.',
  // Paquetes de cada conector.
  'Un paquete sólido viaja hacia quien recibe.': 'A solid packet travels toward the receiver.',
  'Un paquete hueco entra desde afuera.': 'A hollow packet comes in from outside.',
  'Un pulso va y viene: lee y escribe.': 'A pulse goes back and forth: it reads and writes.',
  'Tres puntos huecos en ráfaga, sin esperar respuesta.': 'Three hollow dots in a burst, without waiting for a reply.',
  'Un rombo sale hacia el tercero.': 'A diamond heads out to the third party.',
  'Una caja: algo se empaqueta y se publica.': 'A box: something is packaged and published.',
  'Un chevrón parte del punto de quien decide.': "A chevron leaves from the decider's dot.",
  'Un documento sube con el contexto.': 'A document rises with the context.',
  'Una fila de tokens fluye sin pausa.': 'A row of tokens flows without pause.',
  'Un doble chevrón: la tarea cambia de manos.': 'A double chevron: the task changes hands.',
};

/** Traductor de una isla: pone el catálogo en su idioma y devuelve t(). */
export function useLang(lang: Lang = 'en') {
  setCatalogLang(lang);
  return (es: string) => (lang === 'en' ? EN[es] ?? es : es);
}
