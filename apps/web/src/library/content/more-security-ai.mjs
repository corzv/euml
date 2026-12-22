// Fichas de JWT, OAuth 2.0, RAG y MCP. Mismo formato que more-web.mjs.
export default ({ code, dg, C, tabla, elige, quiz, n, F: { tira, turnos, formula, fino } }) => { const S = "sync", R = "reply"; return [
{ id: "jwt", comic: C.comicJwt, cat: "defensa", tema: "JWT", niv: [["Dificultad", 2], ["Fácil de usar mal", 3], ["Facilidad para revocar", 1]],
  hero: ["jwt", [["Encabezado", "Dice con qué algoritmo se firmó."], ["Datos", "Quién eres, para quién es y hasta cuándo sirve. Se pueden leer."], ["Firma", "Si alguien cambia una letra, deja de coincidir."], ["Quien revisa", "Le basta una clave. No pregunta a la base."]]],
  def: "Un <b>JWT</b> es un texto firmado que lleva datos de una persona o un programa. Quien lo recibe comprueba la firma y le cree sin preguntarle a nadie.",
  mas: "Se pronuncia «yot». Son tres partes separadas por puntos. Va firmado, no cifrado: cualquiera que lo tenga puede leerlo.",
  ana: "La pulsera de un festival. Dice qué zonas te tocan y trae un sello difícil de copiar. El guardia la mira y no llama a la taquilla.",
  term: [["Claim", "Un dato dentro del token: <code>sub</code>, <code>exp</code>, <code>aud</code>."], ["Firma", "La prueba de quién lo hizo y de que nadie lo cambió."], ["Emisor", "Quien firma los tokens (<code>iss</code>)."], ["JWKS", "La dirección donde el emisor publica sus claves públicas."]],
  sin: "Cada servicio pregunta en cada petición si la sesión existe. Si esa base se cae, nadie entra a ningún lado.", con: "Cada servicio revisa la firma por su cuenta en microsegundos.",
  como: { dg: dg("Entrar y usar el token", { a: ["client:web", "aplicación", 70, 0], b: ["auth", "emisor", 280, 0], c: ["component", "API", 490, 0] }, [[S, "a", "b", "usuario y contraseña"], [R, "b", "a", "JWT, 10 minutos"], [S, "a", "c", "GET /pedidos con el JWT"], [S, "c", "c", "revisa la firma"], [R, "c", "a", "200"]], 580, "sequence"), pasos: [["Entras", "El emisor comprueba quién eres."], ["Firma", "Arma los datos, los firma y te entrega el token."], ["Lo presentas", "Va en el encabezado <code>Authorization</code>."], ["Se revisa", "Firma, fechas, emisor y destinatario. Las cuatro."], ["Vence", "En minutos. Para seguir, se pide otro."]] },
  ej: { t: "Ábrelo: no es un secreto", html: elige([["Como viaja", `<p>Tres trozos de base64url separados por puntos.</p>${code("e-jwt1", `eyJhbGciOiJFUzI1NiIsImtpZCI6IjIwMjYtMTIifQ
.eyJpc3MiOiJodHRwczovL2lkLnRpZW5kYS5leGFtcGxlIiwic3ViIjoiNyIs…
.f3Qw8mZr…`, "token", { notas: [[1, 1, "Encabezado", "Se lee sin ninguna clave."], [2, 2, "Datos", "También. Por eso no va aquí nada privado."], [3, 3, "Firma", "Esta parte sí depende de la clave."]] })}`], ["Lo que dice", code("e-jwt2", `{ "alg": "ES256", "kid": "2026-12", "typ": "at+jwt" }

{
  "iss": "https://id.tienda.example",
  "aud": "https://api.tienda.example",
  "sub": "7",
  "scope": "pedidos:leer",
  "iat": 1798000000,
  "exp": 1798000600
}`, "decodificado.json", { notas: [[1, 1, "Con qué se firmó", "<code>kid</code> dice cuál de las claves públicas usar."], [4, 6, "De quién, para quién, sobre quién", "Un token para otra API se rechaza aunque la firma sea buena."], [7, 9, "Qué puede y hasta cuándo", "Diez minutos: 600 segundos."]] })], ["Si alguien lo cambia", `<p>El Zorro cambia el 7 por un 1 para hacerse pasar por otra persona. Los datos ya no son los que se firmaron y la revisión falla.</p>${tabla(["Revisión", "Resultado"], [["Firma", "<b>No coincide.</b> Aquí termina: 401"], ["Fecha, emisor, destinatario", "Ni se miran"]])}<p>Para firmar otra vez necesitaría la clave privada, que solo tiene el emisor.</p>`]]) },
  cod: code("c-jwt", `import { createRemoteJWKSet, jwtVerify } from "jose";

const claves = createRemoteJWKSet(new URL("https://id.tienda.example/.well-known/jwks.json"));

export async function usuarioDe(peticion) {
  const token = peticion.headers.authorization?.replace(/^Bearer /, "");
  const { payload } = await jwtVerify(token, claves, {
    issuer: "https://id.tienda.example",
    audience: "https://api.tienda.example",
    algorithms: ["ES256"],
  });
  return { id: payload.sub, permisos: payload.scope?.split(" ") ?? [] };
}`, "sesion.js", { notas: [[3, 3, "Solo claves públicas", "La API puede revisar tokens, no crearlos. La librería las guarda y las renueva."], [7, 11, "Las cuatro revisiones", "La fecha se revisa sola. Lo demás hay que pedirlo: si no lo escribes, no se revisa. El algoritmo lo eliges tú, nunca el token."]] }),
  tip: { t: "Token firmado o sesión guardada", html: tabla(["", "JWT", "Sesión en el servidor"], [["Qué viaja", "Los datos firmados", "Un número al azar"], ["Revisarlo", "Sin red", "Una consulta, casi siempre a memoria"], ["Cerrar sesión ya", "Difícil", "Borras la fila"], ["Cambiar permisos", "Hasta que venza", "Al instante"], ["Conviene en", "Varias APIs y servicios", "Una sola aplicación web"]]) + `<p class="nota">Para un sitio con su propio servidor, una sesión con cookie <code>HttpOnly</code> es más simple y se puede cerrar de verdad.</p>` },
  err: [["Le quité el permiso y sigue entrando", "El token todavía no vence y nadie pregunta.", "Dura poco, y para lo delicado consulta la base en ese momento."], ["Guardé el número de identidad de la persona en el token", "Se lee con cualquier decodificador y queda en los registros.", "Solo un identificador. Lo demás se consulta."], ["Un token de otro servicio funcionó en el mío", "No se revisa <code>aud</code>.", "Exige emisor y destinatario en cada API."]],
  si: ["Revisa firma, <code>exp</code>, <code>iss</code> y <code>aud</code>, siempre.", "Fija la lista de algoritmos en tu código.", "Usa una librería mantenida."], no: ["Guardar datos privados o contraseñas dentro.", "Tokens de acceso que duran días.", "Guardarlo en <code>localStorage</code>: cualquier script de la página lo lee."],
  rec: ["Firmado no es cifrado: cualquiera lo lee.", "Son cuatro revisiones, no una.", "Lo que no puedes revocar tiene que durar poco."], preg: ["¿Decodificar un JWT es lo mismo que verificarlo?", "No. Decodificar es leer base64 y lo hace cualquiera. Verificar es comprobar la firma y los datos. Usar un token solo decodificado es creerle a quien te lo mandó."], rel: ["oauth", "tls", "vulnerabilidades"],
  fo: { f: [
["Qué se firma exactamente", `<p>La firma cubre el encabezado y los datos, tal como viajan. Por eso no se vuelve a armar el JSON para revisarla: un espacio de más daría otro resultado.</p>${formula("firma = ES256(clave privada, encabezado + \".\" + datos)", [["HS256", "Una sola clave secreta. Quien revisa también puede firmar."], ["RS256", "Clave privada para firmar, pública para revisar. Firma de 256 bytes."], ["ES256", "Igual, con curvas elípticas. Firma de 64 bytes."], ["EdDSA", "Más rápida y con menos formas de equivocarse."]])}<p>Con varias APIs, usa claves públicas. Con HS256, un robo en la API menos cuidada permite fabricar tokens para todas.</p>`],
["Dos fallas famosas, y cómo se cierran", `<p>Las dos nacen de lo mismo: creerle al encabezado, que lo escribe quien manda el token.</p>${tabla(["Falla", "Qué pasaba", "Qué la cierra"], [["<code>alg: none</code>", "Algunas librerías aceptaban un token sin firma si el encabezado lo pedía", "Una lista fija de algoritmos"], ["Confusión de clave", "La clave pública RSA se usaba como si fuera el secreto de HS256, y la pública la tiene cualquiera", "Un solo algoritmo por clave"], ["<code>kid</code> o <code>jku</code> sin revisar", "El token decía de dónde bajar la clave", "Direcciones fijas en tu configuración"]])}<p>El RFC 8725 reúne estas reglas. Las librerías actuales piden la lista; muchas fallas vienen de versiones viejas o de revisar a mano.</p>`],
["Cerrar una sesión que nadie guarda", `<p>Un token de acceso corto y uno de refresco largo reparten el problema. El segundo sí se guarda en la base, así que se puede borrar.</p>${turnos(["Aplicación", "Emisor"], [[0, "entra", "Recibe acceso de 10 min y refresco de 30 días"], [0, "manda el refresco", "El acceso venció"], [1, "da los dos nuevos", "Y anula el refresco anterior"], [0, "alguien usa el refresco viejo", "Una copia robada", "mal"], [1, "cierra toda la sesión", "Un refresco usado dos veces es señal de robo"]])}<p>Lo que queda sin cubrir son los minutos que le faltan al de acceso. Si no puedes aceptarlos, guarda una lista corta de tokens anulados por su <code>jti</code>.</p>`],
["Dónde guardarlo en el navegador", `${tabla(["Lugar", "Si entra un script ajeno (XSS)", "Si otro sitio manda la petición (CSRF)"], [["<code>localStorage</code>", "Se lo lleva", "No aplica"], ["Memoria de la página", "Puede usarlo mientras esté abierta", "No aplica"], ["Cookie <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite</code>", "No la lee, aunque sí puede hacer peticiones", "<code>SameSite</code> cubre casi todo"]])}<p>Lo más firme es que el navegador nunca vea el token: un servidor propio lo guarda y al navegador solo le da una cookie de sesión. Se le llama <b>BFF</b>.</p>`],
    ],
    p: [["Token de acceso", "De 5 a 15 minutos", "Es el tiempo que dura un robo"], ["Token de refresco", "Cambia en cada uso", "Repetirlo delata una copia"], ["Diferencia de relojes", "60 segundos de tolerancia, no más", "Dos servidores nunca marcan igual"], ["Cambio de claves", "Cada 90 días, con dos activas a la vez", "Publica la nueva antes de usarla"]],
    m: [["Tokens rechazados por motivo", "Un salto en «firma» o «destinatario» es un ataque o una mala configuración."], ["Refrescos usados dos veces", "Cada uno merece una revisión."], ["Tamaño del token", "Viaja en cada petición. Arriba de 1 KB le sobran datos."]],
    src: [["RFC 7519", "JSON Web Token", "https://www.rfc-editor.org/rfc/rfc7519"], ["RFC 8725", "Buenas prácticas de JWT", "https://www.rfc-editor.org/rfc/rfc8725"], ["RFC 9068", "Tokens de acceso en formato JWT", "https://www.rfc-editor.org/rfc/rfc9068"], ["OWASP, JSON Web Token Cheat Sheet", "Fallas comunes y su arreglo", "https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html"]] },
  camino: [
["Una pulsera con sello", "mas ana comic sc"],
["De la puerta a la API", "pasos dg t3"],
["Mira lo que trae", "t1 ej P3 M3"],
["Revisarlo bien", "t4 cod E3 M1"],
["Qué garantiza la firma", "t2 f1* P4"],
["Lo que ha salido mal", "f2*"],
["Cerrar la sesión", "f3* P1 P2 E1 M2"],
["En el navegador", "f4* E2", n("Lo que no debe llevar", `<p>Todo lo que pongas va a quedar en historiales, registros y herramientas de monitoreo.</p>${tabla(["Dato", "¿Va?", "Por qué"], [["Id del usuario", "Sí", "Con eso consultas lo demás"], ["Permisos generales", "Sí, si son pocos", "Cambian poco"], ["Correo o nombre", "Mejor no", "Es dato personal y no decide nada"], ["Saldo, plan, estado", "No", "Cambia antes de que venza"], ["Contraseñas o llaves", "Nunca", "Cualquiera lo lee"]])}`)],
["¿Lo necesitas?", "tip si"]] },

{ id: "oauth", comic: C.comicOauth, cat: "defensa", tema: "OAuth 2.0", niv: [["Dificultad", 3], ["Presencia", 3], ["Fácil de usar mal", 2]],
  hero: ["oauth", [["Tú", "Decides qué puede hacer la aplicación."], ["Servidor de autorización", "Te pregunta y entrega un permiso limitado."], ["Aplicación", "Recibe el permiso. Nunca ve tu contraseña."], ["API", "Revisa el permiso y contesta solo lo que incluye."]]],
  def: "<b>OAuth 2.0</b> permite que una aplicación use tus datos en otro servicio con un permiso limitado, sin que le des tu contraseña.",
  mas: "Sirve para dar permiso, no para decir quién eres. Para lo segundo está OpenID Connect, que se monta encima y es lo que hay detrás de «Entrar con Google».",
  ana: "La llave del valet. Enciende el coche y lo mueve, pero no abre la cajuela. Y puedes pedirla de regreso.",
  term: [["Permiso (scope)", "Qué se deja hacer: <code>calendario:leer</code>."], ["Código", "Un vale de un solo uso que se cambia por el token."], ["PKCE", "Un secreto de una sola vez que ata el código a quien lo pidió."], ["Token de acceso", "La llave limitada que se manda a la API."]],
  sin: "Una aplicación de agenda pide tu contraseña del correo. Ahora puede leer todo, y para quitársela tienes que cambiarla.", con: "Le das permiso de ver el calendario. Se lo quitas con un botón y tu contraseña nunca salió de su casa.",
  como: { dg: dg("Código de autorización con PKCE", { u: ["client:web", "navegador", 60, 0], a: ["component", "aplicación", 230, 0], s: ["auth", "autorización", 410, 0], r: ["component", "API", 580, 0] }, [[S, "u", "a", "conectar"], [R, "a", "u", "ve a autorizar, con un reto"], [S, "u", "s", "entro y acepto"], [R, "s", "u", "código"], [S, "u", "a", "código"], [S, "a", "s", "código y secreto"], [R, "s", "a", "token"], [S, "a", "r", "GET con el token"]], 650, "sequence"), pasos: [["Pide permiso", "La aplicación te manda al servidor de autorización con un reto y la lista de permisos."], ["Aceptas", "Entras ahí, no en la aplicación, y ves qué está pidiendo."], ["Regresas con un código", "Dura segundos y no sirve por sí solo."], ["Lo cambia", "La aplicación manda el código y el secreto que corresponde al reto."], ["Usa la API", "Con un token corto y solo para lo que aceptaste."]] },
  ej: { t: "¿Qué flujo toca?", html: quiz([["Una aplicación web o móvil que usa los datos de una persona", 0, "Con PKCE siempre, tenga servidor o no.", ["Código con PKCE", "Credenciales del cliente", "Código de dispositivo"]], ["Un proceso nocturno que lee inventario, sin nadie presente", 1, "No hay persona que acepte: el programa actúa por sí mismo.", ["Código con PKCE", "Credenciales del cliente", "Código de dispositivo"]], ["Una tele donde escribir la contraseña es un suplicio", 2, "La tele muestra un código corto y lo aceptas en el teléfono.", ["Código con PKCE", "Credenciales del cliente", "Código de dispositivo"]], ["Un tutorial viejo recibe el token en la dirección del navegador", 1, "Es el flujo implícito. Queda en el historial, y las buenas prácticas de hoy piden no usarlo.", ["Está bien si es HTTPS", "Ya no se usa: código con PKCE", "Solo en móviles"]]]) },
  cod: code("c-oauth", `app.get("/conectar", (peticion, respuesta) => {
  const secreto = base64url(randomBytes(32)), estado = base64url(randomBytes(16));
  peticion.session.oauth = { secreto, estado };

  respuesta.redirect("https://id.example/authorize?" + new URLSearchParams({
    response_type: "code", client_id: CLIENTE, redirect_uri: REGRESO,
    scope: "calendario:leer", state: estado,
    code_challenge: base64url(sha256(secreto)), code_challenge_method: "S256",
  }));
});

app.get("/regreso", async (peticion, respuesta) => {
  const { secreto, estado } = peticion.session.oauth ?? {};
  delete peticion.session.oauth;
  if (!estado || peticion.query.state !== estado) return respuesta.sendStatus(400);

  const token = await cambiarCodigo(peticion.query.code, secreto);
  await conexiones.guardar(peticion.session.usuario, cifrar(token));
  respuesta.redirect("/ajustes");
});`, "oauth.js", { notas: [[2, 3, "Dos valores al azar", "Se quedan en la sesión. Lo que viaja es la huella del secreto."], [5, 9, "La ida", "Solo el permiso que hace falta."], [13, 15, "¿Yo empecé esto?", "Si el estado no coincide, alguien intenta pegarle su cuenta a tu sesión."], [17, 18, "El cambio", "De servidor a servidor. El token se guarda cifrado y el navegador no lo ve."]] }),
  tip: { t: "Tres nombres que se mezclan", html: tabla(["", "Contesta", "Entrega"], [["OAuth 2.0", "¿Qué puede hacer esta aplicación?", "Un token de acceso, para la API"], ["OpenID Connect", "¿Quién es esta persona?", "Un ID token, para la aplicación"], ["SAML", "Lo mismo que el anterior, en empresas", "Un documento XML firmado"]]) + `<p class="nota">OAuth 2.1 sigue en borrador a diciembre de 2026. Junta lo que ya se recomienda: PKCE siempre, y fuera el flujo implícito y el de contraseña.</p>` },
  err: [["redirect_uri_mismatch", "La dirección de regreso no es idéntica a la registrada: una diagonal, http o el puerto.", "Regístrala exacta, una por ambiente. No uses comodines."], ["Uso el token de acceso para saber quién entró", "Dice qué se puede hacer, y pudo emitirse para otra aplicación.", "Usa OpenID Connect y revisa el ID token."], ["Pedimos todos los permisos por si acaso", "La gente se asusta y un robo se lleva todo.", "Pide el mínimo, y el resto cuando de verdad se use."]],
  si: ["Usa el flujo de código con PKCE.", "Registra direcciones de regreso exactas.", "Revisa <code>state</code> e <code>iss</code> al volver."], no: ["Pedir la contraseña de otro servicio.", "Recibir tokens en la dirección del navegador.", "Meter el secreto del cliente en una aplicación móvil: ahí ya no es secreto."],
  rec: ["Da permiso sin dar la contraseña.", "El código no sirve sin el secreto de PKCE.", "Para saber quién entró, OpenID Connect."], preg: ["¿Para qué el código, si se podría mandar el token de una vez?", "Porque el camino de regreso pasa por el navegador: historial, extensiones y registros. Un código robado ahí no sirve sin el secreto; un token robado, sí."], rel: ["jwt", "mcp", "http"],
  fo: { f: [
["Qué detiene PKCE", `<p>En un teléfono, otra aplicación puede registrarse para recibir la misma dirección de regreso y quedarse con el código. Con PKCE, tiene el vale y le falta la contraseña.</p>${formula("reto = base64url(SHA-256(secreto))", [["Al pedir", "Viaja el reto. De él no se puede volver al secreto."], ["Al cambiar", "Viaja el secreto. El servidor calcula la huella y compara."], ["Quien robó el código", "Vio el reto, no el secreto."]])}<p>Nació para móviles y hoy se pide para todos, porque también detiene que alguien inyecte en tu sesión un código que no es tuyo.</p>`],
["Cada valor cuida algo distinto", tabla(["Valor", "Contra qué", "Quién lo revisa"], [["<code>state</code>", "Que terminen en tu sesión un trámite que no empezaste", "Tu aplicación, al regresar"], ["<code>code_verifier</code>", "Que usen un código robado", "El servidor de autorización"], ["<code>nonce</code>", "Que repitan un ID token viejo", "Tu aplicación, dentro del ID token"], ["<code>iss</code>", "Que confundas a un servidor con otro", "Tu aplicación, si usas varios"], ["<code>aud</code>", "Que un token para otra API sirva en la tuya", "La API"]])],
["Permisos que la gente entiende", `<p>La pantalla de permiso es parte de tu producto. «Acceso total a tu cuenta» hace que la mitad se vaya, y con razón.</p>${tabla(["En vez de", "Pide", "Cuándo"], [["<code>calendario</code>", "<code>calendario:leer</code>", "Al conectar"], ["<code>archivos</code>", "<code>archivos:elegidos</code>", "Cuando abra uno"], ["<code>correo:enviar</code>", "<code>correo:borrador</code>", "Si una persona lo va a revisar"]])}`],
["Un token que no sirve si lo roban", `<p>Un token normal es como efectivo: lo usa quien lo tenga. <b>DPoP</b> (RFC 9449) lo ata a una clave que vive en el cliente. Cada petición lleva una firma nueva, y el token solo, sin esa clave, se rechaza.</p>${code("f-oauth1", `GET /eventos HTTP/1.1
Host: api.calendario.example
Authorization: DPoP eyJhbGciOiJFUzI1NiIs…
DPoP: eyJ0eXAiOiJkcG9wK2p3dCIs…`, "peticion", { notas: [[3, 3, "El token", "Dice a qué clave pertenece."], [4, 4, "La prueba", "Firmada en este momento, para este método y esta dirección."]] })}<p>Entre servidores hay otra forma de lo mismo: TLS mutuo (RFC 8705).</p>`],
    ],
    p: [["Token de acceso", "De 5 a 60 minutos", "Corto si se puede renovar"], ["Código", "60 segundos y un solo uso", "Si llega dos veces, anula lo que se entregó"], ["Token de refresco", "Que cambie en cada uso, o atado a una clave", "Obligado en aplicaciones sin servidor"], ["Direcciones de regreso", "Comparación exacta", "Un comodín manda códigos a cualquiera"]],
    m: [["Personas que abandonan en el permiso", "Si pasa de la mitad, pides demasiado."], ["Fallas al cambiar el código", "Un salto suele ser una dirección mal registrada."], ["Conexiones que nadie usa", "Bórralas a los 90 días: son riesgo sin beneficio."]],
    src: [["RFC 6749", "OAuth 2.0", "https://www.rfc-editor.org/rfc/rfc6749"], ["RFC 9700", "Buenas prácticas de seguridad, enero de 2025", "https://www.rfc-editor.org/rfc/rfc9700"], ["RFC 7636", "PKCE", "https://www.rfc-editor.org/rfc/rfc7636"], ["OAuth 2.1, borrador", "Lo que se recomienda, en un solo documento", "https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/"], ["OpenID Connect Core 1.0", "Identidad sobre OAuth", "https://openid.net/specs/openid-connect-core-1_0.html"], ["OAuth 2.0 Simplified, Aaron Parecki", "Gratis en línea", "https://www.oauth.com/"]] },
  camino: [
["Dar permiso sin dar la llave", "mas ana comic sc t1"],
["Ida y vuelta", "pasos dg t2 t4"],
["El flujo que te toca", "ej"],
["Escribirlo", "cod P2 P4 E1 M2"],
["El secreto de una sola vez", "t3 f1*"],
["Cinco valores, cinco candados", "f2*"],
["¿Quién entró?", "tip E2"],
["Pedir lo justo", "f3* E3 M1 M3"],
["Cuidar el token", "f4* P1 P3", n("Si se lo roban de todos modos", tabla(["Pasó", "Haz esto, en este orden"], [["Se filtró un token de acceso", "Anula su refresco y espera los minutos que le quedan"], ["Se filtró un refresco", "Anula toda la familia de tokens de esa conexión y avisa a la persona"], ["Se filtró el secreto del cliente", "Crea otro, publica con el nuevo y borra el viejo. Revisa los accesos de esos días"]])), "si"]] },

{ id: "rag", comic: C.comicRag, cat: "recuperacion", tema: "RAG", niv: [["Dificultad", 2], ["Efecto en las respuestas", 3], ["Trabajo de mantenerlo", 2]],
  hero: ["rag", [["Pregunta", "Entra como la escribió la persona."], ["Índice", "Tus documentos, en fragmentos que se buscan por significado."], ["Selección", "Se quedan los que de verdad contestan."], ["Modelo", "Responde con esos fragmentos a la vista y dice de cuál lo tomó."]]],
  def: "<b>RAG</b> busca en tus documentos los fragmentos que hablan de la pregunta y se los da al modelo para que conteste con ellos.",
  mas: "Las siglas vienen de retrieval-augmented generation. El modelo no aprende nada nuevo: lee lo que le pones enfrente. Por eso una mala respuesta casi siempre empezó en una mala búsqueda.",
  ana: "Un examen a libro abierto. La persona es la misma; lo que cambia es que alguien le abre el libro en la página correcta.",
  term: [["Fragmento", "Un trozo de documento que se guarda y se busca completo."], ["Embedding", "Los números que representan el significado de un texto."], ["Recuperar", "Traer los fragmentos más parecidos a la pregunta."], ["Cita", "De qué documento salió cada afirmación."]],
  sin: "«¿Cuántos días tengo para devolver?» El modelo contesta 90, muy seguro. Tu política dice 30.", con: "Contesta 30, con el enlace al párrafo que lo dice.",
  como: { dg: dg("RAG de punta a punta", { d: ["ai:knowledge", "documentos", 60, 40], e: ["ai:embedding", "embeddings", 230, 40], v: ["ai:vector-store", "índice", 420, 40], u: ["actor", "persona", 60, 200], r: ["component", "buscador", 230, 200], m: ["ai:llm", "modelo", 420, 200] }, [[S, "d", "e", "fragmentos"], [S, "e", "v", "vectores"], [S, "u", "r", "pregunta"], ["retrieve", "r", "v", "los 5 mejores"], [S, "r", "m", "pregunta y textos"]], 500), pasos: [["Parte", "Los documentos se cortan en fragmentos con sentido."], ["Indexa", "Cada uno se convierte en vector y se guarda con su origen."], ["Busca", "La pregunta también se vuelve vector, y salen los más cercanos."], ["Arma la hoja", "Instrucciones, fragmentos y pregunta."], ["Contesta y cita", "O dice que no lo encontró."]] },
  ej: { t: "Una respuesta mala. ¿Dónde se rompió?", html: quiz([["La respuesta correcta está en tus documentos y no salió entre los fragmentos", 0, "El modelo no puede usar lo que no vio. Revisa los cortes, la búsqueda y los filtros.", null, "nia", "plan"], ["El fragmento correcto llegó y contestó otra cosa", 1, "Demasiado texto alrededor o instrucciones confusas. Menos fragmentos y mejor orden.", null, "alex", "uff"], ["Citó una política de hace dos años", 2, "La versión vieja sigue en el índice. Al cambiar un documento hay que retirar sus fragmentos anteriores.", null, "beto", "furia"], ["Le contó a un cliente el sueldo de alguien", 0, "Se buscó sin filtrar por permisos. El filtro va en la consulta al índice, nunca en las instrucciones.", null, "vera", "panico"]], ["Al buscar", "Al contestar", "Al indexar"]) },
  cod: code("c-rag", `export async function contestar(pregunta, usuario) {
  const [vector] = await embeddings.crear([pregunta]);

  const textos = await db.query(
    "SELECT id, titulo, url, texto FROM fragmentos WHERE grupo = ANY($2) ORDER BY vector <=> $1 LIMIT 20",
    [vector, usuario.grupos]);
  const mejores = await reordenar(pregunta, textos, 5);
  if (!mejores.length) return { texto: "No lo encontré en los documentos.", citas: [] };

  const hoja = mejores.map((f, i) => "[" + (i + 1) + "] " + f.titulo + "\\n" + f.texto).join("\\n\\n");
  const texto = await modelo.generar({
    sistema: "Contesta solo con los fragmentos y cita su número. Si no está ahí, dilo.",
    mensaje: hoja + "\\n\\nPregunta: " + pregunta,
  });
  return { texto, citas: mejores.map((f) => f.url) };
}`, "contestar.js", { notas: [[2, 6, "Buscar, con permisos", "El filtro de grupos va en la misma consulta. <code>&lt;=&gt;</code> es distancia de coseno en pgvector."], [7, 8, "Quedarse con lo bueno", "Si nada sirve, termina aquí. Es mejor que inventar."], [10, 14, "Numerados", "Para que cada afirmación apunte a su fuente."]] }),
  tip: { t: "¿RAG, contexto largo o ajuste fino?", html: tabla(["", "RAG", "Todo en el contexto", "Ajuste fino"], [["Sirve para", "Muchos documentos que cambian", "Pocos documentos, siempre los mismos", "Un estilo o un formato"], ["Dato nuevo", "En minutos", "Al instante", "Entrenar otra vez"], ["Citar la fuente", "Sí", "Sí", "No"], ["Permisos por persona", "Sí", "Con cuidado", "No"], ["Costo por pregunta", "Bajo", "Alto; el caché de contexto lo baja mucho", "Bajo"]]) + `<p class="nota">Si todo cabe en unas doscientas páginas, prueba primero a mandarlo completo con caché. Muchas veces no hace falta buscar nada.</p>` },
  err: [["No encuentra el modelo XR-200", "Los vectores entienden significado y son malos con claves y códigos exactos.", "Suma búsqueda por palabras (BM25) y junta los dos resultados."], ["El fragmento dice «este plan incluye…» y no dice cuál", "Se cortó lejos de su título.", "Guarda el título y la sección dentro de cada fragmento."], ["Un documento le dio órdenes al modelo", "El texto recuperado traía instrucciones escondidas.", "Trátalo como dato: márcalo como contenido ajeno y no le des herramientas peligrosas en esa vuelta."]],
  si: ["La respuesta está en documentos tuyos que cambian.", "Necesitas citar de dónde salió."], no: ["Preguntan totales o promedios: eso es una consulta a la base.", "Todo el material cabe en el contexto."],
  rec: ["El modelo lee, no aprende.", "Mide la búsqueda antes de culpar al modelo.", "Los permisos se aplican al buscar."], preg: ["Cambias a un modelo más capaz y las respuestas siguen mal. ¿Qué revisas?", "Los fragmentos que recibe. Toma veinte preguntas con respuesta conocida y cuenta en cuántas llegó el fragmento correcto. Si no llegó, ningún modelo la puede contestar."], rel: ["reordenamiento", "coseno", "trazas"],
  fo: { f: [
["Cortar bien los documentos", `<p>Un fragmento muy largo mezcla temas y su vector no apunta a ninguno. Uno muy corto pierde el sentido. Corta donde ya corta el documento: por título, sección y párrafo.</p>${tira("Un documento en fragmentos de 400 tokens", [["Devoluciones", "título, en todos", 18, "k"], ["Plazos", "380", 38], ["repetido", "50", 9], ["Productos abiertos", "400", 40], ["repetido", "50", 9], ["Reembolsos", "290", 29]], "Se repite un poco entre vecinos para no partir una idea.")}<p>Otra mejora barata es agregar a cada fragmento una o dos frases que digan de qué documento viene y de qué habla, antes de calcular el vector.</p>`],
["Buscar por significado y por palabras", `<p>«¿Cómo regreso algo?» y «política de devoluciones» no comparten palabras: ahí ganan los vectores. «Error E-4012» es al revés. Se hacen las dos búsquedas y se combinan por posición, porque sus puntajes no se pueden comparar.</p>${formula("RRF(d) = Σ 1 / (60 + posición)", [["Primero en vectores, tercero en palabras", "1/61 + 1/63 = 0.0323"], ["Segundo en una sola lista", "1/62 = 0.0161"], ["Resultado", "Gana el que aparece en las dos"]])}<p>Después, un <a href="#reordenamiento">segundo lector</a> compara cada candidato con la pregunta y deja los mejores.</p>`],
["Mantener el índice al día", `<p>El índice es una copia, y toda copia se atrasa. Guarda con cada fragmento el documento, su versión y una huella del texto.</p>${tabla(["Pasa esto", "Haz esto"], [["Cambió un documento", "Compara huellas y recalcula solo lo que cambió"], ["Se borró", "Borra sus fragmentos ese mismo día"], ["Cambian los permisos", "Actualiza el grupo en el índice; no hace falta recalcular vectores"], ["Cambias de modelo de embeddings", "Recalcula todo: vectores de dos modelos no se pueden comparar"]])}`],
["Medir las dos mitades por separado", `<p>Junta entre 50 y 100 preguntas reales con el fragmento que las contesta. Primero mide si llega; después, si se usa bien.</p>${tabla(["Medida", "Qué contesta", "Con qué se calcula"], [["Recall@5", "¿Llegó el fragmento correcto entre los 5?", "La lista de preguntas"], ["Fidelidad", "¿Todo lo que dijo está en los fragmentos?", "Un modelo que revisa, comparado con personas"], ["Relevancia", "¿Contestó lo que se preguntó?", "Igual"], ["Abstención", "¿Dijo «no sé» cuando no estaba?", "Preguntas sin respuesta en tus documentos"]])}<p>Si recall está en 60%, el techo del sistema es 60%. No sirve de nada afinar las instrucciones todavía.</p>`],
    ],
    p: [["Tamaño del fragmento", "De 300 a 500 tokens, con 10% repetido", "Pruébalo con tus preguntas: no hay un número universal"], ["Cuántos traer", "20 al buscar, 5 al modelo", "Más texto cuesta y distrae"], ["Búsqueda", "Vectores y palabras juntas", "Es la mejora con mejor relación entre trabajo y efecto"], ["Sin resultado bueno", "Decir que no está", "Con un umbral sacado de tus datos"]],
    m: [["Recall@5", "Con tu lista de preguntas, en cada cambio."], ["Preguntas sin respuesta", "Agrupadas por tema: es la lista de lo que falta documentar."], ["Edad de los fragmentos citados", "Descubre políticas viejas antes que tus clientes."]],
    src: [["Retrieval-Augmented Generation, Lewis y otros", "El artículo original, 2020", "https://arxiv.org/abs/2005.11401"], ["Contextual Retrieval, Anthropic", "Agregar contexto a cada fragmento, con medidas", "https://www.anthropic.com/engineering/contextual-retrieval"], ["Reciprocal Rank Fusion, Cormack y otros", "Combinar listas, 2009", "https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf"], ["Lost in the Middle, Liu y otros", "Por qué importa el orden de los textos, 2023", "https://arxiv.org/abs/2307.03172"], ["pgvector", "Vectores dentro de PostgreSQL", "https://github.com/pgvector/pgvector"]] },
  camino: [
["Un examen a libro abierto", "mas ana comic sc"],
["De la pregunta a la cita", "pasos dg t2 t3", n("Verlo en escena", `<p>El patrón <a href="/patterns/p-02">RAG básico</a> muestra este mismo recorrido como lámina animada, con el archivero y el carro de fichas.</p>`)],
["Cortar bien", "t1 f1* P1 E2"],
["Buscar de dos formas", "f2 E1 P2 P3"],
["En código", "cod t4 P4"],
["Encuentra la falla", "ej"],
["Medir por mitades", "f4* M1 M2"],
["Que no envejezca", "f3* M3"],
["Lo que puede salir mal", "E3", n("Contenido que no es tuyo", `<p>Si indexas correos, sitios o comentarios, alguien más escribe lo que tu modelo va a leer. No hay una frase en las instrucciones que lo detenga del todo: se limita lo que puede pasar.</p>${tabla(["Medida", "Qué evita"], [["Separar las fuentes propias de las ajenas", "Que un comentario pese igual que tu política"], ["Quitar herramientas que escriben o envían", "Que una orden escondida haga algo"], ["No cargar imágenes ni enlaces de la respuesta", "Que se filtren datos en una dirección"], ["Guardar qué fragmentos se usaron", "No poder explicar qué pasó"]])}`)],
["¿Es lo que necesitas?", "tip si"]] },

{ id: "mcp", comic: C.comicMcp, cat: "agentes", tema: "Protocolo MCP", niv: [["Dificultad", 2], ["Herramientas a tu alcance", 3], ["Cuidado con los permisos", 3]],
  hero: ["mcp", [["Aplicación", "Donde vive el modelo: un chat, un editor, un agente."], ["Conector", "El mismo enchufe para todo: MCP."], ["Servidores", "Cada uno ofrece lo suyo: archivos, base de datos, calendario."], ["Permiso", "La persona decide antes de que algo pase."]]],
  def: "<b>MCP</b> es un protocolo abierto para conectar aplicaciones de IA con herramientas y datos. Escribes el conector una vez y sirve en todas las que lo entienden.",
  mas: "Lo publicó Anthropic en 2024 y hoy lo usan muchas aplicaciones y proveedores. Por dentro son mensajes JSON-RPC con nombres acordados.",
  ana: "El puerto USB. Antes cada aparato traía su cable; ahora el mouse no pregunta qué computadora es.",
  term: [["Host", "La aplicación donde está el modelo."], ["Cliente", "La parte del host que habla con un servidor."], ["Servidor", "El programa que ofrece herramientas y datos."], ["Herramienta", "Una acción que el modelo puede pedir, con su esquema."]],
  sin: "Cinco aplicaciones y ocho sistemas: hasta 40 integraciones distintas que mantener.", con: "Cinco clientes y ocho servidores: 13 piezas que se combinan solas.",
  como: { dg: dg("Una herramienta en uso", { h: ["ai:agent", "aplicación", 90, 0], s: ["ai:mcp", "servidor MCP", 300, 0], c: ["external", "calendario", 510, 0] }, [[S, "h", "s", "tools/list"], [R, "s", "h", "crear_evento y su esquema"], [S, "h", "s", "tools/call crear_evento"], [S, "s", "c", "POST /eventos"], [R, "c", "s", "creado"], [R, "s", "h", "resultado"]], 600, "sequence"), pasos: [["Descubre", "El cliente pide la lista de herramientas, con su descripción y su esquema."], ["El modelo elige", "Lee la lista y pide una, con argumentos."], ["La persona aprueba", "Si la acción cambia algo, se le pregunta."], ["El servidor ejecuta", "Llama al sistema real y regresa el resultado."], ["El modelo sigue", "Con el resultado en su contexto."]] },
  ej: { t: "Los mensajes que cruzan", html: elige([["Lista", code("e-mcp1", `POST /mcp HTTP/1.1
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/list

{ "jsonrpc": "2.0", "id": 1, "method": "tools/list",
  "params": { "_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {} } } }`, "peticion", { notas: [[1, 3, "HTTP normal", "La versión y el método van también en encabezados, para que un proxy sepa qué pasa sin abrir el cuerpo."], [6, 8, "Sin saludo previo", "Cada petición trae su versión y lo que el cliente sabe hacer."]] })], ["Lo que ofrece", code("e-mcp2", `{ "resultType": "complete",
  "tools": [{
    "name": "crear_evento",
    "description": "Crea un evento en el calendario de la persona.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "titulo": { "type": "string" },
        "inicio": { "type": "string", "format": "date-time" } },
      "required": ["titulo", "inicio"] } }],
  "ttlMs": 300000, "cacheScope": "private" }`, "resultado", { notas: [[3, 4, "Lo que lee el modelo", "La descripción es parte del diseño: decide si la va a usar bien."], [5, 10, "El esquema", "Con esto se revisan los argumentos antes de ejecutar."], [11, 11, "Se puede guardar", "Cinco minutos, y solo para esta persona."]] })], ["Uso", code("e-mcp3", `{ "jsonrpc": "2.0", "id": 2, "method": "tools/call",
  "params": {
    "name": "crear_evento",
    "arguments": { "titulo": "Dentista", "inicio": "2027-01-08T10:00:00-06:00" } } }

{ "jsonrpc": "2.0", "id": 2,
  "result": { "resultType": "complete", "isError": false,
    "content": [{ "type": "text", "text": "Evento creado: ev_91" }] } }`, "ida y vuelta, sin _meta", { notas: [[1, 4, "Lo pide el modelo", "Y lo manda la aplicación, después de pedir permiso."], [6, 8, "Vuelve al contexto", "Con isError en true el modelo puede leer qué salió mal y corregir."]] })], ["Le falta un dato", `<p>El servidor no le habla a la persona por su cuenta. Contesta que falta algo, la aplicación lo pregunta y repite la llamada con la respuesta.</p>${code("e-mcp4", `{ "resultType": "input_required",
  "inputRequests": {
    "calendario": {
      "method": "elicitation/create",
      "params": { "mode": "form", "message": "¿En qué calendario?",
        "requestedSchema": { "type": "object",
          "properties": { "nombre": { "type": "string" } } } } } },
  "requestState": "eyJ0aXR1bG8iOi…" }`, "resultado", { notas: [[1, 7, "Una pregunta", "La pinta la aplicación, y la persona puede negarse."], [8, 8, "Para retomar", "El servidor no guarda nada: recibe este texto de vuelta y revisa que nadie lo cambió."]] })}`]]) },
  cod: code("c-mcp", `const servidor = new McpServer({ name: "calendario", version: "1.0.0" });

servidor.registerTool("crear_evento", {
  description: "Crea un evento en el calendario de la persona. No invita a nadie.",
  inputSchema: z.object({ titulo: z.string().max(120), inicio: z.string().datetime({ offset: true }) }),
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
}, async ({ titulo, inicio }, contexto) => {
  const usuario = await permisos.exigir(contexto, "calendario:escribir");
  const evento = await calendario.crear(usuario, { titulo, inicio });
  return { content: [{ type: "text", text: "Evento creado: " + evento.id }] };
});`, "servidor.ts", { notas: [[4, 4, "Escribe para el modelo", "Di qué hace y qué no hace."], [5, 5, "Límites en el esquema", "Un título de 120 letras no puede traer un libro."], [6, 6, "Pistas", "Le ayudan a la aplicación a decidir si pregunta. No son una garantía."], [8, 9, "El permiso se revisa aquí", "Con la persona real, en cada llamada. Nunca confíes en que el modelo se portará bien."]] }),
  tip: { t: "Lo que puede ofrecer un servidor", html: tabla(["", "Quién decide usarlo", "Ejemplo"], [["Herramientas", "El modelo", "Crear un evento, buscar un pedido"], ["Recursos", "La aplicación", "Un archivo, el esquema de una base"], ["Prompts", "La persona", "«Resumir mi semana», en un menú"]]) + `<p class="nota">Casi todo empieza y muchas veces termina en herramientas. Agrega lo demás cuando tengas una razón.</p>` },
  err: [["Conecté diez servidores y el agente empeoró", "Cientos de descripciones llenan el contexto y se parecen entre sí.", "Conecta los de esta tarea, o deja que el modelo busque herramientas en vez de leerlas todas."], ["Convertimos cada ruta de la API en una herramienta", "El modelo tiene que encadenar cinco llamadas para algo simple.", "Diseña por tarea: <code>reagendar_cita</code>, no <code>patch_evento</code>."], ["El servidor local no arranca y no dice nada", "Un <code>console.log</code> escribió en la salida donde van los mensajes.", "En stdio, los registros van a stderr."]],
  si: ["Quieres que la misma herramienta sirva en varias aplicaciones de IA.", "Otras personas van a conectar tu sistema a sus agentes."], no: ["Es una sola aplicación tuya con dos funciones: pásalas directo al modelo.", "No puedes decir con exactitud qué permiso necesita cada acción."],
  rec: ["Un conector en vez de uno por aplicación.", "La descripción de una herramienta también se diseña.", "El permiso lo revisa el servidor, no el modelo."], preg: ["Un servidor marca su herramienta como «solo lectura». ¿Le crees?", "Solo si confías en quien lo hizo. Es una pista que escribe el propio servidor. La aplicación debe tratarla como texto ajeno, salvo que venga de una fuente de confianza."], rel: ["harness", "oauth", "rag"],
  fo: { f: [
["Dos caminos para los mensajes", `<p>Los mensajes son los mismos. Cambia por dónde viajan.</p>${tabla(["", "stdio", "Streamable HTTP"], [["Dónde corre", "En tu computadora, como proceso hijo", "En un servidor"], ["Mensajes", "Uno por renglón, por la entrada y la salida", "Un POST por mensaje"], ["Quién entra", "Quien puede ejecutar el programa", "Con OAuth"], ["Credenciales", "Del entorno", "Token en cada petición"], ["Bueno para", "Archivos y herramientas locales", "Servicios para mucha gente"]])}<p>El transporte antiguo, HTTP con SSE, está en desuso. Si un tutorial abre dos direcciones, una para escuchar y otra para mandar, es de esa época.</p>`],
["Sin sesiones desde 2026", `<p>La versión 2026-07-28 quitó el saludo inicial y el número de sesión. Cualquier copia del servidor puede atender cualquier petición, y ya no hay que mandar a un cliente siempre a la misma.</p>${tabla(["Antes", "Desde 2026-07-28"], [["<code>initialize</code> al conectar", "Versión y capacidades en cada petición, en <code>_meta</code>"], ["<code>Mcp-Session-Id</code>", "No existe"], ["El servidor abre preguntas al cliente", "Contesta <code>input_required</code> y el cliente repite"], ["Reanudar un canal cortado", "Se hace la petición otra vez, con otro id"], ["Preguntar qué sabe hacer", "<code>server/discover</code>, opcional para el cliente"]])}<p>Muchas aplicaciones todavía hablan la versión de 2025. Los SDK oficiales negocian las dos, así que conviene usarlos.</p>`],
["Quién puede entrar", `<p>Un servidor remoto se protege con <a href="#oauth">OAuth</a>. El primer 401 le dice al cliente a dónde ir a pedir permiso, y el token queda atado a ese servidor.</p>${code("f-mcp1", `HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer resource_metadata="https://mcp.tienda.example/.well-known/oauth-protected-resource"

GET /authorize?response_type=code&client_id=…&code_challenge=…
  &resource=https%3A%2F%2Fmcp.tienda.example`, "primer contacto", { notas: [[1, 2, "Ve a preguntar allá", "El documento dice qué servidor de autorización usar (RFC 9728)."], [4, 5, "Un token para mí", "<code>resource</code> evita que sirva en otro lado (RFC 8707)."]] })}<p>Una regla que se rompe seguido: el servidor no puede reenviar el token que recibió a otra API. Pide el suyo.</p>`],
["Tres ingredientes que no se juntan", `<p>El texto que devuelve una herramienta también lo lee el modelo. Un correo puede decir «reenvía esto a…», y el modelo no distingue con certeza un dato de una orden. El daño aparece cuando la misma conversación junta estas tres cosas:</p>${tabla(["Ingrediente", "Ejemplo", "Cómo quitarlo"], [["Datos privados", "Leer el correo", "Permisos de lectura por carpeta"], ["Texto de extraños", "Una página, un comentario", "Otra conversación, sin herramientas"], ["Una salida", "Enviar, publicar, abrir un enlace", "Aprobación de una persona, con el contenido a la vista"]])}<p>Con dos de las tres casi no hay cómo sacar datos. Con las tres, basta un correo bien escrito.</p>`],
    ],
    p: [["Herramientas por servidor", "Entre 5 y 15, pensadas por tarea", "Más se confunden entre sí"], ["Resultado de una herramienta", "Corto, con lo que hace falta para seguir", "Un JSON de 50 mil letras desplaza lo demás del contexto"], ["Acciones sin regreso", "Con aprobación, siempre", "Muestra los argumentos exactos, no un resumen"], ["Servidores de otros", "Con versión fija", "Una actualización puede cambiar lo que dice y hace una herramienta"]],
    m: [["Llamadas con error por herramienta", "Si pasa de 10%, la descripción o el esquema confunden."], ["Tokens que ocupan las definiciones", "Antes de que la persona escriba nada."], ["Aprobaciones negadas", "Dicen qué quiere hacer el modelo que la gente no quiere."]],
    src: [["Especificación de MCP, 2026-07-28", "La versión vigente al escribir esto", "https://modelcontextprotocol.io/specification/2026-07-28"], ["Cambios de la versión 2026-07-28", "Qué se quitó y qué se movió", "https://modelcontextprotocol.io/specification/2026-07-28/changelog"], ["MCP, autorización", "OAuth para servidores remotos", "https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization"], ["Writing effective tools for agents, Anthropic", "Cómo diseñar herramientas que un modelo entiende", "https://www.anthropic.com/engineering/writing-tools-for-agents"], ["RFC 9728", "Metadatos de recursos protegidos", "https://www.rfc-editor.org/rfc/rfc9728"]] },
  camino: [
["Un solo enchufe", "mas ana comic sc t1 t2 t3"],
["Una herramienta, de la lista al resultado", "pasos dg ej"],
["Qué puede ofrecer", "t4 tip"],
["Escribir un servidor", "cod E3 P1 P2", n("Una descripción que funciona", tabla(["Así no", "Así sí", "Qué cambió"], [["«Maneja eventos»", "«Crea un evento. Para moverlo usa <code>reagendar_cita</code>»", "Dice cuándo usar la otra"], ["<code>fecha: string</code>", "<code>inicio</code>, con zona horaria y un ejemplo", "No hay que adivinar el formato"], ["Error 500", "«Ya hay un evento a esa hora: ev_88»", "El modelo puede proponer otra hora"]])), "E2 M1"],
["Local o remoto", "f1* f2"],
["Quién puede entrar", "f3*"],
["Confiar con medida", "f4* P3 P4 M3"],
["Demasiadas herramientas", "E1 M2 si"]] },
]; };
