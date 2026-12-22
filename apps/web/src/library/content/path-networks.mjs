// Recorridos de redes, APIs y seguridad. Mismas piezas que recorrido-codigo.mjs
export default ({ code, dg, tabla, n, F: { turnos, formula, tira, curva, puntos, fino } }) => ({
osi: [
["Un mapa para pensar", "mas ana sc t1 t4"],
["Sobres dentro de sobres", "pasos dg ej t2 t3 f1 P1"],
["Siete en teoría, cuatro en la práctica", "tip", n("Lo que no cabe en una sola capa", `<p>El modelo se escribió antes que buena parte de lo que usas. Estas piezas causan casi todas las discusiones:</p>${tabla(["Pieza", "Dónde suele ponerse", "Por qué es raro"], [["ARP", "Entre la 2 y la 3", "Traduce una dirección IP a una MAC, pero viaja directo en Ethernet"], ["TLS", "Entre la 4 y la 7", "Cifra lo que va sobre TCP y lo usa la aplicación"], ["QUIC", "La 4, sobre UDP", "Hace el trabajo de TCP y ya trae el cifrado adentro"], ["Una VPN como WireGuard", "La 3, dentro de la 4", "Mete paquetes IP completos en mensajes UDP"], ["BGP", "La 7", "Es una aplicación sobre TCP que arma las rutas de la capa 3"]])}`), "E1"],
["Tres direcciones en un mismo paquete", "f2*", n("Míralo salto por salto", `<p>Una laptop pide algo a un servidor en otra red, con un ruteador en medio. La IP va de punta a punta. La MAC solo sirve hasta el siguiente equipo.</p>${tabla(["Tramo", "MAC origen", "MAC destino", "IP origen", "IP destino"], [["Laptop a ruteador", "laptop", "ruteador, lado A", "10.0.1.5", "10.0.2.9"], ["Ruteador a servidor", "ruteador, lado B", "servidor", "10.0.1.5", "10.0.2.9"]])}<p>Antes del primer tramo, la laptop pregunta en voz alta a toda su red quién tiene la IP del ruteador. Eso es ARP, y la respuesta se guarda unos minutos.</p>`)],
["Encuentra la capa que falla", "f3* E2 M1 M2 M3"],
["El paquete que no cabe", "f5* P2"],
["Dónde poner el balanceador", "f4* P3 P4"],
["Cuándo pensar en capas", "si"]],

ip: [
["Un paquete, muchos saltos", "mas ana comic sc t1 t2 t3"],
["El viaje", "pasos dg t4", n("Ver el camino con tus propios ojos", `<p><code>traceroute</code> aprovecha el TTL. Manda un paquete que muere en el primer ruteador, luego otro que muere en el segundo, y anota quién avisa de cada muerte.</p>${code("n-ip", `$ traceroute -n 198.51.100.9
 1  192.168.1.1     1.2 ms   1.1 ms   1.3 ms
 2  100.64.0.1      9.8 ms   9.5 ms  10.1 ms
 3  * * *
 4  203.0.113.21   11.0 ms  48.9 ms  11.2 ms
 5  198.51.100.9   31.4 ms  31.2 ms  31.6 ms`, "terminal", { notas: [[2, 3, "Tu casa y tu proveedor", "100.64.0.0/10 delata que tu proveedor también hace NAT."], [4, 4, "No es una falla", "Ese ruteador no contesta avisos, pero deja pasar. Solo preocupa si de ahí en adelante todo son asteriscos."], [5, 5, "Un pico suelto", "Los ruteadores contestan avisos cuando pueden. Si el siguiente salto está bien, no hay problema."], [6, 6, "El salto grande", "Los 20 ms extra que ya no bajan son distancia."]] })}`), "M3"],
["La cabecera, campo por campo", "f1*"],
["Elegir el siguiente salto", "f2*", n("Quién escribe esas tablas", `<p>En una red chica, una persona. En una empresa, un protocolo como OSPF, donde los ruteadores se cuentan cómo está el mapa y cada uno calcula el camino más corto. Entre empresas, BGP.</p><p>BGP no busca el camino más rápido. Cada red anuncia a qué rangos sabe llegar, y sus vecinas eligen según acuerdos y costos. Hoy esa tabla ronda el millón de rangos de IPv4. Un anuncio equivocado puede desviar o apagar un servicio entero, y por eso las redes firman sus rangos con RPKI.</p>`)],
["Direcciones y subredes", "ej tip f3 P1 P2 M1 E3"],
["Una dirección para todos", "f4* M2 E2 P4"],
["IPv6 no es IPv4 más largo", n("Qué cambió además del tamaño", `${tabla(["", "IPv4", "IPv6"], [["Dirección", "32 bits", "128 bits"], ["Cabecera", "De 20 a 60 bytes", "40 bytes, siempre"], ["Suma de control", "Se recalcula en cada salto", "No tiene: ya la llevan Ethernet y TCP"], ["Encontrar al vecino", "ARP, a toda la red", "NDP, sobre ICMPv6"], ["Subred normal", "La que quepa, como /24", "/64, casi siempre"], ["NAT", "Lo habitual", "No hace falta: cada equipo tiene su dirección"]])}<p>Por esa última fila, un equipo con IPv6 puede quedar visible desde internet. Lo que antes escondía el NAT ahora lo tiene que cerrar el firewall.</p>`), "f5 P5"],
["Dejar que otros entren", "P3 E1 si"]],

tcp: [
["Una conversación que se confirma", "mas ana comic sc t1 t2 t3"],
["El saludo", "pasos dg", n("Verlo pasar en la red", `<p>Esto muestra <code>tcpdump</code> al abrir una conexión y mandar una petición. Con cuatro líneas ya se sabe si el problema es la red o el programa.</p>${code("n-tcp", `$ tcpdump -n -S port 443
0.000 cliente.51514 > servidor.443: Flags [S],  seq 1000, options [mss 1460,sackOK,wscale 7]
0.040 servidor.443 > cliente.51514: Flags [S.], seq 5000, ack 1001, options [mss 1460,sackOK,wscale 7]
0.040 cliente.51514 > servidor.443: Flags [.],  ack 5001
0.041 cliente.51514 > servidor.443: Flags [P.], seq 1001:1518, ack 5001, length 517`, "terminal, resumido", { notas: [[2, 2, "SYN", "Propone su número y qué sabe hacer. Si solo ves esta línea repetida, un firewall se la está comiendo."], [3, 3, "SYN y ACK", "Confirma 1000 pidiendo el 1001. La diferencia con la línea anterior, 40 ms, es tu viaje redondo."], [4, 5, "ACK y datos", "Los primeros 517 bytes son el saludo de TLS."]] })}`), "P2 E2 E3"],
["La cabecera, campo por campo", "f1*"],
["Cuando algo se pierde", "ej f3 M1"],
["Cuánto mandar sin ahogar a nadie", "t4 f4* f5 M2", n("CUBIC o BBR", `<p>El control de congestión es una pieza que se cambia por servidor, y en enlaces con pérdida la diferencia se nota.</p>${tabla(["", "Reno", "CUBIC", "BBR"], [["Señal de que hay que frenar", "Una pérdida", "Una pérdida", "El retraso crece sin que suba la entrega"], ["Al perder un paquete", "Baja a 50%", "Baja a 70%", "No reacciona a pérdidas sueltas"], ["Cómo recupera", "Uno más por viaje", "Una curva cúbica según el tiempo", "Prueba si cabe más cada cierto rato"], ["Dónde conviene", "Es la referencia", "El normal en casi todos los sistemas", "Enlaces largos o con pérdida que no es congestión"]])}`)],
["Despedirse bien", "f2* P3 P4 M3"],
["En tu programa", "cod E1", n("Marcar dónde termina un mensaje", `<p>TCP entrega un chorro de bytes. Si tu protocolo manda mensajes, cada uno dice primero cuánto mide, y el lector guarda lo que sobra hasta completar el siguiente.</p>${code("n-tcp2", `let resto = Buffer.alloc(0);
socket.on("data", (trozo) => {
  resto = Buffer.concat([resto, trozo]);
  while (resto.length >= 4) {
    const largo = resto.readUInt32BE(0);
    if (largo > MAXIMO) return socket.destroy();
    if (resto.length < 4 + largo) break;
    atender(resto.subarray(4, 4 + largo));
    resto = resto.subarray(4 + largo);
  }
});`, "mensajes.js", { notas: [[1, 4, "Junta lo que llegó", "Un trozo puede traer medio mensaje o tres y medio."], [5, 6, "Desconfía del largo", "Sin un máximo, cuatro bytes bastan para pedirte 4 GB de memoria."], [7, 9, "Entrega y sigue", "Si aún no está completo, espera el próximo trozo."]] })}`), "P1 P5 M4"],
["¿TCP o UDP?", "tip si"]],

http: [
["Pedir y contestar", "mas ana comic sc t1 t2 t3 t4"],
["Una petición de principio a fin", "pasos dg ej cod", n("A dónde se va el tiempo", `<p>La primera petición a un sitio paga varias cosas antes de que tu servidor se entere. Con 40 ms de viaje redondo:</p>${tira("Primera petición, 285 ms", [["DNS", "20 ms", 20], ["TCP", "40 ms", 40], ["TLS 1.3", "40 ms", 40], ["Ida y vuelta", "40 ms", 40], ["Servidor", "120 ms", 120, "k"], ["Bajar", "25 ms", 25]], "La siguiente, con la conexión abierta, tarda 185. Bajar el tiempo del servidor a la mitad ahorra 60; reutilizar la conexión, 100.")}`), "M1"],
["Qué promete cada método", "f1* P6 E3"],
["Contestar con el código correcto", "tip f5 E1 M3"],
["Guardar para no volver a pedir", "f2* P1 P2 P5 M2"],
["Repetir sin hacer daño", "f4* E2 P4 f3"],
["Cuando la llamada viene de otro sitio", n("CORS, explicado al revés", `<p>CORS no protege a tu servidor. El navegador ya impide que un sitio lea respuestas de otro; CORS es el permiso para levantar esa regla. Si la petición no es simple, el navegador pregunta antes.</p>${code("n-http", `OPTIONS /pedidos HTTP/1.1
Origin: https://tienda.example
Access-Control-Request-Method: PUT
Access-Control-Request-Headers: content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://tienda.example
Access-Control-Allow-Methods: GET, PUT
Access-Control-Allow-Headers: content-type
Access-Control-Max-Age: 7200
Vary: Origin`, "pregunta previa", { notas: [[1, 4, "El navegador pregunta", "Pasa con PUT, DELETE, JSON o encabezados propios. Curl no pregunta nada."], [6, 9, "Tú autorizas", "Un origen exacto de tu lista. Con cookies no se acepta el asterisco."], [10, 11, "Dos detalles", "Recuerda el permiso dos horas, y avisa a los cachés que la respuesta depende del origen."]] })}<p>Repetir en la respuesta cualquier origen que llegue, con cookies permitidas, equivale a no tener la regla.</p>`), "P3"],
["Cuándo HTTP y cuándo otra cosa", "si"]],

http2: [
["Una conexión, muchas respuestas", "mas ana comic sc t1 t2 t3 t4"],
["Flujos y tramas", "pasos dg ej f1"],
["Encabezados que no se repiten", "f3*"],
["Qué va primero", n("Pedir por importancia", `<p>Con todo viajando junto, alguien decide el orden. La primera versión usaba un árbol de dependencias que casi nadie implementó igual, y se retiró. Hoy basta un encabezado, el del RFC 9218.</p>${tabla(["Recurso", "<code>Priority</code>", "Qué quiere decir"], [["Hoja de estilos", "<code>u=1</code>", "Urgente: sin ella no se pinta nada. La escala va de 0 a 7"], ["Sin indicar", "<code>u=3</code>", "El valor normal"], ["Foto principal", "<code>u=2, i</code>", "La <code>i</code> permite mandarla por partes, mezclada con otras"], ["Analítica", "<code>u=7</code>", "Al final, cuando no estorbe"]])}<p>En la página se pide con <code>fetchpriority="high"</code>. Que se respete depende del servidor o del CDN, así que conviene comprobarlo.</p>`)],
["El freno escondido", "f2* P2", n("Una pérdida detiene a todos", `<p>TCP entrega en orden. Si falta un paquete, los que ya llegaron esperan, aunque sean de otro flujo. Con muchos archivos en una sola conexión, la probabilidad de tropezar crece rápido.</p>${formula("P(al menos una) = 1 − (1 − p)<sup>n</sup>", [["1% de pérdida, 100 paquetes", "63%"], ["0.1% de pérdida, 100 paquetes", "10%"]])}<p>HTTP/3 lo resuelve al mover los flujos al transporte: QUIC sabe a cuál le falta algo y solo detiene ese.</p>`)],
["Encenderlo", "f4 cod P5 E1 E2 E3"],
["Detrás de un balanceador", "P3 P4 P1 M1 M2 f5 M3"],
["¿HTTP/1.1, 2 o 3?", "tip si"]],

sse: [
["El servidor avisa", "mas ana sc t1 t2 t3 t4"],
["Una respuesta que no termina", "pasos dg cod f1"],
["Se corta y sigue", "ej f2 P3 P4 M3"],
["Que nada en medio estorbe", n("La configuración que casi siempre falta", `<p>En tu máquina funciona. En producción hay un proxy que junta la respuesta para mandarla completa, y la respuesta nunca termina.</p>${code("n-sse", `location /avisos {
  proxy_pass http://app;
  proxy_http_version 1.1;
  proxy_set_header Connection "";
  proxy_buffering off;
  proxy_read_timeout 1h;
}

Content-Type: text/event-stream
Cache-Control: no-cache
X-Accel-Buffering: no`, "nginx y encabezados", { notas: [[3, 4, "Conexión viva", "Hacia tu aplicación, sin cerrarla en cada respuesta."], [5, 6, "Los dos culpables", "Uno guarda el texto hasta llenar su búfer. El otro corta a los 60 segundos sin datos."], [9, 11, "Desde tu programa", "El último encabezado apaga el búfer de nginx solo en esta respuesta."]] })}<p>Revisa también la compresión: gzip junta texto antes de soltarlo. Apágala en esta ruta o vacía el búfer después de cada evento.</p>`), "E1 P1 E3"],
["Con sesión, con POST o con un modelo de IA", "f3*", n("Así llega el texto de un modelo", `<p>Las API de modelos usan este mismo formato. Cada pedazo es un evento con JSON, y al final llega por qué se detuvo.</p>${code("n-sse2", `event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hola"}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":", Ana"}}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":6}}

event: message_stop
data: {"type":"message_stop"}`, "respuesta de Anthropic, resumida", { notas: [[1, 5, "Pedazos", "Se pegan en orden. Guárdalos: el evento siguiente no repite lo anterior."], [7, 8, "Por qué paró", "<code>max_tokens</code> aquí quiere decir que la respuesta quedó cortada."], [10, 11, "El final", "Si la conexión termina sin este evento, algo falló en el camino."]] })}`)],
["Muchos clientes a la vez", "f4 f5 M4 M1 M2 P5 P2 E2"],
["¿SSE, WebSocket o preguntar?", "tip si"]],

