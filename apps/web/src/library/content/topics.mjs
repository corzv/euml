// Fichas del catálogo. Todas llevan las mismas partes, en el mismo orden, para que nadie se pierda:
//   hero      [escena, [[título, texto] por cada número del dibujo]]
//   def       qué es, en una frase          mas  el párrafo que la amplía
//   ana       con qué compararlo            term palabras que hay que conocer
//   sin, con  el problema y cómo cambia     comic  la historia
//   como      { dg, pasos }                 ej   { t, html } un caso concreto, casi siempre para mover
//   cod       código anotado                tip  { t, html } tipos y variantes
//   err       [[síntoma, por qué, arreglo]] si, no  cuándo usarlo
//   rec       tres ideas                    preg [pregunta, respuesta]      rel  fichas relacionadas
export default function fichas({ code, dg, C, X, M, tabla, elige, explora, quiz, busto }) {
  const S = "sync", A = "async", R = "reply", D = "dependency";
  return [
/* ================= diseño de código ================= */
{ id: "acoplamiento", cat: "principios", tema: "Acoplamiento y cohesión", niv: [["Dificultad", 1], ["Efecto al corregirlo", 3], ["Riesgo al aplicarlo", 2]],
  hero: ["acoplamiento", [["Todo se toca", "Cada bloque sostiene a los demás: el módulo está acoplado."], ["La pieza que mueves", "Un cambio chico empuja a sus vecinos."], ["Base propia", "Cada módulo se apoya solo. Sale uno, entra otro y nadie lo nota."]]],
  def: "El <b>acoplamiento</b> mide cuánto depende un módulo de otro. La <b>cohesión</b> mide qué tanto pertenece junto lo que un módulo guarda dentro.",
  mas: "Se buscan dos cosas a la vez: poco acoplamiento y mucha cohesión. Así, cuando algo cambia, el cambio se queda en un solo lugar.",
  ana: "Una torre de bloques contra piezas en su propia base. En la primera, sacar una pieza mueve todo. En la segunda, la cambias con un dedo.",
  term: [["Módulo", "Una parte del programa con un trabajo: un archivo, una clase, un servicio."], ["Dependencia", "Cuando un módulo necesita a otro para funcionar."], ["Contrato", "Lo que un módulo promete hacia afuera, sin contar cómo lo hace."]],
  sin: "Cambias el nombre de una columna en Inventario y se cae Cobro, que la leía por su cuenta.", con: "Cobro pide un precio por un contrato. Inventario cambia por dentro y nadie se entera.", comic: C.comicAcople,
  como: { dg: dg("Dos módulos y un contrato", { a: ["component", "cobro", 60, 80], b: ["interface", "precios", 260, 80], c: ["component", "inventario", 460, 80] }, [[D, "a", "b", "necesita"], [D, "c", "b", "cumple"]], 520), pasos: [["Mira quién importa a quién", "Cada importación es un hilo entre dos módulos."], ["Cuenta los hilos", "Un módulo al que todos importan es caro de cambiar."], ["Pon un contrato en medio", "Los dos dependen de una promesa y ya no uno del otro."], ["Junta lo que cambia junto", "Si dos funciones siempre se tocan a la vez, van en el mismo módulo."]] },
  ej: { t: "Toca un módulo y mira a quién arrastra", html: `<div class="aco"><div><div class="tabs" role="group" aria-label="Cómo se conectan"><button type="button" data-aco="0" aria-pressed="true">Se importan directo</button><button type="button" data-aco="1" aria-pressed="false">Hablan por contratos</button></div><svg id="mtz" viewBox="0 0 620 400" role="group" aria-label="Seis módulos de una tienda. Cada flecha va de quien importa a quien es importado"></svg></div><div class="aco-r"><div data-caras>${["feliz", "plan", "panico"].map((c) => busto("alex", c)).join("")}</div><div class="glo arr" id="mtzr" aria-live="polite"></div></div></div>` },
  cod: `<h3>Antes: Cobro entra a la base de Inventario</h3>${code("c-aco1", `import { db } from "../inventario/db";

export async function cobrar(pedido) {
  const pieza = await db.query("select precio_neto from piezas");
  return pagar(pieza.precio_neto * 1.16);
}`, "cobro.ts", { notas: [[1, 1, "La puerta trasera", "Importa algo que es interno de otro módulo."], [4, 5, "El nudo", "Si la columna cambia de nombre, se cae el cobro."]] })}<h3>Después: Cobro pide lo que necesita</h3>${code("c-aco2", `import type { Precios } from "./contratos";

export async function cobrar(pedido, precios: Precios) {
  const total = await precios.de(pedido);
  return pagar(total);
}`, "cobro.ts", { notas: [[1, 1, "El contrato", "Dice qué necesita Cobro, no de dónde sale."], [3, 5, "La entrega", "Quien arranca la aplicación decide quién lo cumple."]] })}`,
  tip: { t: "De más pesado a más ligero", html: tabla(["Se conocen por", "Ejemplo", "Qué los rompe"], [["Contenido", "Uno escribe en las tablas del otro", "Cualquier cambio interno"], ["Datos globales", "Los dos leen la misma variable", "El orden en que corren"], ["Control", "Mandas un <code>true</code> que decide qué hace el otro", "Una opción nueva"], ["Datos", "Mandas solo lo que necesita", "Cambiar esos campos"], ["Mensaje", "Avisas que algo pasó", "Casi nada"]]) },
  err: [["Ya separamos todo en servicios", "Si para publicar uno hay que publicar los otros dos, es el mismo nudo con red de por medio.", "Únelos, o separa lo que comparten."], ["Lo puse en utilidades", "Una carpeta que todos importan conecta a todos con todos.", "Regresa cada función al módulo que la usa."], ["Hicimos una interfaz para cada clase", "Una interfaz con una sola versión no separa nada.", "Pon el contrato donde algo ya cambió una vez."]],
  si: ["Un cambio chico te obliga a tocar varios archivos.", "Dos equipos chocan en el mismo módulo."], no: ["El programa cabe en un archivo y lo mantiene una persona.", "Todavía no sabes qué partes van a cambiar."],
  rec: ["Acoplamiento es cuántos se enteran de un cambio.", "Cohesión es si lo de adentro cambia por la misma razón.", "Un contrato corta el hilo; una carpeta de utilidades lo multiplica."], preg: ["Dos servicios siempre se publican juntos. ¿Están desacoplados?", "No. Están separados en la red, pero siguen dependiendo uno del otro. Si salen juntos, se comportan como un solo módulo."], rel: ["capas", "hexagonal"] },

{ id: "observer", cat: "basicos", tema: "Observer", niv: [["Dificultad", 1], ["Costo de operarlo", 1], ["Difícil de rastrear", 2]],
  hero: ["observer", [["Quien publica", "Guarda la lista de interesados y avisa una vez."], ["Quien escucha", "Dejó su dirección y recibe cada aviso."], ["Quien se fue", "Se dio de baja: ya no recibe nada."]]],
  def: "<b>Observer</b> es un patrón en el que un objeto avisa a una lista de interesados cada vez que le pasa algo, sin saber quiénes son.",
  mas: "Quien publica solo conoce una lista de funciones. Agregar un interesado nuevo no cambia ni una línea de quien publica.",
  ana: "Suscribirte a un boletín. No llamas cada mañana a preguntar si ya salió: dejas tu correo y te llega.",
  term: [["Emisor", "El que publica el aviso."], ["Suscriptor", "La función que se ejecuta cuando llega el aviso."], ["Evento", "Lo que pasó, dicho en pasado: pedido creado."]],
  sin: "Cada parte pregunta una y otra vez si ya pasó algo. Casi siempre la respuesta es no.", con: "Cada parte se apunta una vez y se entera justo cuando pasa.", comic: C.comicObserver,
  como: { dg: X.DG_OBSERVER, pasos: [["Suscribir", "El interesado entrega una función y el emisor la guarda."], ["Publicar", "Pasa algo y el emisor recorre su lista."], ["Avisar", "Llama a cada función con los datos del evento."], ["Dar de baja", "Quien ya no quiere avisos se borra de la lista."]] },
  ej: { t: "Un pedido y tres interesados", html: `<div class="obs"><div class="obs-b"><button type="button" class="pri" id="publicar">Publicar pedido</button><span id="obsped" aria-live="polite"></span><div class="llaves"><button type="button" role="switch" aria-checked="false" data-obs="falla"><i></i>Inventario lanza un error</button><button type="button" role="switch" aria-checked="false" data-obs="cuida"><i></i>El buzón atrapa errores</button></div></div><div id="obslog" class="obs-g" aria-live="polite">${[["Correo", "nia"], ["Inventario", "beto"], ["Métricas", "vera"]].map(([x, p], i) => `<div class="obs-c" data-e="ok"><p class="glo"></p><div data-caras>${["feliz", "panico", "uff"].map((c) => busto(p, c)).join("")}</div><div class="llaves"><button type="button" role="switch" aria-checked="true" data-sus="${i}"><i></i>${x}</button></div></div>`).join("")}</div></div>` },
  cod: code("c-obs", X.BUZON, "buzon.ts", { notas: [[4, 7, "Suscribir", "Guarda la función y devuelve cómo darse de baja."], [9, 11, "Publicar", "Recorre la lista sin saber quiénes son."], [14, 18, "Usarlo", "El correo se entera solo. Quien publica nunca lo nombra."]] }),
  tip: { t: "Cuatro formas de avisar", html: elige([["Observer directo", `<p>La lista vive dentro de quien publica. No hay nada que instalar, pero todos corren en el mismo proceso.</p>${dg("Observer directo", { p: ["component", "pedido", 60, 80], a: ["component", "correo", 330, 20], b: ["component", "métricas", 330, 140] }, [[A, "p", "a"], [A, "p", "b"]], 380)}`], ["Bus de eventos", `<p>Una pieza en medio guarda la lista de todos. Quien publica y quien escucha ya no se conocen, pero cuesta saber quién contesta a qué.</p>${dg("Bus de eventos", { p: ["component", "pedido", 60, 80], q: ["channel", "bus", 230, 80], a: ["component", "correo", 420, 20], b: ["component", "métricas", 420, 140] }, [[A, "p", "q"], [A, "q", "a"], [A, "q", "b"]], 460)}`], ["Cola con servidor", `<p>El aviso se guarda hasta que alguien lo confirma. Sobrevive si el correo está caído, pero puede llegar dos veces.</p>${dg("Cola con servidor", { p: ["component", "pedido", 60, 80], q: ["queue", "avisos", 230, 80], a: ["component", "correo", 420, 20], b: ["component", "métricas", 420, 140] }, [[A, "p", "q", "guarda"], [A, "q", "a"], [A, "q", "b"]], 460)}`], ["Señal", `<p>Guarda el último valor y avisa a quien lo leyó. Así se actualizan solas muchas pantallas web. Solo recuerda el valor más reciente.</p>${dg("Señal", { p: ["object", "total", 60, 80], a: ["client:web", "pantalla", 300, 80] }, [[A, "p", "a", "cambió"]], 340)}`]]) },
  err: [["La memoria crece y crece", "Nadie se da de baja: la lista guarda pantallas que ya se cerraron.", "Usa la función que devuelve <code>suscribir</code> al cerrar."], ["Un aviso provoca otro, y otro", "Un suscriptor publica el mismo evento que escucha.", "No publiques un evento desde quien lo escucha."], ["A veces el correo llega antes", "Alguien depende del orden de la lista.", "Si el orden importa, escríbelo como un proceso con pasos."]],
  si: ["Varias partes reaccionan al mismo hecho.", "Quieres agregar reacciones sin tocar a quien publica."], no: ["Necesitas la respuesta para poder seguir.", "Solo hay un interesado y siempre será el mismo."],
  rec: ["Quien publica no sabe quién escucha.", "Suscribirse siempre trae una forma de darse de baja.", "Un error en un suscriptor no debe callar a los demás."], preg: ["¿Por qué suscribir devuelve una función?", "Para darse de baja. Sin ella, la lista crece con funciones que ya nadie necesita."], rel: ["sse", "saga"] },

/* ================= estructuras y algoritmos ================= */
{ id: "tabla-hash", comic: C.comicHash, cat: "estructuras", tema: "Tabla hash", niv: [["Dificultad", 2], ["Velocidad al leer", 3], ["Memoria que gasta", 2]],
  hero: ["hash", [["La casilla", "Una cuenta convierte la clave en un número de casilla."], ["El choque", "iker y hugo caen en la misma: se forman uno detrás de otro."], ["Lugar vacío", "Sobran casillas a propósito. Entre más llena, más choques."]]],
  def: "Una <b>tabla hash</b> guarda pares de clave y valor, y usa una cuenta sobre la clave para saber en qué casilla está cada uno.",
  mas: "En vez de buscar, calcula. Por eso leer tarda casi lo mismo con diez datos que con diez millones.",
  ana: "El guardarropa de un teatro. Tu boleto dice el gancho 41 y nadie revisa los otros cuarenta.",
  term: [["Clave", "El dato con el que buscas: un nombre, un correo."], ["Función hash", "La cuenta que convierte la clave en un número."], ["Colisión", "Cuando dos claves caen en la misma casilla."], ["Factor de carga", "Qué parte de la tabla está ocupada."]],
  sin: "Para encontrar a sol revisas la lista desde el principio, uno por uno.", con: "La cuenta dice casilla 6. Vas directo y ahí está.",
  como: { dg: dg("Leer una clave", { a: ["object", "clave", 60, 60], b: ["action", "función hash", 230, 60], c: ["object", "casilla 6", 400, 60], d: ["object", "valor", 570, 60] }, [["flow", "a", "b"], ["flow", "b", "c"], ["flow", "c", "d"]], 600), pasos: [["Calcula", "La función hash convierte la clave en un número grande."], ["Reduce", "Toma el residuo entre el número de casillas: ese es el lugar."], ["Revisa", "En la casilla puede haber más de una clave, así que compara."], ["Crece", "Al pasar de 75% duplica las casillas y vuelve a acomodar todo."]] },
  ej: { t: "Llénala hasta que crezca", html: `<p>Inserta claves una por una. Al pasar de 75% la tabla duplica su tamaño y todas las claves se mudan.</p><div class="barra"><div class="tabs" role="group" aria-label="Qué hacer con los choques"><button type="button" data-cho="0" aria-pressed="true">Encadenar</button><button type="button" data-cho="1" aria-pressed="false">Buscar la siguiente libre</button></div><div class="pasos"><button type="button" id="h-mas">Insertar otra</button><button type="button" id="h-cero">Vaciar</button></div></div><div id="hcas" class="hcas"></div><div class="medi"><span>Ocupación</span><div class="regla"><i id="hbar"></i><em style="left:75%">75%</em></div><b id="hpor"></b></div><p id="htx" class="lectura" aria-live="polite"></p><label class="cam" for="clave">¿En qué casilla de ocho caería otra clave?</label><input id="clave" type="text" maxlength="10" value="mar" autocomplete="off"><p id="clavetx" class="lectura" aria-live="polite"></p>` },
  cod: code("c-hash", `class Tabla {
  #casillas = Array.from({ length: 8 }, () => []);
  #total = 0;

  #lugar(clave) {
    let suma = 0;
    for (const letra of clave) suma += letra.charCodeAt(0);
    return suma % this.#casillas.length;
  }

  guardar(clave, valor) {
    const lista = this.#casillas[this.#lugar(clave)];
    const par = lista.find((p) => p.clave === clave);
    if (par) { par.valor = valor; return; }
    lista.push({ clave, valor });
    if (++this.#total > this.#casillas.length * 0.75) this.#crecer();
  }
}`, "tabla.js", { notas: [[5, 9, "La cuenta", "Suma las letras y toma el residuo. Es simple para poder seguirla: una función real mezcla mejor."], [11, 15, "El choque", "Si la clave ya estaba, cambia el valor. Si no, se forma detrás."], [16, 16, "El aviso", "Más de tres cuartos llena: hora de crecer."]] }),
  tip: { t: "Qué hacer con una colisión", html: tabla(["Estrategia", "Cómo funciona", "Le va bien", "Le va mal"], [["Encadenar", "Cada casilla guarda una lista", "Tablas muy llenas y borrados", "Salta por la memoria"], ["Lineal", "Avanza a la siguiente libre", "Lecturas: todo queda junto", "Se forman racimos largos"], ["Robin Hood", "Quien está más lejos de su casa gana el lugar", "Peor caso más parejo", "Insertar mueve a otros"], ["Cuco", "Cada clave tiene dos casas posibles", "Leer cuesta dos miradas como mucho", "Insertar puede obligar a rehacerla"]]) },
  err: [["Con datos reales se arrastra", "Una mala función manda casi todo a la misma casilla.", "Usa la del lenguaje, no una propia."], ["Un cliente nos tumbó con claves raras", "Eligió claves que chocan a propósito.", "Una función con semilla secreta en cada arranque."], ["Guardé un objeto y ya no aparece", "Cambió después de guardarse y ahora la cuenta da otro número.", "Usa como clave algo que no cambie."]],
  si: ["Buscas por una clave exacta, muchas veces.", "Quieres contar o quitar repetidos."], no: ["Necesitas los datos en orden.", "Buscas por rangos o por el principio de una palabra."],
  rec: ["No busca: calcula dónde está.", "Las colisiones son normales; lo malo es que sean muchas.", "Dejar espacio vacío es lo que la hace rápida."], preg: ["¿Por qué al crecer hay que mudar todas las claves?", "Porque el residuo depende del número de casillas. Con el doble de casillas, casi todas las cuentas dan otro lugar."], rel: ["busqueda-binaria", "acid"] },

{ id: "busqueda-binaria", cat: "algoritmos", tema: "Búsqueda binaria", niv: [["Dificultad", 1], ["Velocidad", 3], ["Fácil equivocarse", 3]],
  hero: ["binaria", [["Descartado", "Todo lo menor que 31 ya no se vuelve a mirar."], ["La mitad", "Se compara un solo número: el de en medio."], ["Lo que queda", "La siguiente pregunta parte esto otra vez."]]],
  def: "La <b>búsqueda binaria</b> encuentra un dato en una lista ordenada comparando siempre con el de en medio y descartando la mitad que no puede ser.",
  mas: "Cada comparación elimina la mitad. Con un millón de datos bastan veinte preguntas.",
  ana: "Buscar una palabra en un diccionario. Lo abres a la mitad y decides hacia qué lado seguir.",
  term: [["Lista ordenada", "Requisito sin excepción. Sin orden no hay mitad que descartar."], ["Rango", "La parte de la lista donde todavía puede estar."], ["O(log n)", "Al duplicar los datos solo se agrega un paso."]],
  sin: "Revisas uno por uno. Con un millón de datos pueden ser un millón de comparaciones.", con: "Partes a la mitad cada vez. Con un millón, veinte.", comic: C.comicBinaria,
  como: { dg: dg("Un paso de la búsqueda", { i: ["initial", "inicio", 40, 100], m: ["action", "mirar la mitad", 190, 100], d: ["decision", "¿es?", 360, 100], l: ["action", "quedarse con un lado", 360, 230], f: ["final", "encontrado", 520, 100] }, [["flow", "i", "m"], ["flow", "m", "d"], ["flow", "d", "f", "sí"], ["flow", "d", "l", "no"], ["flow", "l", "m"]], 560), pasos: [["Toma el rango completo", "Al principio puede estar en cualquier lugar."], ["Mira el de en medio", "Compáralo con lo que buscas."], ["Descarta un lado", "Si es menor, lo que buscas está a la derecha; si es mayor, a la izquierda."], ["Repite", "Hasta encontrarlo o quedarte sin rango."]] },
  ej: { t: "Toca un número para buscarlo", html: `<div class="tira" id="bin" aria-live="polite"></div><h3>Cuántos pasos cuesta</h3><div class="esc-b">${[["Doce datos", 12, 4], ["Mil datos", 1000, 10], ["Un millón", 1000000, 20], ["Mil millones", 1000000000, 30]].map(([t, n, p]) => `<div><b>${t}</b><span class="riel"><i class="tra" style="width:${(p / 30 * 100).toFixed(1)}%"></i></span><em>${p} pasos</em><small>uno por uno, hasta ${n.toLocaleString("es-MX")}</small></div>`).join("")}</div>` },
  cod: code("c-bin", `function primera(datos, meta) {
  let a = 0;
  let b = datos.length;

  while (a < b) {
    const medio = a + ((b - a) >> 1);
    if (datos[medio] < meta) a = medio + 1;
    else b = medio;
  }

  return datos[a] === meta ? a : undefined;
}`, "buscar.js", { notas: [[2, 3, "El rango", "Incluye a <code>a</code> y deja fuera a <code>b</code>. Decídelo una vez y no lo mezcles."], [6, 8, "El recorte", "Con <code>a = medio</code> se queda dando vueltas para siempre."], [11, 11, "La salida", "Llega adonde debería estar. Falta comprobar que está."]] }),
  tip: { t: "No siempre buscas el que es igual", html: tabla(["Pregunta", "Qué devuelve", "Para qué sirve"], [["El primero que cumple", "El borde izquierdo", "La primera versión donde apareció el error"], ["El último que cumple", "El borde derecho menos uno", "El último precio antes de una fecha"], ["Dónde insertarlo", "La posición aunque no exista", "Mantener una lista ordenada"], ["Sobre una respuesta", "El valor más chico que alcanza", "Cuántos servidores hacen falta"]]) },
  err: [["A veces no encuentra lo que sí está", "La lista no estaba ordenada, o lo estaba con otra regla.", "Ordena con la misma comparación con la que buscas."], ["El programa se quedó pegado", "El rango dejó de achicarse.", "Al ir a la derecha usa <code>medio + 1</code>."], ["Falla con una lista de un elemento", "Se mezclaron dos formas de contar el rango.", "Prueba siempre con cero, uno y dos datos."]],
  si: ["Los datos ya están ordenados y se consultan mucho.", "Puedes saltar a cualquier posición sin recorrer."], no: ["Son veinte datos: revisar uno por uno es igual de rápido.", "Los datos cambian todo el tiempo y habría que reordenar."],
  rec: ["Solo funciona con datos ordenados.", "Cada paso descarta la mitad.", "Lo difícil son los bordes del rango."], preg: ["Pasas de un millón a dos millones de datos. ¿Cuántos pasos más?", "Uno. El primer corte vuelve a dejarte con un millón."], rel: ["tabla-hash", "acid"] },

/* ================= redes ================= */
{ id: "osi", cat: "red", tema: "Modelo OSI", niv: [["Dificultad", 2], ["Utilidad para diagnosticar", 3], ["Uso literal hoy", 1]],
  hero: ["osi", [["Aplicación", "Lo que usa tu programa: HTTP, DNS, correo."], ["Presentación", "Formato, compresión y cifrado."], ["Sesión", "Abrir, mantener y cerrar la conversación."], ["Transporte", "Parte los datos y los entrega al programa correcto: TCP, UDP."], ["Red", "Encuentra el camino entre redes: IP."], ["Enlace", "Entrega dentro de la misma red: Ethernet, Wi-Fi."], ["Física", "Señales en un cable, en fibra o en el aire."]]],
  def: "El <b>modelo OSI</b> divide la comunicación entre computadoras en siete capas. Cada una hace un trabajo y solo habla con la de arriba y la de abajo.",
  mas: "Es un mapa para pensar, no un programa que se instale. Internet usa en la práctica un modelo de cuatro capas, pero cuando alguien dice «es un problema de capa 3» habla de este.",
  ana: "Mandar un paquete. Tú escribes la carta, alguien la mete en una caja, otro pone la dirección y otro maneja el camión. A nadie le importa lo que hace el resto.",
  term: [["Capa", "Un nivel con una sola responsabilidad."], ["Encapsular", "Envolver lo que llega de arriba y agregar tus propios datos."], ["Encabezado", "Los datos que agrega cada capa."], ["Protocolo", "Las reglas que siguen dos equipos en la misma capa."]],
  sin: "Cada aplicación tendría que saber de cables, señales y rutas. Cambiar de Wi-Fi a fibra obligaría a reescribirla.", con: "Cada capa se cambia sola. Tu aplicación manda HTTP y no sabe si viaja por aire o por vidrio.",
  como: { dg: dg("Bajar, viajar y subir", { a: ["client:web", "tu programa", 60, 60], b: ["component", "transporte", 230, 60], c: ["component", "red", 400, 60], d: ["component", "enlace", 570, 60] }, [[S, "a", "b", "mensaje"], [S, "b", "c", "segmento"], [S, "c", "d", "paquete"]], 620), pasos: [["Baja", "El mensaje recorre las capas de arriba hacia abajo."], ["Se envuelve", "Cada capa agrega su encabezado, como sobres dentro de sobres."], ["Viaja", "La capa física lo convierte en señales."], ["Sube", "Del otro lado cada capa quita su sobre y entrega el resto."]] },
  ej: { t: "Un mensaje que se va envolviendo", html: C.pasosOsi() + `<p class="nota">Por simpleza aquí no se ve el cifrado, que en HTTPS va entre TCP y la petición.</p>` },
  tip: { t: "Siete capas contra cuatro", html: tabla(["Capa OSI", "En TCP/IP", "Qué vive ahí", "Cómo se llama el dato"], [["7 Aplicación", "Aplicación", "HTTP, DNS, SMTP", "Mensaje"], ["6 Presentación", "Aplicación", "Formatos, compresión, cifrado", "Mensaje"], ["5 Sesión", "Aplicación", "Mantener la conversación", "Mensaje"], ["4 Transporte", "Transporte", "TCP, UDP", "Segmento o datagrama"], ["3 Red", "Internet", "IP, ICMP", "Paquete"], ["2 Enlace", "Enlace", "Ethernet, Wi-Fi", "Trama"], ["1 Física", "Enlace", "Cable, fibra, radio", "Bits"]]) },
  err: [["Quiero saber en qué capa está cada cosa", "Hay tecnologías que no caben en una sola. TLS queda entre la 4 y la 7.", "Úsalo para ubicar un problema, no para clasificar todo."], ["No abre la página y culpo al código", "Se empezó por la capa de arriba.", "Revisa de abajo hacia arriba: ¿hay señal?, ¿hay IP?, ¿abre el puerto?, ¿contesta HTTP?"]],
  si: ["Diagnosticas por qué algo no conecta.", "Hablas con gente de redes y necesitan el mismo vocabulario."], no: ["Quieres saber cómo está programado un sistema real: ahí conviene TCP/IP."],
  rec: ["Cada capa hace una cosa y usa a la de abajo.", "Los datos bajan envolviéndose y suben desenvolviéndose.", "La 3 encuentra el equipo; la 4 encuentra el programa."], preg: ["El equipo contesta un ping pero la página no abre. ¿De qué capa sospechas?", "De la 4 en adelante. El ping confirma que la capa 3 funciona, así que falta revisar el puerto y luego la aplicación."], rel: ["ip", "tcp"] },

{ id: "ip", comic: C.comicIp, cat: "red", tema: "IP", niv: [["Dificultad", 2], ["Garantías que da", 1], ["Presencia", 3]],
  hero: ["ip", [["Origen", "Tiene una dirección que la identifica en su red."], ["Paquete", "Lleva escrita la dirección de salida y la de llegada."], ["Ruteador", "Lee el destino y elige el siguiente salto."], ["Destino", "Recibe los paquetes en el orden en que lleguen."]]],
  def: "<b>IP</b> es el protocolo que le da una dirección a cada equipo y lleva paquetes de una red a otra.",
  mas: "Hace su mejor esfuerzo y nada más: un paquete puede perderse, repetirse o llegar en desorden. Si necesitas garantías, las pone TCP encima.",
  ana: "El correo postal. Lee la dirección del sobre y lo manda a la oficina más cercana al destino, sin prometer que llegue.",
  term: [["Dirección IP", "El número de un equipo en la red: 203.0.113.7."], ["Paquete", "Un trozo de datos con origen y destino."], ["Ruteador", "El equipo que une redes y decide por dónde seguir."], ["TTL", "Cuántos saltos le quedan a un paquete antes de descartarse."]],
  sin: "Habría que tender un cable directo entre cada par de computadoras.", con: "Cada red conoce a sus vecinas. Un paquete llega saltando de una en otra.",
  como: { dg: dg("Un paquete salta entre redes", { a: ["client:web", "tu equipo", 60, 80], b: ["component", "ruteador de casa", 230, 80], c: ["component", "proveedor", 410, 80], d: ["component", "servidor", 580, 80] }, [[A, "a", "b", "paquete"], [A, "b", "c"], [A, "c", "d"]], 630), pasos: [["Escribe el destino", "Tu equipo pone su dirección y la del servidor."], ["Decide si es local", "Si el destino está en otra red, se lo da a su ruteador."], ["Salta", "Cada ruteador busca en su tabla cuál es el mejor vecino y resta uno al TTL."], ["Llega", "El último ruteador lo entrega al equipo de destino."]] },
  ej: { t: "Leer una dirección", html: `<div class="dirs"><div><p class="dir"><span><b>192.168.1.</b><small>la red</small></span><span><b>24</b><small>el equipo</small></span></p><p>Es privada: solo sirve dentro de tu casa u oficina. Hay millones de equipos con esta misma dirección.</p></div><div><p class="dir"><span><b>192.168.1.0</b><small>la red</small></span><span><b>/24</b><small>bits fijos</small></span></p><p>La barra dice cuántos bits son de la red. Quedan 8 para equipos: 256 direcciones y 254 útiles, porque la primera nombra a la red y la última avisa a todos.</p></div><div><p class="dir"><span><b>2001:db8</b><small>la red</small></span><span><b>::</b><small>puros ceros</small></span><span><b>7</b><small>el equipo</small></span></p><p>Es IPv6: 128 bits en vez de 32. Los dos puntos dobles resumen todos los ceros de en medio.</p></div></div>` },
  tip: { t: "Clases de dirección", html: tabla(["Tipo", "Ejemplo", "Para qué sirve"], [["IPv4", "203.0.113.7", "32 bits, unos 4,300 millones de direcciones. Ya no alcanzan"], ["IPv6", "2001:db8::7", "128 bits. Alcanza para todo"], ["Privada", "10.0.0.5", "Dentro de una red. Para salir usa NAT"], ["Pública", "203.0.113.7", "Se puede alcanzar desde internet"], ["Local del equipo", "127.0.0.1", "Hablar contigo mismo"]]) },
  err: [["Funciona en mi máquina y nadie más entra", "El programa escucha solo en 127.0.0.1.", "Escucha en la dirección de la red, y revisa el firewall."], ["Bloqueamos una IP y sigue entrando", "La dirección cambia, o la comparten muchas personas.", "No uses la IP como identidad."], ["Dos oficinas no se ven por la VPN", "Las dos usan el mismo rango privado.", "Da un rango distinto a cada red."]],
  si: ["Siempre: casi todo lo que se conecta usa IP."], no: ["Como prueba de quién es alguien: una dirección no identifica a una persona."],
  rec: ["Da direcciones y busca camino.", "No promete entrega ni orden.", "Una dirección privada necesita NAT para salir."], preg: ["¿Qué pasa si dos ruteadores se mandan el mismo paquete en círculo?", "Cada salto resta uno al TTL. Al llegar a cero, el paquete se descarta y el círculo termina."], rel: ["osi", "tcp"] },

{ id: "tcp", cat: "red", tema: "TCP", niv: [["Dificultad", 2], ["Confiabilidad", 3], ["Tiempo antes de empezar", 2]],
  hero: ["tcp", [["Quien manda", "Corta los datos en trozos y los numera."], ["Segmentos", "Cada trozo lleva su número de orden."], ["El perdido", "El 4 no llegó. Quien recibe nota el hueco."], ["Acuse", "Dice hasta dónde llegó todo completo, y el 4 se vuelve a mandar."]]],
  def: "<b>TCP</b> es un protocolo que entrega datos completos, en orden y sin repetidos entre dos programas, aunque la red pierda paquetes.",
  mas: "Antes de mandar datos, los dos lados se saludan. Después, todo lo que sale va numerado y se confirma.",
  ana: "Correo certificado con páginas numeradas. Si falta la 4, la piden otra vez.",
  term: [["Segmento", "Un trozo de datos con su número."], ["Puerto", "El número que dice a qué programa va: 443 para HTTPS."], ["Acuse (ACK)", "La confirmación de lo que ya llegó."], ["Ventana", "Cuánto se puede mandar sin esperar confirmación."]],
  sin: "IP suelta paquetes y se olvida. Un archivo llega con huecos y nadie avisa.", con: "Lo que falta se vuelve a mandar y el programa recibe los datos en orden.", comic: C.comicTcp,
  como: { dg: dg("Saludo de tres pasos", { a: ["client:web", "cliente", 90, 0], b: ["component", "servidor", 430, 0] }, [[S, "a", "b", "SYN: ¿me oyes?"], [R, "b", "a", "SYN y ACK: te oigo, ¿y tú?"], [S, "a", "b", "ACK: también"], [S, "a", "b", "datos 1"], [R, "b", "a", "acuse 2: sigue el 2"]], 520, "sequence"), pasos: [["Saluda", "Tres mensajes: SYN, SYN con ACK, y ACK. Ahí acuerdan desde qué número cuentan."], ["Numera y manda", "Cada byte tiene su lugar en la cuenta."], ["Confirma", "Quien recibe avisa cuál es el siguiente que espera."], ["Repite lo perdido", "Si la confirmación no llega a tiempo, se vuelve a mandar."], ["Se despide", "Cada lado avisa que terminó y cierra."]] },
  ej: { t: "Se pierde el segmento 3", html: C.pasosTcp() },
  cod: code("c-tcp", `import net from "node:net";

const servidor = net.createServer((socket) => {
  socket.on("data", (trozo) => {
    socket.write("recibí " + trozo.length + " bytes");
  });
  socket.on("end", () => console.log("el cliente se despidió"));
});

servidor.listen(4000);`, "eco.js", { notas: [[3, 3, "Ya se saludaron", "La función corre cuando la conexión está lista."], [4, 6, "Llegan trozos", "TCP entrega un chorro de bytes. Un mensaje puede llegar partido o pegado a otro."], [10, 10, "El puerto", "La puerta donde escucha este programa."]] }),
  tip: { t: "TCP contra UDP", html: tabla(["", "TCP", "UDP"], [["Saludo", "Sí, antes de mandar", "No"], ["Orden", "Garantizado", "Como llegue"], ["Pérdidas", "Se repiten", "Se olvidan"], ["Límites entre mensajes", "No los guarda", "Cada envío es un mensaje"], ["Úsalo para", "Páginas, archivos, bases de datos", "Llamadas, juegos, DNS"]]) },
  err: [["Mi mensaje llega partido", "TCP no sabe de mensajes, solo de bytes.", "Agrega tu propio límite: un largo al principio o un salto de línea."], ["Conexión rechazada", "El equipo existe, pero nadie escucha en ese puerto.", "Revisa que el programa esté arriba y el número sea correcto."], ["Se queda esperando y luego falla", "Un firewall tira los paquetes sin avisar.", "Pon un tiempo límite propio y revisa las reglas de red."]],
  si: ["No puedes perder ni un byte.", "El orden importa."], no: ["Un dato viejo ya no sirve, como en una llamada.", "Mandas una pregunta corta y puedes repetirla tú."],
  rec: ["Primero saludo, luego datos.", "Todo va numerado y se confirma.", "Entrega un chorro de bytes, no mensajes."], preg: ["¿Por qué una sola pérdida retrasa todo lo que ya llegó?", "Porque TCP promete orden. Guarda lo que llegó después del hueco y no lo entrega hasta tener lo que falta."], rel: ["ip", "http2"] },

{ id: "http", cat: "http", tema: "HTTP", niv: [["Dificultad", 1], ["Presencia", 3], ["Memoria entre peticiones", 1]],
  hero: ["http", [["Cliente", "El navegador, una app u otro servidor. Siempre habla primero."], ["Petición", "Qué quiere (GET), de dónde (/precios) y con qué datos."], ["Servidor", "Recibe, trabaja y contesta."], ["Respuesta", "Un código (200), encabezados y el contenido."]]],
  def: "<b>HTTP</b> es el protocolo con el que un cliente pide algo a un servidor y recibe una respuesta. Es la base de la web y de la mayoría de las APIs.",
  mas: "Una petición, una respuesta. El servidor no recuerda la anterior: si necesitas que te reconozca, cada petición lleva un dato que lo diga, como una cookie.",
  ana: "Un restaurante. Pides con una comanda, la cocina trabaja y te traen el plato, o te explican por qué no se puede.",
  term: [["Método", "La acción: GET lee, POST crea, PUT reemplaza, PATCH cambia una parte, DELETE borra."], ["Código de estado", "Cómo salió: 200 bien, 404 no existe, 500 falló el servidor."], ["Encabezado", "Datos sobre el mensaje: formato, idioma, permisos."], ["Cuerpo", "El contenido: una página, una imagen, un JSON."]],
  sin: "Cada programa inventaría su forma de pedir y de decir que algo salió mal.", con: "Cualquier navegador entiende a cualquier servidor, y un 404 significa lo mismo en todas partes.", comic: C.comicHttp,
  como: { dg: dg("Petición y respuesta", { a: ["client:web", "navegador", 90, 0], b: ["component", "servidor", 320, 0], c: ["datastore", "base de datos", 540, 0] }, [[S, "a", "b", "GET /precios"], [S, "b", "c", "consulta"], [R, "c", "b", "filas"], [R, "b", "a", "200 con el JSON"]], 600, "sequence"), pasos: [["Conecta", "El navegador busca la dirección del dominio y abre una conexión."], ["Pide", "Manda método, ruta y encabezados."], ["Trabaja", "El servidor valida, consulta y arma la respuesta."], ["Contesta", "Devuelve un código, encabezados y el cuerpo."]] },
  ej: { t: "Una conversación completa", html: elige([["Leer", code("h-1", `GET /precios?moneda=mxn HTTP/1.1
Host: tienda.example
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: max-age=60

{ "cafe": 45 }`, "todo sale bien", { notas: [[1, 3, "Lo que pides", "Un GET no cambia nada: se puede repetir sin miedo."], [5, 7, "Cómo salió", "Bien, es un JSON y sirve durante 60 segundos."], [9, 9, "El contenido", "Va después de un renglón vacío."]] })], ["Crear", code("h-2", `POST /pedidos HTTP/1.1
Host: tienda.example
Content-Type: application/json

{ "producto": "cafe", "cantidad": 2 }

HTTP/1.1 201 Created
Location: /pedidos/812`, "se crea un pedido", { notas: [[1, 5, "Mandas datos", "Un POST sí cambia algo. Repetirlo puede crear dos pedidos."], [7, 8, "Dónde quedó", "201 dice que se creó, y Location dónde encontrarlo."]] })], ["Error", code("h-3", `GET /pedidos/999 HTTP/1.1
Host: tienda.example

HTTP/1.1 404 Not Found
Content-Type: application/problem+json

{ "title": "Ese pedido no existe" }`, "no existe", { notas: [[4, 4, "El código manda", "Un programa decide con el número, no con el texto."], [7, 7, "Para personas", "Explica qué pasó sin revelar detalles internos."]] })]]) },
  cod: code("c-http", `const r = await fetch("https://tienda.example/precios", {
  headers: { Accept: "application/json" },
  signal: AbortSignal.timeout(5000),
});

if (!r.ok) throw new Error("Falló con " + r.status);

const precios = await r.json();`, "pedir.js", { notas: [[1, 4, "Pide", "Siempre con un tiempo límite: sin él puede esperar para siempre."], [6, 6, "Revisa el código", "<code>fetch</code> no lanza error con un 404 ni con un 500."], [8, 8, "Lee el cuerpo", "Llega por partes, por eso también se espera."]] }),
  tip: { t: "Códigos por familia", html: tabla(["Familia", "Qué significa", "Los que más verás"], [["1xx", "Espera, sigo", "101 cambia de protocolo"], ["2xx", "Salió bien", "200 listo, 201 creado, 204 sin contenido"], ["3xx", "Está en otro lado", "301 se mudó, 304 usa tu copia"], ["4xx", "Te equivocaste tú", "400 mal escrito, 401 identifícate, 403 no tienes permiso, 404 no existe, 429 vas muy rápido"], ["5xx", "Me equivoqué yo", "500 falló, 502 falló el de atrás, 503 no disponible, 504 tardó de más"]]) },
  err: [["Contesta 200 con un error adentro", "Las cachés, los monitores y los clientes creen que salió bien.", "Usa el código que corresponde."], ["Se cobró dos veces", "El cliente repitió un POST porque no le llegó la respuesta.", "Manda una clave única por operación y no la proceses dos veces."], ["Pasó la contraseña en la dirección", "Las direcciones se guardan en historiales y registros.", "Van en el cuerpo o en un encabezado, y siempre con HTTPS."]],
  si: ["Un cliente pide y un servidor contesta.", "Quieres usar cachés, proxies y herramientas que ya existen."], no: ["El servidor necesita avisar sin que le pregunten: mira SSE o WebSocket.", "Mandas audio en vivo, donde un dato tarde no sirve."],
  rec: ["El cliente siempre habla primero.", "El servidor no recuerda la petición anterior.", "El código de estado es para programas; el cuerpo, para el resto."], preg: ["¿Cuál es la diferencia entre 401 y 403?", "401: no sé quién eres, identifícate. 403: sé quién eres y no tienes permiso."], rel: ["http2", "sse"] },

{ id: "http2", comic: C.comicH2, cat: "http", tema: "HTTP/2", niv: [["Dificultad", 2], ["Mejora con muchos archivos", 3], ["Cambio en tu código", 1]],
  hero: ["http2", [["Una conexión", "El navegador abre una sola y la usa para todo."], ["Tramas", "Cada respuesta viaja en pedazos marcados con su número."], ["Intercaladas", "Una respuesta lenta ya no detiene a las demás."]]],
  def: "<b>HTTP/2</b> es una forma más eficiente de transportar HTTP: muchas peticiones y respuestas comparten una sola conexión al mismo tiempo.",
  mas: "Los métodos, códigos y encabezados son los mismos. Cambia cómo viajan: en tramas binarias, intercaladas y con los encabezados comprimidos.",
  ana: "Un carril donde todos avanzan intercalados, en vez de seis filas donde el de adelante detiene a su fila.",
  term: [["Trama", "Un pedazo de mensaje con el número de su conversación."], ["Flujo (stream)", "Una petición con su respuesta dentro de la conexión."], ["Multiplexar", "Mezclar varios flujos en un mismo canal."], ["HPACK", "La compresión de encabezados: lo repetido se manda como un número."]],
  sin: "HTTP/1.1 contesta en orden. Los navegadores abren unas seis conexiones por sitio y aun así hacen fila.", con: "Una conexión lleva decenas de respuestas a la vez.",
  como: { dg: dg("Dos respuestas en una conexión", { a: ["client:web", "navegador", 90, 0], b: ["component", "servidor", 430, 0] }, [[S, "a", "b", "flujo 1: página"], [S, "a", "b", "flujo 3: estilos"], [R, "b", "a", "flujo 3: parte 1"], [R, "b", "a", "flujo 1: parte 1"], [R, "b", "a", "flujo 3: fin"], [R, "b", "a", "flujo 1: fin"]], 520, "sequence"), pasos: [["Acuerdan la versión", "Al abrir la conexión segura deciden usar HTTP/2."], ["Abren flujos", "Cada petición recibe un número. Las del cliente son impares."], ["Mandan tramas", "Los pedazos de varios flujos se intercalan."], ["Rearman", "El navegador junta cada respuesta por su número."]] },
  ej: { t: "Cargar una página con una imagen lenta", html: `<div class="comp">${[["HTTP/1.1, una conexión", `<div class="carr"><div><b>estilos</b><i style="--a:0;--w:14"></i></div><div><b>foto lenta</b><i class="k" style="--a:14;--w:56"></i></div><div><b>código</b><i style="--a:70;--w:16"></i></div></div><p>El código está listo, pero espera a que termine la foto. Si hay varias conexiones se alivia, aunque cada una hace su propia fila.</p>`], ["HTTP/2", `<div class="carr"><div><b>estilos</b><i style="--a:0;--w:18"></i></div><div><b>foto lenta</b><i class="k" style="--a:4;--w:68"></i></div><div><b>código</b><i style="--a:8;--w:22"></i></div></div><p>Los tres avanzan juntos. La foto tarda lo suyo y no detiene a nadie.</p>`], ["HTTP/2 con una pérdida", `<div class="carr"><div><b>estilos</b><i style="--a:0;--w:12"></i><i class="hue" style="--a:12;--w:22"></i><i style="--a:34;--w:8"></i></div><div><b>foto lenta</b><i class="k" style="--a:4;--w:8"></i><i class="hue" style="--a:12;--w:22"></i><i class="k" style="--a:34;--w:58"></i></div><div><b>código</b><i style="--a:8;--w:4"></i><i class="hue" style="--a:12;--w:22"></i><i style="--a:34;--w:18"></i></div></div><p>Se pierde un paquete y se detienen los tres, porque TCP entrega en orden. HTTP/3 lo resuelve cambiando TCP por QUIC.</p>`]].map(([t, h]) => { const k = h.lastIndexOf("<p>"); return `<div><div><h4>${t}</h4>${h.slice(k)}</div>${h.slice(0, k)}</div>`; }).join("")}</div>` + `<p class="nota">Tiempos inventados para comparar la forma.</p>` },
  cod: code("c-h2", `import http2 from "node:http2";
import { readFileSync } from "node:fs";

const servidor = http2.createSecureServer({
  key: readFileSync("llave.pem"),
  cert: readFileSync("certificado.pem"),
  allowHTTP1: true,
});

servidor.on("request", (peticion, respuesta) => {
  respuesta.setHeader("content-type", "text/plain");
  respuesta.end("versión " + peticion.httpVersion);
});

servidor.listen(8443);`, "servidor.js", { notas: [[4, 8, "Con certificado", "Los navegadores solo usan HTTP/2 sobre una conexión segura."], [7, 7, "Por si acaso", "Un cliente viejo todavía puede entrar con HTTP/1.1."], [10, 13, "Igual que siempre", "Tu código recibe peticiones y contesta como antes."]].filter((n) => n[0] !== 7) }),
  tip: { t: "Tres versiones", html: tabla(["", "HTTP/1.1", "HTTP/2", "HTTP/3"], [["Formato", "Texto", "Binario", "Binario"], ["Transporte", "TCP", "TCP", "QUIC sobre UDP"], ["A la vez por conexión", "Una", "Muchas", "Muchas"], ["Si se pierde un paquete", "Espera su conexión", "Esperan todos los flujos", "Espera solo su flujo"], ["Encabezados", "Completos cada vez", "Comprimidos", "Comprimidos"]]) },
  err: [["Lo activamos y no mejoró", "El sitio tenía dos archivos, o lo lento era la base de datos.", "Mide primero. Ayuda cuando hay muchas peticiones pequeñas."], ["Seguimos juntando todo en un archivo gigante", "Ese truco era para HTTP/1.1.", "Separa por partes: cambia una y las demás siguen en caché."], ["El proxy habla HTTP/1.1 hacia atrás", "El navegador usa HTTP/2 y el siguiente tramo no.", "Suele estar bien. Revísalo solo si ese tramo es el lento."]],
  si: ["Una página pide muchos archivos.", "Usas gRPC, que lo necesita."], no: ["Hay mucha pérdida de paquetes, como en redes móviles malas: ahí conviene HTTP/3."],
  rec: ["Es el mismo HTTP con otro transporte.", "Muchas respuestas comparten una conexión.", "La pérdida de un paquete todavía detiene a todas."], preg: ["¿Tengo que cambiar mi código para usarlo?", "Casi nunca. Se activa en el servidor o en el proxy, y tus rutas siguen igual."], rel: ["http", "tcp"] },

{ id: "sse", cat: "http", tema: "SSE", niv: [["Dificultad", 1], ["Costo de operarlo", 2], ["Direcciones", 1]],
  hero: ["sse", [["Servidor", "Deja la respuesta abierta y escribe cuando hay algo nuevo."], ["Eventos", "Bloques de texto separados por un renglón vacío."], ["Navegador", "Lee cada evento al llegar. Por aquí no puede contestar."]]],
  def: "<b>SSE</b> (eventos enviados por el servidor) es una respuesta HTTP que no se cierra: el servidor va escribiendo avisos y el navegador los lee conforme llegan.",
  mas: "Es HTTP normal con el tipo <code>text/event-stream</code>. Si se corta, el navegador se vuelve a conectar solo.",
  ana: "La radio. Sintonizas una vez y escuchas. Para opinar tienes que llamar por teléfono.",
  term: [["EventSource", "La pieza del navegador que abre la conexión y escucha."], ["data", "El contenido del evento."], ["id", "El número del evento, para saber en cuál te quedaste."], ["retry", "Cuánto esperar antes de reconectar, en milisegundos."]],
  sin: "El navegador pregunta cada segundo si hay algo nuevo. Miles de respuestas vacías.", con: "Una sola conexión, y solo viaja algo cuando hay algo que decir.",
  como: { dg: dg("Una petición, muchas respuestas", { a: ["client:web", "navegador", 90, 0], b: ["component", "servidor", 430, 0] }, [[S, "a", "b", "GET /avisos"], [R, "b", "a", "200 text/event-stream"], ["stream", "b", "a", "evento 1"], ["stream", "b", "a", "evento 2"], ["stream", "b", "a", "evento 3"]], 520, "sequence"), pasos: [["Abre", "El navegador hace un GET común."], ["Se queda", "El servidor contesta 200 y no cierra la respuesta."], ["Escribe", "Cada novedad es un bloque de texto que termina en renglón vacío."], ["Reconecta", "Si se corta, el navegador vuelve y dice cuál fue el último que vio."]] },
  ej: { t: "Se corta el internet a la mitad", html: C.pasosSse() },
  cod: `<h3>En el servidor</h3>${code("c-sse1", `app.get("/avisos", (peticion, respuesta) => {
  respuesta.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
  });

  const manda = (aviso) => {
    respuesta.write("id: " + aviso.id + "\\n");
    respuesta.write("data: " + JSON.stringify(aviso) + "\\n\\n");
  };

  const salir = pedidos.suscribir(manda);
  peticion.on("close", salir);
});`, "avisos.js", { notas: [[2, 5, "El trato", "Este tipo le dice al navegador que la respuesta sigue abierta."], [7, 10, "Un evento", "El doble salto de línea marca el final."], [12, 13, "Limpieza", "Cuando el cliente se va, date de baja."]] })}<h3>En el navegador</h3>${code("c-sse2", `const canal = new EventSource("/avisos");

canal.onmessage = (evento) => {
  pintar(JSON.parse(evento.data));
};`, "pantalla.js", { notas: [[1, 1, "Conecta", "Y también reconecta, sin que escribas nada."], [3, 5, "Escucha", "Llega un evento completo cada vez."]] })}`,
  tip: { t: "Cuatro maneras de enterarse", html: tabla(["", "Quién habla", "Se reconecta", "Úsalo para"], [["Preguntar cada tanto", "El cliente", "No aplica", "Datos que cambian cada varios minutos"], ["Long polling", "El cliente, y el servidor contesta tarde", "A mano", "Cuando nada más pasa por la red"], ["SSE", "El servidor", "Solo", "Avisos, avance de tareas, texto de un modelo de IA"], ["WebSocket", "Los dos", "A mano", "Chat, juegos, edición entre varios"]]) },
  err: [["Todo llega junto al final", "Un proxy guarda la respuesta hasta completarla.", "Desactiva el búfer para esa ruta."], ["Con siete pestañas deja de cargar", "Sobre HTTP/1.1 el navegador permite unas seis conexiones por sitio.", "Sirve el canal con HTTP/2."], ["Se corta cada minuto", "Algo en medio cierra las conexiones calladas.", "Manda un comentario vacío cada quince segundos."]],
  si: ["Solo el servidor tiene cosas que contar.", "Quieres algo simple que pase por HTTP."], no: ["El cliente también manda mensajes seguidos.", "Necesitas enviar datos binarios."],
  rec: ["Es HTTP que no se cierra.", "Va en una sola dirección.", "El navegador reconecta; tú guardas lo que faltó."], preg: ["¿Por qué muchas APIs de IA usan SSE?", "Porque solo el servidor habla: va mandando el texto conforme lo escribe, y pasa por HTTP sin nada especial."], rel: ["http", "observer"] },

