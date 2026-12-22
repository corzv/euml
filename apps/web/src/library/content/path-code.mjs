// El hilo de cada ficha: capítulos con título propio y las piezas en el orden en que hacen falta.
// Piezas: mas ana sc comic pasos dg extra ej cod tip si, t1..n (palabras), f1..5 (mecanismo; con * no repite su título),
// P (decisión), E (error común), M (qué medir). n("título", html) es contenido propio del recorrido.
// El build exige que cada pieza aparezca una sola vez.
export default ({ code, dg, tabla, n, F: { turnos, formula, tira, fino } }) => ({
acoplamiento: [
["Un cambio que arrastra a otros", "mas ana comic sc t1 t2 t3"],
["Encuentra el nudo", "pasos dg ej"],
["Ponle número", "f1 f2 P2 P3", n("Pregúntale al historial", `<p>El código dice quién importa a quién. El historial dice algo más útil: qué archivos cambian juntos aunque nadie los haya conectado. Dos archivos que coinciden en 8 de cada 10 cambios son un solo módulo partido en dos.</p>${code("n-aco", `// git log --since="6 months ago" --name-only --pretty=format:"#" > cambios.txt
const cambios = texto.split("#").map((c) => c.trim().split("\\n").filter(Boolean));
const pares = new Map();
for (const archivos of cambios) {
  if (archivos.length > 30) continue;
  for (const a of archivos) for (const b of archivos)
    if (a < b) pares.set(a + " " + b, (pares.get(a + " " + b) ?? 0) + 1);
}
const peores = [...pares].sort((x, y) => y[1] - x[1]).slice(0, 20);`, "cambian-juntos.js", { notas: [[2, 4, "Un grupo por cambio", "Cada confirmación trae la lista de archivos que tocó."], [5, 5, "Sin mudanzas", "Un cambio de formato toca cientos de archivos y ensucia la cuenta."], [6, 9, "La lista de pendientes", "Los primeros veinte pares son por donde conviene empezar."]] })}`), "M1 M2"],
["Qué los amarra", "tip f3"],
["Aflójalo", "cod P4 E3 E2"],
["Decide qué va junto", "f4*", n("Y dentro de una clase", `<p>Haz una tabla de métodos contra campos. Si salen grupos que no comparten nada, hay varias clases viviendo en una. A esa cuenta de grupos se le llama LCOM4: lo sano es 1.</p>${tabla(["Método de Pedido", "renglones", "total", "correo", "plantilla"], [["agregar()", "Sí", "Sí", "", ""], ["descontar()", "", "Sí", "", ""], ["avisar()", "", "", "Sí", "Sí"], ["reenviar()", "", "", "Sí", ""]])}<p>Aquí salen dos grupos, así que LCOM4 es 2. Los dos métodos de abajo piden su propia clase.</p>`), "M3 E1"],
["Que no regrese", "f5* P1"],
["Cuándo vale la pena separar", "si"]],

observer: [
["Dejar de preguntar", "mas ana comic sc t1 t2 t3"],
["Suscribir, publicar, avisar", "pasos dg ej cod"],
["Qué lleva el aviso", "f1* P3", n("Cambiar un evento que otros ya escuchan", `<p>Quien publica no sabe quién lo oye, así que tampoco sabe a quién rompe. Un evento se trata como una API pública.</p>${tabla(["Cambio", "¿Es seguro?", "Qué hacer"], [["Agregar un campo", "Sí", "Quien escucha ignora lo que no conoce"], ["Quitar o renombrar un campo", "No", "Publica los dos nombres hasta que nadie use el viejo"], ["Cambiar el significado sin cambiar el nombre", "Es el peor", "Nada marca error y los datos quedan mal. Usa un campo nuevo"], ["Cambiar todo", "No", "Un evento nuevo, <code>pedido.creado.v2</code>, junto al anterior"]])}`)],
["Si algo cambia a mitad del aviso", "f2* P1 P2 E2 M3"],
["Esperar o no esperar", "f3* P4 M2 E3", n("Lo que se pierde si el proceso muere", `<p>Un aviso en memoria vive lo mismo que el proceso. Entre guardar y avisar hay un hueco, y una actualización del servidor cae ahí tarde o temprano.</p>${turnos(["Pedidos", "Correo"], [[0, "guardar(pedido 812)", "Queda en la base"], [0, "el proceso se reinicia", "Nunca llegó a publicar", "mal"], [1, "sigue esperando", "Para él, el pedido 812 no existe"]])}<p>Si perder un aviso cuesta dinero, el evento se guarda en la misma transacción que el pedido y otro proceso lo publica. Esa tabla de salida está explicada en <a href="#saga-que-ningun-mensaje-se-pierda">Saga</a>.</p>`)],
["La lista que nunca se vacía", "f4* E1 P5 M1"],
["El mismo patrón, con otras formas", "tip f5"],
["¿Avisar o llamar directo?", "si"]],

"tabla-hash": [
["Calcular en vez de buscar", "mas ana comic sc t1 t2"],
["De la clave a la casilla", "pasos dg cod P4 P3 E3"],
["Cuando dos claves chocan", "t3 ej tip f1"],
["Crecer sin detenerse", "t4 f2* P1 M1 M3", n("Qué hace la tabla de tu lenguaje", `<p>Todas resuelven lo mismo con decisiones distintas. Conocer la tuya explica pausas y consumos raros de memoria.</p>${tabla(["Dónde", "Choques", "Crece al", "Lo particular"], [["Java, HashMap", "Listas", "75%", "Una casilla con 8 o más se vuelve árbol: el peor caso baja a O(log n)"], ["Python, dict", "Direccionamiento abierto", "Dos tercios", "Guarda aparte el orden de inserción"], ["Rust y Go desde 1.24", "Tablas suizas", "87.5%", "Compara varias casillas a la vez con una sola instrucción"], ["Redis", "Listas", "100%", "Mantiene dos tablas y muda un poco en cada operación"]])}<p>El caso de Redis importa si atiendes muchas peticiones: mudar todo de golpe congelaría a todos. Durante la mudanza, leer revisa las dos tablas y escribir va siempre a la nueva.</p>`)],
["Borrar no es vaciar", "f4*"],
["Claves con mala intención", "f3* E2 P2 M2 E1"],
["El procesador también cuenta", "f5* P5"],
["Cuando solo importa si existe", n("Un filtro de Bloom", `<p>Si no necesitas el valor, puedes dejar de guardar la clave. Un filtro de Bloom marca unos cuantos bits por clave. Si al preguntar falta uno, la clave no está, seguro. Si están todos, probablemente sí.</p>${formula("p ≈ (1 − e<sup>−kn/m</sup>)<sup>k</sup>", [["p", "Probabilidad de un falso «sí»."], ["m / n", "Bits por clave."], ["k", "Cuántos bits marca cada clave."], ["10 bits, k = 7", "0.8% de falsos «sí», midan lo que midan las claves."]])}<p>Las bases de datos lo usan para no ir al disco por algo que no existe. El precio: no se puede borrar una clave, porque sus bits también son de otras.</p>`)],
["¿Tabla hash o algo ordenado?", "si"]],

"busqueda-binaria": [
["La mitad, cada vez", "mas ana comic sc t1 t2 t3"],
["Paso a paso", "pasos dg ej cod"],
["Por qué funciona siempre", "f1* P1 E2 E3 M1 M2"],
["No siempre buscas el que es igual", "tip", n("Los dos bordes con una sola función", `<p>Con repetidos, encontrar «uno» no sirve: quieres el primero y el último. La versión general no compara valores, hace una pregunta que primero dice que no y a partir de algún punto siempre dice que sí.</p>${code("n-bin", `function primero(n, cumple) {
  let a = 0, b = n;
  while (a < b) {
    const m = a + ((b - a) >> 1);
    if (cumple(m)) b = m; else a = m + 1;
  }
  return a;
}
const desde = primero(ventas.length, (i) => ventas[i].dia >= 10);
const hasta = primero(ventas.length, (i) => ventas[i].dia > 10);
const delDia = ventas.slice(desde, hasta);`, "bordes.js", { notas: [[1, 8, "Una sola búsqueda", "Nunca termina antes. Siempre llega al borde exacto, aunque no exista."], [9, 11, "Un rango completo", "Todo lo del día 10 con dos búsquedas. Si no hubo ventas, sale una lista vacía y sin caso especial."]] })}`), "f4"],
["El error que duró nueve años", "f3* P2 P3"],
["¿Se puede hacer mejor?", "f2*", n("Cuando sabes algo más de los datos", `<p>El límite vale si solo puedes comparar. Con información extra hay atajos.</p>${tabla(["Variante", "Qué aprovecha", "Costo"], [["Exponencial", "No sabes dónde acaba la lista. Prueba 1, 2, 4, 8 y luego busca en ese tramo", "O(log i), con i el lugar de la meta"], ["Interpolación", "Los valores están repartidos parejo, como un directorio", "O(log log n) en promedio; O(n) si no lo están"], ["Partir en cuatro", "Compara tres puntos por vuelta", "Más comparaciones, menos esperas de memoria"]])}`)],
["En disco y con datos que cambian", "f5* P4 P5 M3 E1"],
["¿Vale la pena ordenar primero?", n("La cuenta", `<p>Ordenar cuesta unas n log₂ n comparaciones; buscar uno por uno, n/2 en promedio. Al dividir sale cuántas búsquedas pagan el trabajo de ordenar.</p>${formula("búsquedas ≈ 2 log₂ n", [["n = 1,000", "Unas 20 búsquedas."], ["n = 1,000,000", "Unas 40 búsquedas."]])}<p>Con menos búsquedas que eso, recorre la lista. Con más, ordénala una vez.</p>`), "si"]],

capas: [
["Cada cosa en su lugar", "mas ana sc t1 t2 t3 t4"],
["Una petición baja y regresa", "pasos dg cod ej"],
["Qué cruza cada frontera", "f1* f3 P4 E3"],
["Guardar todo o nada", "f2* P3"],
["¿Abiertas o cerradas?", "tip f4 E1 P1 P2 M2"],
["Que el orden no se pierda", "f5", n("Una regla que lo revisa sola", `<p>Nadie rompe la dirección a propósito. Pasa un viernes, con una importación que el editor completó solo. Que lo detenga la revisión automática y no la memoria de alguien.</p>${code("n-cap", `export default [
  { files: ["src/**/dominio/**"],
    rules: { "no-restricted-imports": ["error", {
      patterns: ["**/datos/**", "**/aplicacion/**", "**/presentacion/**"] }] } },
  { files: ["src/**/presentacion/**"],
    rules: { "no-restricted-imports": ["error", { patterns: ["**/datos/**"] }] } },
];`, "eslint.config.js", { notas: [[2, 4, "El dominio no mira afuera", "Ni a la base ni a la pantalla."], [5, 6, "Capa cerrada", "Quita esta regla si decides que las lecturas simples pueden saltar."]] })}`), "E2 P5 M1"],
["Probar cada capa por lo que hace", n("Qué prueba le toca a cada una", `<p>Si todas las pruebas levantan la aplicación completa, tardan y no dicen dónde falló. Cada capa tiene su tipo.</p>${tabla(["Capa", "Qué se prueba", "Qué se reemplaza", "Cuánto tarda"], [["Dominio", "Reglas y cálculos, con muchos casos", "Nada", "Menos de un milisegundo"], ["Aplicación", "El orden de los pasos y qué pasa si uno falla", "La base, con una en memoria", "Milisegundos"], ["Datos", "Consultas y restricciones", "Nada: una base real en contenedor", "Décimas de segundo"], ["Presentación", "Códigos, formatos y permisos", "La aplicación", "Milisegundos"]])}`), "M3"],
["Cuándo te queda bien", "si"]],

hexagonal: [
["Las reglas al centro", "mas ana sc t1 t2 t3 t4"],
["Una petición entra y sale", "pasos dg cod ej"],
["Dos lados que no son iguales", "f1* P1 P2 P3 E2"],
["La flecha al revés", "f2* P4 P5 E3 M2"],
["Juntar las piezas", "f3*"],
["Probar sin levantar nada", "f4* M1", n("El tiempo también es un puerto", `<p>«Vence en 30 días» no se puede probar si el dominio pregunta la hora por su cuenta. Lo mismo pasa con los números al azar y los identificadores: son entradas del mundo de afuera.</p>${code("n-hex", `export interface Reloj { ahora(): Date }

export function vencida(factura: Factura, reloj: Reloj) {
  return reloj.ahora() > masDias(factura.fecha, 30);
}

const el31 = { ahora: () => new Date("2026-01-31T12:00:00Z") };
expect(vencida({ fecha: new Date("2026-01-01T00:00:00Z") }, el31)).toBe(true);`, "vencida.ts", { notas: [[1, 5, "Pide la hora", "En producción, el adaptador es una línea que devuelve la fecha del sistema."], [7, 8, "Un día fijo", "La prueba da lo mismo hoy que dentro de un año."]] })}`)],
["Lo que se filtra aunque pongas un contrato", "f5* M3"],
["Llegar ahí desde un sistema mezclado", n("Una regla a la vez", `<p>No hace falta reescribir. Se saca una regla, se protege y se sigue con la próxima.</p><ol class="serie"><li><b>Elige una regla que duela.</b> La que más cambia o la que más falla, no la más fácil.</li><li><b>Fija lo que hace hoy.</b> Unas pruebas de punta a punta que guarden el resultado actual, con todo y rarezas.</li><li><b>Saca el cálculo a una función pura.</b> Recibe datos y devuelve datos, sin base ni red.</li><li><b>Escribe el puerto a partir de lo que esa función necesita.</b> Suele salir más chico de lo que imaginas.</li><li><b>Mueve el SQL al adaptador</b> y prohíbe importarlo desde el dominio.</li></ol><p>Se puede detener en cualquier paso y el sistema queda mejor que antes.</p>`)],
["¿Hexagonal, capas o limpia?", "tip E1 si"]],

saga: [
["Un viaje con boleto de regreso", "mas ana comic sc t1 t2 t3 t4"],
["Avanzar y regresar", "ej pasos dg cod E1"],
["El orden de los pasos", "f1* P1"],
["Que ningún mensaje se pierda", "f2 f3 P3 M3"],
["El caso que nadie prueba", "f5* P2 E3"],
["Sobrevivir a un reinicio", n("La tabla que sostiene todo", `<p>El director también se cae. Por eso no guarda su avance en memoria: antes de cada paso escribe qué va a intentar, y al arrancar busca lo que quedó abierto.</p>${code("n-sag", `create table sagas (
  id uuid primary key,
  paso int not null,
  estado text not null,
  datos jsonb not null,
  intentar_en timestamptz not null default now()
);

select id, paso, estado, datos from sagas
where estado in ('avanzando', 'compensando') and intentar_en <= now()
order by intentar_en
limit 10
for update skip locked;`, "sagas.sql", { notas: [[1, 7, "El avance", "Paso, dirección y los datos para continuar sin preguntarle a nadie."], [9, 11, "Lo que toca ahora", "Sirve igual para reintentos programados y para lo que dejó un reinicio."], [12, 13, "Varios directores", "Cada uno toma sagas distintas y nadie espera."]] })}`), "P4 M1"],
["Lo que otras personas ven a medias", "f4* E2 M2"],
["Con director o sin él", "tip P5 P6", n("Qué te pide un motor durable", `<p>Temporal y herramientas parecidas guardan el resultado de cada paso. Si el proceso muere, vuelven a correr tu función desde el principio, pero los pasos ya hechos contestan con lo guardado.</p><p>Por eso el código del flujo debe hacer siempre lo mismo con la misma historia. Leer la hora, sacar un número al azar o llamar a la red va dentro de un paso, nunca suelto. Y cambiar el orden con sagas abiertas necesita una versión nueva del flujo.</p>`)],
["¿Saga o una transacción?", "si"]],

acid: [
["Todo o nada", "mas ana sc t1 t2 t3 t4"],
["De BEGIN a COMMIT", "pasos dg ej cod P3 E3"],
["Dos personas al mismo tiempo", "E1", n("Tres maneras de no vender dos veces", `<p>El error está en leer, decidir en tu programa y escribir después. Hay tres arreglos, del más simple al más general.</p>${code("n-aci", `update funciones set libres = libres - 1
where id = 7 and libres > 0;

begin;
select libres from funciones where id = 7 for update;
update funciones set libres = libres - 1 where id = 7;
commit;

update funciones set libres = 4, version = 13
where id = 7 and version = 12;`, "boletos.sql", { notas: [[1, 2, "Decidir al escribir", "Una sola instrucción. Si cambió 0 filas, ya no había. Empieza siempre por aquí."], [4, 7, "Apartar la fila", "Quien llegue después espera al COMMIT. Úsalo si hay varios pasos entre leer y escribir."], [9, 10, "Comparar la versión", "Nadie espera. Si cambió 0 filas, alguien ganó: vuelve a leer. Conviene si hay una persona editando."]] })}`), "tip f1 P1"],
["La regla que se rompe sin que nadie se equivoque", "f2* P2"],
["Cómo lo logra la base", "f3 E2 P4 M1 M3 f4 M2"],
["Bloqueos que se esperan entre sí", n("Un abrazo mortal, paso a paso", `<p>Dos transferencias cruzadas. Cada una tiene la fila que la otra necesita, y ninguna puede avanzar.</p>${turnos(["Ana le paga a Luis", "Luis le paga a Ana"], [[0, "update cuentas … where id = 1", "Tiene la fila 1"], [1, "update cuentas … where id = 2", "Tiene la fila 2"], [0, "update cuentas … where id = 2", "Espera a Luis"], [1, "update cuentas … where id = 1", "Espera a Ana. Nadie avanza", "mal"]])}<p>PostgreSQL lo busca después de esperar un segundo y cancela a una de las dos con el código 40P01. Si ambas tomaran primero la fila 1, la segunda solo haría fila.</p>`), "P6 P5"],
["Lo que pasa en el disco", "f5* M4"],
["Hasta dónde llega una transacción", "si"]],
});
