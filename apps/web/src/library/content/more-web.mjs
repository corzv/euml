// Fichas de REST, WebSocket, DNS y TLS. Aquí cada ficha va completa: lo del inicio (igual que en topics.mjs), `fo` con lo
// profundo (igual que en depth-*.mjs) y `camino` con el orden de sus capítulos (igual que en path-*.mjs).
export default ({ code, dg, C, tabla, elige, quiz, n, F: { bits, tira, turnos, formula, curva, fino } }) => { const S = "sync", R = "reply", D = "dependency"; return [
{ id: "rest", comic: C.comicRest, cat: "apis", tema: "REST", niv: [["Dificultad", 1], ["Presencia", 3], ["Libertad para el cliente", 1]],
  hero: ["rest", [["Quien pide", "Solo necesita la dirección y un verbo."], ["Recurso", "Cada cosa del negocio tiene su propia dirección."], ["Colección", "La dirección de todos: para listar y para crear."], ["Representación", "Lo que viaja es una copia en JSON, no la fila de la base."]]],
  def: "<b>REST</b> es un estilo para diseñar APIs sobre HTTP: cada cosa tiene una dirección y se trabaja con ella usando los verbos que HTTP ya trae.",
  mas: "No es un protocolo ni una librería. Es un acuerdo que aprovecha lo que ya existe: direcciones, verbos, códigos de estado y caché.",
  ana: "Un edificio con puertas numeradas. En todas haces lo mismo: miras, dejas algo, cambias algo o lo retiras.",
  term: [["Recurso", "Una cosa con nombre: un pedido, un cliente, una factura."], ["URI", "Su dirección: <code>/pedidos/812</code>."], ["Representación", "La copia que viaja, casi siempre en JSON."], ["Sin estado", "Cada petición trae todo lo necesario para atenderla."]],
  sin: "Cada operación inventa su nombre: <code>/getPedido2</code>, <code>/borrarPedidoYa</code>. Hay que preguntar cómo se usa cada una.", con: "Quien conoce un recurso ya sabe usar los demás. Cambia el sustantivo y los verbos son los mismos.",
  como: { dg: dg("Vida de un pedido", { a: ["client:mobile", "aplicación", 90, 0], b: ["component", "API de pedidos", 430, 0] }, [[S, "a", "b", "POST /pedidos"], [R, "b", "a", "201, Location: /pedidos/812"], [S, "a", "b", "GET /pedidos/812"], [R, "b", "a", "200 y el pedido"], [S, "a", "b", "PATCH /pedidos/812"], [R, "b", "a", "200 y el pedido cambiado"]], 520, "sequence"), pasos: [["Nombra las cosas", "Sustantivos en plural: pedidos, clientes."], ["Usa los verbos de HTTP", "GET lee, POST crea, PUT reemplaza, PATCH cambia una parte, DELETE quita."], ["Contesta con el código correcto", "201 al crear, 404 si no existe, 409 si choca."], ["Enlaza", "La respuesta dice dónde está lo que acabas de crear."]] },
  ej: { t: "¿Con qué petición lo pides?", html: quiz([["Ver los pedidos de Ana que siguen abiertos", 1, "Los filtros van en la consulta. La colección es la misma.", ["GET /verPedidosAbiertos/ana", "GET /pedidos?cliente=ana&estado=abierto", "POST /pedidos/buscar"]], ["Cancelar el pedido 812, que tiene reglas y puede fallar", 2, "Cancelar es algo que pasa y deja registro: se crea una cancelación.", ["DELETE /pedidos/812", "GET /pedidos/812/cancelar", "POST /pedidos/812/cancelacion"]], ["Cambiar solo el teléfono de un cliente", 0, "PATCH manda la parte que cambia. PUT reemplaza el recurso entero.", ["PATCH /clientes/7", "PUT /clientes/7", "POST /clientes/7/telefono"]], ["Crear un pedido y que un reintento no lo duplique", 1, "El servidor recuerda la clave y devuelve la misma respuesta.", ["POST /pedidos, y cruzar los dedos", "POST /pedidos con Idempotency-Key", "GET /pedidos?crear=1"]]]) },
  cod: code("c-rest", `app.post("/pedidos", async (peticion, respuesta) => {
  const datos = Pedido.safeParse(peticion.body);
  if (!datos.success) return respuesta.status(422).json(problema(datos.error));

  const pedido = await pedidos.crear(datos.data, peticion.usuario);
  respuesta.status(201).location("/pedidos/" + pedido.id).json(pedido);
});

app.get("/pedidos/:id", async (peticion, respuesta) => {
  const pedido = await pedidos.buscar(peticion.params.id, peticion.usuario);
  if (!pedido) return respuesta.status(404).json(problema("no existe"));
  respuesta.json(pedido);
});`, "pedidos.js", { notas: [[2, 3, "Revisa antes de tocar nada", "422 dice que el formato es válido y los datos no."], [5, 6, "Dónde quedó", "Location trae la dirección de lo que se creó."], [9, 13, "Siempre con el usuario", "Si el pedido es de alguien más, contesta 404: decir 403 confirma que existe."]] }),
  tip: { t: "Qué tan REST es tu API", html: tabla(["Nivel", "Qué usa", "Cómo se ve"], [["0", "HTTP como túnel", "Todo es <code>POST /api</code> con la operación en el cuerpo"], ["1", "Recursos", "Hay direcciones, pero todo es POST"], ["2", "Verbos y códigos", "Aquí está casi toda API que se llama REST"], ["3", "Enlaces (HATEOAS)", "Cada respuesta dice qué puedes hacer después"]]) + `<p class="nota">Es el modelo de madurez de Richardson. Llegar al 3 rara vez es la meta; quedarse en el 0 sí tiene costo: ningún caché ni proxy entiende tus peticiones.</p>` },
  err: [["Contesta 200 con un error adentro", "Los monitores, los reintentos y el caché leen el código, no tu JSON.", "Usa 4xx y 5xx, con el detalle en el cuerpo."], ["Para pintar una pantalla hago treinta peticiones", "La API copia las tablas, no lo que la gente ve.", "Agrega un recurso para esa vista o permite incluir relaciones."], ["Agregué un campo y se cayó un cliente", "Rechazaba campos desconocidos.", "Avisa que pueden llegar campos nuevos y nunca cambies el sentido de uno existente."]],
  si: ["Otras personas o equipos van a consumir tu API.", "Quieres aprovechar caché, proxies y herramientas comunes."], no: ["Cada pantalla pide combinaciones muy distintas: mira GraphQL.", "Son dos servicios internos con mucho tráfico: gRPC ahorra bytes y genera los tipos."],
  rec: ["Direcciones para las cosas, verbos para las acciones.", "El código de estado es parte del contrato.", "Agregar es seguro; quitar o cambiar el sentido no lo es."], preg: ["¿Por qué DELETE dos veces no es un error de diseño?", "Porque es idempotente: después de la primera o de la segunda, el pedido no existe. La respuesta puede ser distinta, 204 y luego 404, pero el resultado es el mismo."], rel: ["graphql", "http", "soap"],
  fo: { f: [
["Listas que no se rompen al crecer", `<p>Una lista sin límite funciona hasta que alguien tiene cien mil pedidos. Hay dos formas de partirla.</p>${tabla(["", "Por número de página", "Por cursor"], [["Se pide", "<code>?pagina=40&limite=50</code>", "<code>?despues=eyJpZCI6ODEyfQ&limite=50</code>"], ["En la base", "OFFSET 1950: lee y tira 1,950 filas", "WHERE id &lt; 812: va directo"], ["Si entra algo nuevo", "Se repiten o se saltan filas", "No se mueve"], ["Saltar a la página 40", "Sí", "No"], ["Úsalo en", "Tablas chicas de administración", "Todo lo que crece"]])}<p>El cursor es un texto opaco. Si la gente aprende a armarlo por su cuenta, ya no puedes cambiarlo.</p>`],
["Acciones que no caben en cuatro verbos", `<p>Cancelar, aprobar o reenviar no son «cambiar un campo»: tienen reglas y dejan historia. Conviértelas en una cosa.</p>${code("f-rest1", `POST /pedidos/812/cancelacion
Content-Type: application/json

{ "motivo": "cliente", "comentario": "Pidió otra talla" }

HTTP/1.1 201 Created
Location: /pedidos/812/cancelacion`, "peticion y respuesta", { notas: [[1, 4, "Nace una cancelación", "Tiene fecha, autor y motivo. Se puede consultar después."], [6, 7, "O se niega", "Si ya salió el envío: 409, con el motivo en el cuerpo."]] })}<p>Si la acción tarda, contesta <b>202</b> con la dirección de una tarea que se pueda consultar.</p>`],
["Cambiar la API sin romper a nadie", `<p>La versión más barata es la que no necesitas. Separa lo que puedes hacer hoy de lo que obliga a avisar.</p>${tabla(["Cambio", "¿Rompe?", "Qué hacer"], [["Agregar un campo a la respuesta", "No, si avisaste que podía pasar", "Publícalo"], ["Agregar un campo opcional a la petición", "No", "Con un valor por omisión"], ["Agregar un valor a una lista cerrada", "A menudo sí", "Documenta desde el inicio que puede crecer"], ["Quitar o renombrar un campo", "Sí", "Convive: publica los dos y retira el viejo con fecha"], ["Volver obligatorio un campo", "Sí", "Versión nueva"]])}<p>Para retirar algo, los encabezados <code>Deprecation</code> (RFC 9745) y <code>Sunset</code> (RFC 8594) avisan a las máquinas la fecha en que deja de usarse y la fecha en que se apaga.</p>`],
["Un contrato que se puede revisar", `<p>OpenAPI describe rutas, datos y errores en un archivo. De ahí salen documentación, clientes y pruebas, y una revisión automática que detiene un cambio que rompe.</p>${code("f-rest2", `openapi: 3.1.0
paths:
  /pedidos/{id}:
    get:
      parameters:
        - { name: id, in: path, required: true, schema: { type: string } }
      responses:
        "200": { $ref: "#/components/responses/Pedido" }
        "404": { $ref: "#/components/responses/Problema" }`, "openapi.yaml", { notas: [[3, 6, "La dirección", "Con el tipo de cada parte."], [7, 9, "También los errores", "Es lo que más falta en la documentación y lo que más se necesita."]] })}`],
    ],
    p: [["Tamaño de página", "50, con un máximo de 200", "Sin máximo, alguien va a pedir todo"], ["Fechas", "ISO 8601 en UTC", "<code>2026-12-22T18:00:00Z</code> no se presta a dudas"], ["Dinero", "Enteros en centavos, o texto", "Un decimal flotante pierde centavos"], ["Límite de uso", "429 con <code>Retry-After</code>", "El cliente sabe cuándo volver"]],
    m: [["p95 y errores por ruta", "Con la plantilla <code>/pedidos/{id}</code>, no con cada dirección."], ["Peticiones por pantalla", "Si crece, falta un recurso pensado para esa vista."], ["Uso de campos y rutas viejas", "Sin ese dato nunca vas a poder retirar nada."]],
    src: [["Fielding, capítulo 5 de su tesis", "Donde se define REST, año 2000", "https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm"], ["RFC 9110", "Métodos y códigos de estado", "https://www.rfc-editor.org/rfc/rfc9110"], ["OpenAPI 3.1", "El formato del contrato", "https://spec.openapis.org/oas/v3.1.0"], ["Richardson Maturity Model, Martin Fowler", "Los cuatro niveles", "https://martinfowler.com/articles/richardsonMaturityModel.html"], ["RFC 8594", "El encabezado Sunset", "https://www.rfc-editor.org/rfc/rfc8594"]] },
  camino: [
["Cada cosa tiene su dirección", "mas ana comic sc t1 t2 t3 t4"],
["Un pedido, de principio a fin", "pasos dg cod E1"],
["Elige la petición", "ej f2"],
["Listas largas", "f1* P1 E2 M2"],
["Detalles que evitan discusiones", "P2 P3 P4", n("Qué código contestar", tabla(["Pasó esto", "Código", "¿Repetir la petición?"], [["Falta la sesión o venció", "401", "Sí, después de entrar"], ["Hay sesión y no alcanza el permiso", "403", "No"], ["Choca con el estado actual", "409", "Solo si vuelves a leer"], ["El formato es válido y los datos no", "422", "No, hay que corregir"], ["Demasiadas peticiones", "429", "Sí, cuando diga <code>Retry-After</code>"], ["Falló algo nuestro", "500", "Con cuidado: quizá sí se hizo"]]))],
["Crecer sin romper a nadie", "f3* E3 M3"],
["El contrato por escrito", "f4* M1"],
["¿Es REST de verdad?", "tip si"]] },

{ id: "websocket", comic: C.comicWs, cat: "http", tema: "WebSocket", niv: [["Dificultad", 2], ["Costo de operarlo", 3], ["Direcciones", 2]],
  hero: ["websocket", [["Cliente", "Pide cambiar de protocolo una sola vez."], ["Canal abierto", "Una conexión TCP que ya no se cierra."], ["Ida", "El cliente manda cuando quiere."], ["Vuelta", "El servidor también, sin que le pregunten."]]],
  def: "<b>WebSocket</b> es un protocolo que mantiene abierta una conexión entre navegador y servidor para que los dos manden mensajes cuando quieran.",
  mas: "Empieza como una petición HTTP y, si el servidor acepta, esa misma conexión deja de hablar HTTP. Desde ahí viajan tramas de pocos bytes en las dos direcciones.",
  ana: "Una llamada telefónica que nadie cuelga. Con HTTP, cada frase sería marcar otra vez.",
  term: [["Upgrade", "La petición que cambia de HTTP a WebSocket."], ["Trama", "El sobre mínimo de un mensaje: de 2 a 14 bytes."], ["Ping y pong", "El latido que confirma que el otro sigue ahí."], ["Dúplex", "Los dos lados pueden hablar al mismo tiempo."]],
  sin: "Un chat pregunta cada segundo si hay mensajes. Con mil personas son mil peticiones por segundo para casi nada.", con: "El mensaje sale en cuanto alguien lo escribe y llega en un viaje.",
  como: { dg: dg("De HTTP a WebSocket", { a: ["client:web", "navegador", 90, 0], b: ["component", "servidor", 430, 0] }, [[S, "a", "b", "GET /chat, Upgrade: websocket"], [R, "b", "a", "101 Switching Protocols"], ["stream", "a", "b", "hola"], ["stream", "b", "a", "Ana escribe…"], ["stream", "b", "a", "¡hola!"]], 520, "sequence"), pasos: [["Pide el cambio", "Un GET con <code>Upgrade: websocket</code> y una clave al azar."], ["El servidor acepta", "Contesta 101 y demuestra que entendió la clave."], ["Hablan los dos", "Cada mensaje es una trama, sin encabezados de HTTP."], ["Se cuidan", "Un ping cada tanto descubre las conexiones muertas."], ["Se despiden", "Una trama de cierre con un código que dice por qué."]] },
  ej: { t: "¿WebSocket o algo más simple?", html: quiz([["Un tablero con las ventas del día, que solo se mira", 1, "Solo habla el servidor. SSE va sobre HTTP normal y se reconecta solo.", null, "alex", "plan"], ["Dos personas escriben en el mismo documento", 0, "Los dos lados mandan cambios muchas veces por segundo.", null, "vera", "feliz"], ["Saber si terminó un reporte que tarda diez minutos", 2, "Una pregunta cada treinta segundos basta, y no hay conexión que cuidar.", null, "beto", "calma"], ["Un juego donde importa cada movimiento", 0, "Ida y vuelta con poca demora. Si se puede perder un dato, mira también WebRTC.", null, "nia", "feliz"]], ["WebSocket", "SSE", "Preguntar cada tanto"]) },
  cod: `<h3>En el navegador</h3>${code("c-ws1", `let intento = 0;

function conectar() {
  const canal = new WebSocket("wss://tienda.example/chat");

  canal.onopen = () => { intento = 0; canal.send(JSON.stringify({ tipo: "desde", id: ultimo })); };
  canal.onmessage = (evento) => pintar(JSON.parse(evento.data));
  canal.onclose = () => {
    const tope = Math.min(30_000, 500 * 2 ** intento++);
    setTimeout(conectar, Math.random() * tope);
  };
}`, "chat.js", { notas: [[4, 4, "wss, siempre", "Va cifrado, y muchos proxies rompen la versión sin cifrar."], [6, 7, "Ponerse al día", "Al volver dices cuál fue el último mensaje que viste."], [8, 11, "Reconectar es tu trabajo", "A diferencia de SSE. El azar evita que todos regresen al mismo tiempo."]] })}<h3>En el servidor</h3>${code("c-ws2", `const sala = new WebSocketServer({ server, path: "/chat", maxPayload: 64 * 1024 });

sala.on("connection", (canal, peticion) => {
  const usuario = sesion(peticion);
  if (!usuario || !origenes.has(peticion.headers.origin)) return canal.close(1008);

  canal.vivo = true;
  canal.on("pong", () => (canal.vivo = true));
  canal.on("message", (datos) => repartir(usuario, leer(datos)));
});

setInterval(() => {
  for (const canal of sala.clients) {
    if (!canal.vivo) { canal.terminate(); continue; }
    canal.vivo = false;
    canal.ping();
  }
}, 30_000);`, "servidor.js", { notas: [[1, 1, "Un tope de tamaño", "Sin él, un mensaje enorme se come la memoria."], [4, 5, "Sesión y origen", "El navegador manda las cookies desde cualquier sitio. Revisar Origin evita que otra página abra el canal por ti."], [12, 18, "El latido", "Quien no contestó desde la vuelta anterior ya no está."]] })}`,
  tip: { t: "Tres formas de avisar", html: tabla(["", "Preguntar", "SSE", "WebSocket"], [["Direcciones", "Una, por turnos", "Del servidor al cliente", "Las dos"], ["Formato", "Lo que quieras", "Solo texto", "Texto y binario"], ["Reconexión", "No aplica", "La hace el navegador", "La escribes tú"], ["Pasa por proxies y CDN", "Siempre", "Casi siempre", "Hay que configurarlo"], ["Balanceo", "Cualquier servidor", "Conexión larga", "Conexión larga y con estado"]]) },
  err: [["Se corta cada minuto exacto", "Un proxy cierra lo que lleva 60 segundos callado.", "Manda un ping cada 30 segundos, o menos que ese límite."], ["Funciona con un servidor y falla con dos", "Ana está conectada a uno y Luis al otro.", "Conecta los servidores con un canal común, como Redis o una cola."], ["Al publicar una versión, todo se cae", "Miles de clientes se reconectan en el mismo segundo.", "Espera al azar en el cliente y cierra por partes en el servidor."]],
  si: ["Los dos lados mandan datos seguido.", "Importa que la demora sea mínima."], no: ["Solo el servidor avisa: usa SSE.", "Los datos cambian cada varios minutos."],
  rec: ["Empieza como HTTP y luego es otra cosa.", "La reconexión, el latido y ponerse al día los escribes tú.", "Cada conexión abierta es estado que un servidor debe cuidar."], preg: ["El usuario perdió la señal y volvió. ¿WebSocket le entrega lo que se perdió?", "No. El protocolo no guarda nada. Hay que numerar los mensajes, recordar el último visto y pedir los que faltan al reconectar."], rel: ["sse", "http", "tcp"],
  fo: { f: [
["El apretón de manos", `<p>El servidor junta la clave con un texto fijo que define el RFC, calcula SHA-1 y lo regresa en base64. No es seguridad: prueba que del otro lado hay un servidor WebSocket y no un proxy que repite respuestas guardadas.</p>${code("f-ws1", `GET /chat HTTP/1.1
Host: tienda.example
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
Sec-WebSocket-Version: 13
Origin: https://tienda.example

HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=`, "saludo", { notas: [[1, 7, "Pide el cambio", "Es HTTP/1.1 normal, y por eso cruza el puerto 443. Origin lo pone el navegador."], [9, 12, "Acepta", "Después de este renglón vacío ya no hay HTTP."]] })}<p>Con HTTP/2 el cambio se hace con un <code>CONNECT</code> extendido (RFC 8441): el canal ocupa un solo flujo y comparte conexión con lo demás.</p>`],
["Una trama por dentro", `${bits("Inicio de una trama", [[["FIN", 1], ["RSV", 3], ["Tipo", 4, "k"], ["Máscara", 1], ["Largo", 7, "k"], ["Largo extendido, si hace falta", 16]], [["Clave de máscara, solo del cliente al servidor", 32]]], "Tipo: 1 texto, 2 binario, 8 cierre, 9 ping, 10 pong.")}<p>Hasta 125 bytes, el largo cabe en 7 bits y el sobre mide 2 bytes. El navegador siempre enmascara lo que manda, con una clave nueva por trama. No es cifrado: evita que un proxy viejo confunda los datos con una petición HTTP y la guarde.</p>`],
["Más de un servidor", `<p>Una conexión vive en la memoria de un servidor. Para que un mensaje llegue a todos, los servidores se pasan los avisos entre ellos.</p>${dg("Chat con dos servidores", { a: ["client:web", "Ana", 60, 40], b: ["client:web", "Luis", 60, 200], s1: ["component", "servidor 1", 270, 40], s2: ["component", "servidor 2", 270, 200], r: ["queue", "canal común", 480, 120] }, [["stream", "a", "s1", "hola"], ["publish", "s1", "r"], ["event", "r", "s2"], ["stream", "s2", "b", "hola"]], 540)}<p>No hace falta que un cliente vuelva al mismo servidor, siempre que el historial esté afuera: en una base o en un registro con números de orden.</p>`],
["Cuando el cliente no da abasto", `<p>Un teléfono con mala señal lee más lento de lo que tú mandas. Lo que no cabe se acumula en la memoria del servidor, y nadie avisa. Se mira <code>bufferedAmount</code> y se decide qué hacer.</p>${tabla(["Tipo de dato", "Qué hacer si se atrasa"], [["Posición, precio, avance", "Tira lo viejo y manda solo el último valor"], ["Mensajes de un chat", "Cierra, y que se ponga al día al volver"], ["Un archivo", "Detén la lectura hasta que se vacíe"]])}`],
    ],
    p: [["Latido", "Cada 30 s", "Menos que el límite más corto del camino: proxy, balanceador o NAT"], ["Tamaño máximo", "64 KB por mensaje", "Lo grande va por HTTP y aquí solo el aviso"], ["Reconexión", "De 0.5 a 30 s, con azar", "Sin azar, una caída se convierte en avalancha"], ["Revisar la sesión", "Al conectar y cada tanto", "La conexión puede durar más que el permiso"]],
    m: [["Conexiones abiertas por servidor", "Y cuántas nacen por segundo. Un pico es una reconexión masiva."], ["Bytes sin enviar", "La suma de <code>bufferedAmount</code>. Si crece, hay clientes lentos."], ["Códigos de cierre", "1006 es un corte sin despedida: red o proxy. 1008 es tuyo."]],
    src: [["RFC 6455", "El protocolo", "https://www.rfc-editor.org/rfc/rfc6455"], ["RFC 8441", "WebSocket sobre HTTP/2", "https://www.rfc-editor.org/rfc/rfc8441"], ["WebSockets Living Standard, WHATWG", "La interfaz del navegador", "https://websockets.spec.whatwg.org/"], ["OWASP, WebSocket Security", "Origen, sesión y límites", "https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html"], ["High Performance Browser Networking, capítulo 17", "Gratis en línea", "https://hpbn.co/websocket/"]] },
  camino: [
["Una llamada que nadie cuelga", "mas ana comic sc t1 t2 t3 t4"],
["De HTTP a otra cosa", "pasos dg f1"],
["Dos bytes de sobre", "f2* P2"],
["¿De verdad lo necesitas?", "ej tip"],
["Escribirlo completo", "cod P3 P4"],
["Conexiones que mueren calladas", n("Por qué nadie se entera", `<p>Si a un teléfono se le va la señal, no manda ninguna despedida. Para el servidor la conexión sigue viva, y puede pasar un cuarto de hora hasta que TCP se rinda. Mientras tanto Ana aparece «en línea» y sus mensajes van a ningún lado.</p>${turnos(["Servidor", "Teléfono"], [[0, "ping", "Segundo 0"], [1, "pong", "Sigue ahí"], [1, "(pierde la señal)", "Segundo 12. Nadie se entera", "mal"], [0, "ping", "Segundo 30. No hay respuesta"], [0, "cierra", "Segundo 60. Marca a Ana como desconectada"]])}`), "P1 E1 M3"],
["Dos servidores, una sala", "f3* E2 E3 M1"],
["Clientes lentos", "f4* M2"],
["Cuándo usarlo", "si"]] },

{ id: "dns", comic: C.comicDns, cat: "red", tema: "DNS", niv: [["Dificultad", 2], ["Presencia", 3], ["Culpable de las caídas", 3]],
  hero: ["dns", [["Quien pregunta", "Tu equipo solo sabe preguntarle a uno."], ["Resolutor", "Hace el recorrido por ti y recuerda las respuestas."], ["Raíz y TLD", "No saben la dirección, pero sí a quién preguntarle."], ["Autoritativo", "Tiene la respuesta final de ese dominio."]]],
  def: "<b>DNS</b> es el sistema que convierte un nombre como <code>tienda.example</code> en la dirección IP de un servidor. Es una base de datos repartida por todo el mundo.",
  mas: "Nadie tiene la lista completa. Cada nivel sabe quién se encarga del siguiente, y las respuestas se guardan un rato para no repetir el camino.",
  ana: "Preguntar por una calle en una ciudad nueva. El primero no sabe, pero te manda con quien conoce el barrio.",
  term: [["Resolutor", "El que pregunta por ti: el de tu proveedor, 1.1.1.1 o 8.8.8.8."], ["Zona", "La parte del árbol de nombres que administra alguien."], ["Registro", "Un dato de un nombre: su IP, su correo, sus textos."], ["TTL", "Cuántos segundos se puede guardar la respuesta."]],
  sin: "Habría que recordar 203.0.113.7, y avisarle a todo el mundo cada vez que cambies de servidor.", con: "El nombre se queda y la dirección cambia por detrás.",
  como: { dg: dg("Buscar tienda.example", { c: ["client:web", "navegador", 60, 130], r: ["component", "resolutor", 240, 130], z: ["external", "raíz", 480, 20], t: ["external", "TLD example", 480, 130], a: ["external", "autoritativo", 480, 240] }, [[S, "c", "r", "¿tienda.example?"], [S, "r", "z", "1"], [S, "r", "t", "2"], [S, "r", "a", "3"]], 560), pasos: [["Mira en casa", "Navegador y sistema revisan si ya lo saben."], ["Pregunta al resolutor", "Si lo tiene guardado, contesta en milisegundos."], ["Baja por el árbol", "La raíz manda al TLD y el TLD al autoritativo."], ["Llega la respuesta", "Con su TTL: cuánto tiempo sirve."], ["Conecta", "Hasta este momento empieza TCP."]] },
  ej: { t: "¿Qué registro necesitas?", html: elige([["Mi sitio", `<p>El nombre apunta a una dirección. A es IPv4 y AAAA es IPv6.</p>${code("e-dns1", `tienda.example.      300  IN  A      203.0.113.7
tienda.example.      300  IN  AAAA   2001:db8::7`, "zona")}`], ["www", `<p>Un CNAME dice «es el mismo que aquel». No puede convivir con otros registros, y por eso no va en la raíz del dominio.</p>${code("e-dns2", `www.tienda.example.  3600 IN  CNAME  tienda.example.`, "zona")}`], ["Correo", `<p>MX dice quién recibe el correo; el número menor va primero. Los TXT dicen quién puede mandarlo en tu nombre.</p>${code("e-dns3", `tienda.example.      3600 IN  MX     10 correo.proveedor.example.
tienda.example.      3600 IN  TXT    "v=spf1 include:proveedor.example -all"
_dmarc.tienda.example. 3600 IN TXT   "v=DMARC1; p=reject"`, "zona")}`], ["Certificados", `<p>CAA limita qué autoridades pueden emitir certificados de tu dominio.</p>${code("e-dns4", `tienda.example.      3600 IN  CAA    0 issue "letsencrypt.org"`, "zona")}`]]) },
  cod: code("c-dns", `$ dig +trace tienda.example
.                 518400  IN  NS   a.root-servers.net.
example.          172800  IN  NS   ns1.nic.example.
tienda.example.   86400   IN  NS   ns1.proveedor.example.
tienda.example.   300     IN  A    203.0.113.7`, "terminal, resumido", { notas: [[2, 2, "La raíz", "Trece nombres y cientos de servidores repartidos. Su lista viene incluida en el resolutor."], [3, 3, "El TLD", "Dice quién manda en tienda.example."], [4, 5, "El autoritativo", "La respuesta buena, válida 300 segundos."]] }),
  tip: { t: "Quién contesta cada vez", html: tabla(["Lugar", "Cuánto guarda", "Cómo se limpia"], [["Navegador", "Alrededor de un minuto", "Cerrarlo, o su página interna de red"], ["Sistema", "Lo que diga el TTL", "<code>ipconfig /flushdns</code> o <code>resolvectl flush-caches</code>"], ["Resolutor", "Lo que diga el TTL", "No lo controlas: hay que esperar"], ["Autoritativo", "Es la fuente", "Aquí haces el cambio"]]) },
  err: [["Ya cambié el registro y sigue yendo al servidor viejo", "Alguien guardó la respuesta con el TTL anterior.", "Baja el TTL un día antes, cambia y súbelo después."], ["El nombre no existe, aunque ya lo creé", "Se consultó antes de crearlo, y el «no existe» también se guarda.", "Espera lo que diga el SOA, y crea el registro antes de anunciarlo."], ["Un subdominio muestra la página de un extraño", "El CNAME quedó apuntando a un servicio que ya cancelaste, y alguien más tomó ese nombre.", "Borra el registro antes que el servicio, y revisa los que sobran."]],
  si: ["Publicas algo que otros tienen que encontrar.", "Quieres mover servidores sin avisarle a nadie."], no: ["Necesitas un cambio inmediato para todos: DNS no puede forzarlo.", "Buscas repartir carga con precisión: usa un balanceador."],
  rec: ["Nadie sabe todo: cada nivel conoce al siguiente.", "El TTL decide cuánto tarda en verse un cambio.", "También se guarda el «no existe»."], preg: ["¿Por qué dos personas ven versiones distintas de tu sitio después de un cambio?", "Porque preguntan a resolutores distintos, y cada uno guardó la respuesta en un momento diferente. Nada se propaga: van venciendo las copias."], rel: ["ip", "tls", "http"],
  fo: { f: [
["Un mensaje de 12 bytes de cabecera", `<p>Una consulta suele caber en un solo paquete UDP al puerto 53. Si la respuesta no cabe, llega con la marca TC y se repite por TCP.</p>${bits("Cabecera de DNS", [[["Identificador", 16, "k"], ["QR", 1], ["Op", 4], ["Marcas AA, TC, RD, RA", 4], ["Z", 3], ["Código", 4, "k"]], [["Preguntas", 16], ["Respuestas", 16]], [["Autoridad", 16], ["Adicionales", 16]]], "Código: 0 bien, 2 SERVFAIL, 3 NXDOMAIN, 5 REFUSED.")}<p>El identificador y el puerto de origen son al azar para que nadie conteste antes que el servidor verdadero.</p>`],
["Qué significa cada falla", tabla(["Ves", "Quién lo dice", "Qué revisar"], [["NXDOMAIN", "El autoritativo: ese nombre no existe", "¿Está bien escrito? ¿Se creó en la zona correcta?"], ["NOERROR sin respuesta", "El nombre existe, pero no con ese tipo", "Pediste AAAA y solo hay A"], ["SERVFAIL", "El resolutor no pudo terminar", "Autoritativo caído o DNSSEC mal firmado"], ["REFUSED", "Ese servidor no atiende esa zona", "Los NS apuntan al proveedor equivocado"], ["Se acaba el tiempo", "Nadie", "Firewall o resolutor caído"]]) + `<p>Para separar un problema de copia guardada de uno de configuración, pregúntale directo al autoritativo.</p>${code("f-dns1", `dig @ns1.proveedor.example tienda.example +norecurse
dig @1.1.1.1 tienda.example
dig @8.8.8.8 tienda.example`, "terminal", { notas: [[1, 1, "La fuente", "Si aquí está mal, el error es tuyo."], [2, 3, "Dos copias", "Si aquí está distinto y arriba bien, solo falta que venza el TTL."]] })}`],
["Cambiar de servidor sin caída", `<p>El orden importa más que la prisa. Con un TTL de un día, un cambio tarda hasta un día en llegar a todos.</p>${turnos(["Tú", "El mundo"], [[0, "TTL de 86400 a 300", "Un día antes"], [1, "vencen las copias viejas", "Pasan 24 horas"], [0, "A apunta al servidor nuevo", "El viejo sigue encendido"], [1, "todos llegan al nuevo", "En unos 5 minutos, con rezagados"], [0, "TTL de regreso a 3600", "Y apagas el viejo cuando deje de recibir tráfico"]])}`],
["Firmado y cifrado son cosas distintas", `<p>DNS nació sin protección. Hay dos arreglos y resuelven problemas diferentes.</p>${tabla(["", "DNSSEC", "DoH y DoT"], [["Protege", "Que la respuesta sea auténtica", "Que nadie vea qué preguntas"], ["Cómo", "El autoritativo firma sus registros", "El trayecto al resolutor va cifrado"], ["No evita", "Que vean qué sitio buscas", "Que el resolutor te mienta"], ["Riesgo", "Una firma vencida apaga tu dominio", "Se salta los filtros de la red de la empresa"]])}`],
    ],
    p: [["TTL normal", "3600", "Bastante para ahorrar consultas y corto para corregir un error"], ["TTL antes de una mudanza", "300", "Bájalo con la anticipación del TTL anterior"], ["Servidores autoritativos", "Al menos dos, en redes distintas", "Si solo hay uno y cae, tu dominio desaparece"], ["Renovación del dominio", "Automática y con aviso", "Un dominio vencido se lleva sitio y correo"]],
    m: [["Tiempo de resolución", "p95 desde varias regiones. Arriba de 100 ms ya retrasa la página."], ["SERVFAIL y NXDOMAIN", "Un salto suele ser un registro borrado por error."], ["Días para que venza el dominio", "Y las firmas de DNSSEC, si las usas."]],
    src: [["RFC 1034 y RFC 1035", "Conceptos y formato de mensajes", "https://www.rfc-editor.org/rfc/rfc1035"], ["RFC 9499", "Terminología de DNS, 2024", "https://www.rfc-editor.org/rfc/rfc9499"], ["RFC 2308", "Cómo se guarda un «no existe»", "https://www.rfc-editor.org/rfc/rfc2308"], ["RFC 8484", "DNS sobre HTTPS", "https://www.rfc-editor.org/rfc/rfc8484"], ["Cloudflare Learning, DNS", "Una introducción con dibujos", "https://www.cloudflare.com/learning/dns/what-is-dns/"]] },
  camino: [
["Nadie sabe todo, y no hace falta", "mas ana comic sc t1 t2"],
["El recorrido", "pasos dg cod"],
["Los registros que vas a usar", "t3 ej"],
["Copias en todos lados", "t4 tip P1 M1"],
["Mudarse sin que nadie lo note", "f3* P2 E1 E2"],
["Leer una falla", "f2* M2"],
["El mensaje por dentro", "f1*", n("Repartir gente con DNS", `<p>El autoritativo puede contestar distinto según quién pregunta. Un CDN lo usa para mandarte al centro más cercano. Tiene un límite: ve la dirección del resolutor, no la tuya.</p>${tabla(["Técnica", "Qué hace", "Con qué falla"], [["Varias direcciones", "Devuelve una lista y el cliente elige", "No sabe si una está caída"], ["Por región", "Contesta según el resolutor", "Un resolutor lejano te manda lejos"], ["Con revisión de salud", "Quita de la lista al que no responde", "Tarda lo que dure el TTL"], ["Anycast", "La misma IP existe en muchos lugares", "No es DNS: lo resuelve BGP"]])}`)],
["Que nadie conteste por ti", "f4* E3 P3 P4 M3"],
["Hasta dónde llega", "si"]] },

{ id: "tls", comic: C.comicTls, cat: "red", tema: "TLS", niv: [["Dificultad", 3], ["Protección", 3], ["Tiempo que agrega", 1]],
  hero: ["tls", [["Cliente", "Propone cómo cifrar y manda la mitad de una clave."], ["Certificado", "Dice de quién es el servidor, firmado por alguien de confianza."], ["Clave compartida", "Cada lado la calcula. Nunca viaja."], ["Canal", "Desde aquí, quien esté en medio solo ve ruido."]]],
  def: "<b>TLS</b> es el protocolo que cifra una conexión y demuestra con quién estás hablando. HTTPS es HTTP dentro de TLS.",
  mas: "Da tres cosas a la vez: nadie lee, nadie cambia nada sin que se note, y el servidor prueba que es dueño del dominio.",
  ana: "Una caja con dos candados y una identificación. Primero revisas la credencial y luego cierran la caja entre los dos.",
  term: [["Certificado", "Una clave pública y un dominio, firmados por una autoridad."], ["Autoridad (CA)", "Quien firma. Tu sistema trae una lista de las que acepta."], ["Clave efímera", "Se usa en una sola conexión y se tira."], ["Suite de cifrado", "La combinación de algoritmos que acuerdan los dos."]],
  sin: "En la red de un café, cualquiera puede leer tu contraseña o cambiar la página que recibes.", con: "Ven que hablas con un servidor y cuánto mandas. Nada de lo que dices.",
  como: { dg: dg("Saludo de TLS 1.3", { a: ["client:web", "navegador", 90, 0], b: ["component", "servidor", 450, 0] }, [[S, "a", "b", "ClientHello: mi media clave"], [R, "b", "a", "ServerHello: la mía"], [R, "b", "a", "certificado y firma, ya cifrados"], [S, "a", "b", "Finished"], [S, "a", "b", "GET / cifrado"], [R, "b", "a", "200 cifrado"]], 540, "sequence"), pasos: [["Propone", "Versiones, algoritmos y una media clave recién hecha."], ["Contesta", "El servidor elige y manda la suya. Los dos calculan la misma clave."], ["Se identifica", "Manda su certificado y firma el saludo para probar que es suyo."], ["Revisas", "Dominio, fechas, firmas y cadena hasta una autoridad conocida."], ["Hablan", "Todo va cifrado. Fue un solo viaje extra."]] },
  ej: { t: "El navegador revisa cuatro cosas", html: quiz([["El certificado es de <code>tienda.example</code> y visitas <code>pagos.tienda.example</code>", 1, "Un nombre no cubre a sus subdominios. Hace falta agregarlo o usar <code>*.tienda.example</code>.", null, "nia", "plan"], ["Venció ayer a las 23:59", 1, "No hay tolerancia. Por eso la renovación debe ser automática.", null, "beto", "panico"], ["Lo firmó una autoridad de tu lista, el dominio coincide y está vigente", 0, "Eso prueba que hablas con el dueño del dominio. No que sea honesto.", null, "vera", "feliz"], ["Está bien, pero el servidor no mandó el certificado intermedio", 1, "Algunos navegadores lo consiguen solos. <code>curl</code>, móviles y otros servidores no.", null, "alex", "uff"]], ["Pasa", "Falla"]) },
  cod: code("c-tls", `$ openssl s_client -connect tienda.example:443 -servername tienda.example
Certificate chain
 0 s:CN=tienda.example
   i:C=US, O=Let's Encrypt, CN=E7
 1 s:C=US, O=Let's Encrypt, CN=E7
   i:C=US, O=Internet Security Research Group, CN=ISRG Root X1
New, TLSv1.3, Cipher is TLS_AES_128_GCM_SHA256
Verify return code: 0 (ok)`, "terminal, resumido", { notas: [[3, 4, "El tuyo", "s es de quién es, i es quién lo firmó."], [5, 6, "El intermedio", "Si falta este escalón, la cadena se rompe. La raíz no se manda: ya la tienes."], [7, 8, "Lo acordado", "Versión, cifrado y veredicto."]] }),
  tip: { t: "TLS 1.2 contra TLS 1.3", html: tabla(["", "TLS 1.2", "TLS 1.3"], [["Viajes antes de hablar", "2", "1, o 0 al volver"], ["Secreto hacia adelante", "Según la suite", "Siempre"], ["Certificado visible en la red", "Sí", "No, ya va cifrado"], ["Suites", "Decenas, varias débiles", "Cinco, todas buenas"], ["Año", "2008", "2018"]]) + `<p class="nota">TLS 1.0 y 1.1 están retirados desde 2021. SSL, el nombre que todos usan, lleva muerto desde 2015.</p>` },
  err: [["Funciona en Chrome y falla en el servidor", "Falta el certificado intermedio.", "Configura la cadena completa, <code>fullchain.pem</code>, no solo el tuyo."], ["Apagué la verificación para que conectara", "Con <code>rejectUnauthorized: false</code> cifras con cualquiera, incluido quien está en medio.", "Agrega la autoridad que falta, solo para esa conexión."], ["Se venció el certificado un domingo", "La renovación era una tarea en el calendario de alguien.", "Automatiza con ACME y avisa cuando falten 14 días."]],
  si: ["Siempre, también dentro de tu red.", "Cuando dos servicios necesitan saber quién es el otro: TLS mutuo."], no: ["No lo uses como prueba de que un sitio es de fiar: solo prueba el dominio.", "No inventes tu propio cifrado en su lugar."],
  rec: ["Cifra, detecta cambios e identifica.", "La clave se calcula en los dos lados y nunca viaja.", "Un certificado prueba el dominio, no las intenciones."], preg: ["Alguien graba todo tu tráfico hoy y roba la clave privada del servidor en un año. ¿Puede leerlo?", "No, si se usó TLS 1.3. La clave privada solo firma. Las de cifrado eran efímeras y ya no existen."], rel: ["dns", "http", "jwt"],
  fo: { f: [
["Acordar un secreto a la vista de todos", `<p>Los dos lados eligen un número privado y publican el resultado de una cuenta fácil de hacer y muy difícil de deshacer. Con su número y lo que publicó el otro, llegan al mismo valor. Con números chicos se puede seguir:</p>${formula("g = 5, p = 23", [["Tú eliges 6", "publicas 5⁶ mod 23 = 8"], ["El servidor elige 15", "publica 5¹⁵ mod 23 = 19"], ["Tú calculas", "19⁶ mod 23 = 2"], ["El servidor calcula", "8¹⁵ mod 23 = 2"]])}<p>Quien escucha ve 5, 23, 8 y 19, y no llega al 2 sin probar. En la práctica se usan curvas elípticas como X25519, con números de 256 bits. Los navegadores ya la combinan con ML-KEM, que resiste a una computadora cuántica.</p>`],
["La cadena de confianza", `<p>Tu sistema trae un centenar largo de raíces. Una raíz casi nunca firma sitios: firma intermedias, y ellas firman el tuyo. Si una intermedia falla, se cambia sin tocar los sistemas de nadie.</p>${dg("Quién firma a quién", { r: ["auth", "raíz", 70, 60], i: ["auth", "intermedia", 270, 60], h: ["component", "tienda.example", 480, 60] }, [[D, "i", "r", "firmada por"], [D, "h", "i", "firmado por"]], 550)}<p>Cada certificado público queda además en registros abiertos (Certificate Transparency). Así te enteras si alguien emitió uno de tu dominio sin permiso.</p>`],
["Volver más rápido, con cuidado", `<p>Al terminar, el servidor da un boleto. En la siguiente visita se retoma la sesión sin mandar el certificado, y hasta se pueden enviar datos en el primer paquete: 0-RTT.</p>${turnos(["Navegador", "Servidor"], [[0, "ClientHello, boleto y GET /precios", "Todo en el primer viaje"], [1, "ServerHello y la respuesta", "Cero viajes extra"], [0, "(alguien graba y repite ese primer paquete)", "Es válido otra vez", "mal"]])}<p>Por eso 0-RTT solo sirve para peticiones que se pueden repetir, como un GET. Un pago ahí podría cobrarse dos veces.</p>`],
["Lo que se sigue viendo", `<p>El nombre del sitio viaja en claro en el primer mensaje (SNI), porque el servidor necesita saber qué certificado presentar. También se ven las IP, el tamaño y el ritmo.</p>${tabla(["Dato", "¿Se ve?", "Qué lo esconde"], [["Dominio visitado", "Sí, en SNI y en DNS", "ECH, junto con DNS cifrado"], ["Ruta y parámetros", "No", "Ya van cifrados"], ["Contenido y cookies", "No", "Ya van cifrados"], ["Tamaño y momento", "Sí", "Solo relleno, y casi nadie lo usa"]])}`],
    ],
    p: [["Versiones", "TLS 1.2 y 1.3", "Las anteriores solo sirven para que te ataquen"], ["Duración del certificado", "90 días o menos, automática", "El máximo es de 200 días desde marzo de 2026, baja a 100 en 2027 y a 47 en 2029"], ["HSTS", "<code>max-age=31536000; includeSubDomains</code>", "Empieza con unos minutos: mientras dure no hay regreso a HTTP"], ["Clave", "ECDSA P-256", "Más chica y rápida que RSA de 2048, con seguridad mayor"]],
    m: [["Días para que venza cada certificado", "Medido desde afuera, no desde el archivo."], ["Tiempo del saludo", "Y qué parte de las conexiones se retoma."], ["Fallas de saludo por motivo", "Un salto en «certificado desconocido» es una cadena incompleta."]],
    src: [["RFC 8446", "TLS 1.3", "https://www.rfc-editor.org/rfc/rfc8446"], ["RFC 9325", "Recomendaciones de uso, 2022", "https://www.rfc-editor.org/rfc/rfc9325"], ["Mozilla SSL Configuration Generator", "Configuraciones listas para tu servidor", "https://ssl-config.mozilla.org/"], ["The Illustrated TLS 1.3 Connection", "Cada byte del saludo, explicado", "https://tls13.xargs.org/"], ["CA/Browser Forum, Ballot SC-081v3", "El calendario de duración de certificados", "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/"], ["RFC 8555", "ACME, la renovación automática", "https://www.rfc-editor.org/rfc/rfc8555"]] },
  camino: [
["Una caja cerrada entre dos", "mas ana comic sc"],
["El saludo, en un viaje", "pasos dg t4 M2"],
["Un secreto que nunca viaja", "t3 f1*", n("Para qué tirar la clave", `<p>Antes era común que el navegador cifrara un secreto con la clave pública del servidor. Quien grabara el tráfico y consiguiera la clave privada años después podía leer todo. Con claves efímeras no hay nada que robar: a eso se le llama <b>secreto hacia adelante</b>.</p>`)],
["¿Con quién estoy hablando?", "t1 t2 f2* ej"],
["Leer un certificado", "cod E1 M3"],
["Versiones y claves", "tip P1 P4"],
["Renovar sin acordarse", "P2 E3 M1"],
["Obligar a que sea HTTPS", "P3", n("La primera visita", `<p>Alguien escribe <code>tienda.example</code> y el navegador podría salir por HTTP. En ese instante, quien está en medio contesta antes que tú. HSTS le dice al navegador que nunca más lo intente sin cifrar, y la lista de precarga cubre hasta la primera vez.</p>${code("n-tls", `HTTP/1.1 200 OK
Strict-Transport-Security: max-age=31536000; includeSubDomains`, "respuesta", { notas: [[2, 2, "Un año de memoria", "Y no hay botón para ignorar un certificado malo."]] })}`)],
["Lo que TLS no tapa", "f3 f4 E2 si"]] },
]; };
