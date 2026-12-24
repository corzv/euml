// Recorridos de IA. Mismas piezas que recorrido-codigo.mjs
export default ({ code, dg, tabla, n, F: { turnos, formula, fr, tira, fino } }) => ({
atencion: [
["Cada palabra mira a las demás", "mas ana sc t1 t2 t3 t4 t5"],
["Quién mira a quién", "ej pasos dg"],
["La cuenta, con números", "f1* cod f2"],
["Generar es mirar hacia atrás", "f3* tip"],
["Muchas cabezas y un orden", "f4*", n("Compartir claves para ahorrar memoria", `<p>Cada cabeza guarda sus propias claves y valores. Los modelos actuales dejan que varias cabezas de consulta compartan las mismas, y pierden muy poca calidad. Ejemplo con 32 capas, 128 números por cabeza y 2 bytes por número:</p>${tabla(["Reparto", "Cabezas de clave y valor", "Memoria por token"], [["Cada quien la suya (MHA)", "32", "512 KB"], ["En grupos (GQA)", "8", "128 KB"], ["Una para todas (MQA)", "1", "16 KB"]])}<p>Esa columna decide cuántas conversaciones caben a la vez en una GPU.</p>`)],
["Por qué el primer token tarda", "f5* M1 M2 M3 P2 P4"],
["El precio de un contexto largo", n("Lo que crece al cuadrado", `<p>Al leer el prompt, cada token se compara con todos los anteriores. El doble de texto son cuatro veces más comparaciones.</p>${formula("pesos por cabeza = n²", [["8,192 tokens", "67 millones"], ["131,072 tokens", "17,000 millones: 256 veces más por 16 veces más texto"]])}<p>FlashAttention no reduce esa cuenta. Evita guardar la matriz completa: la calcula por bloques que caben en la memoria rápida de la GPU, y con eso la memoria crece en línea recta. Otra salida es que cada token mire solo una ventana de vecinos y unos pocos puntos globales.</p>`), "P1 P3 E2"],
["Lo que un peso no te dice", "E1 si"]],

coseno: [
["Comparar por dirección", "mas ana sc t1 t2 t3 t4"],
["Gira la flecha", "ej pasos dg cod f1"],
["Por qué todo se parece un poco", "f2* E1"],
["Elegir el límite", "f5* E2 M2 M3"],
["Buscar entre millones", "f3* P4 M1 f4", n("Vectores que se pueden recortar", `<p>Algunos modelos se entrenan para que los primeros números carguen lo más importante. Con ellos puedes cortar el vector y conservar casi toda la calidad. Con los demás, cortar lo arruina.</p>${code("n-cos", `const normaliza = (v) => {
  const largo = Math.hypot(...v);
  return v.map((x) => x / largo);
};
const corto = normaliza(completo.slice(0, 256));

const primeros = indiceCorto.buscar(normaliza(pregunta.slice(0, 256)), 200);
const finales = ordena(primeros, (f) => punto(pregunta, f.completo)).slice(0, 20);`, "recortar.js", { notas: [[1, 5, "Corta y vuelve a normalizar", "El pedazo ya no mide 1. Si lo olvidas, el producto punto deja de ser coseno."], [7, 8, "Dos pasadas", "La corta encuentra 200 rápido. La completa los ordena bien."]] })}`)],
["Cambiar de modelo sin romper la búsqueda", "E3 P2 P1 P3", n("Una mudanza sin apagar nada", `<p>Los vectores de dos modelos no se pueden comparar, así que no hay cambio gradual fila por fila. Se construye un índice nuevo al lado.</p><ol class="serie"><li><b>Agrega otra columna u otro índice</b>, con el nombre del modelo.</li><li><b>Escribe en los dos.</b> Todo lo nuevo se calcula con ambos modelos.</li><li><b>Llena lo viejo por lotes</b>, de noche y con un tope de gasto.</li><li><b>Compara con las mismas preguntas.</b> El límite también cambia: vuelve a elegirlo.</li><li><b>Mueve las lecturas</b> y conserva el índice anterior unos días para poder volver.</li></ol>`)],
["¿Coseno, producto punto o distancia?", "tip P5 si"]],

reordenamiento: [
["Leer dos veces", "mas ana comic sc t1 t2 t3 t4"],
["De veinte candidatos a cinco", "ej pasos dg cod P1 P2"],
["Por qué el segundo acierta más", "tip f2"],
["Traer mejores candidatos", "E1 f1", n("Qué premia BM25", `<p>Es la mitad de la búsqueda que no usa IA, y tiene tres ideas: una palabra rara vale más, repetirla ayuda cada vez menos y un texto largo no gana solo por ser largo.</p>${formula(`puntaje = Σ idf(t) × ${fr("f (k₁ + 1)", "f + k₁ (1 − b + b × L / Lprom)")}`, [["idf(t)", "Qué tan rara es la palabra en todo el índice."], ["f", "Cuántas veces sale en esta ficha."], ["k₁ = 1.2", "Qué tan pronto deja de contar repetirla."], ["b = 0.75", "Cuánto se castiga lo largo, contra el promedio."]])}<p>Por eso encuentra <code>A-4471</code> a la primera: es una palabra rarísima.</p>`), "f5"],
["Quitar lo que dice lo mismo", "f4* E3 P5"],
["Medir si de verdad mejoró", "f3* M1 M2 P4"],
["Que no tarde de más", "E2", n("Repartir el tiempo antes de construir", `<p>Decide cuánto puede esperar la persona y dale un tope a cada etapa. Este reparto de ejemplo deja la mayor parte al modelo que escribe.</p>${tira("Hasta el primer token, 700 ms", [["Vector", "30 ms", 45], ["Buscar", "40 ms", 50], ["Reordenar", "150 ms", 150, "k"], ["Primer token", "480 ms", 480]], "Las dos búsquedas corren en paralelo. Reordenar en un solo lote tarda mucho menos que de una en una.")}`), "P3 M3"],
["¿Hace falta un segundo lector?", "si"]],

harness: [
["El modelo escribe, el programa hace", "mas ana comic sc t1 t2 t3 t4"],
["Una vuelta completa", "pasos dg cod f1"],
["La ventana se llena", "ej f2 P3 P4 E3", n("Qué debe sobrevivir a un resumen", `<p>Resumir es decidir qué olvidar. Si lo haces sin una lista, se pierde justo lo que evitaba repetir errores.</p>${tabla(["Se conserva tal cual", "Se resume", "Se tira"], [["El encargo original y sus límites", "Qué se intentó y por qué no sirvió", "Resultados largos que se pueden volver a pedir"], ["Decisiones que tomó la persona", "Cómo está hecho lo que se leyó", "Búsquedas sin hallazgos"], ["Archivos cambiados y pendientes", "Errores ya resueltos", "Charla y confirmaciones"]])}<p>Lo más seguro es que las decisiones no vivan solo en la conversación: un archivo de notas que el agente lee al empezar sobrevive a cualquier resumen.</p>`)],
["Herramientas que usa bien", "f4* P2 P5"],
["Frenos y permisos", "E2 f3", n("Decidir antes de ejecutar", `<p>El permiso se revisa en el programa, nunca en las instrucciones. Una instrucción es una sugerencia; esta función es una puerta.</p>${code("n-har", `function permiso(llamada, sesion) {
  if (PROHIBIDAS.has(llamada.name)) return "negar";
  if (sesion.leyoContenidoAjeno && SALE_A_LA_RED.has(llamada.name)) return "preguntar";
  if (SOLO_LEE.has(llamada.name)) return "permitir";
  return sesion.aprobadas.has(huella(llamada)) ? "permitir" : "preguntar";
}`, "permiso.js", { notas: [[2, 2, "Lo que nunca", "Va primero y ninguna otra regla lo puede levantar."], [3, 3, "Depende de lo leído", "Después de abrir un correo ajeno, mandar algo afuera necesita a una persona. También una búsqueda web puede sacar datos."], [4, 5, "Lo demás", "Leer pasa. Escribir pregunta una vez, y la aprobación vale para esa llamada con esos datos."]] })}`), n("Cuando nadie contesta", `<p>La persona puede tardar un minuto o irse a dormir. Mientras tanto la acción queda <b>pendiente</b>: escrita en una tabla, sin ejecutar y con hora de vencimiento. El agente no se queda detenido esperando; se guarda dónde iba y se retoma cuando llega la respuesta.</p>${code("n-har2", `async function pedirPermiso(llamada, sesion) {
  const pendiente = await aprobaciones.crear({
    llamada, huella: huella(llamada), sesion: sesion.id,
    muestra: resumir(llamada), vence: dentroDe(plazo(llamada)),
  });
  await avisar(sesion.responsables, pendiente);
  return pausar(sesion, pendiente.id);
}

async function decidir(id, persona, respuesta) {
  const p = await aprobaciones.cerrar(id, { si: "pendiente", pasaA: respuesta, por: persona.id });
  if (!p) return "Ya se decidió o venció.";
  return continuar(p.sesion, respuesta === "aprobada" ? await ejecutar(p.llamada) : NO_AUTORIZADA);
}`, "aprobaciones.js", { notas: [[2, 5, "Los datos exactos", "Se aprueba esa llamada con esos argumentos. Si el agente cambia el monto, es otra solicitud."], [6, 7, "Avisa y suelta", "Un mensaje a quien puede decidir, y el proceso se libera."], [11, 12, "Una sola vez", "Solo se cierra si seguía pendiente. Dos clics, o uno después del plazo, no la ejecutan."], [13, 13, "El agente se entera", "También del no: así propone otra cosa en vez de repetir."]] })}${tabla(["Si vence", "Qué hace el agente", "Ejemplo"], [["Se puede hacer después", "Cancela, avisa y deja el botón para pedirlo otra vez", "Un reembolso"], ["Hay una versión sin riesgo", "Hace esa y lo dice", "Deja el correo en borradores"], ["Alguien más puede decidir", "Sube la solicitud una vez, con otro plazo", "Un pago con hora límite"], ["Nadie contestó", "Nunca lo toma como un sí", "Borrar datos"]])}<p>Un plazo de 15 minutos sirve en una charla y uno de un día hábil en un proceso interno. Si casi todo se aprueba sin leer, pides permiso de más: sube a automático lo que se puede deshacer.</p>`), "P1 E1 M4 M3"],
["Que salga bien siempre", "f5* M1 M2"],
["¿Una cadena, un agente o varios?", "tip si"]],

adaptador: [
["Una sola forma de pedir", "mas ana comic sc t1 t2 t3 t4"],
["Cambia el proveedor y no tu código", "ej pasos dg"],
["Sus siete partes", "extra* cod"],
["Lo que traduce", "tip f1"],
["El texto que va llegando", "f3* P2 M3"],
["Contar lo que cuesta", "f2* M1 M4"],
["Cuando un proveedor falla", "f4* P3 E3", n("Dejar de insistir a tiempo", `<p>Si un proveedor lleva un minuto caído, reintentar solo hace esperar a tus usuarios. Un cortacircuitos lo saca de la lista un rato y luego prueba con una sola petición.</p><figure class="lam-dg">${dg("Estados de un cortacircuitos", { c: ["state", "cerrado", 70, 100], a: ["state", "abierto", 300, 100], m: ["state", "a prueba", 530, 100] }, [["transition", "c", "a", "5 fallas seguidas"], ["transition", "a", "m", "pasan 30 s"]], 600)}</figure>${tabla(["Estado", "Qué hace con las peticiones", "Cuándo cambia"], [["Cerrado", "Pasan todas", "Se abre con cinco fallas seguidas"], ["Abierto", "Van directo al respaldo", "A los 30 segundos queda a prueba"], ["A prueba", "Pasa una; las demás, al respaldo", "Si sale bien se cierra; si no, se abre otra vez"]])}<p>Cuenta solo fallas del proveedor. Un 400 es culpa de tu petición y no debe abrir nada.</p>`), "M2"],
["Cambiar de modelo sin sorpresas", "f5* P1 P4 P5 E1 E2", n("Cuatro pruebas antes del cambio", `<ol class="serie"><li><b>De contrato.</b> Las mismas peticiones contra cada proveedor: texto, herramienta, imagen, error. Corre con respuestas grabadas en cada entrega, y con las reales una vez al día.</li><li><b>Con tus casos.</b> Cien ejemplos tuyos ya calificados. Compara acierto, costo y tiempo, no solo acierto.</li><li><b>En la sombra.</b> El modelo nuevo contesta tráfico real, pero nadie ve su respuesta.</li><li><b>Con pocos.</b> 5% de las personas y un interruptor para regresar sin publicar otra vez.</li></ol>`)],
["¿Lo construyes o lo eliges hecho?", "si"]],

trazas: [
["Seguir una petición completa", "mas ana comic sc t1 t2 t3"],
["Leer la cascada", "ej pasos dg", n("Formas que delatan el problema", `<p>Con práctica, la silueta dice qué pasa antes de leer un solo nombre.</p>${tabla(["Lo que ves", "Qué suele ser", "Qué hacer"], [["Una escalera de tramos cortos iguales", "Una consulta por cada fila", "Pedirlas juntas"], ["Tramos seguidos que no dependen entre sí", "Se esperan sin necesidad", "Lanzarlos a la vez"], ["Un hueco sin ningún tramo", "Trabajo propio, o algo sin instrumentar", "Agregar un tramo a mano ahí"], ["Muchos en paralelo y uno muy largo", "El más lento manda", "Tiempo límite, o seguir sin él"], ["Un tramo hijo que termina después del padre", "Trabajo que quedó suelto, o relojes distintos", "Usar enlaces y sincronizar la hora"]])}`)],
["Qué guarda cada tramo", "cod f2"],
["El número que viaja", "f1* f3 E3 P6 M1"],
["Instrumentar tu programa", n("Diez líneas para empezar", `<p>OpenTelemetry reconoce las librerías comunes y crea sus tramos solo. Tiene que cargarse antes que todo lo demás; si no, no alcanza a envolverlas.</p>${code("n-tra", `import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

const sdk = new NodeSDK({
  serviceName: "pedidos",
  traceExporter: new OTLPTraceExporter(),
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start();
process.on("SIGTERM", () => sdk.shutdown());`, "trazas.mjs", { notas: [[5, 9, "Quién eres y a dónde va", "La dirección se lee de OTEL_EXPORTER_OTLP_ENDPOINT, así que el código no cambia entre ambientes."], [10, 11, "Encender y vaciar", "Sin el cierre, los últimos tramos se pierden en cada publicación."]] })}`), "P1 P4"],
["Cuáles vale la pena guardar", "t4 tip f4 P2 P5 M2"],
["Cuando hay un modelo de IA", "f5* P3 E2"],
["Que alguien las abra", "E1 M3 si"]],
});
