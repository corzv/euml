// A fondo: diseño de código, estructuras, algoritmos y arquitecturas. Cada ficha: f (subtemas), p (valores), m (qué medir), src (fuentes)
export default ({ code, dg, tabla, F: { bits, tira, turnos, formula, fr, curva, puntos, planoMartin, fino } }) => ({
acoplamiento: {
  f: [
["Medirlo: la inestabilidad", `<p>Robert C. Martin lo reduce a dos cuentas por módulo: cuántos dependen de él y de cuántos depende él. Con eso se sabe qué tan caro es moverlo.</p>${formula(`I = ${fr("Fan-out", "Fan-in + Fan-out")}`, [["Fan-in", "Clases de fuera que dependen de este módulo."], ["Fan-out", "Clases de este módulo que dependen de fuera."], ["I = 0", "Estable: muchos lo usan y él no usa a nadie. Cambiarlo cuesta."], ["I = 1", "Inestable: nadie lo usa. Se cambia sin permiso."]])}<p>La regla que sale de ahí es el <b>principio de dependencias estables</b>: cada flecha debe ir hacia un módulo con I menor que el tuyo. Si algo estable depende de algo que cambia cada semana, hereda sus cambios.</p>`],
["Estable no quiere decir congelado", `<p>Un módulo del que todos dependen tiene que poder crecer sin modificarse. Se logra si es abstracto: contratos en vez de clases concretas. La distancia D dice qué tan lejos está un módulo de ese equilibrio.</p>${formula("D = | A + I − 1 |", [["A", "Contratos y clases abstractas entre el total de clases del módulo."], ["D = 0", "Tan abstracto como lo exige su estabilidad."]])}${planoMartin()}`],
["Qué tipo de nudo es", `<p>No todos los hilos pesan igual. La <b>connascencia</b>, de Meilir Page-Jones, clasifica qué tienen que acordar dos partes para seguir funcionando. Los primeros cinco se ven leyendo el código; los demás, solo al ejecutarlo.</p>${tabla(["Deben coincidir en", "Ejemplo", "Cómo aflojarlo"], [["Nombre", "Llamas a <code>cobrar()</code>", "Es el mínimo posible"], ["Tipo", "Los dos esperan un decimal", "Tipos compartidos y revisados"], ["Significado", "<code>estado = 3</code> quiere decir pagado", "Un enumerado con nombre"], ["Posición", "<code>crear(a, b, true)</code>", "Un objeto con campos"], ["Algoritmo", "Los dos lados firman igual", "Una sola función en un solo lugar"], ["Orden de ejecución", "Primero <code>abrir()</code>, luego <code>leer()</code>", "Que abrir devuelva quien lee"], ["Momento", "Funciona si responde en 200 ms", "Una espera explícita"], ["Valor", "Dos saldos que deben sumar lo mismo", "Un solo dueño del dato"], ["Identidad", "Los dos usan el mismo objeto", "Pasarlo a la vista de todos"]])}<p>Tres criterios para priorizar: qué tan fuerte es el tipo, a qué distancia están las dos partes y cuántas participan. Un acuerdo de posición dentro de una función no importa; entre dos servicios, sí.</p>`],
["Cohesión entre paquetes", `<p>Para decidir qué clases van juntas hay tres principios que jalan en direcciones distintas. No se cumplen los tres a la vez: se elige según la etapa del proyecto.</p>${tabla(["Principio", "Dice", "Si lo ignoras"], [["REP, reutilización y entrega", "Lo que se reutiliza junto se publica junto, con versión", "Nadie sabe qué versión usar"], ["CCP, cierre común", "Lo que cambia por la misma razón va junto", "Un cambio publica cinco paquetes"], ["CRP, reutilización común", "No obligues a depender de lo que no se usa", "Te actualizas por cambios que no te tocan"]])}<p>Al empezar pesa CCP, porque importa cambiar rápido. Cuando otros equipos ya dependen de ti, pesan REP y CRP.</p>`],
["Que no regrese: ciclos prohibidos", `<p>Si A depende de B y B de A, en la práctica son un solo módulo: no se pueden probar, publicar ni entender por separado. Se rompe con un contrato en uno de los lados, y se vigila en cada entrega.</p>${code("f-aco", `module.exports = {
  forbidden: [
    {
      name: "sin-ciclos",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "cobro-no-entra-a-inventario",
      severity: "error",
      from: { path: "^src/cobro" },
      to: { path: "^src/inventario/interno" },
    },
  ],
};`, ".dependency-cruiser.js", { notas: [[3, 8, "Ningún ciclo", "Falla la entrega si dos módulos se importan en círculo."], [9, 14, "Puerta cerrada", "Cobro puede usar el contrato, no lo de adentro."]] })}`],
  ],
  p: [["Ciclos entre módulos", "0", "Un solo ciclo une a todos los que toca"], ["Dirección de dependencias", "Hacia menor I", "Lo que cambia mucho no debe arrastrar a lo que cambia poco"], ["D por módulo", "Revisar los que pasan de 0.7", "Es un umbral práctico: sirve para ordenar la lista, no para reprobar"], ["Dónde poner contratos", "Entre equipos y hacia lo externo", "Ahí un cambio cuesta coordinación, no solo código"]],
  m: [["Cambio conjunto", "Qué archivos aparecen en los mismos commits. Dos módulos que siempre cambian juntos están acoplados aunque no se importen."], ["Archivos por cambio", "La mediana de archivos que toca una tarea. Si sube, el diseño se está cerrando."], ["Publicaciones conjuntas", "Qué servicios salen siempre el mismo día."]],
  src: [["Arquitectura limpia, Robert C. Martin", "Capítulos 13 y 14: REP, CCP y CRP; ciclos; I, A y D"], ["Refactoring, Martin Fowler, 2.ª edición", "Capítulo 3: cambio divergente y cirugía de escopeta"], ["Code Complete, Steve McConnell, 2.ª edición", "Capítulo 5: tipos y criterios de acoplamiento"], ["Structured Design, Stevens, Myers y Constantine", "IBM Systems Journal, 1974. El origen de los dos términos"], ["What Every Programmer Should Know About Object-Oriented Design, Meilir Page-Jones", "1996. Connascencia"]],
},
observer: {
  f: [
["Empujar o jalar los datos", `<p>El libro original distingue dos modelos. En <b>push</b>, el aviso trae los datos. En <b>pull</b>, solo dice que algo cambió y cada quien pregunta lo que necesita.</p>${tabla(["", "Push", "Pull"], [["El aviso lleva", "Todo el dato", "Nada, o un identificador"], ["Acoplamiento", "El emisor supone qué necesitan", "El suscriptor conoce al emisor"], ["Costo", "Mensajes grandes", "Una lectura extra por suscriptor"], ["Riesgo", "Cambiar el formato rompe a todos", "Leer un estado más nuevo que el aviso"]])}<p>Un punto medio muy usado: mandar el identificador, la versión y los campos estables. Quien quiera más, lo pide.</p>`],
["El recorrido tiene trampas", `<p>Mientras el emisor recorre su lista, un suscriptor puede darse de baja o sumar a otro. En JavaScript, un <code>Set</code> visita también lo que se agrega durante el recorrido: si cada aviso suscribe algo nuevo, no termina nunca. La defensa es recorrer una copia.</p>${code("f-obs1", `publicar(evento) {
  for (const avisar of [...this.#lista]) {
    try {
      const r = avisar(evento);
      if (r instanceof Promise) r.catch(this.#alFallar);
    } catch (error) {
      this.#alFallar(error);
    }
  }
}`, "buzon.ts", { notas: [[2, 2, "Foto de la lista", "Altas y bajas valen a partir del siguiente aviso."], [4, 5, "Funciones async", "Su error no llega al <code>catch</code>: hay que tomarlo de la promesa."], [6, 8, "Aislar", "Uno que falla no deja sin aviso a los demás."]] })}`],
["Síncrono significa que esperas", `<p>En su forma clásica, publicar no regresa hasta que corre el último suscriptor. Si guardar un pedido tarda 5 ms y hay tres suscriptores de 40 ms, la petición tarda 125 ms y nadie entiende por qué.</p>${tabla(["Cuándo corre", "Garantía", "Úsalo para"], [["En la misma llamada", "Ya corrió al regresar", "Mantener consistente la memoria"], ["Microtarea o siguiente vuelta", "Corre pronto, si el proceso vive", "Pantallas y registros"], ["Cola persistente", "Corre aunque el proceso muera, quizá dos veces", "Correos, cobros, otros servicios"]])}<p>Y hay un cruce peligroso con las bases de datos: si avisas antes de confirmar la transacción, alguien puede reaccionar a algo que luego se deshizo. Avisa después del <code>COMMIT</code>, o usa una tabla de salida como en Saga.</p>`],
["Memoria: el suscriptor olvidado", `<p>La lista del emisor es una referencia fuerte. Mientras el emisor viva, el recolector no puede liberar al suscriptor ni nada de lo que su función capturó. Es la fuga más común en pantallas que se abren y se cierran.</p>${code("f-obs2", `const cierre = new AbortController();

ventana.addEventListener("resize", ajustar, { signal: cierre.signal });
socket.addEventListener("message", pintar, { signal: cierre.signal });

export const alCerrar = () => cierre.abort();`, "pantalla.js", { notas: [[1, 4, "Una sola señal", "Todas las suscripciones de la pantalla comparten la misma."], [6, 6, "Una sola baja", "Al abortar se quitan todas. No hay que recordar cada función."]] })}<p>Node avisa por consola cuando un <code>EventEmitter</code> pasa de 10 escuchas del mismo evento. No es un límite, es una pista de fuga: subir el número sin mirar solo esconde el problema.</p>`],
["El diamante y los valores a medias", `<p>Si <code>total</code> depende de <code>precio</code> y de <code>impuesto</code>, y <code>impuesto</code> también depende de <code>precio</code>, un aviso ingenuo calcula <code>total</code> dos veces, y la primera con un impuesto viejo. A ese valor imposible se le llama <i>glitch</i>.</p>${dg("Dependencia en diamante", { p: ["object", "precio", 60, 100], i: ["object", "impuesto", 260, 20], t: ["object", "total", 460, 100] }, [["data", "p", "i", "1"], ["data", "i", "t", "2"], ["data", "p", "t", "3"]], 520)}<p>Las librerías de señales lo evitan en dos pasos: primero marcan como sucio todo lo que depende del cambio y después recalculan en orden, cada cosa una sola vez.</p>`],
  ],
  p: [["Recorrido", "Sobre una copia", "Las altas y bajas a mitad del aviso dejan de importar"], ["Errores", "Atrapados por suscriptor", "Uno solo no debe callar al resto"], ["Contenido del evento", "id, versión, fecha y tipo", "Permite descartar repetidos y viejos"], ["Trabajo de más de unos milisegundos", "A una cola", "El emisor no debe esperar a nadie"], ["Límite de escuchas en Node", "Dejar el aviso en 10", "Es una alarma gratis contra fugas"]],
  m: [["Suscriptores vivos", "Si solo sube, hay fuga."], ["Duración por suscriptor", "Encuentra a quien frena a quien publica."], ["Avisos con error", "Contados aparte: el emisor dirá que todo salió bien."]],
  src: [["Design Patterns, Gamma, Helm, Johnson y Vlissides", "Observer, páginas 293 a 303: push y pull, referencias colgantes, ChangeManager"], ["Node.js, documentación de Events", "Orden síncrono, evento error y aviso de 10 escuchas", "https://nodejs.org/api/events.html"], ["DOM Standard", "addEventListener y la opción signal", "https://dom.spec.whatwg.org/"]],
},
"tabla-hash": {
  f: [
["Cuánto cuesta un choque", `<p>Todo depende del factor de carga α: datos entre casillas. Con listas, una búsqueda sin éxito cuesta 1 + α en promedio. Con direccionamiento abierto el costo se dispara al acercarse a 1, porque hay que saltar casillas ocupadas.</p>${formula(`Sin éxito ≤ ${fr("1", "1 − α")} &nbsp; Con éxito ≤ ${fr("1", "α")} ln ${fr("1", "1 − α")}`, [["α = n / m", "Datos guardados entre número de casillas."], ["Supuesto", "Las claves se reparten al azar y no hay borrados."]])}${curva("Casillas que se revisan en una búsqueda sin éxito", { x: [0, 0.9, [[0, "0"], [0.25, "25%"], [0.5, "50%"], [0.75, "75%"], [0.9, "90%"]]], y: [0, 25, [0, 5, 10, 15, 20, 25]], ejex: "Tabla ocupada", ejey: "Casillas", series: [["Encadenar", puntos((a) => 1 + a, 0, 0.9), "c", 4], ["Abierto ideal", puntos((a) => 1 / (1 - a), 0, 0.9), "b"], ["Lineal", puntos((a) => (1 + 1 / (1 - a) ** 2) / 2, 0, 0.855), ""]], pie: "La línea de prueba lineal es la aproximación de Knuth: al 75% son 8.5 casillas y al 90% ya son 50." })}`],
["Por qué crecer sale barato", `<p>Duplicar una tabla de un millón copia un millón de claves. Suena caro, pero pasa cada vez menos. Si sumas todas las mudanzas desde el principio, 1 + 2 + 4 + … + n, da menos de 2n. Repartido entre las n inserciones, cada una paga un costo constante: eso es <b>costo amortizado</b>.</p><p>Amortizado no es lo mismo que parejo. La inserción que toca crecer sí tarda, y se nota en los percentiles altos. Redis lo evita con dos tablas a la vez: muda unas cuantas casillas en cada operación.</p>${fino("Por qué el tamaño suele ser potencia de dos", `<p>Con m = 2<sup>k</sup>, el residuo se calcula con una máscara, <code>h &amp; (m − 1)</code>, mucho más barata que dividir. El precio: solo cuentan los bits bajos del hash. Por eso Java los mezcla antes con los altos, <code>h ^ (h &gt;&gt;&gt; 16)</code>. Con m primo no hace falta mezclar tanto, a cambio de una división.</p>`)}`],
["Elegir la función sin confiarse", `<p>Para cualquier función fija existe un grupo de claves que caen todas juntas. Quien las conozca puede volver lineal tu tabla: n inserciones cuestan n². La salida es elegir la función al azar en cada arranque, de una familia <b>universal</b>.</p>${formula("h(k) = ((a k + b) mod p) mod m", [["p", "Un primo mayor que cualquier clave."], ["a, b", "Al azar en cada arranque, con a distinta de 0."], ["Garantía", "Dos claves distintas chocan con probabilidad de 1/m como mucho."]])}<p>En la práctica se usa SipHash, una función con llave secreta. Python la adoptó en 3.4 y es la que trae Rust. No sirve para guardar contraseñas: ahí se quiere lentitud, y aquí velocidad.</p>`],
["Borrar deja una marca", `<p>Con direccionamiento abierto no puedes vaciar una casilla sin más: cortarías el camino hacia las claves que saltaron sobre ella. Se deja una <b>lápida</b> que dice «aquí hubo algo, sigue buscando».</p>${tira("Buscar hugo después de borrar iker", [["3", "ana", 1], ["4", "lápida", 1, "k"], ["5", "hugo", 1], ["6", "vacía", 1]], "hugo choca en 4 y vive en 5. Sin la lápida, la búsqueda se detendría en 4 y diría que no existe.")}<p>Las lápidas ocupan lugar para buscar, aunque no para guardar. Una tabla con muchas altas y bajas se vuelve lenta estando casi vacía, y hay que rehacerla. La prueba lineal tiene otra salida: recorrer hacia atrás las siguientes para tapar el hueco.</p>`],
["El hardware también opina", `<p>La memoria se trae en líneas de 64 bytes. Avanzar a la casilla vecina suele ser gratis; seguir un puntero a otra parte de la memoria cuesta decenas de nanosegundos. Por eso la prueba lineal, peor en teoría, gana muchas veces en la práctica.</p>${tabla(["Implementación", "Choques", "Crece al", "Detalle"], [["Java HashMap", "Listas", "75%", "Empieza en 16. Con 8 en una casilla y 64 casillas o más, la lista se vuelve árbol"], ["Python dict", "Abierto", "Dos tercios", "Guarda el orden de inserción aparte"], ["Rust HashMap", "Abierto, tipo Swiss Table", "87.5%", "Compara 16 huellas de un byte a la vez"], ["Go map, desde 1.24", "Abierto, tipo Swiss Table", "87.5%", "Grupos de 8 y crecimiento por partes"]])}`],
  ],
  p: [["Tamaño inicial", "Datos esperados entre 0.75", "Evita todas las mudanzas si ya sabes cuántos son"], ["Función", "La del lenguaje, con semilla", "Resiste claves elegidas a propósito"], ["Claves", "Inmutables", "Si cambia el hash, la entrada queda perdida"], ["Igualdad y hash", "Se definen juntos", "Dos claves iguales deben dar el mismo hash; al revés no hace falta"], ["Varios hilos", "Una versión concurrente", "Crecer a la vez que otro lee corrompe la tabla"]],
  m: [["Factor de carga", "Datos entre casillas, contando lápidas."], ["Cadena o salto más largo", "Si crece y α no, la función reparte mal."], ["p99 al insertar", "Ahí aparecen las mudanzas que el promedio esconde."]],
  src: [["Introduction to Algorithms, Cormen, Leiserson, Rivest y Stein, 4.ª edición", "Capítulo 11: teoremas 11.6 y 11.8, hashing universal y consideraciones prácticas"], ["The Art of Computer Programming, Donald Knuth, volumen 3", "Sección 6.4: análisis de la prueba lineal"], ["PEP 456", "Por qué Python cambió a SipHash", "https://peps.python.org/pep-0456/"], ["Swiss Tables, Abseil", "Diseño por grupos y huellas de un byte", "https://abseil.io/about/design/swisstables"]],
},
"busqueda-binaria": {
  f: [
["El invariante que la hace correcta", `<p>La forma segura de escribirla es decidir qué promete el rango y no romperlo nunca. Aquí, <code>a</code> y <code>b</code> delimitan lo que falta revisar, sin incluir a <code>b</code>.</p>${tabla(["Momento", "Qué se cumple"], [["Siempre", "Todo lo que está antes de <code>a</code> es menor que la meta"], ["Siempre", "Todo lo que está de <code>b</code> en adelante es mayor o igual"], ["En cada vuelta", "<code>b − a</code> baja al menos 1, porque <code>a ≤ medio &lt; b</code>"], ["Al salir", "<code>a = b</code>: justo la frontera entre los dos grupos"]])}<p>Con eso quedan demostradas dos cosas: que termina y que la respuesta es el primer lugar donde cabe la meta. No hace falta un caso especial para «no está» ni para la lista vacía.</p>`],
["Por qué no se puede hacer mejor", `<p>Una lista de n datos tiene n + 1 respuestas posibles: cada hueco donde puede caer la meta. Una comparación solo distingue entre dos caminos, así que con k comparaciones se separan 2<sup>k</sup> casos. De ahí sale el mínimo.</p>${formula("k ≥ log₂(n + 1)", [["n = 1,000", "10 comparaciones"], ["n = 1,000,000", "20"], ["n = 4,000,000,000", "32"]])}<p>Para bajar de ahí hay que usar algo más que comparar. La <b>interpolación</b> adivina la posición por el valor, como cuando buscas la Z al final del diccionario: con datos parejos cuesta log log n, y con datos disparejos puede recorrerlos todos.</p>`],
["El error que duró décadas", `<p><code>(a + b) / 2</code> parece inofensivo. Con enteros de 32 bits, si a + b pasa de 2,147,483,647, el resultado se vuelve negativo y el programa lee fuera de la lista. La biblioteca de Java cargó con ese error unos nueve años.</p>${tabla(["Lenguaje", "Cómo calcular la mitad"], [["Java", "<code>(a + b) &gt;&gt;&gt; 1</code>, sin signo"], ["C, C++", "<code>a + (b - a) / 2</code>, o <code>std::midpoint</code>"], ["JavaScript", "<code>a + ((b - a) &gt;&gt; 1)</code>: los operadores de bits trabajan a 32"], ["Python", "<code>(a + b) // 2</code>: sus enteros no se desbordan"]])}`],
["Buscar en las respuestas, no en una lista", `<p>No hace falta una lista. Basta una pregunta que, a partir de cierto valor, siempre diga que sí. Por ejemplo: ¿con esta capacidad se procesan todos los lotes a tiempo?</p>${code("f-bin", `function minimo(desde, hasta, alcanza) {
  while (desde < hasta) {
    const medio = desde + Math.floor((hasta - desde) / 2);
    if (alcanza(medio)) hasta = medio;
    else desde = medio + 1;
  }
  return desde;
}

const servidores = minimo(1, 500, (n) => simular(n).p99 < 200);`, "capacidad.js", { notas: [[1, 8, "La misma búsqueda", "El invariante no cambia: antes de <code>desde</code> nada alcanza; en <code>hasta</code>, sí."], [10, 10, "La pregunta", "Nueve simulaciones en vez de quinientas. Solo vale si agregar servidores nunca empeora el resultado."]] })}<p><code>git bisect</code> es esto mismo: entre 1,000 commits encuentra el que rompió algo en unas 10 pruebas.</p>`],
["Por qué las bases de datos no la usan tal cual", `<p>En memoria, cada salto cae lejos del anterior y el procesador espera el dato. En disco es peor: 20 saltos serían 20 lecturas. Un <b>árbol B</b> conserva la idea, pero cada nodo es una página con cientos de claves.</p>${tabla(["", "Búsqueda binaria", "Árbol B"], [["Descarta en cada paso", "La mitad", "Casi todo: queda 1 de 500"], ["Lecturas para mil millones", "Unas 30", "4"], ["Insertar", "Recorrer la lista", "Partir una página"]])}<p>Kleppmann da la medida: un árbol de cuatro niveles con páginas de 4 KB y 500 ramas alcanza hasta 256 TB. Dentro de cada página, eso sí, se busca con búsqueda binaria.</p>`],
  ],
  p: [["Rango", "Semiabierto: incluye a, excluye b", "Los tamaños se restan sin sumar ni quitar 1"], ["Biblioteca", "La del lenguaje", "<code>bisect</code> en Python, <code>lower_bound</code> en C++, <code>sort.Search</code> en Go"], ["Si no está, en Java", "<code>−(lugar) − 1</code>", "Un número negativo que también dice dónde insertarlo"], ["Menos de unas 64 claves", "Recorrido simple", "Cabe en la caché y no hay saltos que predecir. Mídelo en tu caso"], ["Muchas inserciones", "Árbol o lista por saltos", "Mantener ordenado un arreglo mueve la mitad de los datos"]],
  m: [["Pruebas mínimas", "Cero, uno y dos datos; meta menor que todos, mayor que todos y repetida."], ["Prueba al azar", "Compara miles de listas aleatorias contra el recorrido simple."], ["Orden de entrada", "Revisa en desarrollo que la lista venga ordenada con el mismo criterio."]],
  src: [["Introduction to Algorithms, Cormen y otros, 4.ª edición", "Ejercicio 2.3-6 y sección 8.1 para el árbol de decisión"], ["Designing Data-Intensive Applications, Martin Kleppmann", "Capítulo 3, B-Trees, páginas 79 a 83"], ["Nearly All Binary Searches and Mergesorts are Broken, Joshua Bloch", "Google Research, 2006. El desbordamiento en Java", "https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/"], ["Python, módulo bisect", "Las dos fronteras: bisect_left y bisect_right", "https://docs.python.org/3/library/bisect.html"]],
},
capas: {
  f: [
["Qué cruza cada frontera", `<p>Separar carpetas no basta: lo que importa es qué tipo de dato pasa entre ellas. Si la fila de la base llega hasta la pantalla, un cambio de columna atraviesa las cuatro capas aunque estén en carpetas distintas.</p>${tabla(["Frontera", "Entra", "Sale"], [["Presentación a aplicación", "Una orden ya leída: <code>CrearPedido</code>", "Un resultado sin HTTP"], ["Aplicación a dominio", "Valores del negocio: <code>Dinero</code>, <code>Cantidad</code>", "Entidades y errores del negocio"], ["Aplicación a datos", "Entidades", "Entidades, nunca filas"]])}<p>El costo son conversiones. En un catálogo que solo se lee no valen la pena; en pedidos, pagos o permisos evitan que un campo interno termine publicado en la API.</p>`],
["Quién abre la transacción", `<p>La capa de aplicación, porque es la única que sabe dónde empieza y termina el caso de uso. Si cada repositorio abre la suya, el pedido puede guardarse y el inventario no.</p>${code("f-cap", `export async function crearPedido(orden, { bd, cobros }) {
  const pedido = await bd.transaccion(async (tx) => {
    const p = Pedido.nuevo(orden);
    await tx.pedidos.guardar(p);
    await tx.inventario.apartar(p.piezas);
    await tx.salida.agregar({ tipo: "pedido.creado", id: p.id });
    return p;
  });

  return { id: pedido.id, estado: "pendiente" };
}`, "aplicacion/crear-pedido.ts", { notas: [[2, 8, "Todo o nada", "Pedido, inventario y aviso se confirman juntos. El cobro no se llama aquí: queda anotado y otro proceso lo hace."], [10, 10, "Sale un resultado", "No la entidad. Presentación decide cómo mostrarlo."]] })}`],
["Un error cambia de idioma en cada capa", `<p>Cada capa atrapa lo que entiende y lo traduce. Si la base truena por una clave repetida, al cliente le debe llegar un 409 con sentido, no el texto del motor.</p>${tabla(["Dónde nace", "En su capa", "Lo que ve el cliente"], [["Cuerpo mal escrito", "Presentación lo rechaza", "400 con el campo"], ["Regla rota", "<code>PedidoVacio</code>", "422 con la razón"], ["Clave repetida", "Datos lanza <code>YaExiste</code>", "409"], ["Dos personas a la vez", "Datos lanza <code>VersionVieja</code>", "409 o 412"], ["La base no responde", "Sube sin traducir, con su registro", "503 y un número de rastreo"]])}`],
["La capa que no hace nada", `<p>Mark Richards lo llama <b>sumidero</b>: peticiones que cruzan todas las capas sin que ninguna decida algo. Una señal práctica es la proporción. Si dos de cada diez casos son así, es normal. Si son ocho, la estructura sobra y conviene abrir capas para las lecturas.</p>${dg("Escribir por el camino largo, leer por el corto", { p: ["client:web", "presentación", 60, 100], a: ["component", "aplicación", 250, 30], d: ["component", "dominio", 420, 30], b: ["datastore", "datos", 590, 100] }, [["sync", "p", "a", "escribir"], ["sync", "a", "d"], ["sync", "d", "b"], ["sync", "p", "b", "leer"]], 640)}<p>Separar así escrituras y lecturas es el primer paso de CQRS, sin dos bases ni eventos.</p>`],
["Carpetas por tema, capas por dentro", `<p>Con carpetas por capa, <code>controladores/</code> y <code>servicios/</code>, todo tiene que ser público para que se encuentre. Con carpetas por tema, el lenguaje te ayuda: lo interno queda oculto.</p>${code("f-cap2", `src/
  pedidos/
    index.ts
    presentacion/rutas.ts
    aplicacion/crear-pedido.ts
    dominio/pedido.ts
    datos/pedidos-sql.ts
  inventario/
    index.ts
    ...`, "estructura", { notas: [[3, 3, "La única puerta", "Exporta lo que otros temas pueden usar. Lo demás es interno."], [4, 7, "Capas adentro", "Cambiar un campo toca una carpeta y no cuatro."]] })}<p>Martin dedica un capítulo a esto: sin barreras que el compilador revise, las capas duran lo que dure la disciplina del equipo.</p>`],
  ],
  p: [["Número de capas", "3 o 4", "Cada una debe tener una razón propia para cambiar"], ["Lecturas simples", "Capa abierta", "Se evitan archivos que solo pasan la llamada"], ["Transacción", "En aplicación, corta y sin red", "Las filas bloqueadas esperan lo que tarde"], ["Validar", "Forma en presentación, reglas en dominio", "Una importación o una cola también deben cumplir las reglas"], ["Vigilancia", "Una regla de importaciones en cada entrega", "La dirección se rompe por accidente, no a propósito"]],
  m: [["Archivos por cambio", "Un campo nuevo no debería tocar las cuatro capas."], ["Casos sin decisión", "Qué parte de las peticiones cruza sin que nadie decida."], ["Pruebas del dominio", "Cuántas corren sin base ni red, y en cuánto tiempo."]],
  src: [["Patterns of Enterprise Application Architecture, Martin Fowler", "2002. Capítulo 1, capas; Unit of Work y Data Transfer Object"], ["Pattern-Oriented Software Architecture, Buschmann y otros, volumen 1", "1996. El patrón Layers"], ["Software Architecture Patterns, Mark Richards", "Capas abiertas y cerradas, y el antipatrón del sumidero"], ["Arquitectura limpia, Robert C. Martin", "Capítulos 17 a 19 sobre límites, y 34, El capítulo perdido"]],
},
hexagonal: {
  f: [
["Dos lados que no son simétricos", `<p>En los dos hay puertos, pero cambia quién llama a quién y quién implementa el contrato. Confundirlos es la causa de casi todos los hexágonos mal hechos.</p>${tabla(["", "De entrada", "De salida"], [["Quién inicia", "El mundo llama al dominio", "El dominio llama al mundo"], ["Quién escribe el contrato", "El dominio", "El dominio"], ["Quién lo implementa", "El dominio", "El adaptador"], ["Ejemplo", "<code>CrearPedido</code>", "<code>Pedidos</code>, <code>Cobros</code>, <code>Reloj</code>"], ["En una prueba", "La prueba es el adaptador", "Un doble en memoria"]])}<p>El reloj y los números al azar también son puertos de salida. Un dominio que llama a <code>Date.now()</code> no se puede probar a las 23:59 del 31 de diciembre.</p>`],
["El truco es la inversión de dependencias", `<p>En ejecución, el dominio llama a Postgres. En el código, la flecha va al revés: el archivo de Postgres importa el contrato del dominio. Esa inversión es toda la arquitectura; las carpetas son decoración.</p>${dg("La llamada y la dependencia van en sentido contrario", { d: ["component", "dominio", 60, 90], p: ["interface", "Pedidos", 270, 90], a: ["component", "postgres.ts", 490, 90] }, [["dependency", "d", "p", "usa"], ["dependency", "a", "p", "implementa"]], 540)}<p>La prueba más simple: borra la carpeta de adaptadores. Si el dominio todavía compila, la dirección es correcta.</p>`],
["El único lugar que conoce a todos", `<p>Alguien tiene que juntar las piezas. Se llama <b>raíz de composición</b>, corre una vez al arrancar y es el único archivo que importa las dos partes.</p>${code("f-hex1", `const pool = new Pool({ connectionString: env.DATABASE_URL });

const app = crearAplicacion({
  pedidos: new PedidosPostgres(pool),
  cobros: new CobrosStripe(env.STRIPE_KEY),
  reloj: { ahora: () => new Date() },
});

crearServidorWeb(app).listen(env.PORT);
crearConsumidor(app, env.COLA_URL).iniciar();`, "arranque.ts", { notas: [[3, 7, "Se elige", "Qué tecnología cumple cada puerto. Cambiarla es tocar un renglón."], [9, 10, "Dos entradas", "La web y la cola usan el mismo caso de uso."]] })}<p>No necesitas un contenedor de inyección. Sirve cuando hay cientos de piezas; con veinte, esto se lee mejor.</p>`],
["El doble en memoria también se equivoca", `<p>Si las pruebas usan memoria y producción usa Postgres, ¿quién garantiza que se portan igual? Una <b>prueba de contrato</b>: los mismos casos corridos contra cada adaptador.</p>${code("f-hex2", `export function contratoDePedidos(crear) {
  test("lo que guardas es lo que lees", async () => {
    const pedidos = await crear();
    await pedidos.guardar(ejemplo);
    expect(await pedidos.buscar(ejemplo.id)).toEqual(ejemplo);
  });

  test("buscar algo que no existe da null", async () => {
    const pedidos = await crear();
    expect(await pedidos.buscar("nada")).toBeNull();
  });
}

contratoDePedidos(() => new PedidosMemoria());
contratoDePedidos(() => baseLimpia().then((b) => new PedidosPostgres(b)));`, "pedidos.contrato.test.ts", { notas: [[1, 12, "Un solo juego de casos", "Describe lo que promete el puerto, no cómo lo cumple nadie."], [14, 15, "Dos corridas", "La de memoria tarda milisegundos. La de Postgres corre en cada entrega."]] })}`],
["Lo que se filtra aunque pongas un contrato", `<p>Un puerto esconde la tecnología, no sus límites. Tres cosas se cuelan y conviene decidirlas a la vista:</p>${tabla(["Se filtra", "Cómo se ve", "Qué hacer"], [["Transacciones", "Dos puertos que deben confirmar juntos", "Un puerto <code>UnidadDeTrabajo</code> que entrega los demás"], ["Rendimiento", "Un <code>buscar</code> dentro de un ciclo", "Un método por lote con nombre del negocio"], ["Consultas de pantalla", "Filtros y orden infinitos en el repositorio", "Un puerto de lectura aparte, directo a SQL"], ["Fallas", "La red falla y la memoria no", "Que el contrato declare «no disponible»"]])}`],
  ],
  p: [["Primeros puertos", "Base de datos, servicios ajenos y reloj", "Son lo que estorba en las pruebas"], ["Nombre del puerto", "En palabras del negocio", "<code>Cobros</code>, no <code>StripeClient</code>"], ["Tamaño", "De 2 a 5 métodos", "Si crece, son dos puertos"], ["Tipos en la frontera", "Del dominio", "Un tipo de la librería en el contrato la vuelve obligatoria"], ["Vigilancia", "El dominio no importa nada de afuera", "Una regla automática lo revisa en cada entrega"]],
  m: [["Pruebas del dominio", "Deben correr sin red ni base, en segundos."], ["Importaciones prohibidas", "Cuántas veces el dominio nombra una librería. La meta es cero."], ["Costo de cambiar un adaptador", "Si toca algo fuera de su carpeta y del arranque, el puerto tiene una fuga."]],
  src: [["Hexagonal Architecture, Alistair Cockburn", "2005. El texto original de puertos y adaptadores", "https://alistair.cockburn.us/hexagonal-architecture"], ["Arquitectura limpia, Robert C. Martin", "Capítulo 11, inversión de dependencias; 22, la regla de dependencia; 26, el componente principal"], ["Patterns of Enterprise Application Architecture, Martin Fowler", "Repository, Unit of Work y Gateway"], ["Growing Object-Oriented Software, Guided by Tests, Freeman y Pryce", "2009. Pruebas desde los puertos"]],
},
saga: {
  f: [
["Tres clases de paso", `<p>No todos los pasos se compensan. Ordenarlos bien es casi todo el diseño: primero lo que tiene regreso, luego un punto sin retorno y al final lo que se repite hasta que salga.</p>${tabla(["Clase", "Qué promete", "En la compra"], [["Compensable", "Se puede contrarrestar", "Apartar piezas, autorizar el cobro"], ["Pivote", "Si pasa, la saga ya no regresa", "Capturar el cobro"], ["Repetible", "Tarde o temprano sale bien", "Agendar envío, mandar correo"]])}<p>Autorizar y capturar por separado es un buen ejemplo: la autorización se cancela sin dejar un cargo, mientras que una devolución cuesta comisión y tarda días. Reservar primero y confirmar después casi siempre es mejor que hacer y deshacer.</p>`],
["Guardar y avisar sin perder ninguno", `<p>Cada paso cambia su base y manda un mensaje. Son dos sistemas: si el proceso muere en medio, queda uno sin el otro. La <b>tabla de salida</b> lo arregla escribiendo ambos en la misma transacción.</p>${code("f-saga1", `begin;

insert into pedidos (id, estado) values ('812', 'pendiente');

insert into salida (id, tipo, datos)
values (gen_random_uuid(), 'pedido.creado', '{"id":"812"}');

commit;

select id, tipo, datos from salida
where enviado_en is null
order by creado_en
limit 100
for update skip locked;`, "salida.sql", { notas: [[1, 8, "Una sola transacción", "O quedan el pedido y su aviso, o no queda nada."], [10, 14, "El cartero", "Otro proceso lee lo pendiente, lo publica y lo marca. <code>skip locked</code> permite varios a la vez."]] })}<p>El cartero puede morir después de publicar y antes de marcar. Entonces repite: la entrega es <b>al menos una vez</b>, y quien recibe tiene que ignorar lo repetido.</p>`],
["Recibir dos veces sin hacerlo dos veces", `${code("f-saga2", `begin;

insert into recibidos (mensaje_id) values ($1)
on conflict do nothing;

update inventario set apartado = apartado + $3
where producto = $2 and existencia - apartado >= $3;

commit;`, "apartar.sql", { notas: [[3, 4, "La huella", "Si no insertó nada, ya se procesó: confirma y no sigas."], [6, 7, "El efecto", "En la misma transacción que la huella. Si tocó cero filas, no hay piezas."]] })}<p>Cuando el efecto vive fuera, como un cobro, la huella no alcanza: manda una clave de idempotencia al proveedor. Que sea fija por saga y paso, <code>812:cobrar</code>, y no un número nuevo en cada intento.</p>`],
["Convivir sin aislamiento", `<p>Una saga da atomicidad y durabilidad, pero no la I de ACID. Otras personas ven los estados intermedios. Hay contramedidas conocidas:</p>${tabla(["Contramedida", "Qué hace", "Ejemplo"], [["Bloqueo semántico", "Una marca avisa que está en proceso", "Estado <code>pendiente</code>"], ["Cambios conmutativos", "El orden deja de importar", "Sumar y restar, no asignar"], ["Orden pesimista", "Lo riesgoso va al final", "Liberar crédito después de cancelar"], ["Releer", "Se comprueba la versión antes de escribir", "<code>where version = 7</code>"], ["Por valor", "Lo caro usa otro mecanismo", "Más de 100 mil: revisión humana"]])}`],
["El resultado que nadie sabe", `<p>Si el cobro responde error, compensas. Si responde bien, sigues. ¿Y si se acaba el tiempo de espera? Pudo cobrar o no. Ese tercer caso necesita su propio estado.</p>${dg("Estados de un paso", { i: ["initial", "inicio", 30, 110], e: ["state", "enviado", 170, 110], h: ["state", "hecho", 380, 20], d: ["state", "desconocido", 380, 110], f: ["state", "fallido", 380, 200], c: ["state", "compensado", 580, 200] }, [["transition", "i", "e"], ["transition", "e", "h", "sí"], ["transition", "e", "d", "sin respuesta"], ["transition", "e", "f", "no"], ["transition", "f", "c"]], 640)}<p>Desde «desconocido» se pregunta con la misma clave, o se repite la petición con ella. Nunca se compensa a ciegas. Todo esto se guarda en una tabla, porque el director también se reinicia.</p>${fino("¿Y por qué no confirmar en dos fases?", `<p>El protocolo 2PC sí da atomicidad entre bases: un coordinador pregunta si todos pueden y luego ordena confirmar. El problema es que, tras decir que sí, cada participante conserva sus bloqueos hasta oír la orden. Si el coordinador cae, se quedan esperando. Además exige que todos lo hablen, y una API de pagos no lo hace. Conviene dentro de una misma base distribuida, no entre empresas.</p>`)}`],
  ],
  p: [["Orden", "Compensables, pivote, repetibles", "Reduce los casos en los que hay que regresar"], ["Reintentos", "Espera exponencial con azar, y un tope", "Todos a la vez vuelven a tirar al servicio caído"], ["Clave de idempotencia", "saga + paso", "La misma en cada intento"], ["Tiempo máximo de la saga", "Definido por el negocio", "Una saga sin fin es dinero detenido"], ["De 4 pasos en adelante", "Orquestada", "Sin director, el flujo no se lee en ningún lado"], ["Motor", "Temporal, Step Functions o uno propio con tabla", "Guardar avance y reintentar es lo difícil"]],
  m: [["Sagas abiertas por edad", "La más vieja importa más que el promedio."], ["Tasa de compensación", "Si sube, algo falla antes: existencias, validación o precio."], ["Pendientes en la tabla de salida", "Si crecen, el cartero está caído y nadie lo ha notado."]],
  src: [["Sagas, Hector Garcia-Molina y Kenneth Salem", "ACM SIGMOD, 1987. El artículo original"], ["Designing Data-Intensive Applications, Martin Kleppmann", "Capítulo 9: confirmación en dos fases y sus fallas; capítulo 11: eventos y cambios de estado"], ["Microservices Patterns, Chris Richardson", "Capítulo 4: clases de paso y contramedidas; capítulo 3: tabla de salida", "https://microservices.io/patterns/data/saga.html"], ["PostgreSQL, SELECT", "FOR UPDATE SKIP LOCKED", "https://www.postgresql.org/docs/current/sql-select.html"]],
},
});