{ id: "soap", comic: C.comicSoap, cat: "apis", tema: "SOAP", niv: [["Dificultad", 2], ["Formalidad", 3], ["Uso en proyectos nuevos", 1]],
  hero: ["soap", [["Sobre", "Todo mensaje es un documento XML con la misma envoltura."], ["Encabezado", "Datos sobre el mensaje: firma, permisos, transacción."], ["Cuerpo", "La operación y sus datos, o un error con formato fijo."], ["WSDL", "La hoja que describe cada operación. De ella se genera el código."]]],
  def: "<b>SOAP</b> es un protocolo para llamar operaciones de otro sistema con mensajes XML de estructura fija y un contrato que los describe.",
  mas: "Es de finales de los noventa y sigue vivo en bancos, gobiernos, facturación y seguros. Si te toca integrarte con ellos, lo vas a encontrar.",
  ana: "Una carta certificada con membrete, folio y firma. Tardas más en escribirla, y nadie puede decir que no entendió el formato.",
  term: [["Envelope", "El sobre: el elemento que contiene todo."], ["Header", "Datos sobre el mensaje. Es opcional."], ["Body", "Lo que pides o lo que te contestan."], ["Fault", "La forma estándar de decir que algo falló."], ["WSDL", "El contrato: operaciones, tipos y dirección."]],
  sin: "Dos empresas acuerdan formatos por correo y cada una entiende algo distinto.", con: "El contrato lo dice todo y una herramienta genera las clases de los dos lados.",
  como: { dg: dg("Una operación SOAP", { a: ["component", "tu sistema", 90, 0], b: ["external", "banco", 430, 0] }, [[S, "a", "b", "pide el WSDL"], [R, "b", "a", "contrato"], [S, "a", "b", "POST con el sobre"], [R, "b", "a", "sobre de respuesta"]], 520, "sequence"), pasos: [["Lee el contrato", "El WSDL dice qué operaciones hay y qué datos llevan."], ["Genera el cliente", "Una herramienta crea las clases a partir del contrato."], ["Manda el sobre", "Casi siempre con un POST de HTTP, a una sola dirección."], ["Abre la respuesta", "Trae el resultado, o un Fault que explica el error."]] },
  ej: { t: "Consultar un saldo", html: elige([["Lo que mandas", code("s-1", `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <Token>abc123</Token>
  </soap:Header>
  <soap:Body>
    <ConsultarSaldo>
      <Cuenta>4471</Cuenta>
    </ConsultarSaldo>
  </soap:Body>
</soap:Envelope>`, "peticion.xml", { notas: [[1, 1, "El sobre", "Siempre es la raíz del documento."], [2, 4, "El encabezado", "Aquí van los permisos, no en el cuerpo."], [5, 9, "El cuerpo", "El nombre de la operación y sus datos."]] })], ["Si sale bien", code("s-2", `<soap:Body>
  <ConsultarSaldoRespuesta>
    <Saldo moneda="MXN">1250.00</Saldo>
  </ConsultarSaldoRespuesta>
</soap:Body>`, "respuesta.xml", { notas: [[2, 4, "Tipos fijos", "El contrato ya decía que Saldo es un decimal."]] })], ["Si sale mal", code("s-3", `<soap:Body>
  <soap:Fault>
    <faultcode>soap:Client</faultcode>
    <faultstring>La cuenta no existe</faultstring>
  </soap:Fault>
</soap:Body>`, "error.xml", { notas: [[3, 3, "De quién es la culpa", "Client: lo mandaste mal. Server: falló del otro lado."], [4, 4, "Qué pasó", "Un texto para quien lo lea."]] })]]) },
  tip: { t: "SOAP contra REST", html: tabla(["", "SOAP", "REST"], [["Piensas en", "Operaciones: ConsultarSaldo", "Cosas: /cuentas/4471"], ["Formato", "XML", "Casi siempre JSON"], ["Contrato", "WSDL, obligatorio en la práctica", "OpenAPI, opcional"], ["Errores", "Fault dentro del sobre", "Códigos de HTTP"], ["Seguridad", "HTTPS, y además firma el mensaje mismo", "HTTPS y tokens"], ["Caché", "No aprovecha la de HTTP", "Sí"]]) },
  err: [["Armé el XML pegando textos", "Un nombre con el signo menor que rompe el documento, o algo peor.", "Usa el cliente generado desde el WSDL."], ["Contesta 500 y no sé por qué", "Muchos servicios mandan el Fault con ese código.", "Lee el cuerpo: ahí está la razón."], ["Un documento externo se coló en el XML", "El lector permite referencias a archivos de fuera.", "Desactiva las entidades externas en tu lector de XML."]],
  si: ["El otro sistema solo ofrece SOAP.", "Necesitas firmar o cifrar partes del mensaje, más allá de la conexión."], no: ["Empiezas una API nueva para web o móvil.", "Tus clientes son navegadores."],
  rec: ["Sobre, encabezado y cuerpo, siempre en XML.", "El WSDL es la fuente de verdad: genera, no escribas a mano.", "Los errores llegan como Fault."], preg: ["¿SOAP necesita HTTP?", "No. Puede viajar por otros medios, como una cola. En la práctica casi siempre va por HTTP."], rel: ["graphql", "http"] },