soap: [
["Un contrato antes que nada", "mas ana comic sc t1 t2 t3 t4 t5"],
["El sobre", "pasos dg ej f1"],
["Leer el contrato", "f2* f3"],
["Llamarlo desde tu código", n("Con un cliente generado", `<p>La librería lee el WSDL, crea las operaciones y arma el XML. Tu trabajo es ponerle tiempos, separar los errores y no dejar que sus tipos lleguen al resto del sistema.</p>${code("n-soap", `from zeep import Client
from zeep.exceptions import Fault
from zeep.transports import Transport

banco = Client("banco.wsdl", transport=Transport(timeout=5, operation_timeout=30))

def saldo(cuenta):
    try:
        r = banco.service.ConsultarSaldo(cuenta=cuenta)
        return Saldo(centavos=int(r.saldo * 100), al=r.fecha)
    except Fault as f:
        raise traducir(f.code, f.message)`, "banco.py", { notas: [[5, 5, "Una copia del contrato", "El WSDL va en tu repositorio. Si lo lees de su servidor, tu arranque depende de ellos."], [7, 10, "Sales con tus tipos", "Nadie más en tu programa sabe que hubo XML."], [11, 12, "Un solo traductor", "Los códigos ajenos se vuelven errores tuyos aquí."]] })}`), "P1 E1 P2 P6 P5 f5"],
["Cuando contesta Fault", n("Quién tuvo la culpa", `<p>El código del Fault dice si tiene caso repetir. Es lo primero que hay que leer, antes que el texto.</p>${code("n-soap2", `<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>Cuenta con formato incorrecto</faultstring>
  <detail>
    <b:ErrorBanco><b:codigo>CTA-014</b:codigo></b:ErrorBanco>
  </detail>
</soap:Fault>`, "respuesta con código 500", { notas: [[2, 2, "De quién es", "<code>Client</code>: corrige y no repitas. <code>Server</code>: puedes intentar otra vez. En 1.2 se llaman Sender y Receiver."], [3, 3, "Para personas", "Cambia sin aviso. No lo uses para decidir."], [4, 6, "Para tu programa", "El código del negocio, descrito en el WSDL."]] })}`), "E2 M1 M2"],
["Firmar el mensaje", "f4* P4 M3 P3 E3"],
["¿SOAP o REST?", "tip si"]],

