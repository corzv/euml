// A fondo: redes, web, APIs, bases de datos y seguridad
export default ({ code, dg, tabla, F: { bits, tira, turnos, formula, fr, curva, fino } }) => ({
osi: {
  f: [
["Lo que cuesta cada sobre", `<p>Cada capa cobra su envoltura. En Ethernet, la carga máxima normal (MTU) es de 1,500 bytes, y de ahí salen los encabezados de IP y TCP. Lo que queda para tus datos se llama MSS.</p>${tira("Una trama llena, en bytes", [["Ethernet", "14", 14], ["IP", "20", 16], ["TCP", "20", 16], ["Tus datos", "1,460", 70, "k"], ["FCS", "4", 10]], "Con preámbulo y pausa entre tramas ocupa 1,538 en el cable: 94.9% es tuyo. El ancho del dibujo no está a escala.")}<p>Con mensajes chicos la cuenta cambia. Para mandar 1 byte hacen falta 40 de encabezados: por eso TCP intenta juntar escrituras pequeñas.</p>`],
["Tres direcciones, tres alcances", `<p>Un mismo paquete lleva tres identificadores a la vez. Lo que confunde es que uno cambia en cada salto y los otros no.</p>${tabla(["Capa", "Dirección", "Alcance", "En cada salto"], [["Enlace", "MAC, 48 bits", "La red local", "Cambia: apunta al siguiente equipo"], ["Red", "IP, 32 o 128 bits", "De extremo a extremo", "Se conserva, salvo con NAT"], ["Transporte", "Puerto, 16 bits", "Dentro del equipo", "Se conserva, salvo con NAT"]])}<p>Una conexión se identifica por cinco datos: protocolo, IP y puerto de origen, IP y puerto de destino. Por eso un servidor atiende a miles de clientes en un solo puerto 443.</p>`],
["Diagnosticar de abajo hacia arriba", `<p>Cada comando confirma una capa. En cuanto uno falla, el problema está ahí o justo debajo; seguir más arriba es perder tiempo.</p>${code("f-osi", `ip link show eth0
ip neigh
ping -c 3 192.0.2.1
traceroute tienda.example
dig +short tienda.example
nc -vz tienda.example 443
openssl s_client -connect tienda.example:443 -servername tienda.example
curl -v https://tienda.example/precios`, "terminal", { notas: [[1, 2, "Capas 1 y 2", "¿Hay enlace? ¿Se conoce la MAC del ruteador?"], [3, 4, "Capa 3", "¿Responde el ruteador? ¿Hasta qué salto se llega?"], [5, 6, "Nombre y capa 4", "¿Resuelve el dominio? ¿Abre el puerto?"], [7, 8, "De TLS a HTTP", "¿Sirve el certificado? ¿Qué contesta la aplicación?"]] })}<p>Ojo con <code>ping</code>: muchas redes bloquean ICMP. Que no conteste no prueba que el equipo esté caído.</p>`],
["Balancear en la 4 o en la 7", `<p>La distinción de capas tiene un uso muy concreto al elegir un balanceador.</p>${tabla(["", "Capa 4", "Capa 7"], [["Ve", "IP y puerto", "Ruta, encabezados y cookies"], ["Reparte", "Conexiones", "Peticiones"], ["TLS", "Suele pasarlo intacto", "Lo termina y lee el contenido"], ["Con HTTP/2 y gRPC", "Una conexión larga cae en un solo servidor", "Reparte cada flujo"], ["Conviene", "Bases de datos, volumen, latencia mínima", "Rutas por servicio, reintentos, WAF"]])}`],
["El paquete que no cabe", `<p>Síntoma clásico: la conexión abre, las respuestas cortas llegan y las largas se congelan. Un tramo, casi siempre una VPN, tiene un MTU menor. El ruteador descarta el paquete grande y avisa con un ICMP, pero un firewall se comió el aviso. Se conoce como <b>agujero negro de MTU</b>.</p>${code("f-osi2", `ping -M do -s 1472 tienda.example
ping -M do -s 1372 tienda.example`, "terminal", { notas: [[1, 1, "1,472 más 28", "Suma 1,500 con los encabezados de IP e ICMP. <code>-M do</code> prohíbe partirlo."], [2, 2, "Baja hasta que pase", "Si este sí llega, un tramo tiene un MTU menor."]] })}<p>Se corrige dejando pasar el ICMP «fragmentación necesaria», o ajustando el MSS en el túnel.</p>`],
  ],
  p: [["MTU", "1,500; 9,000 solo dentro de tu red", "Las tramas gigantes requieren que todos los equipos del camino las acepten"], ["ICMP", "No bloquearlo todo", "Sin él se rompe el descubrimiento de MTU"], ["Balanceador", "Capa 7 para HTTP, 4 para lo demás", "Depende de si necesitas leer la petición"], ["Dónde termina TLS", "En el borde, y cifrar otra vez hacia adentro", "La red interna tampoco es de confianza"]],
  m: [["Errores de interfaz", "Descartes y CRC en <code>ip -s link</code>: cable, óptica o puerto."], ["Pérdida y latencia por salto", "<code>mtr</code> durante unos minutos, no un solo <code>traceroute</code>."], ["Tiempos por fase", "Nombre, conexión, TLS y primer byte, por separado."]],
  src: [["ISO/IEC 7498-1:1994", "El modelo de referencia. La UIT lo publica gratis como X.200", "https://www.itu.int/rec/T-REC-X.200"], ["RFC 1122", "Las cuatro capas que usa internet en la práctica", "https://www.rfc-editor.org/rfc/rfc1122"], ["RFC 4821", "Descubrir el MTU sin depender de ICMP", "https://www.rfc-editor.org/rfc/rfc4821"], ["TCP/IP Illustrated, Fall y Stevens, volumen 1", "2.ª edición, 2011"]],
},
ip: {
  f: [
["La cabecera, campo por campo", `${bits("Cabecera de IPv4: 20 bytes sin opciones", [[["Versión", 4], ["Largo", 4], ["DSCP y ECN", 8], ["Longitud total", 16]], [["Identificación", 16], ["Marcas", 3], ["Desplazamiento", 13]], [["TTL", 8, "k"], ["Protocolo", 8], ["Suma de control", 16]], [["Dirección de origen", 32, "k"]], [["Dirección de destino", 32, "k"]]], "Protocolo dice quién sigue: 1 es ICMP, 6 es TCP y 17 es UDP.")}<p>Cada ruteador resta uno al TTL, y con eso cambia la suma de control: hay que recalcularla en cada salto. IPv6 la eliminó, junto con la fragmentación en los ruteadores. Su cabecera es más grande, 40 bytes, pero de tamaño fijo y más rápida de procesar.</p>`],
["Cómo elige el siguiente salto", `<p>La tabla de rutas puede tener varias entradas que coinciden. Gana la <b>más específica</b>: la de prefijo más largo, sin importar el orden.</p>${tabla(["Destino", "Siguiente salto", "¿Coincide con 10.1.2.50?"], [["0.0.0.0/0", "203.0.113.1", "Sí, con 0 bits. Es la de último recurso"], ["10.0.0.0/8", "10.0.0.1", "Sí, con 8"], ["10.1.0.0/16", "10.1.0.1", "Sí, con 16"], ["10.1.2.0/24", "10.1.2.1", "<b>Sí, con 24. Gana</b>"], ["10.1.2.64/26", "10.1.2.65", "No: cubre de 64 a 127"]])}<p>Esta regla explica un accidente conocido: si una red anuncia por error un prefijo más específico que el tuyo, el tráfico de internet se va con ella.</p>`],
["Partir una red sin calculadora", `<p>La máscara dice qué bits son fijos. Un equipo hace un AND entre la dirección y la máscara: si el resultado coincide con el suyo, el destino es local; si no, se lo manda al ruteador.</p>${tabla(["Prefijo", "Máscara", "Direcciones", "Uso común"], [["/16", "255.255.0.0", "65,536", "Una red de nube completa"], ["/20", "255.255.240.0", "4,096", "Una subred con contenedores"], ["/24", "255.255.255.0", "256", "Una oficina"], ["/28", "255.255.255.240", "16", "Un balanceador"], ["/32", "255.255.255.255", "1", "Un equipo exacto, en reglas de firewall"]])}<p>Cada bit que agregas parte la red en dos. Una /24 da cuatro /26 de 64: empiezan en 0, 64, 128 y 192.</p>${fino("Rangos reservados que conviene reconocer", tabla(["Rango", "Para qué"], [["10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16", "Redes privadas"], ["100.64.0.0/10", "NAT del proveedor. No es una dirección pública tuya"], ["169.254.0.0/16", "Local del enlace. En la nube, 169.254.169.254 entrega credenciales"], ["127.0.0.0/8", "El propio equipo, no solo 127.0.0.1"], ["192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24", "Documentación, como en esta página"], ["fc00::/7 y fe80::/10", "Privadas y locales del enlace en IPv6"]]))}`],
["NAT: una dirección para todos", `<p>El ruteador cambia el origen privado por el suyo y anota de quién era cada puerto. Al volver la respuesta, busca en la tabla y la reparte.</p>${tabla(["Adentro", "Afuera", "Destino"], [["192.168.1.24:51000", "203.0.113.7:40001", "198.51.100.9:443"], ["192.168.1.31:51000", "203.0.113.7:40002", "198.51.100.9:443"]])}<p>Tiene dos consecuencias. Nadie puede iniciar una conexión hacia adentro si no hay una regla, y los puertos se acaban: hacia un mismo destino hay unos 64 mil por dirección. Un servicio en la nube que abre conexiones sin reutilizarlas agota ese cupo y falla de forma intermitente.</p>`],
["Partir paquetes, y por qué se evita", `<p>En IPv4, un ruteador puede partir un paquete que no cabe. Si se pierde un pedazo, se pierde todo, y solo el primero lleva los puertos, así que muchos firewalls descartan el resto. IPv6 lo prohíbe en el camino: solo parte quien envía, y todo enlace debe aceptar al menos 1,280 bytes.</p>`],
  ],
  p: [["Rango de una red nueva", "Uno que no use nadie más de la empresa", "Dos redes con el mismo rango no se pueden unir después"], ["Tamaño de subred", "El doble de lo que calculas", "Agrandarla suele implicar rehacerla. AWS reserva 5 direcciones en cada una"], ["Escuchar en", "0.0.0.0 en contenedores; 127.0.0.1 en lo local", "Adentro de un contenedor, 127.0.0.1 solo lo ve él mismo"], ["IP del cliente detrás de un proxy", "Leer <code>X-Forwarded-For</code> solo de proxies propios", "Cualquiera puede escribir ese encabezado"], ["IPv6", "Encendido, con sus propias reglas de firewall", "Es común cerrar IPv4 y dejar IPv6 abierto"]],
  m: [["Direcciones libres por subred", "Quedarse sin ellas impide crecer justo en la hora pico."], ["Puertos de NAT en uso", "Y los errores al asignarlos."], ["Paquetes con TTL agotado", "Indican un ciclo de rutas."]],
  src: [["RFC 791", "IPv4", "https://www.rfc-editor.org/rfc/rfc791"], ["RFC 8200", "IPv6: cabecera fija y MTU mínimo de 1,280", "https://www.rfc-editor.org/rfc/rfc8200"], ["RFC 4632", "CIDR y el prefijo más largo", "https://www.rfc-editor.org/rfc/rfc4632"], ["RFC 1918 y RFC 6598", "Rangos privados y NAT del proveedor", "https://www.rfc-editor.org/rfc/rfc1918"], ["IANA, registro de direcciones especiales", "La lista completa", "https://www.iana.org/assignments/iana-ipv4-special-registry"]],
},
tcp: {
  f: [
["La cabecera, campo por campo", `${bits("Cabecera de TCP: 20 bytes sin opciones", [[["Puerto de origen", 16], ["Puerto de destino", 16]], [["Número de secuencia", 32, "k"]], [["Número de acuse", 32, "k"]], [["Largo", 4], ["Reserva", 4], ["Banderas", 8, "k"], ["Ventana", 16, "k"]], [["Suma de control", 16], ["Puntero urgente", 16]]], "Las banderas incluyen SYN, ACK, FIN, RST y PSH.")}<p>La secuencia cuenta <b>bytes</b>, no segmentos. Si mandas 1,000 bytes desde el 5,000, el acuse que esperas es 6,000: el siguiente que falta. La cuenta empieza en un número difícil de adivinar para que nadie meta datos en tu conexión.</p>`],
["Los estados, y qué dicen cuando se acumulan", `<p>El saludo es corto. Lo interesante es la despedida, porque cada dirección se cierra por separado y quien cierra primero se queda esperando.</p>${dg("Cierre de una conexión", { e: ["state", "ESTABLISHED", 70, 110], f1: ["state", "FIN-WAIT-1", 250, 30], f2: ["state", "FIN-WAIT-2", 420, 30], t: ["state", "TIME-WAIT", 590, 30], w: ["state", "CLOSE-WAIT", 250, 190], l: ["state", "LAST-ACK", 420, 190] }, [["transition", "e", "f1", "cierro yo"], ["transition", "f1", "f2"], ["transition", "f2", "t"], ["transition", "e", "w", "cierra el otro"], ["transition", "w", "l"]], 660)}${tabla(["Si ves muchas en", "Qué está pasando", "Qué hacer"], [["SYN-SENT", "Nadie contesta el saludo", "Firewall, ruta o equipo caído"], ["SYN-RECEIVED", "Llegan saludos que no terminan", "Puede ser un ataque: activa SYN cookies"], ["CLOSE-WAIT", "El otro cerró y tu programa no", "Es un error tuyo: falta cerrar el socket"], ["TIME-WAIT", "Tú cierras muchas conexiones cortas", "Reutilízalas. Esperar es normal y evita mezclar datos viejos"]])}`],
["Cuánto esperar antes de repetir", `<p>El tiempo límite se calcula con lo que ha tardado la red, no es fijo. Se lleva un promedio del viaje redondo (RTT) y otro de cuánto varía.</p>${formula("RTO = SRTT + 4 × RTTVAR", [["SRTT", "7/8 del promedio anterior más 1/8 de la medida nueva."], ["RTTVAR", "3/4 de la variación anterior más 1/4 de la nueva."], ["Tras fallar", "El RTO se duplica en cada intento."]])}<p>El RFC pide un mínimo de un segundo; Linux usa 200 ms. Como de todos modos es una eternidad, existe un atajo: con <b>tres acuses repetidos</b>, el emisor da por perdido el segmento y lo repite sin esperar. SACK agrega qué sí llegó, para no mandar de más.</p>`],
["Dos frenos distintos", `<p>El <b>control de flujo</b> protege a quien recibe: la ventana (rwnd) dice cuánto espacio le queda. El <b>control de congestión</b> protege a la red: cwnd es lo que el emisor cree que el camino aguanta. Se manda lo menor de los dos.</p>${curva("Ventana de congestión en una conexión nueva", { x: [0, 22, [[0, "0"], [5, "5"], [10, "10"], [15, "15"], [20, "20"]]], y: [0, 180, [0, 40, 80, 120, 160]], ejex: "Viajes redondos", ejey: "Segmentos en vuelo", series: [["cwnd", [[0, 10], [1, 20], [2, 40], [3, 80], [4, 160], [4.2, 80], ...Array.from({ length: 11 }, (_, i) => [5 + i, 81 + i]), [15.2, 45], ...Array.from({ length: 7 }, (_, i) => [16 + i, 46 + i])], ""]], pie: "Arranca en 10 y se duplica por viaje. Al perder un paquete baja a la mitad y crece de uno en uno. Es el esquema clásico, Reno." })}<p>Con esto se entiende por qué una respuesta de 14 KB llega en un viaje y una de 15 KB en dos: 10 segmentos de 1,460 son 14,600 bytes. Linux, macOS y Windows usan hoy CUBIC, que baja a 70% y recupera más rápido. BBR, de Google, estima el ancho de banda en vez de esperar pérdidas.</p>`],
["El límite que no es el ancho de banda", `<p>Un enlace lejano necesita muchos datos en vuelo para ir lleno. Esa cantidad es el producto de ancho de banda por retraso.</p>${formula("BDP = ancho de banda × RTT", [["100 Mbps, 80 ms", "1 MB en vuelo para llenarlo"], ["Con 64 KB de ventana", "65,535 × 8 / 0.08 s = 6.5 Mbps, aunque pagues 100"]])}<p>El campo de ventana mide 16 bits, así que no pasa de 64 KB. La opción de escala, que se acuerda en el SYN, lo multiplica hasta 1 GB. Un equipo intermedio que borre esa opción deja la conexión lenta sin marcar ningún error.</p>${fino("Los 40 ms misteriosos: Nagle contra el acuse retrasado", `<p>Nagle retiene un segmento chico mientras haya otro sin confirmar. El receptor, por su parte, espera hasta 40 ms por si puede montar el acuse en una respuesta. Si escribes el encabezado y luego el cuerpo en dos llamadas, cada lado espera al otro. Se arregla escribiendo todo junto, o con <code>TCP_NODELAY</code>. Node ya lo activa en sus clientes y servidores HTTP.</p>`)}`],
  ],
  p: [["Reutilizar conexiones", "Siempre, con un grupo por destino", "Una nueva cuesta un viaje, más uno de TLS 1.3, y arranca con cwnd de 10"], ["Tiempo límite al conectar", "1 a 3 s", "Sin él, Linux insiste con el SYN entre uno y dos minutos"], ["Keepalive", "Menor que el del balanceador", "Linux espera 2 horas; un NAT olvida mucho antes"], ["Quién cierra primero", "El cliente, o el servidor después que él", "Si el servidor cierra al mismo tiempo que llega una petición, el cliente ve un 502"], ["Cola de entrada", "<code>somaxconn</code> y <code>backlog</code> acordes", "Llena, los saludos se pierden en silencio"]],
  m: [["Retransmisiones", "Arriba de 1% ya se siente. <code>nstat -az TcpRetransSegs</code>"], ["RTT, cwnd y ventana por conexión", "<code>ss -ti</code>"], ["Conexiones por estado", "<code>ss -s</code>. Un CLOSE-WAIT que solo crece es una fuga."], ["Desbordes de la cola", "<code>nstat -az TcpExtListenOverflows</code>"]],
  src: [["RFC 9293", "TCP, edición de 2022 que reemplaza al RFC 793", "https://www.rfc-editor.org/rfc/rfc9293"], ["RFC 5681 y RFC 6928", "Control de congestión, y la ventana inicial de 10", "https://www.rfc-editor.org/rfc/rfc5681"], ["RFC 6298", "Cálculo del RTO", "https://www.rfc-editor.org/rfc/rfc6298"], ["RFC 9438", "CUBIC", "https://www.rfc-editor.org/rfc/rfc9438"], ["RFC 7323", "Escala de ventana y marcas de tiempo", "https://www.rfc-editor.org/rfc/rfc7323"], ["High Performance Browser Networking, Ilya Grigorik", "Capítulo 2, gratis en línea", "https://hpbn.co/building-blocks-of-tcp/"]],
},
http: {
  f: [
["Qué promete cada método", `<p>Dos propiedades deciden si un proxy, un navegador o tu propio cliente pueden repetir una petición. <b>Seguro</b>: no pide cambiar nada. <b>Idempotente</b>: hacerlo varias veces deja el mismo resultado que hacerlo una.</p>${tabla(["Método", "Seguro", "Idempotente", "Se guarda en caché"], [["GET, HEAD", "Sí", "Sí", "Sí"], ["PUT", "No", "Sí", "No"], ["DELETE", "No", "Sí", "No"], ["POST", "No", "No", "Solo si lo dices, y casi nadie lo hace"], ["PATCH", "No", "No", "Igual que POST"]])}<p>Idempotente habla del efecto, no de la respuesta. El primer DELETE da 204 y el segundo 404: el recurso queda borrado en los dos casos.</p>`],
["Caché: no guardar, guardar y preguntar", `<p>Hay dos ahorros distintos. Con una copia <b>fresca</b> no sale ninguna petición. Con una <b>vencida</b>, el navegador pregunta si cambió, y si no, recibe un 304 sin cuerpo.</p>${code("f-http1", `GET /precios HTTP/1.1
If-None-Match: "v41"

HTTP/1.1 304 Not Modified
ETag: "v41"
Cache-Control: max-age=60, stale-while-revalidate=300`, "preguntar si cambió", { notas: [[1, 2, "Tengo esta", "Manda la etiqueta de su copia."], [4, 6, "Sigue igual", "Sin cuerpo. La copia vuelve a valer 60 segundos."]] })}${tabla(["Directiva", "Qué hace de verdad"], [["<code>no-store</code>", "No se guarda. Es la que quieres para datos privados"], ["<code>no-cache</code>", "Sí se guarda, pero hay que preguntar antes de usarla"], ["<code>private</code>", "Solo el navegador, nunca un CDN"], ["<code>s-maxage</code>", "Duración para cachés compartidas"], ["<code>immutable</code>", "Ni al recargar se pregunta. Para archivos con huella en el nombre"], ["<code>Vary: Accept-Encoding</code>", "Una copia distinta por cada valor de ese encabezado"]])}`],
["Dos personas editan lo mismo", `<p>Ana y Luis abren la versión 7. Ana guarda y queda la 8. Luis guarda y borra lo de Ana sin saberlo. Con <code>If-Match</code>, el servidor solo acepta el cambio si la versión sigue siendo la que se leyó.</p>${turnos(["Ana", "Luis"], [[0, "GET /articulos/5", "ETag: \"7\""], [1, "GET /articulos/5", "ETag: \"7\""], [0, "PUT, If-Match: \"7\"", "200, ahora es la 8"], [1, "PUT, If-Match: \"7\"", "412: ya no es la 7. Vuelve a leer", "mal"]])}<p>Para obligar a mandarlo, responde 428 a quien no traiga la condición.</p>`],
["Reintentar sin empeorar las cosas", `<p>Una petición sin respuesta deja la duda: ¿llegó o no? Con métodos idempotentes, repite. Con POST, hace falta una clave que el servidor recuerde.</p>${code("f-http2", `async function conReintentos(pedir, intentos = 4) {
  for (let i = 0; ; i++) {
    const r = await pedir().catch(() => null);
    const temporal = !r || [429, 502, 503, 504].includes(r.status);
    if (!temporal || i === intentos - 1) return r;

    const pide = Number(r?.headers.get("retry-after")) * 1000;
    const tope = Math.min(20_000, 500 * 2 ** i);
    await esperar(pide || Math.random() * tope);
  }
}

const clave = crypto.randomUUID();
await conReintentos(() => fetch("/pagos", {
  method: "POST",
  headers: { "Idempotency-Key": clave },
  body,
}));`, "reintentos.js", { notas: [[3, 5, "Solo lo temporal", "Un 400 va a fallar igual las cuatro veces."], [7, 9, "Con azar", "Si mil clientes esperan lo mismo, vuelven juntos y tiran otra vez al servidor."], [13, 18, "La misma clave", "Se crea fuera del ciclo. Adentro sería otro pago en cada intento."]] })}`],
["Errores que un programa entiende", `<p>El RFC 9457 define un formato común para que cada API no invente el suyo. El código dice la familia; <code>type</code>, el caso exacto.</p>${code("f-http3", `HTTP/1.1 422 Unprocessable Content
Content-Type: application/problem+json

{
  "type": "https://tienda.example/errores/sin-existencias",
  "title": "No hay piezas suficientes",
  "status": 422,
  "detail": "Pediste 5 y quedan 2.",
  "instance": "/pedidos/intentos/9f2",
  "disponibles": 2
}`, "respuesta", { notas: [[5, 7, "Estables", "El cliente decide con <code>type</code>. No cambia aunque cambies el texto."], [8, 9, "De esta vez", "Qué pasó aquí, y un número para rastrearlo."], [10, 10, "Tuyo", "Puedes agregar campos propios."]] })}${fino("Dónde termina un mensaje, y el ataque que nace ahí", `<p>En HTTP/1.1 el final se marca con <code>Content-Length</code> o con <code>Transfer-Encoding: chunked</code>. Si un mensaje trae los dos y el proxy cree en uno y el servidor en otro, lo que sobra se lee como el inicio de la petición de alguien más. Se llama contrabando de peticiones. Se evita rechazando mensajes ambiguos y usando HTTP/2 de punta a punta.</p>`)}`],
  ],
  p: [["Archivos con huella en el nombre", "<code>max-age=31536000, immutable</code>", "Si cambia el contenido cambia el nombre"], ["HTML", "<code>no-cache</code> con ETag", "Siempre pregunta, y casi siempre recibe un 304"], ["Cookie de sesión", "<code>Secure; HttpOnly; SameSite=Lax; Path=/</code>", "Ni el código de la página ni otro sitio la pueden usar"], ["Tiempos límite", "Cada servicio menos que quien lo llama", "Si no, el de atrás trabaja para alguien que ya se fue"], ["Compresión", "Brotli o zstd en texto; nada en imágenes", "Las imágenes ya vienen comprimidas"], ["Redirigir conservando el método", "307 o 308", "301 y 302 suelen convertir un POST en GET"]],
  m: [["Tiempo al primer byte, p50 y p95", "El promedio esconde a quien peor le va."], ["Tasa de aciertos de caché", "Por ruta. Un <code>Vary</code> de más la lleva a cero."], ["5xx y 4xx por separado", "Los primeros son tuyos. Un salto en los segundos suele ser un cliente recién publicado."]],
  src: [["RFC 9110", "Semántica: métodos, códigos, condiciones", "https://www.rfc-editor.org/rfc/rfc9110"], ["RFC 9111", "Caché", "https://www.rfc-editor.org/rfc/rfc9111"], ["RFC 9112", "HTTP/1.1 y el final de los mensajes", "https://www.rfc-editor.org/rfc/rfc9112"], ["RFC 9457", "Detalles de problemas, reemplaza al 7807", "https://www.rfc-editor.org/rfc/rfc9457"], ["MDN, HTTP", "La referencia más práctica", "https://developer.mozilla.org/docs/Web/HTTP"]],
},
http2: {
  f: [
["Una trama por dentro", `${bits("Cabecera de una trama: 9 bytes", [[["Longitud", 24], ["Tipo", 8, "k"]], [["Banderas", 8], ["R y flujo, primeros bits", 24, "k"]], [["Flujo, 8 bits finales", 8, "k"], ["Contenido", 24]]], "El identificador de flujo mide 31 bits. El flujo 0 es la conexión misma.")}${tabla(["Tipo", "Para qué"], [["HEADERS", "Abre un flujo con los encabezados comprimidos"], ["DATA", "El cuerpo, en pedazos de hasta 16 KB si no se acuerda otra cosa"], ["SETTINGS", "Cada lado anuncia sus límites al empezar"], ["WINDOW_UPDATE", "Da permiso de mandar más"], ["RST_STREAM", "Cancela un flujo sin cerrar la conexión"], ["GOAWAY", "«Ya no abras más»: así se apaga un servidor sin cortar a nadie"], ["PING", "Mide el viaje y comprueba que hay alguien"]])}`],
["El freno que limita las descargas", `<p>HTTP/2 tiene su propio control de flujo encima del de TCP: uno por flujo y otro por conexión. Los dos empiezan en 65,535 bytes. Con distancia, ese número manda más que tu ancho de banda.</p>${formula(`65,535 bytes / 100 ms ≈ 5.2 Mbps`, [["Por qué", "Tras mandar una ventana hay que esperar un viaje para recibir permiso."], ["Arreglo", "Subir <code>SETTINGS_INITIAL_WINDOW_SIZE</code>, y la ventana de conexión con WINDOW_UPDATE."]])}<p>Los navegadores anuncian ventanas de varios megas. El caso lento es el contrario: subir archivos a un servidor, o gRPC entre regiones, con los valores de fábrica.</p>`],
["HPACK: no repetir lo mismo", `<p>Una petición típica repite casi un kilobyte de cookies y encabezados. HPACK mantiene dos tablas iguales en ambos lados: una fija con 61 entradas comunes y otra que se llena durante la conexión, de 4,096 bytes por omisión.</p>${tabla(["Encabezado", "Primera vez", "Después"], [["<code>:method: GET</code>", "1 byte, está en la fija", "1 byte"], ["<code>user-agent: …</code>", "El texto con Huffman, y se anota", "1 byte"], ["<code>authorization: …</code>", "Marcado como nunca indexar", "Completo otra vez, a propósito"]])}<p>¿Por qué no usar gzip? Porque comprimir secretos junto con texto que controla el atacante deja adivinarlos por el tamaño. Ese ataque se llamó CRIME, y HPACK se diseñó para resistirlo.</p>`],
["Cómo se elige la versión", `<p>El navegador no prueba y falla. En el mismo saludo de TLS manda la lista de protocolos que conoce, en una extensión llamada ALPN, y el servidor escoge. No cuesta ningún viaje extra.</p>${code("f-h2", `curl -sI --http2 https://tienda.example -o /dev/null -w '%{http_version}'
openssl s_client -alpn h2,http/1.1 -connect tienda.example:443
curl -sI https://tienda.example | grep -i alt-svc`, "terminal", { notas: [[1, 2, "¿Habla HTTP/2?", "Debe responder 2, y ALPN h2."], [3, 3, "¿Ofrece HTTP/3?", "Se anuncia en <code>Alt-Svc</code>; el navegador lo usa a partir de la siguiente."]] })}<p>Dos piezas del diseño original ya no se usan: el envío anticipado (<i>server push</i>), que Chrome quitó en 2022, y el árbol de prioridades, reemplazado por el encabezado <code>Priority</code> del RFC 9218.</p>`],
["Cancelar también puede ser un ataque", `<p>En 2023 se descubrió que abrir un flujo y cancelarlo enseguida no cuenta contra el límite de flujos simultáneos, pero el servidor ya empezó a trabajar. Repetido miles de veces por segundo, logró ataques récord. Se registró como CVE-2023-44487, <b>Rapid Reset</b>.</p><p>La defensa está en contar cancelaciones por conexión y cerrar con GOAWAY a quien abuse. Vino en actualizaciones de casi todos los servidores: es una buena razón para mantener al día el tuyo.</p>`],
  ],
  p: [["Flujos simultáneos", "100 a 250", "El RFC recomienda no bajar de 100"], ["Ventana inicial en gRPC lejano", "1 MB o más, o ajuste automático", "Con 64 KB se queda en 5 Mbps a 100 ms"], ["Balanceador", "De capa 7", "En capa 4, todos los flujos de una conexión van al mismo servidor"], ["Vida máxima de la conexión", "Minutos, con GOAWAY y azar", "Así un servidor nuevo empieza a recibir carga"], ["Dominios repartidos", "Volver a uno solo", "Partir en varios era un truco de HTTP/1.1; aquí estorba"]],
  m: [["Flujos por conexión", "Cerca de 1, no estás ganando nada."], ["Peticiones por servidor", "Disparejas con gRPC: el balanceo es por conexión."], ["RST_STREAM por minuto", "Un salto indica clientes impacientes o un ataque."]],
  src: [["RFC 9113", "HTTP/2, edición de 2022 que reemplaza al 7540", "https://www.rfc-editor.org/rfc/rfc9113"], ["RFC 7541", "HPACK, y su sección sobre ataques por tamaño", "https://www.rfc-editor.org/rfc/rfc7541"], ["RFC 9218", "Prioridades extensibles", "https://www.rfc-editor.org/rfc/rfc9218"], ["RFC 9114 y RFC 9000", "HTTP/3 y QUIC", "https://www.rfc-editor.org/rfc/rfc9114"], ["CVE-2023-44487", "Rapid Reset", "https://nvd.nist.gov/vuln/detail/CVE-2023-44487"]],
},
sse: {
  f: [
["El formato completo cabe en una tabla", `<p>Es texto en UTF-8, línea por línea. Un renglón vacío despacha el evento. Lo que no se reconoce se ignora, y eso permite agregar campos sin romper a nadie.</p>${tabla(["Línea", "Efecto"], [["<code>data: hola</code>", "Agrega al contenido. Varias seguidas se unen con salto de línea"], ["<code>event: precio</code>", "Cambia el tipo: se escucha con <code>addEventListener(\"precio\")</code>, no con <code>onmessage</code>"], ["<code>id: 42</code>", "Se recuerda y se manda al reconectar"], ["<code>retry: 5000</code>", "Milisegundos antes de volver a intentar"], ["<code>: sigo aquí</code>", "Comentario. Mantiene viva la conexión sin despertar al cliente"]])}<p>Dos descuidos comunes: un JSON con saltos de línea dentro de un solo <code>data:</code> llega cortado, y un evento sin <code>data</code> no se entrega aunque traiga tipo.</p>`],
["Retomar donde se quedó", `<p>El navegador hace su parte: al reconectar manda <code>Last-Event-ID</code>. Lo que falta es tuyo: tener guardado lo reciente y mandarlo antes de engancharse a lo nuevo.</p>${code("f-sse1", `app.get("/avisos", async (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });

  let ultimo = Number(req.headers["last-event-id"] ?? 0);
  const manda = (e) => {
    if (e.id <= ultimo) return;
    ultimo = e.id;
    res.write("id: " + e.id + "\\ndata: " + JSON.stringify(e) + "\\n\\n");
  };

  const espera = [];
  let alDia = false;
  const salir = canal.suscribir((e) => (alDia ? manda(e) : espera.push(e)));
  const latido = setInterval(() => res.write(": sigo\\n\\n"), 15_000);
  req.on("close", () => { salir(); clearInterval(latido); });

  for (const e of await historia.desde(ultimo)) manda(e);
  espera.forEach(manda);
  alDia = true;
});`, "avisos.js", { notas: [[2, 6, "Sin intermediarios lentos", "<code>no-transform</code> evita que compriman; el otro apaga el búfer de nginx."], [8, 13, "Sin repetir", "Se descarta lo que ya se mandó."], [15, 17, "Primero suscribirse", "Al revés se pierde lo que pase mientras se lee la historia."], [21, 23, "Luego ponerse al día", "La historia, lo que esperaba y por fin lo que venga."]] })}`],
["Lo que EventSource no hace", `<p>Solo manda GET y no acepta encabezados propios, así que no puedes poner <code>Authorization</code>. Con cookies del mismo sitio funciona directo. No pongas el token en la dirección: queda en los registros. Cuando necesitas POST o encabezados, lee el flujo con <code>fetch</code>.</p>${code("f-sse2", `const r = await fetch("/chat", { method: "POST", headers, body, signal });
const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();

let resto = "";
for (;;) {
  const { value, done } = await lector.read();
  if (done) break;
  const partes = (resto + value).split("\\n\\n");
  resto = partes.pop();
  for (const p of partes) procesar(p);
}`, "chat.js", { notas: [[2, 2, "Letras partidas", "El decodificador guarda medio acento hasta que llega el resto."], [8, 9, "Eventos partidos", "Un trozo de red no es un evento. Lo incompleto espera al siguiente."]] })}<p>Es lo que hacen las librerías de modelos de IA. A cambio, reconectar vuelve a ser tu trabajo. Este lector supone <code>\\n</code>; el estándar también acepta <code>\\r\\n</code>, así que en producción usa una librería.</p>`],
["Un cliente lento te llena la memoria", `<p><code>res.write</code> devuelve <code>false</code> cuando el búfer está lleno. Si lo ignoras, todo lo que no cabe se queda en la memoria de tu proceso: un teléfono en un túnel puede costar cientos de megas.</p>${tabla(["Tipo de dato", "Qué hacer si no puede seguir"], [["Un estado: precio, avance", "Guardar solo el último y descartar los de en medio"], ["Una lista: mensajes, pedidos", "Cerrar la conexión. Volverá con su último id"], ["Texto de un modelo", "Pausar la lectura del modelo hasta el evento <code>drain</code>"]])}`],
["De un servidor a cien mil personas", `<p>Una conexión callada cuesta poco: un socket y algo de memoria. Lo caro es avisar a todos. Con varios servidores, quien publica no sabe dónde está cada cliente, así que se pone un canal en medio.</p>${dg("Repartir entre servidores", { p: ["component", "pedidos", 60, 110], c: ["channel", "canal", 230, 110], a: ["component", "servidor 1", 410, 30], b: ["component", "servidor 2", 410, 190], x: ["client:web", "clientes", 590, 30], y: ["client:web", "más clientes", 590, 190] }, [["async", "p", "c"], ["async", "c", "a"], ["async", "c", "b"], ["stream", "a", "x"], ["stream", "b", "y"]], 640)}<p>Al publicar una versión nueva se cortan todas a la vez y todas regresan juntas. Conviene cerrar por tandas y mandar un <code>retry</code> distinto a cada una.</p>`],
  ],
  p: [["Latido", "Cada 15 s", "El propio estándar lo sugiere por los proxies que cortan conexiones calladas"], ["Versión de HTTP", "2 o 3", "En HTTP/1.1 hay unas 6 conexiones por sitio, sumando todas las pestañas"], ["Historia guardada", "Lo que dura una desconexión normal, unos minutos", "Más atrás conviene recargar el estado completo"], ["Para detenerlo", "Responder 204", "Es la forma estándar de decir «no vuelvas»"], ["Funciones sin servidor", "Revisar su duración máxima", "La conexión se corta al llegar al límite; el id la rescata"]],
  m: [["Conexiones abiertas", "Por servidor. Si no bajan al cerrar pestañas, falta limpiar."], ["Retraso de punta a punta", "De que ocurre a que se ve."], ["Reconexiones por minuto", "Un ritmo exacto, cada 60 s, delata a un proxy."], ["Bytes pendientes", "<code>res.writableLength</code> encuentra a los lentos."]],
  src: [["HTML Living Standard, 9.2 Server-sent events", "Formato, reconexión y notas para autores", "https://html.spec.whatwg.org/multipage/server-sent-events.html"], ["MDN, Using server-sent events", "Límites por navegador", "https://developer.mozilla.org/docs/Web/API/Server-sent_events/Using_server-sent_events"], ["Node.js, Writable streams", "write, drain y contrapresión", "https://nodejs.org/api/stream.html"]],
},
soap: {
  f: [
["Dos versiones que no se entienden", `<p>Lo primero que hay que averiguar es cuál habla el otro sistema. Mandar una a un servicio de la otra termina en un error poco claro.</p>${tabla(["", "SOAP 1.1", "SOAP 1.2"], [["Espacio de nombres", "<code>schemas.xmlsoap.org/soap/envelope/</code>", "<code>www.w3.org/2003/05/soap-envelope</code>"], ["Tipo de contenido", "<code>text/xml</code>", "<code>application/soap+xml</code>"], ["Operación", "Encabezado HTTP <code>SOAPAction</code>", "Parámetro <code>action</code> del tipo de contenido"], ["Culpa del cliente", "<code>Client</code>", "<code>Sender</code>, con código 400"], ["Culpa del servidor", "<code>Server</code>", "<code>Receiver</code>, con código 500"], ["Dónde está", "La mayoría de lo que encontrarás", "Servicios más recientes"]])}`],
["Leer un WSDL sin perderse", `<p>Parece enorme, pero responde tres preguntas: qué se puede hacer, cómo se escribe y a dónde se manda. Léelo de abajo hacia arriba.</p>${code("f-soap1", `<types>
  <xsd:element name="ConsultarSaldo"> ... </xsd:element>
</types>

<message name="ConsultarSaldoEntrada">
  <part name="datos" element="b:ConsultarSaldo"/>
</message>

<portType name="Cuentas">
  <operation name="ConsultarSaldo">
    <input message="b:ConsultarSaldoEntrada"/>
    <output message="b:ConsultarSaldoSalida"/>
  </operation>
</portType>

<binding name="CuentasSoap" type="b:Cuentas"> ... </binding>

<service name="Banco">
  <port name="Cuentas" binding="b:CuentasSoap">
    <soap:address location="https://banco.example/cuentas"/>
  </port>
</service>`, "banco.wsdl", { notas: [[1, 7, "Los datos", "Tipos en XML Schema y mensajes que los usan."], [9, 14, "Lo que se puede hacer", "Es la interfaz: operaciones con entrada y salida."], [16, 22, "Cómo y a dónde", "Protocolo, estilo y dirección real."]] })}<p>Dos avisos: la dirección del WSDL suele ser la de pruebas, y los tipos pueden venir en otros archivos importados. Guarda una copia en tu repositorio: si el servicio cambia, lo verás en el diff.</p>`],
["Estilo: por qué hay cuatro y usas uno", `<p>El <i>binding</i> combina estilo (RPC o documento) con codificación (encoded o literal). El perfil de interoperabilidad WS-I prohibió <i>encoded</i>, y la práctica se quedó con <b>document/literal wrapped</b>: el cuerpo lleva un solo elemento con el nombre de la operación, y se puede validar contra el esquema.</p>${tabla(["Si ves", "Significa"], [["<code>style=\"document\" use=\"literal\"</code>", "Lo normal. Cualquier herramienta lo entiende"], ["<code>style=\"rpc\" use=\"literal\"</code>", "Válido. Algunas librerías piden configuración"], ["<code>use=\"encoded\"</code>", "Antiguo. Puede que tengas que armar el XML con plantillas"]])}`],
["Seguridad en el mensaje, no en el tubo", `<p>HTTPS protege entre dos equipos. Si el mensaje pasa por un intermediario, ahí queda abierto. WS-Security firma y cifra partes del XML, y la firma se conserva aunque el mensaje se guarde o se reenvíe.</p>${code("f-soap2", `<soap:Header>
  <wsse:Security soap:mustUnderstand="1">
    <wsu:Timestamp wsu:Id="TS">
      <wsu:Created>2026-12-21T10:00:00Z</wsu:Created>
      <wsu:Expires>2026-12-21T10:05:00Z</wsu:Expires>
    </wsu:Timestamp>
    <ds:Signature>
      <ds:Reference URI="#TS"/>
      <ds:Reference URI="#Cuerpo"/>
    </ds:Signature>
  </wsse:Security>
</soap:Header>`, "encabezado.xml, resumido", { notas: [[2, 2, "Obligatorio", "Quien no entienda este encabezado debe rechazar el mensaje, no ignorarlo."], [3, 6, "Con caducidad", "Evita que alguien repita un mensaje viejo. Tu reloj debe estar en hora."], [7, 10, "Qué cubre la firma", "Solo lo que se lista. Lo que quede fuera se puede cambiar."]] })}${fino("Firma válida, contenido falso", `<p>En el <b>envoltorio de firma</b>, el atacante mueve el cuerpo firmado a otra parte del documento y pone uno propio en su lugar. La firma sigue siendo válida porque su elemento existe, pero el programa lee el otro. La defensa: usar exactamente el nodo que se verificó, no volver a buscarlo por nombre.</p>`)}`],
["Envolverlo para no contagiar tu sistema", `<p>Los tipos generados desde un WSDL traen nombres y rarezas ajenas. Déjalos en un solo módulo que los traduzca a los tuyos; en diseño guiado por el dominio se llama <b>capa anticorrupción</b>.</p>${dg("El banco se queda afuera", { a: ["component", "cobros", 60, 90], p: ["interface", "Cuentas", 230, 90], t: ["component", "traductor", 400, 90], b: ["external", "banco SOAP", 580, 90] }, [["dependency", "a", "p", "usa"], ["dependency", "t", "p", "cumple"], ["sync", "t", "b", "sobre XML"]], 640)}<p>El traductor convierte también los Fault: «cuenta inexistente» es una respuesta del negocio; «tiempo agotado» se reintenta.</p>`],
  ],
  p: [["Cliente", "Generado del WSDL y versionado", "Escribir XML a mano falla con acentos, fechas y espacios de nombres"], ["Tiempo límite", "Conectar 5 s, leer 30 s o lo que diga el contrato", "Muchos servicios corren sobre sistemas lentos"], ["Lector de XML", "Sin DTD ni entidades externas", "Cierra XXE y la expansión que agota la memoria"], ["Certificados", "Alerta 30 días antes de vencer", "Con TLS mutuo, el tuyo también caduca y corta el servicio"], ["Registro", "El sobre completo, sin datos sensibles", "El soporte del otro lado te lo va a pedir"], ["Archivos", "MTOM en vez de base64", "Base64 pesa un tercio más"]],
  m: [["Fault por código", "Separar los de negocio de los técnicos."], ["Latencia por operación", "Todas usan la misma dirección: hay que medir por nombre."], ["Días para que venza el certificado", "De los dos lados."]],
  src: [["SOAP 1.2, parte 1", "Recomendación del W3C, 2.ª edición, 2007", "https://www.w3.org/TR/soap12-part1/"], ["SOAP 1.1", "Nota del W3C, 2000. La que usa la mayoría", "https://www.w3.org/TR/2000/NOTE-SOAP-20000508/"], ["WSDL 1.1", "Nota del W3C, 2001", "https://www.w3.org/TR/wsdl"], ["WS-Security 1.1.1", "OASIS", "https://docs.oasis-open.org/wss-m/wss/v1.1.1/wss-SOAPMessageSecurity-v1.1.1.html"], ["OWASP, XML External Entity Prevention", "Cómo configurar cada lector", "https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html"]],
},
graphql: {
  f: [
["Qué hace el servidor con tu pregunta", `<p>Son tres fases. Las dos primeras no tocan ningún dato, así que ahí se rechaza barato.</p>${tabla(["Fase", "Qué revisa", "Si falla"], [["Analizar", "Que el texto sea GraphQL válido", "Error de sintaxis"], ["Validar", "Campos, tipos y argumentos contra el esquema", "No se ejecuta nada"], ["Ejecutar", "Llama a un resolver por campo", "Error parcial, con el resto de los datos"]])}<p>Cada resolver recibe cuatro cosas: el objeto padre, los argumentos, el contexto de la petición (usuario, cargadores) y la información de la consulta. Los campos de una lectura pueden correr en paralelo. Los campos raíz de una <b>mutation</b> corren en serie, uno tras otro, porque la especificación lo exige.</p>`],
["Un null que se come a su padre", `<p>Si falla un campo que prometió no ser null, el null sube hasta el primer padre que sí lo permite. Un signo de admiración de más puede vaciar la pantalla completa.</p>${code("f-gql1", `{
  "data": {
    "cliente": { "nombre": "Ana", "pedidos": null }
  },
  "errors": [
    {
      "message": "No se pudo calcular el total",
      "path": ["cliente", "pedidos", 1, "total"],
      "extensions": { "code": "PRECIOS_CAIDO" }
    }
  ]
}`, "respuesta.json", { notas: [[3, 3, "Hasta dónde subió", "<code>total</code> era <code>Float!</code> y <code>pedidos</code> <code>[Pedido!]</code>: se perdió la lista entera por un total."], [8, 9, "Dónde nació", "La ruta exacta y un código que tu programa puede leer."]] })}<p>Regla práctica: marca como obligatorio lo que sale de la misma fila; deja opcional lo que depende de otro servicio.</p>`],
["Resolver N + 1 con un cargador", `<p>El motor llama al resolver de <code>pedidos</code> una vez por cliente. El cargador junta todas las llaves que se piden en la misma vuelta y hace una sola consulta.</p>${code("f-gql2", `const pedidosPorCliente = () => new DataLoader(async (ids) => {
  const filas = await db.query(
    "select * from pedidos where cliente_id = any($1)",
    [ids],
  );
  const grupos = Map.groupBy(filas, (f) => f.cliente_id);
  return ids.map((id) => grupos.get(id) ?? []);
});

const contexto = (req) => ({
  usuario: leerUsuario(req),
  pedidosPorCliente: pedidosPorCliente(),
});`, "cargadores.js", { notas: [[2, 5, "Un viaje", "50 clientes: antes 51 consultas, ahora 2."], [7, 7, "En el mismo orden", "Debe devolver tantos resultados como llaves, y en su lugar. Es el error más común."], [10, 13, "Uno por petición", "Si se comparte, el caché le muestra a una persona datos de otra."]] })}`],
["Ponerle precio a cada pregunta", `<p>En REST limitas peticiones por minuto. Aquí una sola puede pedir millones de nodos, así que se cobra por costo y se calcula antes de ejecutar.</p>${formula("costo = Σ (nodos pedidos en cada nivel × peso)", [["clientes(first: 50)", "50"], ["pedidos(first: 20)", "50 × 20 = 1,000"], ["productos(first: 10)", "1,000 × 10 = 10,000. Se rechaza"]])}<p>Para que esto funcione, toda lista debe pedir un tamaño. Si solo tus propias apps usan la API, hay algo mejor: <b>documentos de confianza</b>. Las consultas se registran al publicar la app, y el servidor solo acepta su huella.</p>`],
["Paginar sin saltarse filas", `<p>Con número de página, si entra un pedido nuevo mientras lees, uno se repite y otro se pierde. El cursor dice «después de este» y no se mueve. La convención de <i>connections</i> lo estandariza.</p>${code("f-gql3", `query Pedidos($despues: String) {
  cliente(id: 7) {
    pedidos(first: 20, after: $despues) {
      edges { cursor node { id total } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`, "pedidos.graphql", { notas: [[3, 3, "Después de", "En SQL: <code>where (creado, id) &lt; ($1, $2)</code>. No recorre lo anterior."], [5, 5, "Para seguir", "<code>endCursor</code> se manda en la siguiente. El cliente no debe interpretarlo."]] })}<p>El esquema crece sin versiones: agregar un campo no rompe a nadie. Para quitar uno, márcalo con <code>@deprecated</code>, mide quién lo pide y bórralo cuando llegue a cero.</p>`],
  ],
  p: [["Profundidad máxima", "Alrededor de 10", "Corta los ciclos cliente, pedido, cliente"], ["Tamaño máximo por lista", "100", "Obligatorio, y se usa para calcular el costo"], ["Alias y lotes", "Con límite", "Cien alias de <code>login</code> en una petición evaden un límite por peticiones"], ["Introspección pública", "Apagada si la API es privada", "Dificulta explorar. No reemplaza a los permisos"], ["Permisos", "En la capa del negocio, no en el resolver", "Al mismo dato se llega por muchos caminos"], ["Métodos HTTP", "Lecturas por GET si quieres CDN; mutations solo por POST", "Una mutation por GET se presta a CSRF"]],
  m: [["Latencia por operación con nombre", "Exige que las consultas tengan nombre: todas llegan a la misma dirección."], ["Tiempo y errores por campo", "El 200 esconde fallas parciales: cuenta <code>errors</code>."], ["Uso por campo", "Sin esto no se puede retirar nada."]],
  src: [["GraphQL, edición de septiembre de 2025", "Ejecución, y propagación de null en la sección 6", "https://spec.graphql.org/September2025/"], ["GraphQL over HTTP", "Borrador: códigos y application/graphql-response+json", "https://graphql.github.io/graphql-over-http/draft/"], ["Relay, Cursor Connections", "La convención de paginación", "https://relay.dev/graphql/connections.htm"], ["DataLoader", "El contrato de la función por lotes", "https://github.com/graphql/dataloader"], ["OWASP, GraphQL Cheat Sheet", "Límites y permisos", "https://cheatsheetseries.owasp.org/cheatsheets/GraphQL_Cheat_Sheet.html"]],
},
acid: {
  f: [
["Qué deja pasar cada nivel", `<p>El estándar SQL define los niveles por las rarezas que permiten. La tabla es de PostgreSQL, que protege más de lo que el estándar pide.</p>${tabla(["Nivel", "Leer sin confirmar", "Relectura distinta", "Filas fantasma", "Anomalía de serialización"], [["Read committed", "No", "Posible", "Posible", "Posible"], ["Repeatable read", "No", "No", "No, aunque el estándar lo permite", "Posible"], ["Serializable", "No", "No", "No", "No"]])}<p>El mismo nombre no significa lo mismo en todas. Lo que Oracle llama <i>serializable</i> es lectura de una foto y permite la anomalía de abajo. Y el valor de fábrica cambia: <i>read committed</i> en PostgreSQL, Oracle y SQL Server; <i>repeatable read</i> en MySQL con InnoDB.</p>`],
["Escritura sesgada: la que nadie espera", `<p>La regla: siempre debe quedar alguien de guardia. Ana y Luis son las dos personas de turno y piden salir al mismo tiempo. Cada transacción es correcta por separado; juntas rompen la regla.</p>${turnos(["Transacción de Ana", "Transacción de Luis"], [[0, "select count(*) from guardia where activa", "2. Puede salir"], [1, "select count(*) from guardia where activa", "2. Puede salir"], [0, "update guardia set activa = false where id = 'ana'"], [1, "update guardia set activa = false where id = 'luis'"], [0, "commit", "bien"], [1, "commit", "Bien también. No queda nadie de guardia", "mal"]], "Ocurre en repeatable read porque cada quien modificó una fila distinta: no hay conflicto que detectar.")}<p>Hay tres salidas: nivel <i>serializable</i>, bloquear las filas que justifican la decisión con <code>for update</code>, o convertir la regla en una restricción que la base revise.</p>`],
["Varias versiones de la misma fila", `<p>En MVCC, actualizar no pisa: crea una versión nueva y marca la anterior. Cada transacción ve las versiones que ya estaban confirmadas al tomar su foto. Por eso leer no bloquea a quien escribe, ni al revés.</p>${tabla(["Versión de la fila", "Creada por", "Reemplazada por", "¿La ve la transacción 105?"], [["ana, saldo 500", "90", "110", "Sí: la 110 empezó después"], ["ana, saldo 400", "110", "Nadie", "No"]])}<p>Las versiones viejas se limpian cuando ya nadie las puede ver. Una transacción olvidada durante horas lo impide: la tabla se infla y todo se vuelve lento, aunque esa transacción no esté haciendo nada.</p>`],
["Dos caminos a serializable", `${tabla(["", "Bloqueo de dos fases (2PL)", "Foto serializable (SSI)"], [["Actitud", "Pesimista: espera por si acaso", "Optimista: sigue y revisa al confirmar"], ["Quien lee", "Bloquea a quien escribe", "No bloquea a nadie"], ["Cuando hay choque", "Esperas y bloqueos mutuos", "Una se cancela con el código 40001"], ["Le va mal con", "Transacciones largas", "Mucha competencia por las mismas filas"], ["Lo usa", "SQL Server, MySQL", "PostgreSQL desde 9.1, CockroachDB con variantes"]])}<p>Con SSI, repetir no es opcional: es parte del contrato. Hay que repetir la transacción completa, incluidas las lecturas y las decisiones.</p>${code("f-acid", `async function serializable(trabajo, intentos = 5) {
  for (let i = 1; ; i++) {
    try {
      return await db.transaccion({ nivel: "serializable" }, trabajo);
    } catch (e) {
      const repetible = e.code === "40001" || e.code === "40P01";
      if (!repetible || i === intentos) throw e;
      await esperar(Math.random() * 20 * 2 ** i);
    }
  }
}`, "transaccion.js", { notas: [[4, 4, "Todo adentro", "Leer, decidir y escribir. Lo que se leyó afuera ya no vale."], [6, 8, "Solo estos dos", "40001 es choque de serialización; 40P01, bloqueo mutuo."]] })}`],
["Qué pasa en el disco al confirmar", `<p>Las tablas no se escriben en el COMMIT. Se escribe la <b>bitácora</b> (WAL), que es secuencial y corta, y se le pide al disco que la asegure con <code>fsync</code>. Las páginas se acomodan después. Al volver de una caída, se relee la bitácora.</p>${tabla(["Ajuste de PostgreSQL", "Qué arriesgas", "Qué ganas"], [["<code>synchronous_commit = on</code>", "Nada", "Es el valor de fábrica"], ["<code>synchronous_commit = off</code>", "Perder la última fracción de segundo. Nunca corrompe", "COMMIT sin esperar al disco"], ["<code>fsync = off</code>", "Corromper la base completa", "Solo para pruebas desechables"]])}<p>Asegurar en un disco no es asegurar para siempre. Si el equipo se pierde, hace falta una réplica. Con réplica asíncrona, un cambio de principal puede perder lo último confirmado.</p>`],
  ],
  p: [["Nivel por omisión", "Read committed, con updates atómicos", "Alcanza si la condición va en el mismo <code>update</code>"], ["Cuándo subir a serializable", "Si decides con varias filas y escribes otra", "Es justo el caso de la escritura sesgada"], ["Duración", "Milisegundos. Nunca una llamada de red", "Retiene bloqueos y versiones viejas"], ["<code>idle_in_transaction_session_timeout</code>", "30 a 60 s", "Corta las que se quedaron abiertas"], ["<code>lock_timeout</code> en migraciones", "Pocos segundos", "Un ALTER en espera detiene a todos los que llegan detrás"], ["Orden de los bloqueos", "Siempre por id", "Evita los bloqueos mutuos"]],
  m: [["Transacción más vieja", "<code>now() - xact_start</code> en <code>pg_stat_activity</code>."], ["Cancelaciones 40001 y 40P01", "Que existan es normal. Que crezcan, no."], ["Filas muertas por tabla", "<code>n_dead_tup</code> en <code>pg_stat_user_tables</code>."], ["Retraso de la réplica", "En bytes y en segundos."]],
  src: [["Designing Data-Intensive Applications, Martin Kleppmann", "Capítulo 7, páginas 221 a 266: anomalías, escritura sesgada, 2PL y SSI"], ["PostgreSQL, Transaction Isolation", "La tabla de niveles y el código 40001", "https://www.postgresql.org/docs/current/transaction-iso.html"], ["PostgreSQL, Reliability and the Write-Ahead Log", "WAL, puntos de control y fsync", "https://www.postgresql.org/docs/current/wal.html"], ["A Critique of ANSI SQL Isolation Levels, Berenson y otros", "ACM SIGMOD, 1995. Por qué los nombres engañan"], ["Jepsen", "Pruebas independientes de lo que cada base cumple", "https://jepsen.io/analyses"]],
},
vulnerabilidades: {
  f: [
["La lista que usa la industria", `<p>OWASP publica cada pocos años las diez categorías de riesgo más importantes en aplicaciones web. No es una lista de verificación completa, pero es el mínimo que se espera que conozcas.</p>${tabla(["OWASP Top 10, 2025", "Cómo se ve", "Primera defensa"], [["A01 Control de acceso roto", "Cambias un número y ves lo ajeno", "Negar por omisión y revisar al dueño"], ["A02 Mala configuración", "Un almacenamiento público", "Configuración como código, revisada"], ["A03 Cadena de suministro", "Una dependencia alterada", "Archivo de bloqueo y procedencia"], ["A04 Fallas criptográficas", "Contraseñas con un hash rápido", "Argon2id, y TLS en todo"], ["A05 Inyección", "Un texto que se ejecuta", "Separar orden y dato"], ["A06 Diseño inseguro", "Un cupón que se usa sin límite", "Modelar amenazas antes de programar"], ["A07 Fallas de autenticación", "Mil intentos sin freno", "Segundo factor y límites"], ["A08 Integridad de software o datos", "Se aplica una actualización sin firma", "Verificar firmas"], ["A09 Registro y alertas", "Te enteras por la prensa", "Alertas que alguien atiende"], ["A10 Condiciones excepcionales", "Al fallar, deja pasar", "Fallar cerrado"]])}<p>El último es nuevo en 2025, y SSRF dejó de ser categoría aparte: ahora vive dentro de A01.</p>`],
["Gravedad no es lo mismo que urgencia", `<p>CVSS califica de 0 a 10 qué tan grave es una falla en abstracto. No sabe si tu servidor está expuesto ni si alguien la está usando. Para ordenar el trabajo hacen falta tres datos.</p>${tabla(["Dato", "Qué responde", "De dónde sale"], [["CVSS", "¿Qué tan grave sería?", "9.0 o más, crítica; 7.0 a 8.9, alta; 4.0 a 6.9, media"], ["EPSS", "¿Qué probabilidad hay de que la usen en 30 días?", "FIRST lo calcula a diario"], ["KEV", "¿Ya la están usando?", "Catálogo de CISA"], ["Tu contexto", "¿Se alcanza desde internet? ¿Qué datos toca?", "Solo tú lo sabes"]])}<p>Una falla media que está en KEV y da a internet va antes que una crítica en una librería que tu código nunca llama.</p>`],
["Pensar como quien ataca, con método", `<p>STRIDE son seis preguntas para hacerle a cada flecha de un diagrama. Tarda una hora y encuentra lo que ningún escáner ve, porque los errores de diseño no están en el código.</p>${tabla(["Letra", "¿Alguien podría…", "Propiedad que protege"], [["S, suplantar", "hacerse pasar por otro?", "Autenticación"], ["T, alterar", "cambiar el dato en el camino?", "Integridad"], ["R, repudiar", "negar que lo hizo?", "Registro"], ["I, revelar", "leer lo que no debe?", "Confidencialidad"], ["D, denegar", "tirar el servicio?", "Disponibilidad"], ["E, escalar", "obtener más permisos?", "Autorización"]])}<p>Empieza donde un dato cruza una <b>frontera de confianza</b>: del navegador al servidor, de tu red a la de un tercero, de un documento a un modelo de IA.</p>`],
["El fallo número uno, en código", `<p>Casi todos los accesos rotos se ven igual: se revisa que haya sesión, pero no que el objeto sea de quien lo pide. La mejor defensa es que olvidarlo sea difícil.</p>${code("f-vul1", `app.get("/facturas/:id", conSesion, async (req, res) => {
  const f = await db.uno("select * from facturas where id = $1", [req.params.id]);
  res.json(f);
});

app.get("/facturas/:id", conSesion, async (req, res) => {
  const f = await db.uno(
    "select id, total, fecha from facturas where id = $1 and empresa_id = $2",
    [req.params.id, req.sesion.empresaId],
  );
  if (!f) return res.status(404).end();
  res.json(f);
});`, "facturas.js", { notas: [[1, 4, "Mal", "Cualquier cliente con sesión lee cualquier factura. Un id difícil de adivinar no es un permiso."], [6, 13, "Bien", "El dueño va en la consulta y sale de la sesión, nunca de la petición. Responde 404 para no confirmar que existe."]] })}<p>Una segunda barrera es la seguridad por filas de la base: aunque alguien olvide el filtro, la consulta no devuelve lo ajeno.</p>`],
["XSS y SSRF: dos que cruzan fronteras", `<p><b>XSS</b> ejecuta código ajeno en el navegador de otra persona. Los marcos actuales escapan por omisión; el riesgo queda en las salidas de emergencia, como <code>innerHTML</code> o <code>dangerouslySetInnerHTML</code>. Una política de contenido reduce el daño si algo se escapa:</p>${code("f-vul2", `Content-Security-Policy: default-src 'self'; script-src 'nonce-r4nd0m' 'strict-dynamic'; object-src 'none'; base-uri 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin`, "encabezados", { notas: [[1, 1, "Solo código firmado", "El número cambia en cada respuesta. Un script inyectado no lo conoce."], [2, 4, "Lo básico", "HTTPS siempre, tipos sin adivinar y direcciones sin fugas."]] })}<p><b>SSRF</b> engaña a tu servidor para que visite una dirección interna. En la nube, el blanco es <code>169.254.169.254</code>, que entrega credenciales. Revisar el texto de la dirección no basta: un dominio puede resolver a una IP interna. Se valida la IP ya resuelta, se conecta a esa misma, y se cierra la salida de red a lo que no haga falta.</p>`],
  ],
  p: [["Falla en KEV o crítica expuesta", "Horas, no semanas", "Los intentos automáticos empiezan el mismo día"], ["Contraseñas", "Argon2id con 19 MiB, 2 vueltas y 1 hilo", "Es el mínimo que recomienda OWASP"], ["Segundo factor", "Passkeys; TOTP como alternativa", "Los códigos se pueden robar con una página falsa; una passkey, no"], ["Secretos", "En un gestor, y rotarlos si tocaron el repositorio", "Borrar el commit no los borra de las copias"], ["Dependencias", "Archivo de bloqueo y unos días de espera antes de actualizar", "Muchos paquetes maliciosos se detectan en horas"]],
  m: [["Tiempo para corregir", "Por gravedad, desde que se publica hasta que llega a producción."], ["Accesos negados por usuario", "Alguien que prueba números de factura se ve aquí."], ["Tiempo para enterarse", "El dato más incómodo y el más útil."]],
  src: [["OWASP Top 10:2025", "Las diez categorías", "https://owasp.org/Top10/2025/"], ["OWASP Cheat Sheet Series", "Contraseñas, autorización, CSP y SSRF, una por una", "https://cheatsheetseries.owasp.org/"], ["CVSS 4.0 y EPSS, FIRST", "Cómo se calculan", "https://www.first.org/cvss/"], ["Known Exploited Vulnerabilities, CISA", "Lo que se está usando ahora", "https://www.cisa.gov/known-exploited-vulnerabilities-catalog"], ["Threat Modeling, Adam Shostack", "2014. STRIDE explicado a fondo"]],
},
"inyeccion-sql": {
  f: [
["Por qué el parámetro sí funciona", `<p>No es que «limpie» el texto. Es que la orden y el dato viajan en mensajes distintos. Cuando llega el dato, la base ya decidió qué significa la consulta, y no la vuelve a leer.</p>${turnos(["Tu aplicación", "PostgreSQL"], [[0, "Parse: select … where nombre = $1", "Solo la orden"], [1, "ParseComplete", "Ya hay un árbol: una igualdad contra un hueco"], [0, "Bind: $1 = ana' OR '1'='1", "Solo el dato"], [0, "Execute"], [1, "0 filas", "Buscó a alguien con ese nombre, comillas incluidas"]], "Protocolo extendido de PostgreSQL, resumido.")}<p>Hay librerías que simulan los parámetros y arman el texto de su lado. Suelen escapar bien, pero dependen de la configuración de caracteres. Prefiere las preparadas de verdad.</p>`],
["Donde no cabe un parámetro", `<p>Un hueco solo reemplaza valores. Tablas, columnas, <code>asc</code> o <code>desc</code> son parte de la orden y no se pueden mandar aparte. Ahí se traduce contra una lista propia.</p>${code("f-inj1", `const ORDEN = { nombre: "nombre", fecha: "creado_en" };

function listar({ orden, baja, ids, texto }) {
  const columna = ORDEN[orden] ?? "creado_en";
  const sentido = baja ? "desc" : "asc";
  const patron = "%" + texto.replace(/[\\\\%_]/g, "\\\\$&") + "%";

  return db.query(
    \`select id, nombre from clientes
     where id = any($1) and nombre ilike $2
     order by \${columna} \${sentido} limit 50\`,
    [ids, patron],
  );
}`, "listar.js", { notas: [[1, 5, "Se elige, no se copia", "Lo que escribió la persona nunca llega al SQL: solo escoge entre tus opciones."], [6, 6, "Comodines", "<code>%</code> y <code>_</code> no inyectan, pero sí pueden pedir la tabla completa."], [10, 10, "Listas", "<code>any($1)</code> recibe un arreglo. No hay que pegar comas."]] })}`],
["El ORM también tiene puertas", `<p>Los constructores de consultas usan parámetros. El riesgo está en las funciones de SQL directo, y a veces las dos versiones se escriben casi igual.</p>${tabla(["Seguro", "Peligroso si lleva datos"], [["Prisma <code>$queryRaw`… ${id}`</code>", "<code>$queryRawUnsafe(texto)</code>"], ["Django <code>.raw(sql, [id])</code>", "<code>.raw(f\"… {id}\")</code> o <code>.extra()</code>"], ["SQLAlchemy <code>text(\"… :id\")</code> con parámetros", "<code>text(f\"… {id}\")</code>"], ["Sequelize con <code>replacements</code>", "<code>literal(texto)</code>"]])}<p>Son pocas y tienen nombre: una búsqueda en el repositorio las encuentra todas. Conviene que la revisión automática las marque.</p>`],
["Si algo falla, que duela poco", `<p>La cuenta que usa la aplicación casi siempre puede más de lo que necesita. Limitarla convierte un desastre en un incidente.</p>${code("f-inj2", `create role tienda_web login;
grant select, insert, update on pedidos, clientes to tienda_web;

alter table pedidos enable row level security;

create policy solo_su_empresa on pedidos
  using (empresa_id = current_setting('app.empresa')::bigint);`, "permisos.sql", { notas: [[1, 2, "Solo lo que usa", "Sin borrar, sin crear tablas y sin ver las de pagos. No debe ser dueña de las tablas: los dueños se saltan la política."], [4, 7, "Fila por fila", "Aunque la consulta pida todo, la base filtra. La aplicación fija la empresa al abrir cada transacción."]] })}`],
["Es una familia, no un caso", `<p>El mismo error aparece donde un texto se mezcla con un lenguaje. Cambia el intérprete; la defensa siempre es separar.</p>${tabla(["Intérprete", "Cómo entra", "Cómo se separa"], [["SQL", "Una comilla", "Parámetros"], ["MongoDB", "Un objeto <code>{\"$ne\": null}</code> donde esperabas texto", "Validar el tipo antes de consultar"], ["Consola", "<code>; otra orden</code>", "<code>execFile</code> con lista de argumentos, sin consola"], ["LDAP, XPath", "Paréntesis y comodines", "Funciones de escape de la librería"], ["Plantillas", "<code>{{ … }}</code> en un texto que se compila", "Pasar datos a la plantilla, nunca armarla con ellos"], ["Modelo de IA", "Instrucciones dentro de un documento", "No hay separación perfecta: limitar qué puede hacer"]])}<p>El último es la excepción importante. Un modelo recibe orden y dato en el mismo texto, así que no existe el equivalente de un parámetro. Se controla por permisos, no por formato.</p>`],
  ],
  p: [["Regla de revisión", "Ningún SQL armado con <code>+</code>, <code>&#36;{}</code> ni <code>format</code>", "Se detecta solo, con Semgrep o CodeQL"], ["Cuenta de la aplicación", "Sin <code>drop</code>, sin ser dueña de las tablas", "Las migraciones usan otra cuenta"], ["Errores en pantalla", "Un número de rastreo y nada más", "El texto del motor revela tablas y versión"], ["<code>statement_timeout</code>", "5 a 30 s para la web", "Corta las variantes que miden el tiempo"], ["Firewall de aplicación", "Como segunda capa", "Frena lo automático; quien tenga paciencia lo rodea"]],
  m: [["Errores de sintaxis en producción", "Una aplicación con parámetros no los produce. Uno solo merece una alerta."], ["Filas por consulta", "Un buscador que de pronto devuelve miles."], ["Usos de SQL directo", "Que el número solo suba con revisión."]],
  src: [["OWASP, SQL Injection Prevention", "Las cuatro defensas en orden", "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"], ["CWE-89", "Definición formal y casos reales", "https://cwe.mitre.org/data/definitions/89.html"], ["PostgreSQL, Extended Query", "Los mensajes Parse, Bind y Execute", "https://www.postgresql.org/docs/current/protocol-flow.html"], ["PostgreSQL, Row Security Policies", "Y quién se las salta", "https://www.postgresql.org/docs/current/ddl-rowsecurity.html"]],
},
});