{ id: "graphql", comic: C.comicGraphql, cat: "apis", tema: "GraphQL", niv: [["Dificultad", 2], ["Libertad para el cliente", 3], ["Cuidado del servidor", 3]],
  hero: ["graphql", [["El cliente elige", "Escribe exactamente qué campos quiere."], ["Una respuesta", "Llega armada, con la misma forma que la pregunta."], ["Varias fuentes", "El servidor junta los datos de donde estén."]]],
  def: "<b>GraphQL</b> es un lenguaje para pedir datos a una API en el que el cliente escribe los campos que necesita y recibe justo esos.",
  mas: "Hay una sola dirección y un esquema con tipos que dice qué se puede pedir. No es una base de datos: vive delante de las que ya tienes.",
  ana: "Un bufé con charola. En vez del combo 4 con papas que no querías, tomas lo que vas a comer.",
  term: [["Esquema", "La lista de tipos y campos disponibles."], ["Query", "Una pregunta: solo lee."], ["Mutation", "Una orden: cambia algo."], ["Resolver", "La función que consigue el valor de un campo."]],
  sin: "La pantalla pide el cliente, luego sus pedidos, luego cada producto. Tres vueltas y la mitad de los campos sobran.", con: "Una petición trae el nombre, los tres pedidos y sus fotos. Nada más.",
  como: { dg: dg("Una pregunta, varias fuentes", { a: ["client:mobile", "app", 60, 100], b: ["component", "GraphQL", 250, 100], c: ["datastore", "clientes", 460, 20], d: ["datastore", "pedidos", 460, 110], e: ["external", "fotos", 460, 200] }, [[S, "a", "b", "query"], [S, "b", "c"], [S, "b", "d"], [S, "b", "e"]], 520), pasos: [["Valida", "Compara la pregunta con el esquema. Un campo que no existe se rechaza ahí."], ["Recorre", "Va campo por campo, de arriba hacia abajo."], ["Resuelve", "Cada campo llama a la función que sabe conseguirlo."], ["Arma", "Junta todo en un JSON con la misma forma de la pregunta."]] },
  ej: { t: "Pide solo lo que vas a pintar", html: `<p>Marca los campos y mira cómo cambian la pregunta y la respuesta.</p><div class="gql"><div class="llaves" role="group" aria-label="Campos">${["nombre", "correo", "pedidos", "total", "foto"].map((x, i) => `<button type="button" role="switch" aria-checked="${[0, 2, 3].includes(i)}" data-gq="${x}"><i></i>${x}</button>`).join("")}</div><div class="dos"><div><h4>Pregunta</h4><pre id="gq1" class="pre"></pre></div><div><h4>Respuesta</h4><pre id="gq2" class="pre"></pre></div></div><p id="gqt" class="lectura" aria-live="polite"></p></div>` },
  cod: code("c-gql", `const tipos = \`
  type Cliente { nombre: String!  pedidos: [Pedido!]! }
  type Pedido  { id: ID!  total: Float! }
  type Query   { cliente(id: ID!): Cliente }
\`;

const resolvers = {
  Query: {
    cliente: (_, { id }, ctx) => ctx.clientes.buscar(id),
  },
  Cliente: {
    pedidos: (cliente, _, ctx) => ctx.pedidosPorCliente.load(cliente.id),
  },
};`, "api.js", { notas: [[1, 5, "El esquema", "El signo de admiración dice que nunca viene vacío."], [8, 10, "La entrada", "Resuelve el primer campo. Los permisos se revisan desde aquí."], [11, 13, "Por lotes", "<code>load</code> junta los pedidos de muchos clientes en una sola consulta."]] }),
  tip: { t: "GraphQL contra REST", html: tabla(["", "GraphQL", "REST"], [["Direcciones", "Una", "Una por cada cosa"], ["Quién decide los campos", "El cliente", "El servidor"], ["Caché", "La armas tú, casi siempre en el cliente", "La de HTTP funciona sola"], ["Errores", "En el JSON, muchas veces con código 200", "Códigos de HTTP"], ["Riesgo típico", "Una pregunta enorme", "Muchas vueltas"]]) },
  err: [["Pedir 50 clientes hace 51 consultas", "Cada cliente busca sus pedidos por separado.", "Agrupa con un cargador por lotes (DataLoader)."], ["Una sola pregunta tumbó el servidor", "Alguien pidió clientes con pedidos con clientes con pedidos.", "Limita la profundidad y el costo de cada consulta."], ["Vio el sueldo de otra persona", "Se revisó el permiso en la pantalla y no en el campo.", "Revisa permisos en el servidor, donde se resuelve cada dato."]],
  si: ["Varias apps piden datos distintos de lo mismo.", "Una pantalla junta información de muchos lados."], no: ["Tienes una API pequeña con un solo cliente.", "Lo principal es descargar archivos o aprovechar la caché de HTTP."],
  rec: ["El cliente dice qué campos quiere.", "El esquema es el contrato.", "La libertad del cliente se paga con límites en el servidor."], preg: ["¿GraphQL reemplaza a tu base de datos?", "No. Es una capa que recibe preguntas y las resuelve con tus bases, tus servicios o APIs ajenas."], rel: ["soap", "http"] },