graphql: [
["Pedir justo lo que se pinta", "mas ana comic sc t1 t2 t3 t4"],
["De la pregunta a la respuesta", "ej pasos dg f1"],
["El esquema es el contrato", "cod f2", n("Cambiarlo sin romper a nadie", `<p>Como cada cliente dice qué campos usa, puedes saber exactamente a quién afecta un cambio. Por eso casi nadie publica una versión 2: se agrega, se avisa y se quita.</p>${tabla(["Cambio", "¿Rompe?", "Cómo hacerlo"], [["Agregar un campo o un tipo", "No", "Directo"], ["Quitar un campo", "Sí", "<code>@deprecated(reason: \"Usa total\")</code>, esperar a que su uso llegue a cero y quitarlo"], ["Agregar un argumento obligatorio", "Sí", "Opcional primero, con un valor normal"], ["Volver obligatoria una respuesta", "No para quien lee", "Cuidado con el null que sube"], ["Agregar un valor a un enum", "Puede", "Los clientes deben tener un caso para lo desconocido"]])}`), "M3"],
["Cincuenta y una consultas", "E1 f3* M2"],
["Listas que no se saltan filas", "f5* P2"],
["Una pregunta puede tumbarte", "f4* P1 P3 E2", n("Aceptar solo preguntas conocidas", `<p>Si los únicos clientes son tus aplicaciones, no necesitas aceptar cualquier texto. Al compilar se guarda cada operación con su huella, y en producción solo viaja la huella.</p>${code("n-gql", `POST /graphql
{ "extensions": { "persistedQuery": { "version": 1, "sha256Hash": "ecf4edb4…" } },
  "variables": { "id": "c_18" } }

const texto = operaciones.get(huella);
if (!texto) throw new Error("Operación desconocida");
return ejecutar({ texto, variables });`, "operaciones guardadas", { notas: [[1, 3, "Viaja una huella", "La petición pesa menos y cabe en un GET, así que un CDN la puede guardar."], [5, 7, "Lo demás se rechaza", "Quien explora por su cuenta no puede armar una pregunta nueva. Registra la lista al publicar, nunca en la primera llamada."]] })}`), "M1"],
["Quién puede ver qué", "P5 P4 P6 E3"],
["¿GraphQL o REST?", "tip si"]],

