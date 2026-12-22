// Fichas de índices, microservicios, CQRS y circuit breaker. Mismo formato que more-web.mjs.
export default ({ code, dg, C, tabla, elige, quiz, n, F: { tira, turnos, formula, fino } }) => { const S = "sync", A = "async", R = "reply"; return [
{ id: "indices", comic: C.comicIndices, cat: "garantias", tema: "Índices", niv: [["Dificultad", 2], ["Velocidad al leer", 3], ["Costo al escribir", 2]],
  hero: ["indices", [["Raíz", "Dice en qué rama sigue la búsqueda."], ["Ramas", "Cada una apunta a cientos de páginas."], ["Hojas", "Las claves en orden, cada una con la dirección de su fila."], ["Tabla", "Las filas, en el orden en que llegaron."]]],
  def: "Un <b>índice</b> es una estructura aparte, ordenada por una o más columnas, que le permite a la base ir directo a las filas en vez de leer toda la tabla.",
  mas: "Casi siempre es un árbol B. Buscar en cien millones de filas toma cuatro o cinco lecturas. A cambio, cada escritura también tiene que actualizar el índice.",
  ana: "El índice al final de un libro. Buscas «atención», te dice la página 412 y vas directo.",
  term: [["Página", "El bloque que la base lee de una vez: 8 KB en PostgreSQL."], ["Árbol B", "Un árbol ancho y bajo, siempre equilibrado."], ["Recorrido completo", "Leer toda la tabla (sequential scan)."], ["Selectividad", "Qué tan pocas filas deja pasar una condición."]],
  sin: "La consulta tarda 40 ms con mil clientes y 4 segundos con un millón. Nadie cambió el código.", con: "Tarda menos de un milisegundo con mil y con cien millones.",
  como: { dg: dg("Una consulta con índice", { q: ["component", "consulta", 60, 100], p: ["component", "planeador", 240, 100], i: ["datastore", "índice", 430, 30], t: ["datastore", "tabla", 430, 180] }, [[S, "q", "p", "WHERE cliente = 7"], [S, "p", "i", "busca"], [S, "i", "t", "ve por la fila"]], 500), pasos: [["Llega la consulta", "Con una condición sobre una columna."], ["El planeador estima", "Cuántas filas saldrán y qué camino cuesta menos."], ["Baja por el árbol", "De la raíz a la hoja, pocas páginas."], ["Va por la fila", "Con la dirección que encontró en la hoja."]] },
  ej: { t: "La misma consulta, antes y después", html: elige([["Sin índice", `<p>Lee el millón de filas y tira casi todas.</p>${code("e-ind1", `EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pedidos WHERE cliente_id = 7;

Seq Scan on pedidos  (actual time=0.412..612.300 rows=38 loops=1)
  Filter: (cliente_id = 7)
  Rows Removed by Filter: 999962
  Buffers: shared hit=1204 read=11130
Execution Time: 612.351 ms`, "sin-indice.sql", { notas: [[3, 5, "La pista", "Leyó un millón para quedarse con 38."], [6, 7, "Lo que costó", "12,334 páginas: unos 96 MB."]] })}`], ["Con índice", `<p>Baja por el árbol y toca solo las páginas necesarias.</p>${code("e-ind2", `CREATE INDEX CONCURRENTLY pedidos_cliente ON pedidos (cliente_id);

Index Scan using pedidos_cliente on pedidos  (actual time=0.021..0.094 rows=38 loops=1)
  Index Cond: (cliente_id = 7)
  Buffers: shared hit=41
Execution Time: 0.118 ms`, "con-indice.sql", { notas: [[1, 1, "Sin bloquear", "CONCURRENTLY deja escribir mientras se construye. No puede ir dentro de una transacción."], [3, 6, "41 páginas", "Tres del árbol y 38 de filas dispersas."]] })}`], ["Con índice que cubre", `<p>Si el índice trae todo lo que pides, ni siquiera se toca la tabla.</p>${code("e-ind3", `CREATE INDEX ON pedidos (cliente_id) INCLUDE (total, creado_en);

Index Only Scan  (actual time=0.018..0.029 rows=38 loops=1)
  Heap Fetches: 0
  Buffers: shared hit=4`, "indice-que-cubre.sql", { notas: [[1, 1, "INCLUDE", "Datos que viajan en la hoja y no sirven para buscar."], [4, 4, "Cero visitas", "Solo si la tabla pasó por VACUUM hace poco."]] })}`]]) },
  cod: code("c-ind", `CREATE INDEX pedidos_cliente_fecha
  ON pedidos (cliente_id, creado_en DESC);

CREATE INDEX pedidos_pendientes
  ON pedidos (creado_en)
  WHERE estado = 'pendiente';

CREATE UNIQUE INDEX clientes_correo
  ON clientes (lower(correo));`, "indices.sql", { notas: [[1, 2, "Compuesto", "Los últimos pedidos de un cliente, ya en orden: no hay que ordenar después."], [4, 6, "Parcial", "Solo los pendientes. Mide 1% de lo que mediría el completo."], [8, 9, "Sobre una expresión", "Sirve a <code>WHERE lower(correo) = …</code> y de paso prohíbe repetidos."]] }),
  tip: { t: "Tipos de índice en PostgreSQL", html: tabla(["Tipo", "Sirve para", "Ejemplo"], [["B-tree", "Igualdad, rangos y orden", "Fechas, ids, casi todo"], ["Hash", "Solo igualdad", "Claves muy largas"], ["GIN", "Varios valores en una columna", "JSONB, arreglos, texto completo"], ["GiST", "Cercanía y traslape", "Mapas, rangos de fechas"], ["BRIN", "Tablas enormes que llegan en orden", "Bitácoras: pesa miles de veces menos"], ["HNSW (pgvector)", "Vecinos parecidos", "Vectores de un modelo de IA"]]) },
  err: [["Tengo el índice y no lo usa", "La columna va dentro de una función, el tipo no coincide, o salen demasiadas filas.", "Mira <code>EXPLAIN</code>. Indexa la expresión, corrige el tipo o acepta que leer todo era mejor."], ["Puse un índice en cada columna", "Cada INSERT actualiza todos, y ninguno sirve bien a una consulta con dos condiciones.", "Borra los que no se usan y haz uno compuesto por consulta importante."], ["Crear el índice detuvo la tienda", "Un CREATE INDEX normal no deja escribir hasta terminar.", "Usa CONCURRENTLY y revisa que no quede inválido."]],
  si: ["Una consulta frecuente filtra u ordena por esa columna.", "Hay una llave foránea: borrar al padre recorre a los hijos."], no: ["La tabla cabe en unas cuantas páginas.", "La columna tiene dos valores repartidos por mitad."],
  rec: ["Cambia espacio y escrituras por lecturas rápidas.", "En uno compuesto, el orden de las columnas decide a quién sirve.", "EXPLAIN manda; la intuición se equivoca."], preg: ["Tienes un índice en (cliente, fecha). ¿Sirve para buscar solo por fecha?", "Casi nunca. Está ordenado primero por cliente, así que una fecha está repartida por todo el índice. Es como buscar en un directorio a todos los que se llaman Ana sin saber el apellido."], rel: ["acid", "busqueda-binaria", "tabla-hash"],
  fo: { f: [
["Por qué bastan cuatro lecturas", `<p>Un árbol binario con cien millones de datos tendría 27 niveles. Un árbol B guarda cientos de claves por página, y por eso es ancho y bajo.</p>${formula("niveles = log<sub>300</sub>(filas)", [["Con 300 claves por página", "Un nivel más multiplica por 300"], ["1 nivel", "300 filas"], ["2 niveles", "90 mil"], ["3 niveles", "27 millones"], ["4 niveles", "8,100 millones"]])}<p>Los de arriba casi siempre están en memoria, así que en la práctica se lee del disco una página o dos.</p>`],
["El orden de las columnas", `<p>Un índice compuesto se ordena por la primera columna; dentro de cada valor, por la segunda. Primero van las que comparas con igual y al final la que usas para un rango o para ordenar.</p>${tabla(["Consulta", "(cliente, estado, fecha)", "Por qué"], [["cliente = 7", "Sirve", "Usa la primera"], ["cliente = 7 y estado = 'pagado'", "Sirve", "Las dos primeras"], ["cliente = 7, ordenado por fecha", "A medias", "Encuentra al cliente y luego ordena: estado está en medio"], ["cliente = 7 y estado = 'pagado', ordenado por fecha", "Sirve completo", "Ya sale en orden"], ["estado = 'pagado'", "No", "Falta la primera"]])}<p>PostgreSQL 18 puede brincar una primera columna con pocos valores distintos. Ayuda, y no reemplaza al índice correcto.</p>`],
["Cuándo leer todo es mejor", `<p>Ir por cada fila es un salto a otra página. Si la condición deja pasar mucho, leer la tabla de corrido gana. El límite suele rondar entre 5% y 10% de las filas, según qué tan juntas estén.</p>${tabla(["Filas que salen, de un millón", "Lo que elige"], [["40", "Index Scan: salta a cada una"], ["20,000", "Bitmap Scan: junta las direcciones, las ordena por página y lee cada página una vez"], ["400,000", "Seq Scan: lee todo"]])}<p>Se decide con estadísticas. Si están viejas, el planeador cree que saldrán 40 filas y salen 400 mil: corre <code>ANALYZE</code>.</p>`],
["Lo que paga cada escritura", `<p>Insertar una fila la agrega a la tabla y a cada índice. Si una hoja está llena, se parte en dos. Las claves al azar, como un UUID v4, caen en cualquier hoja y las parten por todos lados.</p>${tira("Un INSERT con cuatro índices", [["Tabla", "1 página", 20, "k"], ["Llave primaria", "1", 16], ["cliente", "1", 16], ["fecha", "1", 16], ["correo", "1", 16], ["WAL", "todo, otra vez", 30, "k"]], "Cada índice agrega una escritura y su registro en el diario.")}<p>Un UUID v7 empieza con la hora: las claves nuevas van juntas al final, como un número que crece. PostgreSQL 18 lo trae como <code>uuidv7()</code>.</p>`],
    ],
    p: [["Índices por tabla", "Los que justifique una consulta, casi siempre menos de 6", "Cada uno se paga en todas las escrituras"], ["Crear en producción", "<code>CONCURRENTLY</code>, con <code>lock_timeout</code>", "Si falla queda inválido: bórralo e intenta otra vez"], ["Llaves foráneas", "Con índice", "PostgreSQL no lo crea solo"], ["<code>random_page_cost</code>", "1.1 en discos SSD", "El 4 de fábrica supone un disco que gira"]],
    m: [["Consultas más caras", "<code>pg_stat_statements</code>, ordenado por tiempo total."], ["Índices que nadie usa", "<code>idx_scan = 0</code> en <code>pg_stat_user_indexes</code>, después de un mes completo y también en las réplicas."], ["Recorridos completos en tablas grandes", "<code>seq_scan</code> en <code>pg_stat_user_tables</code>."]],
    src: [["PostgreSQL, capítulo 11: Indexes", "La documentación oficial", "https://www.postgresql.org/docs/current/indexes.html"], ["Use The Index, Luke, Markus Winand", "El mejor libro del tema, gratis en línea", "https://use-the-index-luke.com/"], ["PostgreSQL, Using EXPLAIN", "Cómo leer un plan", "https://www.postgresql.org/docs/current/using-explain.html"], ["Designing Data-Intensive Applications, Martin Kleppmann", "Capítulo 3: árboles B y árboles LSM"]] },
  camino: [
["Ir directo a la página", "mas ana comic sc t1 t3"],
["De la consulta a la fila", "pasos dg ej"],
["Un árbol muy bajo", "t2 f1*"],
["Tres índices que resuelven casi todo", "cod f2"],
["Cuando la base no te hace caso", "t4 f3* E1 P4", n("Lo que esconde la columna", tabla(["Escribiste", "Por qué no sirve", "Escribe"], [["<code>WHERE date(creado_en) = '2026-12-22'</code>", "La columna va dentro de una función", "<code>creado_en &gt;= '2026-12-22' AND creado_en &lt; '2026-12-23'</code>"], ["<code>WHERE correo LIKE '%@gmail.com'</code>", "No sabe por dónde empieza", "Un índice de trigramas, o guarda el dominio aparte"], ["<code>WHERE telefono = 5512345678</code>", "La columna es texto", "<code>telefono = '5512345678'</code>"], ["<code>ORDER BY creado_en LIMIT 20 OFFSET 90000</code>", "Lee 90,020 para darte 20", "Sigue desde la última fila que viste"]]))],
["Lo que cuesta tenerlos", "f4* E2 P1 M2"],
["Crear uno sin detener nada", "P2 P3 E3 M1 M3"],
["Más allá del árbol B", "tip si"]] },

{ id: "microservicios", comic: C.comicMicro, cat: "arquitecturas", tema: "Microservicios", niv: [["Dificultad", 3], ["Costo de operarlos", 3], ["Independencia de equipos", 3]],
  hero: ["microservicios", [["Un servicio", "Hace un trabajo del negocio y lo publica un equipo."], ["Su base", "Nadie más la lee ni la escribe."], ["La red", "Lo que antes era una función ahora puede tardar o fallar."], ["Entrada", "Un solo lugar por donde llegan los clientes."]]],
  def: "Los <b>microservicios</b> dividen una aplicación en programas pequeños que se publican por separado, cada uno con sus propios datos y un trabajo del negocio.",
  mas: "Resuelven un problema de personas: que muchos equipos avancen sin esperarse. A cambio, convierten llamadas de función en llamadas de red.",
  ana: "Una plaza de comida. Cada local tiene su cocina y su caja. Si uno cierra, los demás siguen vendiendo; y para comer de tres locales haces tres filas.",
  term: [["Contexto delimitado", "Una parte del negocio donde cada palabra significa una sola cosa."], ["API gateway", "La puerta de entrada que reparte las peticiones."], ["Monolito distribuido", "Servicios separados que solo funcionan juntos: lo peor de los dos mundos."], ["Consistencia eventual", "Los datos coinciden un momento después, no al instante."]],
  sin: "Veinte equipos publican el mismo programa. El cambio de uno espera la revisión de todos y una falla en reportes tira la compra.", con: "Catálogo publica tres veces hoy, y a Pagos ni le avisan.",
  como: { dg: dg("Una tienda en servicios", { w: ["client:web", "tienda", 50, 160], g: ["component", "gateway", 210, 160], c: ["component", "catálogo", 390, 40], p: ["component", "pedidos", 390, 160], e: ["component", "envíos", 390, 290], d1: ["datastore", "productos", 560, 40], d2: ["datastore", "órdenes", 560, 160], q: ["queue", "eventos", 210, 290] }, [[S, "w", "g"], [S, "g", "c"], [S, "g", "p"], [S, "c", "d1"], [S, "p", "d2"], ["publish", "p", "q", "pagado"], ["event", "q", "e"]], 620), pasos: [["Corta por negocio", "Pedidos, catálogo, envíos. No por capas ni por tablas."], ["Dale sus datos", "Cada servicio es el único que toca su base."], ["Decide cómo se hablan", "Pregunta directa si necesitas la respuesta; evento si solo avisas."], ["Prepárate para la falla", "Tiempo límite, reintento y una respuesta de respaldo."], ["Publica por separado", "Si no puedes, todavía es un solo sistema."]] },
  ej: { t: "¿Ya te toca separarlo?", html: quiz([["Somos cinco personas y el sistema va lento", 1, "La lentitud se mide y se arregla donde está. Separar agrega red encima.", null, "alex", "uff"], ["Tenemos ocho equipos y publicamos una vez al mes, porque hay que juntar todo", 0, "Es el caso para el que existen: la espera entre equipos ya cuesta más que la red.", null, "vera", "furia"], ["Convertir videos ocupa todo el procesador y frena las compras", 0, "Saca solo esa parte. Tiene otro ritmo y otras máquinas.", null, "nia", "panico"], ["Empezamos un producto nuevo y queremos hacerlo bien desde el inicio", 1, "Todavía no conoces los cortes. Moverlos entre servicios cuesta mucho más que entre carpetas.", null, "beto", "feliz"]], ["Separa esa parte", "Todavía no"]) },
  cod: code("c-micro", `export async function verPedido(id) {
  const pedido = await pedidos.buscar(id);

  const envio = await fetch(ENVIOS + "/envios?pedido=" + id, {
    signal: AbortSignal.timeout(300),
    headers: { traceparent: traza.actual() },
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  return { ...pedido, envio: envio ?? { estado: "sin datos por ahora" } };
}`, "pedidos/ver.js", { notas: [[4, 5, "Un límite corto", "Lo que antes era una función ahora puede no contestar nunca."], [6, 6, "El hilo", "Con este dato la misma petición se puede seguir en todos los servicios."], [7, 9, "Seguir de pie", "Si Envíos está caído, el pedido se ve igual, con un hueco honesto."]] }),
  tip: { t: "Del más junto al más separado", html: tabla(["", "Monolito", "Monolito modular", "Microservicios"], [["Se publica", "Todo junto", "Todo junto", "Cada parte"], ["Fronteras", "Por costumbre", "Las revisa el compilador", "La red"], ["Transacciones", "Una de la base", "Una de la base", "Sagas"], ["Depurar", "Un registro", "Un registro", "Trazas repartidas"], ["Conviene con", "Un equipo", "De uno a unos pocos", "Muchos equipos"]]) + `<p class="nota">El de en medio es el que más se olvida. Da fronteras claras sin pagar la red, y deja listo el corte por si algún día hace falta.</p>` },
  err: [["Para publicar uno hay que publicar cinco", "Comparten base de datos o tipos que cambian juntos.", "Une los que siempre cambian a la vez, o separa sus datos."], ["Una pantalla hace cuarenta llamadas en fila", "Los servicios se cortaron por tabla.", "Junta los datos para esa vista con una copia de lectura o en el gateway."], ["Falla Recomendaciones y no se puede comprar", "La compra espera a algo que no necesita.", "Tiempo límite, circuit breaker y una respuesta de respaldo."]],
  si: ["Varios equipos se estorban al publicar.", "Una parte necesita crecer o fallar por separado."], no: ["Es un equipo y un producto nuevo.", "No tienes publicación automática, registros centrales ni trazas."],
  rec: ["Son una solución para equipos antes que para servidores.", "Sin datos propios no hay independencia.", "Empieza con un monolito bien dividido y saca lo que duela."], preg: ["¿Dos servicios que comparten una tabla son microservicios?", "No en la práctica. Un cambio en esa tabla obliga a coordinar a los dos, que es justo lo que se quería evitar."], rel: ["saga", "circuit-breaker", "capas"],
  fo: { f: [
["La cuenta de la disponibilidad", `<p>Si una petición necesita que contesten varios servicios en fila, sus porcentajes se multiplican. Ninguno falló más que antes y el resultado sí.</p>${formula("disponibilidad = 0.999<sup>n</sup>", [["1 servicio", "99.9%, unos 43 minutos caído al mes"], ["5 en fila", "99.5%, 3 horas y media"], ["20 en fila", "98.0%, más de 14 horas"]])}<p>Lo mismo pasa con la espera. Si cada uno tarda más de un segundo en 1 de cada 100, una petición que toca 20 lo sufre en 18 de cada 100. Por eso conviene avisar con eventos lo que no necesita respuesta.</p>`],
["Dónde cortar", `<p>Un buen corte agrupa lo que cambia junto. Una pista es la palabra que cambia de significado: «producto» es fotos y texto para Catálogo, y peso y medidas para Envíos. Son dos modelos, y está bien que lo sean.</p>${tabla(["Señal", "Qué indica"], [["Dos servicios se llaman de ida y vuelta para una sola tarea", "Son uno solo"], ["Un cambio de negocio toca tres repositorios", "El corte va por otro lado"], ["Un servicio solo guarda y devuelve filas", "Es una tabla con red"], ["Un equipo puede explicarlo en una frase del negocio", "Va bien"]])}`],
["Avisar sin perder avisos", `<p>Guardar en la base y publicar un evento son dos pasos. Si el programa muere en medio, queda un pedido pagado que nadie envía. La <b>bandeja de salida</b> lo resuelve: el evento se guarda en la misma transacción y otro proceso lo publica después.</p>${code("f-micro1", `BEGIN;
UPDATE pedidos SET estado = 'pagado' WHERE id = 812;
INSERT INTO bandeja (tipo, datos) VALUES ('pedido.pagado', '{"id":812}');
COMMIT;`, "pagar.sql", { notas: [[2, 3, "O los dos o ninguno", "Los protege la misma transacción."]] })}<p>El proceso que publica puede repetir un aviso. Por eso quien recibe anota los que ya atendió: es la única forma de que «al menos una vez» se sienta como una sola.</p>`],
["Salir de un monolito sin apagarlo", `<p>Reescribir todo y cambiar en una noche casi siempre sale mal. La <b>higuera estranguladora</b> lo hace por partes, con el sistema vivo.</p>${turnos(["Entrada", "Monolito", "Servicio nuevo"], [[0, "todo pasa por un proxy", "Nada cambia todavía"], [2, "atiende solo /envios", "Con los datos copiados"], [0, "1% del tráfico al nuevo", "Se comparan las respuestas"], [0, "100% al nuevo", "Con regreso a un botón"], [1, "se borra el código viejo", "Si no lo borras, ahora tienes dos"]])}`],
    ],
    p: [["Cuántos", "No más de los que tu equipo puede atender de madrugada", "Cada uno trae alertas, tuberías y dependencias"], ["Tiempo límite", "Menor que el de quien llama", "Si no, el de atrás trabaja para nadie"], ["Entre servicios", "Eventos para avisar, llamadas para preguntar", "La fila más corta es la que no existe"], ["Contratos", "Con pruebas que corre quien publica", "Te enteras antes que tu cliente"]],
    m: [["Cuántas veces publica cada equipo", "Si no subió al separar, no sirvió."], ["p99 y errores entre servicios", "Con trazas: un promedio esconde la cadena."], ["Cambios que tocan más de un repositorio", "Es la medida más honesta de un mal corte."]],
    src: [["Microservices, James Lewis y Martin Fowler", "El artículo que les puso nombre, 2014", "https://martinfowler.com/articles/microservices.html"], ["Building Microservices, Sam Newman", "2.ª edición, 2021"], ["MonolithFirst, Martin Fowler", "Por qué empezar junto", "https://martinfowler.com/bliki/MonolithFirst.html"], ["The Tail at Scale, Dean y Barroso", "Por qué lo lento se multiplica, 2013", "https://research.google/pubs/the-tail-at-scale/"], ["microservices.io, Chris Richardson", "Catálogo de patrones", "https://microservices.io/patterns/"]] },
  camino: [
["Una plaza con muchos locales", "mas ana comic sc"],
["Cómo se ve una tienda", "pasos dg t2 cod"],
["¿Ya te toca?", "ej tip"],
["Por dónde cortar", "t1 f2* t3 E1 M3"],
["La red cobra", "f1* P2 E2 E3 M2"],
["Datos que coinciden después", "t4 f3 P3"],
["Llegar ahí por partes", "f4* M1"],
["Antes de decidir", "P1 P4", n("Lo que necesitas tener primero", tabla(["Pieza", "Qué pasa si no la tienes"], [["Publicación automática", "Cada servicio agrega un ritual a mano"], ["Registros en un solo lugar", "Buscar un error es entrar a doce máquinas"], ["Trazas entre servicios", "Nadie sabe cuál de los siete tardó"], ["Un responsable por servicio", "El servicio huérfano es el que falla el domingo"]])), "si"]] },

{ id: "cqrs", comic: C.comicCqrs, cat: "arquitecturas", tema: "CQRS", niv: [["Dificultad", 3], ["Velocidad al leer", 3], ["Piezas de más", 3]],
  hero: ["cqrs", [["Escribir", "Revisa las reglas y guarda lo que pasó."], ["Modelo de escritura", "Sin repetidos, hecho para no equivocarse."], ["Proyector", "Copia cada cambio a la forma que pide la pantalla."], ["Leer", "Una consulta simple a datos ya preparados."]]],
  def: "<b>CQRS</b> separa el modelo que cambia los datos del que los consulta. Cada uno toma la forma que le conviene y crece por su lado.",
  mas: "El nombre viene de Command Query Responsibility Segregation. Un comando cambia algo y contesta si se pudo. Una consulta devuelve datos y no cambia nada.",
  ana: "Una oficina con dos ventanillas. En una haces trámites, con revisión y sellos. En la otra solo preguntas, y la respuesta ya está en un tablero.",
  term: [["Comando", "La intención de cambiar algo: cancelar pedido."], ["Consulta", "Una pregunta que no deja huella."], ["Proyección", "La copia de los datos en la forma en que se leen."], ["Retraso", "El tiempo entre guardar y que la copia se entere."]],
  sin: "La pantalla de pedidos une nueve tablas y compite con las compras por la misma base.", con: "Lee un renglón de una tabla ya armada, y las compras ni se enteran.",
  como: { dg: dg("Dos caminos", { u: ["client:web", "tienda", 50, 140], c: ["component", "comandos", 230, 40], w: ["datastore", "escritura", 420, 40], p: ["component", "proyector", 560, 140], q: ["component", "consultas", 230, 250], r: ["datastore", "lectura", 420, 250] }, [[S, "u", "c", "cancelar"], [S, "c", "w"], ["event", "w", "p", "cambió"], [S, "p", "r"], [S, "u", "q", "ver"], [S, "q", "r"]], 620), pasos: [["Llega un comando", "Se revisan las reglas del negocio."], ["Se guarda", "En el modelo de escritura, dentro de una transacción."], ["Se avisa", "Sale un evento con lo que cambió."], ["Se proyecta", "Un proceso actualiza las tablas de lectura."], ["Se consulta", "La pantalla lee una fila que ya tiene todo."]] },
  ej: { t: "¿Hasta dónde separar?", html: elige([["Solo el código", `<p>Misma base, dos caminos en el programa. Los comandos usan el dominio y las consultas van directo a SQL. Alcanza para casi todos.</p>${dg("Una base, dos caminos", { a: ["component", "comandos", 70, 30], b: ["component", "consultas", 70, 150], d: ["datastore", "base", 320, 90] }, [[S, "a", "d", "reglas"], [S, "b", "d", "SQL directo"]], 380)}`], ["Una tabla para leer", `<p>La misma base guarda además una tabla ya armada. Se actualiza en la misma transacción, así que no hay retraso.</p>${dg("Tabla de lectura", { a: ["component", "comandos", 70, 90], w: ["datastore", "tablas", 280, 30], r: ["datastore", "resumen", 280, 150], q: ["component", "consultas", 480, 150] }, [[S, "a", "w"], [S, "a", "r", "a la vez"], [S, "q", "r"]], 540)}`], ["Dos bases", `<p>Cada lado con su tecnología: PostgreSQL para escribir y un buscador para leer. Aquí aparecen el retraso, los eventos y el trabajo de operarlo.</p>${dg("Dos bases", { a: ["component", "comandos", 60, 90], w: ["datastore", "PostgreSQL", 220, 90], q: ["queue", "eventos", 390, 90], r: ["datastore", "buscador", 560, 90] }, [[S, "a", "w"], ["publish", "w", "q"], ["event", "q", "r"]], 620)}`]]) },
  cod: code("c-cqrs", `// comandos.js
export async function cancelarPedido({ id, motivo }) {
  await db.transaction(async (tx) => {
    const pedido = await pedidos.traer(tx, id);
    pedido.cancelar(motivo);
    await pedidos.guardar(tx, pedido);
    await bandeja.agregar(tx, "pedido.cancelado", { id, version: pedido.version });
  });
}

// consultas.js
export const verPedidos = (cliente) =>
  db.query("SELECT resumen FROM vista_pedidos WHERE cliente = $1", [cliente]);

// proyector.js
export async function alCancelar({ id, version }) {
  await db.query(
    "UPDATE vista_pedidos SET estado = 'cancelado', version = $2 WHERE id = $1 AND version < $2",
    [id, version]);
}`, "tres archivos", { notas: [[2, 9, "Con reglas", "El pedido decide si se puede cancelar. El aviso se guarda en la misma transacción."], [12, 13, "Sin reglas", "Una consulta y nada más."], [16, 20, "Aguanta repetidos y desorden", "Un aviso viejo o repetido no hace nada, porque la versión ya es igual o mayor."]] }),
  tip: { t: "Cosas que se confunden", html: tabla(["", "Qué separa", "¿Necesita al otro?"], [["CQRS", "El modelo de leer y el de escribir", "No"], ["Event sourcing", "Guarda los cambios en vez del estado final", "Casi siempre usa CQRS, porque leer cambios es incómodo"], ["Réplica de lectura", "Copia la misma forma a otro servidor", "No: es el mismo modelo"], ["Caché", "Guarda resultados por un rato", "No: caduca; una proyección se actualiza"]]) },
  err: [["Guardé un cambio y la pantalla muestra lo anterior", "La copia va unos milisegundos atrás.", "Muestra lo que la persona acaba de mandar, o lee del lado de escritura en ese momento."], ["La vista quedó distinta a la realidad", "Un aviso se perdió o llegó en otro orden.", "Numera los cambios y ten un botón para reconstruir la vista desde cero."], ["Lo aplicamos en todo el sistema", "Un catálogo de países no necesita dos modelos.", "Úsalo en la parte donde leer y escribir se estorban."]],
  si: ["Se lee cien veces más de lo que se escribe, y de formas muy distintas.", "Las reglas al escribir son complejas y las pantallas piden otra forma."], no: ["Las pantallas muestran casi lo mismo que las tablas.", "Nadie puede aceptar ver un dato atrasado un segundo."],
  rec: ["Un modelo para decidir y otro para mostrar.", "Empieza por separar el código, no las bases.", "Toda proyección se debe poder borrar y volver a hacer."], preg: ["¿Puedes usar CQRS con una sola base de datos?", "Sí, y suele ser lo mejor para empezar. Lo que se separa es el modelo. Dos bases son un paso más, con su propio costo."], rel: ["microservicios", "saga", "indices"],
  fo: { f: [
["Vivir con el retraso", `<p>La persona guarda y espera ver su cambio. Que otros lo vean medio segundo después no le importa a nadie; que ella no lo vea parece un error.</p>${tabla(["Forma", "Cómo funciona", "Costo"], [["Pintar lo que mandó", "La pantalla usa el dato que acaba de enviar", "Si falla, hay que deshacerlo"], ["Leer lo propio del lado de escritura", "Unos segundos después de escribir", "Algo de carga en esa base"], ["Esperar la versión", "El comando devuelve un número y la consulta espera a que la vista lo alcance", "Más lento, siempre correcto"], ["Decirlo", "«Estamos procesando tu pedido»", "Ninguno, y muchas veces basta"]])}`],
["Construir una vista desde cero", `<p>Vas a necesitar una vista nueva, o a corregir una que quedó mal. Se construye al lado, sin apagar la que está en uso.</p>${turnos(["Vista actual", "Vista nueva"], [[0, "sigue contestando", "Nadie nota nada"], [1, "copia lo histórico", "En lotes, anotando hasta qué cambio llegó"], [1, "aplica los avisos nuevos", "Hasta alcanzar a la primera"], [1, "empieza a contestar", "Se cambia un nombre"], [0, "se borra", "Un día después, por si acaso"]])}`],
["Una vista por pregunta", `<p>En el lado de lectura, repetir datos está bien. Cada vista contesta una pregunta y se puede tirar.</p>${code("f-cqrs1", `CREATE TABLE vista_pedidos (
  id        bigint PRIMARY KEY,
  cliente   bigint NOT NULL,
  estado    text   NOT NULL,
  resumen   jsonb  NOT NULL,
  version   bigint NOT NULL
);
CREATE INDEX ON vista_pedidos (cliente, id DESC);`, "vista.sql", { notas: [[5, 5, "Ya armado", "Nombre del cliente, total y fotos. Lo que la pantalla necesita."], [6, 6, "Por dónde va", "El número del último cambio que se aplicó."]] })}`],
["Cuando una vista materializada basta", `<p>PostgreSQL puede guardar el resultado de una consulta y refrescarlo cuando se lo pides. Si aceptas datos de hace unos minutos, te ahorras eventos y proyectores.</p>${code("f-cqrs2", `CREATE MATERIALIZED VIEW ventas_del_dia AS
  SELECT date(creado_en) AS dia, sum(total) AS total
  FROM pedidos GROUP BY 1;

CREATE UNIQUE INDEX ON ventas_del_dia (dia);
REFRESH MATERIALIZED VIEW CONCURRENTLY ventas_del_dia;`, "ventas.sql", { notas: [[1, 3, "Se guarda el resultado", "No la consulta."], [5, 6, "Sin bloquear lecturas", "CONCURRENTLY exige un índice único, y recalcula todo cada vez."]] })}`],
    ],
    p: [["Primer paso", "Separar el código, misma base", "Da la mayor parte del beneficio con casi nada de operación"], ["Retraso aceptable", "Menos de un segundo, y escrito en algún lado", "Sin un número, cada quien imagina otro"], ["Avisos", "Bandeja de salida y versión por registro", "Se van a repetir y van a llegar en desorden"]],
    m: [["Retraso de cada proyección", "Ahora menos la hora del último cambio aplicado. Alerta si pasa de tu límite."], ["Diferencias entre los dos lados", "Compara una muestra cada noche."], ["Tiempo para reconstruir una vista", "Si toma dos días, ya no es desechable."]],
    src: [["CQRS, Martin Fowler", "Con su advertencia: la mayoría no lo necesita", "https://martinfowler.com/bliki/CQRS.html"], ["CQRS Documents, Greg Young", "El texto original, 2010", "https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf"], ["Azure Architecture Center, CQRS pattern", "Una guía práctica", "https://learn.microsoft.com/azure/architecture/patterns/cqrs"], ["PostgreSQL, Materialized Views", "La opción sencilla", "https://www.postgresql.org/docs/current/rules-materializedviews.html"]] },
  camino: [
["Dos ventanillas", "mas ana comic sc t1 t2"],
["Un cambio viaja hasta la pantalla", "pasos dg t3 cod"],
["¿Cuánto quieres separar?", "ej P1 E3"],
["El dato que llega tarde", "t4 f1* E1 P2 M1"],
["Vistas que se pueden tirar", "f3* f2 E2 P3 M2 M3"],
["Antes de poner dos bases", "f4*", n("Prueba en este orden", `<p>Muchas veces la pantalla lenta tiene un arreglo más barato. Detente en el primero que alcance.</p>${tabla(["Intento", "Qué arregla", "Qué agrega"], [["Un índice", "Una consulta que lee de más", "Casi nada"], ["Una réplica de lectura", "Lecturas que compiten con las compras", "Un poco de retraso"], ["Una vista materializada", "Cálculos caros que se repiten", "Datos de hace unos minutos"], ["Una tabla de lectura", "Una pantalla que une muchas tablas", "Código que la mantiene"], ["Otra base con eventos", "Búsqueda o volumen que la primera no da", "Todo lo anterior y otra pieza que operar"]])}`)],
["Parecidos que no son", "tip si"]] },

{ id: "circuit-breaker", comic: C.comicFusible, cat: "distribuidos", tema: "Circuit breaker", niv: [["Dificultad", 2], ["Protección", 3], ["Costo de ponerlo", 1]],
  hero: ["fusible", [["Quien llama", "Pregunta siempre a través del interruptor."], ["Interruptor", "Cuenta los errores. Si son muchos, se abre."], ["El que falla", "Deja de recibir peticiones y puede levantarse."], ["Respaldo", "Lo que se contesta mientras tanto."]]],
  def: "Un <b>circuit breaker</b> vigila las llamadas a otro servicio y, cuando fallan demasiadas, deja de intentarlo por un rato y contesta de inmediato.",
  mas: "Sirve a los dos lados. Quien llama no se queda esperando, y quien está caído no recibe golpes mientras intenta levantarse.",
  ana: "El interruptor de tu casa. Se bota antes de que el cable se queme, y tú decides cuándo subirlo.",
  term: [["Cerrado", "Todo pasa. Es el estado normal, como la luz cuando hay corriente."], ["Abierto", "Nada pasa. Se contesta el error o el respaldo sin llamar."], ["Medio abierto", "Pasan unas cuantas de prueba para ver si ya sirve."], ["Umbral", "Cuántas fallas hacen que se abra."]],
  sin: "Pagos tarda 30 segundos en fallar. Cada compra ocupa un hilo ese tiempo, se acaban los hilos y se cae también el catálogo.", con: "A la quinta falla se deja de llamar. La tienda sigue viva y dice que el pago no está disponible.",
  como: { dg: dg("Tres estados", { c: ["state", "cerrado", 80, 60], a: ["state", "abierto", 340, 60], m: ["state", "medio abierto", 340, 200] }, [["transition", "c", "a", "muchas fallas"], ["transition", "a", "m", "pasó el tiempo"], ["transition", "m", "c", "la prueba salió bien"]], 440), pasos: [["Cuenta", "Cerrado: deja pasar y anota cuántas fallan."], ["Se abre", "Al pasar el umbral, corta de inmediato."], ["Espera", "Treinta segundos, por ejemplo, sin una sola llamada."], ["Prueba", "Medio abierto: deja pasar una o dos."], ["Decide", "Si salen bien, se cierra. Si no, se abre otra vez."]] },
  ej: { t: "Tira el servicio y mira qué pasa", html: `<div class="cbk"><div class="barra"><div class="llaves"><button type="button" role="switch" aria-checked="true" id="cb-sw"><i></i>Servicio de pagos</button></div><div class="bts"><button type="button" class="pri" id="cb-go">Mandar petición</button><button type="button" class="sec" id="cb-t">Pasan 30 segundos</button></div></div><ol class="cb-e" aria-hidden="true"><li data-e="c"><b>Cerrado</b><span>Todo pasa</span></li><li data-e="a"><b>Abierto</b><span>Nada pasa</span></li><li data-e="m"><b>Medio abierto</b><span>Pasa una de prueba</span></li></ol><p id="cb-tx" class="lectura" aria-live="polite"></p><ol id="cb-log" class="cb-l" aria-label="Últimas peticiones"></ol></div>` },
  cod: code("c-cb", `export function interruptor(llamar, { fallas = 5, espera = 30_000 } = {}) {
  let seguidas = 0, abiertoHasta = 0, probando = false;

  return async (...datos) => {
    if (Date.now() < abiertoHasta || probando) throw new Error("circuito abierto");
    probando = seguidas >= fallas;
    try {
      const r = await llamar(...datos);
      seguidas = 0;
      return r;
    } catch (error) {
      if (++seguidas >= fallas) abiertoHasta = Date.now() + espera;
      throw error;
    } finally { probando = false; }
  };
}

const cobrar = interruptor((pedido) => pagos.cobrar(pedido, { limite: 2000 }));`, "interruptor.js", { notas: [[5, 5, "Abierto", "Falla en microsegundos, sin tocar la red."], [6, 6, "Medio abierto", "Pasó la espera: esta petición es la prueba y las demás no entran."], [8, 14, "Cuenta", "Un éxito borra la cuenta. Una falla más reinicia la espera."], [18, 18, "Siempre con tiempo límite", "Sin él, la falla más dañina, que es la lenta, nunca se cuenta."]] }),
  tip: { t: "Cuatro protecciones que van juntas", html: tabla(["", "Qué hace", "Contra qué"], [["Tiempo límite", "Deja de esperar", "Respuestas que no llegan"], ["Reintento", "Prueba otra vez, con espera y azar", "Fallas de un instante"], ["Circuit breaker", "Deja de intentar", "Fallas que duran"], ["Mamparo", "Limita cuántas llamadas a la vez", "Que un servicio lento se coma todos los hilos"]]) + `<p class="nota">De afuera hacia adentro: reintento, interruptor, tiempo límite. Así cada intento cuenta por separado y, con el circuito abierto, se deja de reintentar.</p>` },
  err: [["Se abre por errores del cliente", "Contaste los 400 y 404 como fallas.", "Solo cuentan tiempo agotado, conexión rechazada y 5xx."], ["Un interruptor para todo el proveedor", "Falla un punto de su API y dejas de usar los que sí sirven.", "Uno por cada cosa que puede fallar por separado."], ["Se abre y nadie sabe qué contestar", "El código lanza el error y la pantalla queda en blanco.", "Decide el respaldo antes: el último dato, una lista fija o un mensaje claro."]],
  si: ["Llamas a algo por la red que puede ponerse lento.", "Hay algo razonable que contestar mientras tanto."], no: ["Es una función dentro del mismo programa.", "Son tareas de fondo que pueden esperar: una cola con reintentos es mejor."],
  rec: ["Fallar rápido es mejor que esperar lento.", "Sin tiempo límite no sirve.", "Abrirse es la mitad; la otra mitad es qué contestas."], preg: ["El servicio está bien, pero tu interruptor sigue abierto. ¿Qué lo cierra?", "El tiempo. Al terminar la espera deja pasar una petición de prueba y, si sale bien, se cierra. Nadie tiene que tocarlo."], rel: ["microservicios", "saga", "http"],
  fo: { f: [
["Cómo se cae todo por uno", `<p>Un servicio caído casi no hace daño, porque falla al instante. El peligroso es el lento. La cuenta es de Little: lo que hay adentro es lo que llega por lo que tarda.</p>${formula("en curso = llegadas × duración", [["Normal", "100 por segundo × 0.05 s = 5 a la vez"], ["Pagos lento", "100 por segundo × 30 s = 3,000 a la vez"], ["Tu límite", "200 conexiones: se llenan en 2 segundos"]])}<p>Con las conexiones llenas ya nada contesta, ni lo que no usa Pagos. Quien te llama a ti empieza a esperar, y la falla sube un piso.</p>`],
["Contar bien las fallas", `<p>Contar fallas seguidas es fácil, y engaña: con 40% de errores mezclados, rara vez hay cinco al hilo. Las librerías usan una ventana y un porcentaje, con un mínimo de llamadas.</p>${tabla(["Regla", "Con 2 llamadas y 1 falla", "Con 200 y 80 fallas"], [["5 seguidas", "Cerrado", "Quizá nunca se abre"], ["50% en la ventana", "Se abre, por una sola falla", "Cerrado: es 40%"], ["30% con un mínimo de 20", "Cerrado", "Se abre"]])}<p>También se cuentan las lentas. Si 80% tarda más de dos segundos, el servicio ya no sirve aunque conteste 200.</p>`],
["Reintentar puede empeorar todo", `<p>Tres capas que reintentan tres veces cada una convierten una petición en 27. Justo cuando el servicio está peor recibe más carga: es una <b>tormenta de reintentos</b>.</p>${tabla(["Capas que reintentan", "Intentos por petición"], [["1", "3"], ["2", "9"], ["3", "27"]])}<p>Reintenta en un solo lugar, con azar, y con un presupuesto: que los reintentos no pasen de 10% del tráfico normal.</p>`],
["Muchas copias, muchos interruptores", `<p>Con veinte instancias, cada una cuenta por su lado y descubre la falla por su cuenta. Suele estar bien: son veinte veces cinco fallas y no hay nada que coordinar. Compartir el estado agrega otra dependencia que también se puede caer.</p><p>Otra opción es sacarlo del código. Una malla como Istio o un proxy como Envoy lo hacen fuera del programa, igual para todos los lenguajes. El respaldo, en cambio, solo lo puede decidir tu aplicación.</p>${code("f-cb1", `trafficPolicy:
  outlierDetection:
    consecutive5xxErrors: 5
    interval: 10s
    baseEjectionTime: 30s
    maxEjectionPercent: 50`, "istio.yaml", { notas: [[3, 5, "Aparta la instancia enferma", "Cinco errores seguidos y sale treinta segundos."], [6, 6, "Nunca a todas", "Si todas fallan, algo más está pasando."]] })}`],
    ],
    p: [["Cuándo abrir", "50% de fallas, con un mínimo de 20 llamadas", "En una ventana de 10 a 60 segundos"], ["Cuánto esperar", "30 s", "Más corto no lo deja levantarse; más largo alarga la caída"], ["Tiempo límite", "Un poco arriba del p99 normal", "Si el p99 es 300 ms, 2 segundos es demasiado"], ["Pruebas al medio abrir", "De 1 a 5", "Si dejas pasar todo, lo tiras otra vez"]],
    m: [["Cambios de estado", "Cada apertura es un aviso, con el nombre del servicio."], ["Peticiones rechazadas sin llamar", "Es la gente que recibió el respaldo."], ["p99 de cada dependencia", "Sube antes de que empiecen los errores."]],
    src: [["Release It!, Michael Nygard", "Donde se hizo popular. 2.ª edición, 2018"], ["CircuitBreaker, Martin Fowler", "Explicación corta con código", "https://martinfowler.com/bliki/CircuitBreaker.html"], ["Resilience4j, CircuitBreaker", "Ventanas, umbrales y estados de una librería real", "https://resilience4j.readme.io/docs/circuitbreaker"], ["AWS Builders' Library: Timeouts, retries and backoff with jitter", "Por qué el azar importa", "https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/"], ["Google SRE Book, capítulo 22", "Fallas en cascada", "https://sre.google/sre-book/addressing-cascading-failures/"]] },
  camino: [
["Que se bote antes de quemarse", "mas ana comic sc"],
["Tres estados", "t1 t2 t3 dg pasos"],
["Pruébalo", "ej"],
["Cómo uno lento tira a todos", "f1* M3"],
["Cuándo abrirse", "t4 f2* P1 P2 P4 E1"],
["En código", "cod P3 E2"],
["Qué contestar mientras tanto", n("El respaldo, según lo que falló", tabla(["Falla", "Respaldo", "Lo que ve la persona"], [["Recomendaciones", "Los más vendidos", "Nada raro"], ["Precios", "El último guardado, con su hora", "«Precio de hace 5 minutos»"], ["Envíos", "Un hueco", "«Calculamos el envío después»"], ["Pagos", "No hay: detén la compra y guarda el carrito", "«No pudimos cobrar. Tu carrito está guardado»"]])), "E3 M2"],
["No va solo", "tip f3"],
["En muchos servidores", "f4* M1 si"]] },
]; };