/* ================= bases de datos ================= */
{ id: "acid", cat: "garantias", tema: "Transacciones ACID", niv: [["Dificultad", 2], ["Seguridad de los datos", 3], ["Costo en velocidad", 2]],
  hero: ["acid", [["Sale", "Se le restan 100 a Ana."], ["En el aire", "Por un momento el dinero no está en ningún lado."], ["Entra", "Se le suman 100 a Luis."], ["La bitácora", "Primero se anota. Si se va la luz, con esto se recupera."]]],
  def: "Una <b>transacción</b> es un grupo de cambios que se guarda completo o no se guarda. <b>ACID</b> son las cuatro promesas que hace la base de datos sobre ellas.",
  mas: "Las siglas vienen de atomicidad, consistencia, aislamiento y durabilidad. Las cuatro juntas evitan que una falla deje los datos a medias.",
  ana: "Una mudanza que solo cuenta si llegaron todas las cajas. Si falta una, todo regresa a la casa anterior.",
  term: [["Atomicidad", "Todo o nada."], ["Consistencia", "Los datos siempre cumplen sus reglas."], ["Aislamiento", "Dos transacciones a la vez no se estorban."], ["Durabilidad", "Lo confirmado sobrevive a un apagón."]],
  sin: "Se restan 100 a Ana, se va la luz y Luis nunca los recibe. El dinero desapareció.", con: "Se va la luz y al volver la base deshace la resta. Ana tiene sus 100.",
  como: { dg: dg("Vida de una transacción", { i: ["initial", "inicio", 30, 90], a: ["state", "en curso", 180, 90], b: ["state", "confirmada", 400, 30], c: ["state", "deshecha", 400, 160], f: ["final", "fin", 560, 90] }, [["transition", "i", "a", "BEGIN"], ["transition", "a", "b", "COMMIT"], ["transition", "a", "c", "ROLLBACK"], ["transition", "b", "f"], ["transition", "c", "f"]], 600), pasos: [["Empieza", "BEGIN abre el grupo de cambios."], ["Trabaja aparte", "Nadie más ve los cambios todavía, según el nivel de aislamiento."], ["Anota", "Cada cambio se escribe primero en la bitácora."], ["Confirma o deshace", "COMMIT lo vuelve definitivo. ROLLBACK lo borra como si nada."]] },
  ej: { t: "Pasar 100 de Ana a Luis", html: C.pasosAcid() },
  cod: code("c-acid", `begin;

update cuentas set saldo = saldo - 100
where id = 'ana' and saldo >= 100;

update cuentas set saldo = saldo + 100
where id = 'luis';

commit;`, "transferir.sql", { notas: [[1, 1, "Abre", "Desde aquí todo es un solo paquete."], [3, 7, "Los cambios", "Tu programa revisa que el primero haya tocado una fila. Si tocó cero, no había saldo: <code>rollback</code>."], [9, 9, "Confirma", "Antes de esto, cualquier falla deshace todo."]] }),
  tip: { t: "Niveles de aislamiento", html: tabla(["Nivel", "Qué puede pasar todavía", "Cuándo usarlo"], [["Leer lo no confirmado", "Ver datos que luego se deshacen", "Casi nunca"], ["Leer lo confirmado", "Leer dos veces y obtener valores distintos", "Lo normal en muchas bases"], ["Lectura repetible", "Según la base, que aparezcan filas nuevas", "Reportes y cálculos"], ["Serializable", "Nada raro, pero algunas fallan y se repiten", "Dinero, cupos, inventario"]]) },
  err: [["Vendimos el último boleto dos veces", "Los dos leyeron que quedaba uno, y luego los dos restaron.", "Resta y revisa en la misma instrucción, o bloquea la fila."], ["Todo se puso lento", "Una transacción quedó abierta mientras esperaba a otro servicio.", "No llames a la red dentro de una transacción."], ["Mandó el correo y luego se deshizo", "La base solo deshace lo que está en la base.", "Guarda el aviso en una tabla y mándalo después de confirmar."]],
  si: ["Varios cambios solo tienen sentido juntos.", "Hay dinero, cupos o existencias."], no: ["Los cambios viven en servicios distintos: mira Saga.", "Es una sola instrucción: ya es una transacción."],
  rec: ["Todo o nada, incluso si se va la luz.", "Mientras más aislamiento, más espera.", "Solo protege lo que está en la base."], preg: ["¿Un correo enviado se puede deshacer con ROLLBACK?", "No. La transacción solo controla la base de datos. Lo que salió por la red ya salió."], rel: ["saga", "tabla-hash"] },