vulnerabilidades: [
["Casi nunca es un truco genial", "mas ana comic sc t1 t2 t3 t4 t5"],
["Por dónde entran", "tip ej f1"],
["El permiso que nadie revisó", "f4* M2"],
["Texto que se vuelve código", "f5 E2", n("Un cinturón para cuando algo se escapa", `<p>Una política de contenido le dice al navegador qué código puede correr. Si alguien logra meter un <code>script</code>, no se ejecuta porque no trae el número de esta respuesta.</p>${code("n-vul", `Content-Security-Policy:
  script-src 'nonce-r4nd0m' 'strict-dynamic';
  object-src 'none';
  base-uri 'none';
  frame-ancestors 'self'`, "encabezado", { notas: [[2, 2, "Solo lo tuyo", "El número cambia en cada respuesta. Lo que cargue un script permitido también pasa."], [3, 4, "Puertas viejas", "Cierra complementos y evita que cambien la base de tus rutas."], [5, 5, "Nadie te enmarca", "Ningún otro sitio puede poner tu página dentro de la suya."]] })}<p>Empieza con <code>Content-Security-Policy-Report-Only</code>: avisa lo que bloquearía sin bloquearlo.</p>`)],
["Llaves, contraseñas y librerías", "P2 P3 P4", n("Lo que corre cuando instalas", `<p>Una dependencia trae a las suyas, y cualquiera puede ejecutar código al instalarse, en tu máquina y en la que publica. Ahí están las llaves de todo.</p><ol class="serie"><li><b>Instala lo que dice el archivo de bloqueo.</b> <code>npm ci</code>, nunca <code>npm install</code>, en la máquina que publica.</li><li><b>Sin guiones de instalación.</b> <code>--ignore-scripts</code>, y permite solo los que hagan falta.</li><li><b>Separa construir de publicar.</b> Quien instala paquetes no debería tener la llave de producción.</li><li><b>Llaves que duran minutos.</b> Pide credenciales temporales al publicar en vez de guardar una fija.</li></ol>`), "P5"],
["Decidir qué arreglar primero", "pasos dg f2 P1 M1"],
["Encontrarlas antes que los demás", "f3* E3 E1 M3"],
["Qué hacer desde hoy", "si"]],