/* ================= sistemas ================= */
{ id: "capas", cat: "arquitecturas", tema: "Capas", niv: [["Dificultad", 1], ["Rapidez para empezar", 3], ["Aguante al crecer", 2]],
  hero: ["capas", [["Presentación", "Lo que se ve y se toca: pantallas, rutas, formularios."], ["Aplicación", "Coordina los pasos: crear pedido, cobrar, avisar."], ["Dominio", "Las reglas del negocio: qué es un pedido válido."], ["Datos", "Guardar y leer: tablas, archivos, servicios ajenos."]]],
  def: "La <b>arquitectura por capas</b> separa un programa en niveles con un trabajo cada uno. Una capa solo usa a la de abajo.",
  mas: "Es la forma más común de ordenar una aplicación y un buen punto de partida. Casi todos los marcos de trabajo web vienen con esta idea.",
  ana: "Un restaurante. El mesero no cocina, el cocinero no cobra y el almacén no habla con los clientes.",
  term: [["Capa", "Un nivel con una responsabilidad."], ["Capa cerrada", "No te la puedes saltar."], ["Capa abierta", "Se permite pasar de largo."], ["Dependencia", "La dirección del uso: de arriba hacia abajo."]],
  sin: "El botón arma el SQL, calcula el impuesto y manda el correo. Nada se puede probar ni cambiar por separado.", con: "Cada cosa tiene su lugar. Cambias la pantalla sin tocar el cálculo.",
  como: { dg: dg("Capas y su dirección", { a: ["client:web", "presentación", 60, 60], b: ["component", "aplicación", 230, 60], c: ["component", "dominio", 400, 60], d: ["datastore", "datos", 570, 60] }, [[S, "a", "b"], [S, "b", "c"], [S, "c", "d"]], 620), pasos: [["Entra por arriba", "Presentación recibe la petición y revisa que esté bien escrita."], ["Coordina", "Aplicación decide qué pasos hacen falta."], ["Decide", "Dominio aplica las reglas del negocio."], ["Guarda", "Datos lo escribe, y la respuesta sube por el mismo camino."]] },
  ej: { t: "¿Dónde va esta línea?", html: quiz([["Si el pedido pasa de 1,000, el envío es gratis","Dominio","Es una regla del negocio. Sería cierta aunque vendieras por teléfono."],["El correo debe llevar arroba","Presentación","Revisa la forma de lo que se escribió. Si además es regla del negocio, dominio la vuelve a revisar."],["Primero cobra, luego aparta y al final avisa","Aplicación","Es el orden de los pasos, sin decidir nada de cada uno."],["Trae los pedidos de los últimos 30 días","Datos","Es cómo se lee. Quién lo necesita y para qué vive más arriba."]], ["Presentación","Aplicación","Dominio","Datos"]) },
  cod: code("c-cap", `// presentacion/rutas.ts
app.post("/pedidos", async (req, res) => {
  const pedido = await crearPedido(leerCuerpo(req));
  res.status(201).json(pedido);
});

// aplicacion/crear-pedido.ts
export async function crearPedido(datos) {
  const pedido = Pedido.nuevo(datos);
  await guardarPedido(pedido);
  return pedido;
}

// dominio/pedido.ts
export class Pedido {
  static nuevo(datos) {
    if (!datos.piezas.length) throw new Error("Pedido vacío");
    return new Pedido(datos);
  }
}`, "tres archivos", { notas: [[2, 5, "Presentación", "Traduce de HTTP a tu programa y de regreso. No decide nada."], [8, 12, "Aplicación", "Los pasos, uno debajo del otro."], [15, 20, "Dominio", "La regla. No menciona HTTP ni SQL."]] }),
  tip: { t: "Sus variantes", html: tabla(["Variante", "Qué cambia", "Úsala cuando"], [["Tres capas", "Junta aplicación y dominio en una", "Las reglas son pocas"], ["Capas cerradas", "Nadie se salta un nivel", "Quieres orden estricto"], ["Capas abiertas", "Presentación puede leer datos directo", "Hay muchas lecturas simples"], ["Tres niveles", "Cada capa corre en su propio servidor", "Necesitas escalar o aislar por separado"], ["Hexagonal", "Datos depende del dominio, y no al revés", "Las reglas importan más que la base"]]) },
  err: [["Una capa que solo pasa la llamada", "Cuatro archivos para leer un nombre.", "Permite saltarla en lecturas simples."], ["El dominio importa la base de datos", "Las reglas quedaron atadas a una tecnología.", "Pon un contrato en dominio y que datos lo cumpla."], ["Cambiar un campo toca las cuatro capas", "Está ordenado por tecnología y no por tema.", "Agrupa primero por tema, y dentro de cada tema pon las capas."]],
  si: ["Empiezas una aplicación común.", "El equipo es nuevo y conviene algo conocido."], no: ["Es un script de una tarde.", "Las reglas del negocio son muy complejas y van a sobrevivir a la tecnología: mira Hexagonal."],
  rec: ["Cada capa, un trabajo.", "El uso va de arriba hacia abajo.", "Capas ordena el código; niveles reparte servidores."], preg: ["¿Capas y niveles son lo mismo?", "No. Las capas separan el código. Los niveles separan dónde corre. Puedes tener cuatro capas en un solo servidor."], rel: ["hexagonal", "acoplamiento"] },

{ id: "hexagonal", cat: "arquitecturas", tema: "Hexagonal", niv: [["Dificultad", 2], ["Archivos de más", 2], ["Facilidad para probar", 3]],
  hero: ["hexagonal", [["Dominio", "Las reglas del negocio. No conoce a los de abajo."], ["Puertos", "Lo que el dominio ofrece o necesita, escrito como contrato."], ["Adaptadores", "Web, base de datos, mensajes. Se cambian sin subir de piso."]]],
  def: "La <b>arquitectura hexagonal</b> pone las reglas del negocio al centro y conecta todo lo demás por medio de contratos llamados puertos.",
  mas: "También se llama puertos y adaptadores. El hexágono es solo el dibujo: seis lados no significan nada.",
  ana: "Una consola de videojuegos. El juego no sabe qué control o qué televisión conectaste; solo conoce la forma del enchufe.",
  term: [["Puerto", "Un contrato que define el dominio."], ["Adaptador", "La pieza que cumple un puerto con una tecnología concreta."], ["De entrada", "Lo que usa al dominio: una ruta web, una prueba."], ["De salida", "Lo que el dominio usa: una base, un correo."]],
  sin: "Las reglas están mezcladas con SQL. Para probar una hay que levantar una base de datos.", con: "Las reglas piden «guarda esto» por un puerto. En las pruebas lo cumple una lista en memoria.",
  como: { dg: dg("Las flechas apuntan al centro", { w: ["client:web", "web", 60, 60], j: ["component", "prueba", 60, 190], d: ["component", "dominio", 270, 125], p: ["interface", "pedidos", 440, 125], a: ["datastore", "postgres", 610, 60], m: ["object", "memoria", 610, 190] }, [[D, "w", "d"], [D, "j", "d"], [D, "d", "p", "necesita"], [D, "a", "p", "cumple"], [D, "m", "p", "cumple"]], 660), pasos: [["Llega una petición", "El adaptador web lee el cuerpo y llama a un puerto de entrada."], ["Decide el dominio", "Calcula el total y revisa si se puede vender."], ["Pide guardar", "Usa el puerto de salida, sin saber quién está detrás."], ["Traduce el adaptador", "Postgres lo convierte en SQL. Mañana puede ser otro."]] },
  ej: { t: "¿Quién puede importar a quién?", html: `<p>Elige un archivo y luego el que quiere importar. Beto cuida la entrada.</p><div id="arb" class="pisos" role="group" aria-label="Archivos">${[["dominio/", "0", ["pedido.ts", "precio.ts"]], ["puertos/", "1", ["crear-pedido.ts", "pedidos.ts"]], ["adaptadores/", "2", ["web.ts", "postgres.ts"]], ["src/", "3", ["arranque.ts"]]].map(([n, k, l]) => `<div><span>${n}</span>${l.map((x) => `<button type="button" data-arch="${k}">${x}</button>`).join("")}</div>`).join("")}</div><div class="guardia"><div data-caras>${["feliz", "furia", "plan"].map((c) => busto("beto", c)).join("")}</div><div id="arbtx" class="glo" aria-live="polite"></div></div>` },
  cod: code("c-hex", `// puertos/pedidos.ts
export interface Pedidos {
  guardar(p: Pedido): Promise<void>;
  buscar(id: string): Promise<Pedido>;
}

// adaptadores/postgres.ts
export class PedidosPostgres implements Pedidos {
  async guardar(p: Pedido) {
    await sql("insert into pedidos ...", aFila(p));
  }
}

// adaptadores/memoria.ts
export class PedidosMemoria implements Pedidos {
  #datos = new Map();
  async guardar(p: Pedido) {
    this.#datos.set(p.id, p);
  }
}`, "tres archivos", { notas: [[2, 5, "El puerto", "Lo escribe el dominio con sus palabras. Ni una mención a SQL."], [8, 12, "El de verdad", "Aquí vive la traducción entre objetos y filas."], [15, 20, "El de las pruebas", "Cumple lo mismo en memoria. Las pruebas corren en milisegundos."]] }),
  tip: { t: "Sus parientes", html: elige([["Capas", `<p>Cada nivel habla con el de abajo. Es fácil de entender, pero las reglas terminan dependiendo de la base.</p>${dg("Capas", { a: ["component", "pantallas", 60, 60], b: ["component", "reglas", 240, 60], c: ["datastore", "datos", 420, 60] }, [[D, "a", "b"], [D, "b", "c"]], 460)}`], ["Hexagonal", `<p>Los datos dependen de las reglas. Cambias la base sin tocar nada del centro, a cambio de más archivos.</p>${dg("Hexagonal", { a: ["component", "web", 60, 60], b: ["component", "reglas", 240, 60], c: ["datastore", "datos", 420, 60] }, [[D, "a", "b"], [D, "c", "b"]], 460)}`], ["Limpia", `<p>La misma dirección, con más anillos: separa casos de uso y entidades. Ayuda en equipos grandes y sobra en negocios simples.</p>${dg("Limpia", { a: ["component", "web", 60, 60], u: ["usecase", "caso de uso", 240, 60], b: ["class", "entidad", 420, 60] }, [[D, "a", "u"], [D, "u", "b"]], 460)}`]]) },
  err: [["Tenemos puertos para todo", "Hay contratos para cosas que nunca van a cambiar.", "Empieza por la base de datos y los servicios ajenos."], ["El puerto se llama ejecutarSql", "El contrato habla el idioma de la tecnología.", "Nómbralo como lo diría el negocio: buscar pedido."], ["Poco a poco se rompió la regla", "Nadie revisa las importaciones.", "Agrega una revisión automática en cada cambio."]],
  si: ["El negocio tiene reglas que cambian más que la tecnología.", "La misma acción llega por web, por cola y por consola."], no: ["Es un formulario que guarda y lee tablas.", "El proyecto va a vivir tres meses."],
  rec: ["Las reglas al centro, sin conocer a nadie.", "El dominio escribe el contrato; el adaptador lo cumple.", "Se nota el día que cambias una pieza, o escribes una prueba."], preg: ["¿Quién define el puerto de salida, el dominio o la base de datos?", "El dominio. Pide lo que necesita con sus palabras, y la base se adapta."], rel: ["capas", "adaptador"] },

{ id: "saga", cat: "distribuidos", tema: "Saga", niv: [["Dificultad", 3], ["Costo de operarla", 2], ["Difícil de probar", 3]],
  hero: ["saga", [["Paso 1", "Pago cobra y confirma por su cuenta."], ["Paso 2", "Inventario aparta las piezas."], ["Paso 3", "Envío falla: no hay cobertura."], ["El regreso", "Se deshace lo hecho, del último al primero."]]],
  def: "Una <b>saga</b> es una serie de pasos en servicios distintos en la que cada paso trae escrito cómo compensarlo si uno posterior falla.",
  mas: "Existe porque una transacción de base de datos no puede abarcar varios servicios. En vez de deshacer, se compensa.",
  ana: "Un viaje. Reservas vuelo y hotel por separado; si el hotel cancela, llamas para cancelar el vuelo. El cargo no desaparece: te lo devuelven.",
  term: [["Paso", "Un cambio que un servicio confirma solo."], ["Compensación", "La acción que contrarresta un paso ya confirmado."], ["Orquestador", "Quien conoce el orden y dirige."], ["Idempotente", "Que se puede repetir sin efecto doble."]],
  sin: "Se cobra, no hay piezas y nadie devuelve el dinero. Lo descubre el cliente.", con: "El cobro se devuelve solo, y el pedido queda cancelado con su historia completa.", comic: C.comicSaga,
  como: { dg: M.distribuidos.fig, suelto: true, pasos: [["Avanza", "Cada servicio hace su parte y la confirma."], ["Anota", "El director guarda hasta qué paso llegó."], ["Falla", "Un servicio dice que no puede."], ["Compensa", "Se ejecuta el regreso de cada paso hecho, en orden inverso."]] },
  ej: { t: "Compensar no es borrar", html: tabla(["Paso", "Si después falla", "Lo que queda escrito"], [["Cobrar", "Devolver el dinero", "Un cobro y una devolución"], ["Apartar piezas", "Liberarlas", "Dos movimientos de inventario"], ["Agendar envío", "Cancelar la guía", "Una guía cancelada"], ["Mandar el correo", "Mandar otro que lo aclare", "Dos correos. Este no tiene regreso"]]) + `<p class="nota">Por eso el correo va al final: deja para lo último lo que no se puede deshacer.</p>` },
  cod: code("c-saga", `const pasos = [
  { hacer: cobrar,  deshacer: devolver },
  { hacer: apartar, deshacer: liberar },
  { hacer: agendar, deshacer: cancelarGuia },
];

async function comprar(pedido) {
  const hechos = [];
  for (const paso of pasos) {
    try {
      await paso.hacer(pedido);
      hechos.push(paso);
      await guardarAvance(pedido, hechos.length);
    } catch (error) {
      for (const p of hechos.reverse()) {
        await conReintentos(() => p.deshacer(pedido));
      }
      return { ok: false, error };
    }
  }
  return { ok: true };
}`, "comprar.js", { notas: [[1, 5, "La lista", "Hacer y deshacer se escriben juntos. Si no sabes deshacer un paso, lo descubres aquí."], [11, 13, "La bitácora", "Si el proceso muere, al volver sabe en qué iba."], [15, 17, "El regreso", "En orden inverso y con reintentos: deshacer también puede fallar."]] }),
  tip: { t: "Con director o sin director", html: elige([["Orquestada", `<p>Una pieza conoce todos los pasos y los pide en orden. El flujo se lee en un solo lugar, pero si ella se detiene, se detiene todo.</p>${dg("Saga orquestada", { o: ["component", "director", 60, 120], a: ["external", "pago", 330, 20], b: ["component", "inventario", 330, 120], c: ["external", "envío", 330, 220] }, [[S, "o", "a", "cobrar"], [S, "o", "b", "apartar"], [S, "o", "c", "agendar"]], 380)}`], ["Coreografiada", `<p>Cada servicio escucha al anterior y avisa cuando termina. Nadie manda, pero para entender el flujo hay que leer cuatro repositorios.</p>${dg("Saga coreografiada", { a: ["component", "pedido", 60, 20], b: ["external", "pago", 330, 20], c: ["component", "inventario", 330, 200], d: ["external", "envío", 60, 200] }, [[A, "a", "b", "creado"], [A, "b", "c", "cobrado"], [A, "c", "d", "apartado"]], 380)}`]]) },
  err: [["Devolvimos el dinero dos veces", "El reintento repitió una devolución que sí había llegado.", "Una clave única por operación, y el servicio ignora las repetidas."], ["El pedido apareció y luego desapareció", "Mientras corre la saga, los demás ven pasos a medias.", "Muestra «procesando» hasta que termine."], ["Quedó a la mitad y nadie se enteró", "Una compensación falló y no había a quién avisar.", "Un estado «necesita ayuda» y una alerta para una persona."]],
  si: ["Una operación toca varios servicios con su propia base.", "Puedes compensar cada paso."], no: ["Todo vive en una sola base: usa una transacción.", "Un paso no tiene regreso y no puede ir al final."],
  rec: ["No deshace: compensa.", "Se regresa en orden inverso.", "Cada paso debe poder repetirse sin daño."], preg: ["¿En qué se diferencia de una transacción ACID?", "Cada paso queda confirmado y visible desde que se hace. No hay aislamiento: otros pueden ver la compra a medias."], rel: ["acid", "observer"] },

/* ================= seguridad ================= */
{ id: "vulnerabilidades", comic: C.comicVul, cat: "ataques", tema: "Tipos de vulnerabilidades", niv: [["Dificultad", 1], ["Importancia", 3], ["Conocimiento previo", 1]],
  hero: ["vulnerabilidades", [["Puerta abierta", "Falta revisar permisos: cualquiera entra al cuarto de otro."], ["Ventana sin seguro", "Lo que escribe una persona se ejecuta como orden."], ["Caja ajena", "Una librería de terceros trae el problema adentro."], ["Alguien de casa", "Una persona con acceso cae en un engaño."]]],
  def: "Una <b>vulnerabilidad</b> es una debilidad que permite hacer algo que no debería poderse. Un <b>ataque</b> es cuando alguien la aprovecha.",
  mas: "La mayoría no son trucos geniales. Son cosas olvidadas: un permiso que no se revisó, una actualización pendiente, una llave en el lugar equivocado.",
  ana: "Revisar una casa antes de salir de viaje. No piensas en un ladrón de película, sino en la ventana que siempre se queda abierta.",
  term: [["Vulnerabilidad", "La debilidad."], ["Amenaza", "Quién o qué podría aprovecharla."], ["Riesgo", "Qué tan probable es y cuánto dolería."], ["Superficie de ataque", "Todo lo que alguien de fuera puede tocar."], ["CVE", "El número con el que se registra una vulnerabilidad conocida."]],
  sin: "Se arregla lo último que salió en las noticias y se olvida lo de siempre.", con: "Recorres la lista por zonas y cierras primero lo que más duele.",
  como: { dg: dg("Dónde se puede entrar", { p: ["actor", "persona", 50, 110], w: ["client:web", "navegador", 200, 110], a: ["component", "aplicación", 370, 110], l: ["package", "librerías", 370, 230], d: ["datastore", "datos", 550, 110], e: ["auth", "permisos", 370, 0] }, [[S, "p", "w", "engaño"], [S, "w", "a", "entrada"], [S, "a", "d", "consulta"], [D, "a", "l", "confía"], [S, "a", "e", "revisa"]], 600), pasos: [["Lista lo que se puede tocar", "Formularios, rutas, archivos que se suben, correos, librerías."], ["Pregunta qué pasaría", "¿Y si aquí escriben una orden? ¿Y si cambian este número?"], ["Ordena por daño", "Primero lo fácil de aprovechar que expone datos de muchos."], ["Cierra y vigila", "Arregla, agrega una prueba y deja registro."]] },
  ej: { t: "¿Qué tipo es?", html: quiz([["Cambio /facturas/100 por /facturas/101 y veo la de otra empresa","Control de acceso roto","El servidor revisó que hubiera sesión, pero no que esa factura fuera tuya.",["Posible inyección","Control de acceso roto","XSS"],"nia","panico"],["El buscador falla cuando escribo una comilla","Posible inyección","El texto está llegando a la consulta como parte de la orden.",["Posible inyección","Mala configuración","Autenticación débil"],"alex","plan"],["Un comentario muestra una ventana a todo el que lo lee","XSS","La página guardó código y lo ejecuta en el navegador de los demás.",["Control de acceso roto","Mala configuración","XSS"],"vera","uff"],["Alguien prueba mil contraseñas por minuto y nadie se entera","Autenticación débil","Falta un límite de intentos, un segundo factor y una alerta.",["Autenticación débil","XSS","Posible inyección"],"beto","furia"],["La copia de seguridad está en un enlace público","Mala configuración","El programa está bien. El permiso del almacenamiento, no.",["Control de acceso roto","Autenticación débil","Mala configuración"],"alex","panico"]], []) },
  tip: { t: "Mapa por dónde entran", html: tabla(["Por dónde", "Nombre", "Qué pasa", "Primera defensa"], [["Entrada", "Inyección SQL", "Un texto se vuelve orden para la base", "Consultas con parámetros"], ["Entrada", "XSS", "Un texto se vuelve código en otro navegador", "Escapar al mostrar"], ["Entrada", "Inyección de prompt", "Un documento le da órdenes a un agente de IA", "Permisos por herramienta y aprobación"], ["Permisos", "Acceso roto", "Se ve o cambia lo ajeno", "Revisar dueño en el servidor"], ["Permisos", "CSRF", "Otro sitio usa tu sesión", "Cookies SameSite y token"], ["Permisos", "SSRF", "Tu servidor visita adonde no debe", "Lista de destinos permitidos"], ["Identidad", "Relleno de credenciales", "Prueban contraseñas filtradas", "Segundo factor y límite"], ["Personas", "Phishing", "Entregan la llave engañadas", "Passkeys y verificación"], ["Terceros", "Cadena de suministro", "Una librería viene alterada", "Versiones fijas y revisión"], ["Red", "Intermediario", "Alguien lee o cambia el tráfico", "HTTPS en todo"], ["Capacidad", "Denegación de servicio", "Tantas peticiones que nadie entra", "Límites y CDN"], ["Memoria", "Desbordamiento", "Se escribe fuera del espacio reservado", "Lenguajes y revisiones seguras"]]) },
  err: [["Nadie nos va a atacar, somos chicos", "Casi todos los ataques son automáticos y prueban a todos.", "Cierra lo básico: actualizaciones, segundo factor y respaldos."], ["Lo validamos en el formulario", "Quien ataca no usa tu formulario.", "Valida y revisa permisos en el servidor, siempre."], ["Pasamos la auditoría en enero", "El código cambió desde entonces.", "Revisa dependencias y permisos en cada entrega."]],
  si: ["Recorre esta lista antes de publicar algo que use más gente.", "Actualiza las librerías y activa el segundo factor."], no: ["Confiar en que nadie va a mirar.", "Probar en un sistema ajeno sin permiso: es ilegal. Practica en un entorno propio o hecho para eso."],
  rec: ["Vulnerabilidad es la debilidad; ataque, aprovecharla.", "Nunca confíes en lo que llega de fuera.", "Los permisos se revisan en el servidor, dato por dato."], preg: ["¿Usar HTTPS te protege de una inyección SQL?", "No. HTTPS protege el camino. La orden maliciosa llega cifrada, intacta y directo a tu aplicación."], rel: ["inyeccion-sql", "http"] },

{ id: "inyeccion-sql", cat: "ataques", tema: "Inyección SQL", niv: [["Dificultad", 1], ["Daño posible", 3], ["Costo de evitarla", 1]],
  hero: ["sql", [["Formulario", "Pide un nombre y acepta cualquier texto."], ["El texto", "Trae una orden escondida después del nombre."], ["Sin revisión", "La aplicación pega el texto dentro de la consulta."], ["La base", "No distingue el dato de la orden y entrega de más."]]],
  def: "La <b>inyección SQL</b> ocurre cuando el texto que escribe una persona termina formando parte de la consulta, y la base de datos lo ejecuta como una orden.",
  mas: "Es de las más viejas y sigue apareciendo. Se evita por completo con una costumbre: mandar la consulta y los datos por separado.",
  ana: "Un cheque con espacio de sobra. Si dejas hueco después de la cantidad, alguien puede escribir más.",
  term: [["Consulta", "La orden que recibe la base de datos."], ["Concatenar", "Pegar textos para formar uno solo. Aquí nace el problema."], ["Parámetro", "Un hueco marcado donde va el dato, y que nunca se lee como orden."], ["Consulta preparada", "La que se manda con sus parámetros aparte."]],
  sin: "Escriben una comilla y una condición siempre cierta. La consulta devuelve a todos los clientes.", con: "El mismo texto se busca tal cual. No hay ningún cliente que se llame así.", comic: C.comicSql,
  como: { dg: dg("Dos caminos para el mismo texto", { p: ["actor", "persona", 50, 110], a: ["component", "aplicación", 220, 110], x: ["datastore", "base, texto pegado", 480, 30], y: ["datastore", "base, con parámetro", 480, 190] }, [[S, "p", "a", "ana' OR '1'='1"], [S, "a", "x", "una sola frase"], [S, "a", "y", "orden y dato aparte"]], 560), pasos: [["Escribe", "Alguien manda un texto con una comilla y algo más."], ["Se pega", "El programa lo une a la consulta, y la comilla cierra el dato antes de tiempo."], ["Se ejecuta", "Lo que sigue ya no es un nombre: es parte de la orden."], ["Se evita", "Con parámetros, la base recibe la orden primero y el texto después, solo como dato."]] },
  ej: { t: "El mismo texto en las dos versiones", html: `<div class="inj"><label class="cam" for="injq">Nombre que escribe la persona</label><div class="tabs" role="group" aria-label="Textos de ejemplo"><button type="button" data-inj="ana" aria-pressed="true">ana</button><button type="button" data-inj="O'Hara" aria-pressed="false">O'Hara</button><button type="button" data-inj="ana' OR '1'='1" aria-pressed="false">ana' OR '1'='1</button></div><input id="injq" type="text" value="ana" maxlength="40" autocomplete="off" spellcheck="false"><div class="dos"><div><h4>Texto pegado</h4><pre class="pre" id="inj1"></pre><p id="inj1t" class="lectura"></p></div><div><h4>Con parámetro</h4><pre class="pre" id="inj2"></pre><p id="inj2t" class="lectura"></p></div></div></div><p class="nota">Es una simulación con tres clientes inventados. Nada sale de esta página.</p>` },
  cod: `<h3>Mal: el texto se vuelve orden</h3>${code("c-inj1", `const q = "select * from clientes where nombre = '" + nombre + "'";
const filas = await db.query(q);`, "buscar.js", { notas: [[1, 1, "El hueco", "Una comilla en <code>nombre</code> cierra el dato y abre la puerta."]] })}<h3>Bien: el dato viaja aparte</h3>${code("c-inj2", `const filas = await db.query(
  "select * from clientes where nombre = $1",
  [nombre],
);`, "buscar.js", { notas: [[2, 2, "La orden", "Ya está completa. <code>$1</code> marca dónde va el dato."], [3, 3, "El dato", "La base nunca lo lee como instrucción, diga lo que diga."]] })}`,
  tip: { t: "Formas que toma", html: tabla(["Tipo", "Cómo se nota", "Ejemplo"], [["A la vista", "La página muestra datos de más", "Un buscador que lista a todos"], ["Por errores", "El mensaje de error revela tablas", "Un detalle técnico en pantalla"], ["Ciega", "No se ve nada, pero cambia la respuesta o el tiempo", "La página tarda cinco segundos si la condición es cierta"], ["De segundo paso", "El texto se guarda bien y hace daño después", "Un reporte que reutiliza el nombre pegándolo"]]) },
  err: [["Le quitamos las comillas al texto", "Siempre queda una forma que no previste, y además rompes a O'Hara.", "No limpies: separa la orden del dato."], ["Usamos un ORM, estamos cubiertos", "Casi todos permiten escribir SQL a mano, y ahí vuelve.", "Busca esas partes y ponles parámetros."], ["Necesito elegir la columna para ordenar", "Los nombres de columna no pueden ser parámetros.", "Compara contra una lista fija de columnas permitidas."]],
  si: ["Usa parámetros siempre que un dato entre a una consulta, también si viene de tu propia base.", "Donde no se puedan usar, compara contra una lista de valores permitidos."], no: ["Pegar textos para armar consultas, aunque el dato parezca inofensivo.", "Mostrar en pantalla el error que devuelve la base."],
  rec: ["El problema es pegar textos, no la comilla.", "Orden por un lado, dato por el otro.", "Además, la cuenta de la base debe tener solo los permisos que usa."], preg: ["Una cuenta de base de datos con solo lectura, ¿evita la inyección?", "No la evita, pero limita el daño: podrán leer, no borrar. Es una segunda barrera, no la primera."], rel: ["vulnerabilidades", "acid"] },