"inyeccion-sql": [
["Un texto que da órdenes", "mas ana comic sc t1 t2 t3 t4"],
["Así ocurre", "pasos dg ej"],
["Separar la orden del dato", "cod f1 E1"],
["Donde no cabe un parámetro", "f2* E3", n("Listas y búsquedas parciales", `<p>Dos casos donde mucha gente vuelve a pegar texto porque «con parámetros no se puede». Sí se puede.</p>${code("n-inj", `select * from productos where id = any($1::int[]);

select * from clientes
where nombre ilike '%' || $1 || '%' escape '\\';

const literal = texto.replace(/[\\\\%_]/g, "\\\\$&");`, "listas.sql y buscar.js", { notas: [[1, 1, "Una lista, un parámetro", "Se manda el arreglo completo. No hay que contar signos de interrogación."], [3, 4, "Los comodines van en la orden", "El dato llega aparte, como siempre."], [6, 6, "Comodines ajenos", "Un % escrito por alguien no es inyección, pero vuelve lenta la búsqueda. Se escapa."]] })}`)],
["Con un ORM también pasa", "f3* E2 P1 M3"],
["Las formas que toma", "tip P3 P4 M1"],
["Que duela poco si algo falla", "f4* P2 P5 M2", n("Si ya pasó", `<p>El orden importa: borrar la evidencia o cerrar tarde sale más caro que la falla.</p><ol class="serie"><li><b>Corta el camino.</b> Apaga la ruta o el parámetro afectado. No apagues el servidor: se pierde lo que hay en memoria.</li><li><b>Guarda registros y una copia de la base</b> antes de tocar nada.</li><li><b>Cambia las llaves</b> que esa base guardaba y la contraseña de la cuenta que usó la aplicación.</li><li><b>Mide el alcance.</b> Qué consultas corrieron, cuántas filas salieron y de quién eran.</li><li><b>Avisa.</b> En muchos países hay plazo legal cuando salen datos personales; el RGPD da 72 horas para notificar a la autoridad.</li></ol>`)],
["El mismo error con otros nombres", "f5*"],
["Qué hacer desde hoy", "si"]],
});