/* ================= inteligencia artificial ================= */
{ id: "atencion", cat: "modelos", tema: "Atención", niv: [["Dificultad", 3], ["Importancia", 3], ["Costo al crecer el texto", 3]],
  hero: ["atencion", [["La palabra que pregunta", "«bebió» busca de quién y de qué se trata."], ["A quién mira", "Se fija en «gato»: es quien bebe."], ["Y también lejos", "Conecta con «sed», aunque está al final."]]],
  def: "La <b>atención</b> es el mecanismo con el que un modelo decide, para cada palabra, cuánto importa cada una de las demás.",
  mas: "Es la pieza central de los transformers, la arquitectura detrás de casi todos los modelos de lenguaje actuales.",
  ana: "Una mesa con mucha gente. Cuando alguien dice «ella», volteas a ver a la persona de la que hablaban.",
  term: [["Consulta", "Lo que busca una palabra."], ["Clave", "Lo que cada palabra ofrece."], ["Valor", "La información que entrega si la eligen."], ["Peso", "Cuánta atención recibe, de 0 a 1. Todos suman 1."], ["Cabeza", "Una de varias atenciones a la vez, cada una con su propio criterio."]],
  sin: "Los modelos anteriores leían en fila y al llegar al final ya habían olvidado el principio.", con: "Cada palabra puede mirar directo a cualquier otra, esté cerca o lejos.",
  como: { dg: dg("De palabras a mezcla", { a: ["object", "palabra", 50, 100], q: ["component", "consulta", 200, 20], k: ["component", "claves", 200, 100], v: ["component", "valores", 200, 180], s: ["action", "comparar", 380, 60], m: ["action", "mezclar", 550, 120] }, [["data", "a", "q"], ["data", "a", "k"], ["data", "a", "v"], ["data", "q", "s"], ["data", "k", "s"], ["data", "s", "m", "pesos"], ["data", "v", "m"]], 600), pasos: [["Pregunta", "Cada palabra genera una consulta, una clave y un valor."], ["Compara", "La consulta de una se compara con la clave de todas."], ["Reparte", "Los parecidos se convierten en pesos que suman 1."], ["Mezcla", "La palabra se queda con una mezcla de valores según esos pesos."]] },
  ej: { t: "Toca una palabra", html: M.modelos.fig.replace("<h4>Atención</h4>", "").replace('<p class="peq">Toca una palabra para ver a cuáles mira.</p>', "") },
  cod: code("c-ate", `function atencion(consulta, claves, valores) {
  const escala = Math.sqrt(consulta.length);
  const puntos = claves.map((c) => punto(consulta, c) / escala);

  const e = puntos.map(Math.exp);
  const total = e.reduce((a, b) => a + b);
  const pesos = e.map((x) => x / total);

  return mezcla(valores, pesos);
}`, "atencion.js", { notas: [[2, 3, "Comparar", "Qué tanto se parece la consulta a cada clave. La escala evita números enormes."], [5, 7, "Repartir", "Los vuelve pesos positivos que suman 1."], [9, 9, "Mezclar", "Mucho de lo importante y poco del resto."]] }),
  tip: { t: "Variantes", html: tabla(["Tipo", "Quién mira a quién", "Dónde se usa"], [["Propia", "Un texto se mira a sí mismo", "Entender una frase"], ["Causal", "Cada palabra solo mira hacia atrás", "Generar texto"], ["Cruzada", "Un texto mira a otro", "Traducir, describir imágenes"], ["De varias cabezas", "Muchas a la vez, cada una distinta", "Casi todos los modelos"]]) },
  err: [["Ya sé por qué contestó eso: vi la atención", "Los pesos muestran hacia dónde miró, no el razonamiento completo.", "Úsalos como pista, no como explicación."], ["Le paso todo el libro y que él decida", "Comparar todas con todas crece con el cuadrado del largo, y lo importante se diluye.", "Manda solo lo que hace falta."]],
  si: ["Quieres entender por qué el contexto largo cuesta más.", "Vas a ajustar o elegir modelos."], no: ["Solo vas a usar una API: basta con saber qué le mandas."],
  rec: ["Cada palabra decide a cuáles mirar.", "Los pesos suman 1.", "El doble de texto cuesta cerca de cuatro veces más comparaciones."], preg: ["Al generar texto, ¿por qué una palabra no puede mirar hacia adelante?", "Porque lo que sigue todavía no existe. Durante el entrenamiento se tapa para que no haga trampa."], rel: ["coseno", "harness"] },

{ id: "coseno", cat: "modelos", tema: "Similitud de coseno", niv: [["Dificultad", 2], ["Costo de calcularla", 1], ["Se malinterpreta", 3]],
  hero: ["coseno", [["Frase A", "«Mi gato no quiere comer»."], ["Frase B", "«El perro dejó su plato». Apunta casi igual."], ["Frase C", "«Se descompuso el camión». Apunta a otro lado."]]],
  def: "La <b>similitud de coseno</b> mide qué tan parecida es la dirección de dos vectores. Da 1 si apuntan igual, 0 si no tienen relación y -1 si son opuestos.",
  mas: "Sirve para comparar textos: un modelo convierte cada frase en un vector, y las que hablan de lo mismo apuntan hacia el mismo lado.",
  ana: "Dos personas señalando con el dedo. Importa hacia dónde apuntan, no qué tan largo es su brazo.",
  term: [["Vector", "Una lista de números que se puede ver como una flecha."], ["Embedding", "El vector que representa el significado de un texto."], ["Producto punto", "Multiplicar número por número y sumar."], ["Norma", "El largo de la flecha."]],
  sin: "Buscas «mascota sin apetito» y no aparece «mi gato no quiere comer», porque no comparten palabras.", con: "Las dos frases apuntan al mismo lado y se encuentran.",
  como: { dg: dg("De dos frases a un número", { a: ["object", "frase A", 50, 30], b: ["object", "frase B", 50, 150], m: ["ai:embedding", "modelo", 220, 90], c: ["action", "coseno", 400, 90], n: ["object", "0.99", 550, 90] }, [["data", "a", "m"], ["data", "b", "m"], ["data", "m", "c", "vectores"], ["data", "c", "n"]], 600), pasos: [["Convierte", "Cada frase pasa por un modelo y sale como vector."], ["Multiplica", "Número por número, y suma: es el producto punto."], ["Divide entre los largos", "Así solo queda la dirección."], ["Lee", "Cerca de 1, hablan de lo mismo."]] },
  ej: { t: "Gira la flecha y luego haz la cuenta", html: `${X.COSENO.replace(/<h4>.*?<\/h4>/, "")}<h3>La cuenta, renglón por renglón</h3><p>Cuatro números por frase para que quepa en pantalla. Un modelo real usa cientos o miles.</p><div class="cta"><div class="cta-s"><div id="fr1" role="group" aria-label="Primera frase"></div><div id="fr2" role="group" aria-label="Segunda frase"></div></div><div id="ctar" aria-live="polite"></div></div><p class="nota">Valores inventados para poder seguir la suma.</p>` },
  cod: code("c-cos", `function coseno(a, b) {
  let punto = 0;
  let largoA = 0;
  let largoB = 0;

  for (let i = 0; i < a.length; i++) {
    punto += a[i] * b[i];
    largoA += a[i] ** 2;
    largoB += b[i] ** 2;
  }

  return punto / Math.sqrt(largoA * largoB);
}`, "coseno.js", { notas: [[6, 7, "Coincidencias", "Suma mucho cuando las dos frases son fuertes en lo mismo."], [8, 10, "Los largos", "Qué tan larga es cada flecha."], [12, 13, "El ajuste", "Al dividir entre los largos solo queda la dirección, de 1 a -1."]] }),
  tip: { t: "Tres medidas parecidas", html: tabla(["Medida", "Qué mira", "Cuándo conviene"], [["Coseno", "Solo la dirección", "Textos de largos distintos"], ["Producto punto", "Dirección y largo", "Si los vectores ya miden 1: da lo mismo y cuesta menos"], ["Distancia euclidiana", "Qué tan lejos quedan las puntas", "Con vectores de largo 1 ordena igual que el coseno"]]) },
  err: [["Salió 0.82, entonces es correcto", "Mide parecido, no verdad. «El pago pasó» y «el pago no pasó» quedan cerquísima.", "Usa un segundo modelo que lea las dos frases."], ["Pusimos el límite en 0.8 y no filtra", "Cada modelo reparte sus números distinto.", "Elige el límite con ejemplos tuyos ya calificados."], ["Cambiamos de modelo y todo empeoró", "Los vectores de dos modelos no se pueden comparar.", "Vuelve a calcular todo el índice al cambiar."]],
  si: ["Buscas por significado y no por palabra exacta.", "Agrupas textos parecidos o quitas casi repetidos."], no: ["Buscas un código, un nombre o un número exacto.", "Necesitas saber si algo es verdad."],
  rec: ["Compara direcciones, no largos.", "Parecido no significa correcto.", "El límite se elige con tus datos."], preg: ["Repites tres veces la misma frase en un texto. ¿Cambia mucho el coseno?", "Poco. La flecha puede crecer, pero sigue apuntando casi al mismo lado."], rel: ["reordenamiento", "atencion"] },

{ id: "reordenamiento", comic: C.comicRer, cat: "recuperacion", tema: "Reordenamiento", niv: [["Dificultad", 1], ["Tiempo que agrega", 2], ["Mejora esperada", 3]],
  hero: ["rag", [["Pregunta", "Entra tal como la escribe la persona."], ["Índice", "Se abre el cajón más parecido y salen veinte fichas."], ["Segundo lector", "Compara cada ficha con la pregunta, una por una."], ["Agente", "Recibe cinco buenas en vez de veinte regulares."]]],
  def: "El <b>reordenamiento</b> es un segundo paso de búsqueda: un modelo lee cada resultado junto con la pregunta y los acomoda por utilidad.",
  mas: "La primera búsqueda es rápida y aproximada. La segunda es lenta y precisa, y por eso solo revisa a los finalistas.",
  ana: "Una contratación. Primero filtras cien currículums en minutos y después entrevistas a cinco.",
  term: [["Recuperar", "Traer candidatos del índice."], ["Reranker", "El modelo que califica pregunta y ficha juntas."], ["Corte", "Cuántas fichas pasan al modelo final."], ["RAG", "Darle al modelo documentos tuyos antes de que conteste."]],
  sin: "La ficha correcta llegó en el lugar 7 y solo pasaron 5. El modelo contesta sin ella.", con: "El segundo lector la sube al primer lugar.",
  como: { dg: dg("Dos pasadas", { p: ["object", "pregunta", 50, 90], i: ["ai:vector-store", "índice", 210, 90], r: ["ai:judge", "segundo lector", 390, 90], m: ["ai:llm", "modelo", 570, 90] }, [["retrieve", "p", "i", "busca"], ["data", "i", "r", "20 fichas"], ["data", "r", "m", "5 fichas"]], 620), pasos: [["Trae de más", "El índice devuelve veinte candidatos en milisegundos."], ["Lee en pareja", "El segundo lector ve la pregunta y la ficha al mismo tiempo."], ["Califica", "Cada pareja recibe un puntaje."], ["Corta", "Pasan solo las mejores, y ninguna por debajo del límite."]] },
  ej: { t: "¿Puedo devolver un producto ya abierto?", html: `<p>A la izquierda el orden del índice; a la derecha, el del segundo lector. Mueve el corte.</p><label class="cam" for="corte">Fichas que recibe el modelo: <b id="corn"></b></label><input id="corte" type="range" min="1" max="8" value="3"><div id="rer" class="rer"></div><p id="rertx" class="lectura" aria-live="polite"></p><p class="nota">Puntajes inventados para el ejemplo.</p>` },
  cod: code("c-rer", `const ficha = (h) => h.texto;

async function contexto(pregunta) {
  const veinte = await indice.buscar(pregunta, { k: 20 });
  const notas = await lector.calificar(pregunta, veinte.map(ficha));

  return veinte
    .map((h, i) => ({ ...h, nota: notas[i] }))
    .sort((a, b) => b.nota - a.nota)
    .filter((h) => h.nota > LIMITE)
    .slice(0, 5);
}`, "contexto.js", { notas: [[4, 5, "Dos lecturas", "Lo que no entra en las veinte ya no se recupera."], [7, 12, "El corte", "El límite evita rellenar con fichas malas: es mejor mandar dos buenas que cinco dudosas."]] }),
  tip: { t: "Por qué el segundo acierta más", html: elige([["Leer por separado", `<p>Pregunta y ficha se vuelven vectores sin verse. Es rápido porque las fichas ya estaban calculadas, pero pierde detalles.</p>${dg("Leer por separado", { p: ["object", "pregunta", 60, 20], f: ["object", "ficha", 60, 150], e: ["ai:embedding", "vectores", 250, 85], c: ["component", "coseno", 440, 85] }, [["data", "p", "e"], ["data", "f", "e"], ["data", "e", "c"]], 480)}`], ["Leer juntas", `<p>Un modelo lee el par completo. Distingue «abierto» de «sin abrir», y solo alcanza para decenas.</p>${dg("Leer juntas", { p: ["object", "pregunta", 60, 20], f: ["object", "ficha", 60, 150], e: ["ai:judge", "lector", 250, 85], c: ["component", "puntaje", 440, 85] }, [["data", "p", "e"], ["data", "f", "e"], ["data", "e", "c"]], 480)}`]]) },
  err: [["Agregamos el lector y nada cambió", "La ficha correcta no venía entre las veinte.", "Mide primero si llega. Reordenar no inventa fichas."], ["Ahora tarda el doble", "Le mandan cien fichas de una página cada una.", "Menos fichas, más cortas, y un tiempo máximo."], ["Cinco fichas que dicen lo mismo", "El lector premia por igual a las repetidas.", "Quita las casi iguales antes de cortar."]],
  si: ["La ficha buena aparece, pero abajo.", "El orden pesa: solo mandas unas cuantas."], no: ["La ficha buena ni siquiera aparece: arregla la búsqueda.", "Cada milisegundo cuenta y los resultados ya son buenos."],
  rec: ["Primero rápido y amplio, luego lento y preciso.", "Solo ordena lo que ya llegó.", "Mejor pocas fichas buenas que muchas regulares."], preg: ["¿Por qué no usar el segundo lector con todo el índice?", "Porque lee pareja por pareja. Con un millón de fichas serían un millón de lecturas por pregunta."], rel: ["coseno", "trazas"] },

{ id: "harness", cat: "agentes", tema: "Harness de agente", niv: [["Dificultad", 3], ["Costo por tarea", 3], ["Control que ganas", 3]],
  hero: ["harness", [["Modelo", "Decide el siguiente paso."], ["Herramientas", "Lo que puede tocar, con nombre y límites."], ["Memoria", "Lo que sobrevive a la sesión."], ["Contexto", "La hoja que lee en cada vuelta."], ["Permisos", "Detiene una acción hasta que alguien la apruebe."], ["Registro", "Cada vuelta queda anotada."]]],
  def: "El <b>harness</b> es todo el programa que rodea a un modelo de lenguaje para que pueda trabajar: herramientas, contexto, memoria, permisos y registro.",
  mas: "El modelo solo escribe texto. Leer un archivo, detenerse a tiempo o pedir permiso lo hace el harness. Juntos forman un agente.",
  ana: "El cerebro y el puesto de trabajo. Una persona brillante sin escritorio, llaves ni teléfono no resuelve mucho.",
  term: [["Agente", "Un modelo con un harness que lo deja actuar en varios pasos."], ["Herramienta", "Una función que el modelo puede pedir."], ["Vuelta", "Un ciclo: leer, decidir, actuar."], ["Ventana de contexto", "Cuánto puede leer el modelo de una vez."]],
  sin: "El modelo describe con detalle lo que haría, y no lo hace.", con: "Pide una herramienta, el harness la ejecuta y le regresa el resultado.", comic: C.comicHarness,
  como: { dg: dg("Una vuelta", { u: ["actor", "persona", 50, 100], h: ["ai:orchestrator", "harness", 220, 100], m: ["ai:llm", "modelo", 400, 20], g: ["ai:guardrail", "permisos", 400, 100], t: ["ai:tool", "herramienta", 570, 100], r: ["datastore", "registro", 400, 190] }, [[S, "u", "h", "tarea"], [S, "h", "m", "contexto"], [S, "h", "g", "acción"], [S, "g", "t", "si pasa"], [A, "h", "r"]], 630), pasos: [["Arma la hoja", "Junta instrucciones, historial y resultados."], ["Pregunta al modelo", "Contesta con texto o pide una herramienta."], ["Revisa y ejecuta", "Pasa por permisos y luego se usa la herramienta."], ["Regresa el resultado", "Se agrega a la hoja y empieza otra vuelta."], ["Se detiene", "Cuando ya no pide nada o se acaban las vueltas."]] },
  ej: { t: "Reparte la ventana de contexto", html: `<p>Imagina una mesa con espacio fijo de 200 mil tokens. Mueve cada parte y mira qué pasa cuando se llena.</p><div class="mesa"><div id="mesab" class="mesa-b" role="img" aria-label="Ocupación del contexto"></div><div class="mesa-c">${[["Instrucciones", 8, 40], ["Herramientas", 22, 80], ["Notas", 20, 80], ["Historial", 70, 160], ["Resultados", 40, 120]].map(([t, v, m], i) => `<div><label for="ms${i}"><i class="ms${i}"></i>${t}</label><input id="ms${i}" data-ms="${i}" type="range" min="0" max="${m}" value="${v}"><b id="msv${i}"></b></div>`).join("")}</div></div><p id="mesatx" class="lectura" aria-live="polite"></p>` },
  cod: code("c-har", `async function trabajar(tarea) {
  const mesa = await contexto.empezar(tarea);

  for (let vuelta = 0; vuelta < MAXIMO; vuelta++) {
    const paso = await modelo.generar(mesa.hoja());
    registro.anotar(vuelta, paso);
    if (!paso.llamadas.length) return paso.texto;

    for (const llamada of paso.llamadas) {
      const permiso = await permisos.revisar(llamada);
      const salida = permiso.ok ? await herramientas.usar(llamada) : permiso.motivo;
      mesa.agregar(llamada, salida);
    }
    if (mesa.llena()) await mesa.resumir();
  }
  throw new Error("Se acabaron las vueltas");
}`, "harness.js", { notas: [[4, 7, "Decidir", "Con un máximo de vueltas. Si no pide herramientas, terminó."], [9, 13, "Actuar", "Un «no» también vuelve como resultado: el modelo lo lee y busca otro camino."], [14, 16, "Hacer lugar", "Se resume antes de que se desborde."]] }),
  tip: { t: "Del más simple al más suelto", html: elige([["Cadena fija", `<p>Los pasos están escritos y el modelo solo llena cada uno. Es barata y predecible, y no sabe qué hacer con lo inesperado.</p>${dg("Cadena fija", { a: ["ai:prompt", "extraer", 60, 60], b: ["ai:prompt", "revisar", 250, 60], c: ["ai:prompt", "escribir", 440, 60] }, [[S, "a", "b"], [S, "b", "c"]], 480)}`], ["Un agente", `<p>El modelo elige herramientas hasta terminar. Resuelve lo que no previste; cada vuelta cuesta.</p>${dg("Un agente", { a: ["ai:agent", "agente", 60, 80], b: ["ai:tool", "buscar", 350, 20], c: ["ai:tool", "escribir", 350, 140] }, [["tool", "a", "b"], ["tool", "a", "c"]], 400)}`], ["Con ayudantes", `<p>Reparte partes a otros agentes, cada uno con su propia ventana. Aguanta tareas largas, y se pierden detalles en los resúmenes.</p>${dg("Agente con ayudantes", { a: ["ai:orchestrator", "director", 60, 80], b: ["ai:agent", "investiga", 350, 20], c: ["ai:agent", "revisa", 350, 140] }, [["delegate", "a", "b"], ["delegate", "a", "c"]], 400)}`]]) },
  err: [["Gastó toda la noche dando vueltas", "No había máximo de vueltas ni de gasto.", "Pon los dos límites desde el primer día."], ["Borró lo que no debía", "Tenía permiso para todo.", "Pide aprobación en lo que no tiene regreso."], ["A media tarea olvidó qué hacía", "El historial llenó la ventana.", "Resume a tiempo y guarda el objetivo aparte."]],
  si: ["La tarea necesita varios pasos y no sabes cuáles.", "Hay herramientas que usar."], no: ["Siempre son los mismos tres pasos: escríbelos.", "Una sola respuesta basta."],
  rec: ["El modelo decide; el harness hace.", "Todo agente necesita freno, permisos y registro.", "El contexto es un espacio que se administra."], preg: ["Cambias a un modelo mejor y el agente sigue fallando igual. ¿Dónde miras?", "En el harness: qué ve en su contexto, qué tan claras son las herramientas y qué errores recibe de vuelta."], rel: ["adaptador", "trazas"] },

{ id: "adaptador", cat: "plataforma", tema: "Adaptador de proveedores", niv: [["Dificultad", 2], ["Tiempo que agrega", 1], ["Libertad que ganas", 3]],
  hero: ["adaptador", [["Tu aplicación", "Un solo cable y siempre la misma forma de pedir."], ["Adaptador", "Traduce, reintenta y anota."], ["Proveedores", "Cada uno con su enchufe distinto."]]],
  def: "Un <b>adaptador de proveedores</b> es una capa que te da una sola forma de llamar a modelos de IA, sin importar qué empresa los ofrece.",
  mas: "Es el equivalente a un ORM: escribes una vez y él habla el idioma de cada proveedor. Cambias la llave y el nombre, no tu código.",
  ana: "El adaptador de viaje. Tu cargador es el mismo; cambia la pieza que entra en la pared.",
  term: [["Proveedor", "La empresa que ofrece el modelo por una API."], ["Contrato", "La forma única de pedir y recibir en tu código."], ["Papel", "Un nombre tuyo, como «preciso», que se convierte en un modelo."], ["Respaldo", "El proveedor que contesta si el primero falla."]],
  sin: "Cambiar de modelo toca los mensajes, las herramientas, los errores y el cálculo de costo.", con: "Cambias un renglón de configuración.", comic: C.comicAdaptador,
  como: { dg: X.DG_ADAPTADOR, pasos: [["Pides con tu contrato", "Mensajes y herramientas con tus propios nombres."], ["Elige proveedor", "El papel pedido se convierte en un modelo y una llave."], ["Traduce y manda", "Acomoda cada campo como lo quiere ese proveedor."], ["Normaliza", "La respuesta regresa a tu forma de siempre, con su costo anotado."]], extra: `<h3>Sus siete partes</h3>${explora(X.DESPIECE, [["Contrato", "La única forma que ve tu aplicación.", "Tu petición", "La misma, ya revisada", "Cada pantalla habla el idioma de un proveedor."], ["Enrutador", "Convierte un papel en proveedor y modelo.", "El papel pedido", "Proveedor, modelo y respaldo", "El nombre del modelo queda escrito en cuarenta archivos."], ["Llaves", "Busca la llave correcta, la usa y la suelta.", "Quién pregunta", "Una llave que nunca se imprime", "Un cliente consume la cuota de otro."], ["Traductor", "Acomoda cada campo y avisa si algo no se puede.", "La petición común", "El cuerpo exacto", "Las imágenes desaparecen sin error."], ["Cliente", "Manda, espera, reintenta y corta a tiempo.", "Cuerpo y llave", "Respuesta o error clasificado", "Una petición colgada detiene la pantalla."], ["Normalizador", "Regresa la respuesta a tu forma.", "La respuesta del proveedor", "Tu respuesta de siempre", "Sumas los tokens de tres maneras."], ["Registro", "Anota tiempo, tokens y costo, sin llaves ni datos privados.", "Todo lo anterior", "Un tramo de la traza", "La factura llega y nadie la explica."]], "alto")}` },
  ej: { t: "Cambia el proveedor, no tu código", html: `${X.CODIGO}<h3>Apaga un proveedor</h3><div class="abre-lado inv">${M.plataforma.fig}<div class="txt">${M.plataforma.txt.replace(/<h4>.*?<\/h4>/, "")}</div></div>` },
  cod: `<h3>El contrato que cumple cada adaptador</h3>${X.CONTRATO}`,
  tip: { t: "Qué traduce, campo por campo", html: X.CAMPOS },
  err: [["Una función nueva no aparece", "El contrato solo cubre lo que todos comparten.", "Deja una salida para opciones propias de cada proveedor."], ["Cambiamos de modelo y contesta peor", "La forma es igual; la calidad no.", "Corre tus casos de prueba antes de cambiar."], ["Reintentó y pagamos doble", "Se repitió una petición que sí había terminado.", "Reintenta solo errores temporales y registra cada intento."]],
  si: ["Tus clientes traen su propia llave y no todos usan el mismo proveedor.", "Una caída del proveedor detiene tu negocio."], no: ["Usas un solo modelo y dependes de funciones que solo él tiene.", "Una librería ya lo resuelve, como AI SDK o LiteLLM: entonces elígela con esta ficha."],
  rec: ["Una forma de pedir, muchos proveedores.", "Iguala la forma, no la calidad.", "Lo que no se puede traducir debe fallar con un aviso claro."], preg: ["¿Por qué usar papeles en vez del nombre del modelo?", "Porque el nombre cambia seguido. Con papeles, el cambio se hace en un lugar y tu código ni se entera."], rel: ["harness", "hexagonal"] },

{ id: "trazas", comic: C.comicTrazas, cat: "evaluacion", tema: "Trazas y tramos", niv: [["Dificultad", 1], ["Costo de guardarlas", 2], ["Tiempo que ahorran", 3]],
  hero: ["trazas", [["La traza", "El viaje completo de una petición."], ["El tramo que falló", "Aquí se perdió la ficha correcta."], ["El último paso", "Contestó mal, aunque la culpa fue de antes."]]],
  def: "Una <b>traza</b> es el registro completo de una petición. Está hecha de <b>tramos</b>: cada paso con su inicio, su duración, lo que entró y lo que salió.",
  mas: "En sistemas con IA son indispensables. El modelo puede contestar mal sin que nada marque error, y solo la traza dice en qué paso empezó.",
  ana: "La caja negra de un avión. Nadie la mira cuando todo va bien.",
  term: [["Traza", "Todos los tramos de una petición, unidos por un número."], ["Tramo (span)", "Un paso con inicio y duración."], ["Padre", "El tramo que llamó a otro. Así se forma la cascada."], ["Muestreo", "Decidir cuáles trazas se guardan."]],
  sin: "Un cliente dice que la respuesta estuvo mal. Tienes la respuesta y ninguna pista.", con: "Abres su traza y ves que la política de retrasos se quedó fuera al reordenar.",
  como: { dg: dg("Un número une todo el viaje", { a: ["client:web", "app", 60, 100], b: ["ai:agent", "agente", 230, 100], c: ["ai:rag", "búsqueda", 410, 30], d: ["ai:llm", "modelo", 410, 170], t: ["datastore", "trazas", 590, 100] }, [[S, "a", "b", "traza 8f3a"], [S, "b", "c"], [S, "b", "d"], [A, "c", "t", "tramo"], [A, "d", "t", "tramo"]], 640), pasos: [["Nace un número", "La primera pieza crea el identificador de la traza."], ["Viaja con la petición", "Cada servicio lo recibe y lo pasa al siguiente."], ["Se anota cada paso", "Con quién lo llamó, cuánto tardó y qué salió."], ["Se junta", "La herramienta arma la cascada con el parentesco."]] },
  ej: { t: "¿Dónde empezó a salir mal?", html: `<p>La respuesta fue incorrecta. Recorre los tramos y busca el primero que falló.</p><div class="cascada">${M.evaluacion.fig}</div>` },
  cod: code("c-tra", `{
  "traza": "8f3a",
  "tramo": "04",
  "padre": "01",
  "nombre": "reordenar",
  "inicio": "10:42:07.420",
  "duracion_ms": 340,
  "entrada": { "fichas": 20 },
  "salida": { "fichas": 5, "descartadas": ["politica-retrasos"] },
  "tokens": { "entrada": 6200, "salida": 40 },
  "estado": "ok"
}`, "tramo.json", { notas: [[2, 4, "El parentesco", "La traza une todo. El padre dice quién lo llamó."], [6, 7, "El reloj", "Con esto se dibuja cada barra a escala."], [8, 9, "La evidencia", "La política quedó entre las descartadas."], [10, 12, "La cuenta", "Dice «ok» porque no hubo error. Contestar mal no es un error para la máquina."]] }),
  tip: { t: "Qué trazas guardar", html: elige([["Al entrar", `<p>Se decide al azar en cuanto llega la petición. Es barato, y casi siempre pierdes las que fallan.</p><div class="mues">${Array.from({ length: 24 }, (_, i) => `<i class="${i % 8 === 3 ? "si" : ""}${i === 13 || i === 20 ? " ma" : ""}"></i>`).join("")}</div>`], ["Al salir", `<p>Se espera el final y se guardan las lentas, las caras y las que fallaron. Hay que retenerlas mientras terminan.</p><div class="mues">${Array.from({ length: 24 }, (_, i) => `<i class="${[13, 20, 3].includes(i) ? "si" : ""}${i === 13 || i === 20 ? " ma" : ""}"></i>`).join("")}</div>`]]) + `<p class="nota">Cada cuadro es una petición. Con trama, las que fallaron; con borde grueso, las que se guardan.</p>` },
  err: [["Tenemos trazas y nadie las abre", "No están conectadas con las quejas de la gente.", "Pon el número de traza junto al botón de respuesta mala."], ["Encontramos contraseñas en el registro", "Se guardó la entrada completa de una herramienta.", "Limpia antes de escribir, no después."], ["La traza se corta a la mitad", "Una cola de por medio no pasó el número.", "Mándalo dentro del mensaje, como un dato más."]],
  si: ["Una petición pasa por varios servicios o varias llamadas a un modelo.", "Necesitas saber qué paso cuesta más."], no: ["Es un script de un paso: un registro simple basta."],
  rec: ["Traza es el viaje; tramo, cada paso.", "Un número viaja con la petición y une todo.", "Una falla encontrada se guarda como caso de prueba."], preg: ["Todos los tramos dicen «ok» y la respuesta está mal. ¿La traza sirvió?", "Sí. «ok» solo dice que no hubo error. Lo útil es ver qué entró y qué salió de cada paso."], rel: ["reordenamiento", "harness"] },
  ];
}
