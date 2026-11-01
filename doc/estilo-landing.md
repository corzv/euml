# Estilo de la landing de eUML

Estándar visual y editorial de la landing (31 oct 2026). Sirve para redactar páginas de patrones, secciones nuevas o cualquier página del sitio que cuente algo. Las decisiones sección por sección, con su historia, están en `decisiones.md` sección 21; las reglas finas del dibujo isométrico, en la sección 22.

Dónde vive el código:

| Pieza | Archivo |
|---|---|
| Página de inicio | `apps/web/src/pages/index.astro` |
| Marcado y diagramas pre-renderizados | `apps/web/src/landing/body.html` |
| Estilos de la landing | `apps/web/src/landing/landing.css` |
| Animaciones y escenas | `apps/web/public/landing/landing.js` |
| Barra superior (todo el sitio) | `apps/web/src/layouts/Base.astro`, `apps/web/src/styles/global.css` |
| Pie (todo el sitio) | `apps/web/src/components/Footer.astro` |
| Kit isométrico de origen | `showcase/ilus/kit.js`, `showcase/ilus/escenas.js` |
| Prototipo de referencia | `showcase/hero.html`, variantes de contexto en `showcase/contexto.html` |

## 1. Principios

1. **Se presenta lo que eUML es y permite, nunca lo que a otro le falta.** Nada de "UML no podía", "antes no se podía", comparaciones lado a lado ni listas de limitaciones. eUML es una extensión del estándar UML 2.5 para dibujar los sistemas de hoy por capas de abstracción.
2. **Cada sección es una lámina.** Una ilustración o un diagrama real ocupa el centro y el texto se reparte en los huecos que deja, sin encimarse ni deformar el dibujo para que quepa.
3. **Todo lo que se dibuja usa la notación.** Conectores, paquetes, zonas y estereotipos son los de eUML. No se inventan estilos de línea ni animaciones ajenas al estándar.
4. **Monocromo.** Tinta, papel y grises. Sin color de acento.
5. **Lenguaje de plano técnico.** Cotas con remates, rótulos en mono, cuadrícula de 24 px, recuadro de selección del editor. Es el hilo que une hero, secciones, barra y pie.
6. **Movimiento con propósito.** Lo que se mueve cuenta un flujo (paquetes por un conector, piezas por una banda, un diagrama que se arma). Siempre respeta `prefers-reduced-motion`.

## 2. Fundamentos

### Color (tokens de `@euml/tokens`)

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--paper` | `#f4f4f2` | `#151514` | fondo de página |
| `--sheet` | `#ffffff` | `#1d1d1c` | tarjetas, paneles, hojas |
| `--ink` | `#262624` | `#ecebe6` | texto principal, trazos, botón principal |
| `--ink-2` | `#5e5e5a` | `#a8a7a1` | párrafos |
| `--ink-3` | `#8c8c87` | `#76756f` | rótulos, metadatos, lo heredado |
| `--f1` `--f2` `--f3` | grises de relleno | | caras, sombras planas de botón y tarjeta |
| `--line` | `#d4d4cf` | `#393936` | divisiones y bordes suaves |

Las ilustraciones isométricas usan su propia escala, solo dentro de `.isox`: `--w --l --m --d --x --sh --ln` (ver sección 5). En oscuro el trazo baja con `--sk: .7`.

### Tipografía

| Familia | Uso |
|---|---|
| IBM Plex Sans Condensed 700 (`--cond`) | títulos de sección (`clamp(30px,4vw,44px)`), títulos de lámina (hasta 60 a 64 px), nombres de tarjeta |
| IBM Plex Sans (`--sans`) | párrafos (15 a 17 px, interlineado 1.55 a 1.6) |
| IBM Plex Mono (`--mono`) | rótulos en mayúsculas con `letter-spacing:.06em` (11 a 12.5 px), código, notación, cotas |

`text-wrap: balance` en títulos y `pretty` en párrafos. Párrafos a 44 a 60 caracteres de ancho.

### Escritura

- Español neutro, frases cortas, segunda persona ("tu sistema", "lo dibujas tú").
- Prohibidos en archivos del proyecto: el punto medio, la raya larga y el signo de sección. Se usa coma, dos puntos o barra ("P-04 / control").
- Los rótulos en mono hacen de antetítulo: `P-01 / agentes`, `lámina 01 / tu sistema`.
- Las cifras salen de los datos reales (`@euml/core`), nunca escritas a mano.

## 3. Estructura de una página

- **Contenedor:** `.wrap` de 1180 px con 16 px de margen lateral.
- **División entre secciones:** la misma línea fina del pie, `border-top: 1px solid var(--line)`, de borde a borde. Sin etiquetas de marco UML ni líneas verticales (rechazadas).
- **Salida del hero:** la misma línea fina, difuminada hacia la derecha antes de la cola del diagrama que se sale del hero.
- **Respiración:** secciones con 88 px arriba; entre el encabezado y el contenido, 30 a 40 px.

### Encabezado de sección (`.sec-head`)

Dos columnas: título a la izquierda, descripción a la derecha alineada a la base. Es el encabezado por defecto (patrones, herramienta, planes). Una nota de borrador va en mono gris debajo de la descripción (`.draft-i`).

### Encabezado centrado de lámina (`.ctxhead`)

Título grande, descripción de hasta 58 caracteres y botones, todo centrado arriba de una ilustración a todo el ancho. Solo cuando la ilustración es la protagonista (contexto). No usarlo arriba de una composición a dos columnas: ahí se ve desbalanceado (rechazado en herramienta).

## 4. Composiciones

### 4.1 Lámina en V con textos en los huecos (contexto)

La referencia es refactoring.guru: una escena isométrica grande y los textos colocados donde la escena deja espacio.

- La escena se dibuja en un marco fijo `VB = [x, y, ancho, alto]` (unidades de la escena). El contenedor `.iso-fig` tiene `aspect-ratio` igual al del marco y el SVG lo llena.
- Cada texto es un `.blk` con `data-at="x,y,ancho"` en coordenadas de la escena; el script lo convierte a porcentajes. Así el texto sigue en su hueco al cambiar el ancho y nunca se encima.
- Alineación como lámina: el bloque de la izquierda alinea a la izquierda, el del centro al centro (`.blk.c`) y el de la derecha a la derecha (`.blk.r`). Textos parejos de dos o tres renglones con `text-wrap: balance`.
- Números en círculo de tinta (`.mk` en la escena y `.kn` en el texto) enlazan cada parte con su explicación.
- Las esquinas vacías se llenan con escena secundaria (una consola con alguien que la revisa, una tarima con piezas listas, alguien que lleva una pieza), nunca con texto de relleno.
- El dibujo puede salirse del marco (`overflow: visible`); no se recorta nada (la nube cortada fue un error).
- Debajo de 1000 px los textos pasan a una columna, el título primero y la escena después.

### 4.2 Lámina a tres columnas (patrón destacado, portada del hub /patterns)

Propósito a la izquierda (rótulo, título, descripción, botones), escena isométrica al centro (330 px, retrato 320 x 560) y a la derecha los pasos numerados más un recuadro con la notación eUML del archivo. Debajo, tarjetas de escena para cambiar de patrón; avanzan solas con una barra de progreso cada 8 s hasta que la persona elige una. Lo que viene se lista en una sola línea "Por venir".

### 4.3 Herramienta en vivo (terminal y diagrama)

Mitad y mitad con alto fijo (580 px) para que nada cambie de tamaño mientras se anima. A la izquierda la recreación de Claude Code; a la derecha el diagrama en su panel con cabecera (archivo y estado: "v1, hace 3 semanas", "actualizando", "v2, 13 nodos"). Los une un solo conector fijo de la notación. El diagrama nunca arranca vacío: hay una versión previa y Claude la actualiza.

### 4.4 Planes como clases UML

Cada plan es una clase: «plan», nombre, precio, atributos (`+ nombre: valor`, lo heredado en gris cursiva con `^`) y la operación como botón (`+ suscribirse()`). Arriba, una escena isométrica que cuenta a quién sirve. El recomendado lleva el encabezado en tinta y sombra plana `6px 6px 0`. Las flechas de generalización "hereda de" van por encima de las tarjetas (cruzan la sombra, no se cortan). Las notas son notas UML con esquina doblada.

### 4.5 Producto (demo y funciones)

El diagrama de la demo a todo el ancho dentro de un marco de editor: cabecera con el nombre del archivo, rótulos de la barra y el botón "Abrir la demo en el editor"; lienzo con la cuadrícula de 24 px; pie con las cifras que salen del modelo. Todo el diagrama es un enlace a la demo (`?demo=acme`) y al pasar el puntero aparece "Abrir en el editor". Debajo, las funciones en tres columnas con número (`.kn`), rótulo en mono, título, una línea y una prueba en mono punteada (comando, formatos o ruta).

### 4.6 Cierre

Dos columnas: mensaje a la izquierda (rótulo, título, párrafo, botones, comando npm con copiar) y a la derecha la hoja en blanco como plataforma isométrica con huecos punteados por llenar, una pieza puesta y otra bajando.

## 5. Ilustración isométrica

Reglas completas en `decisiones.md` sección 22 y en el kit (`showcase/ilus/kit.js`). Lo esencial:

- Proyección isométrica (`Iso(ox, oy)`), contorno grueso uniforme de tinta, rellenos planos en grises.
- **El detalle tiene volumen.** Lo hundido es hueco con paredes (`recL`, `recR`, `recT`), lo que sobresale es caja o extrusión (`extL`, `extR`, `extT`). Nada se pega encima de una cara como calcomanía.
- Sin efecto de boceto (sin trazo tembloroso ni sombreado a rayas), sin negros sólidos grandes (se usa `--x`).
- Personas de línea simple (cabeza redonda, ojos de punto, extremidades de un trazo); el robot de caja es el agente.
- Vocabulario recurrente: servidores con bahías, cilindros de base de datos, nube, bandas transportadoras, plataforma de plano (`rprism`) con piezas, cables en tubo, zonas punteadas sobre la plataforma, cajetín en relieve.
- Las piezas del diagrama en volumen son losas con un símbolo extruido encima (cabeza de agente, chip, cilindro, rombo).
- En oscuro: mismo orden de tonos, caras cerca del fondo, trazo más delgado y sombras suaves.
- Dentro de la landing el kit vive encapsulado (`KIT`) para que sus nombres no choquen; sus tonos solo aplican dentro de `.isox`.

## 6. Diagramas

- Siempre renderizados con el motor (`@euml/svg`), nunca dibujados a mano. Si hace falta otra distribución, se cambia la vista del documento y se vuelve a renderizar (así se hizo el diagrama compacto de la herramienta: seis columnas por tres filas, con puntos de paso para evitar cruces).
- Zonas: máximo una o dos por diagrama, punteadas, centradas sobre los nodos que agrupan, con la etiqueta arriba a la izquierda. Si una etiqueta de conector pisa el borde de la zona, se mueve al otro lado de su tramo.
- Al pasar el puntero por un nodo: halo de selección del editor, medidas y guías de coordenadas.
- Paquetes animados: el que corresponde al tipo de conector (`packetShape`: tokens para stream, rombo para externo, documento para recuperación, etc.).
- Diagrama que se arma en vivo: recuadro de selección punteado con manijas y la cuenta "+N nodos", íconos que entran con rebote corto, conectores que se trazan desde su origen (`pathLength=1`), etiquetas y puntas al final.

## 7. Movimiento

| Qué | Cómo |
|---|---|
| Entrada del hero | nombre trazado como plotter, cotas que se dibujan, cifras que cuentan |
| Conectores | paquetes de la notación corriendo siempre; más rápidos mientras "trabaja" algo |
| Bandas | piezas que avanzan, aparecen y se desvanecen en los extremos (8 a 10 s) |
| Cambios de contenido | fundido de 0.3 s |
| Autoavance | 4.5 a 8 s por paso, con barra de progreso; se detiene al primer clic |
| Cinta de estándares | corre sola, se detiene con el cursor |
| Vaivén | piezas flotando 7 px, 2.6 s |

Velocidad: la terminal escribe a 14 ms por letra y las pausas van de 150 a 450 ms; todo el recorrido de la herramienta dura unos 12 s. Si algo se siente lento, se acorta la pausa, no la animación de cada pieza. Con movimiento reducido todo queda en su estado final y la cinta se acomoda en varias líneas.

## 8. Componentes

- **Botones:** `.btn` en tinta con sombra plana `0 3px 0 var(--f3)`; `.btn.ghost` en hoja. En operaciones de clase, el texto va en mono (`+ empezar()`).
- **Comando npm:** recuadro punteado en mono con `$` gris y botón "copiar".
- **Números:** círculo de 26 px con borde de tinta (`.kn`), relleno en tinta cuando está activo.
- **Rótulos:** mono en mayúsculas, gris (`.pt-k`, `.sk`).
- **Cinta de estándares:** íconos de la notación con su nombre, en una línea que corre; etiqueta en un solo renglón.
- **Recuadro de notación:** borde de tinta, cabecera con ruta del archivo y "notación eUML", cuerpo en mono.
- **Cota de plano:** subrayado al pasar el puntero en la barra y el pie; una línea de 1 px con remates de 7 px que se abre desde el centro. Las columnas del pie abren con su rótulo sobre una cota fija.
- **Barra superior:** sólida arriba; después del primer scroll, vidrio acrílico (papel al 74 %, desenfoque de 18 px con saturación, grano muy fino, brillo de 1 px arriba y sombra ligera).
- **Pie:** marca, cuatro columnas con rótulo sobre cota, créditos como rótulos en las esquinas del lienzo del nombre (sin franja ni línea), y el nombre gigante trazado con cotas y guías.

## 9. Rechazado

- Comparar contra UML o presentar limitaciones.
- Etiquetas de marco UML con esquina en pico como título de sección, y la línea vertical bajo ellas.
- Regla con marcas y números como división (la salida del hero quedó en línea fina).
- Encabezado centrado arriba de una composición a dos columnas.
- Texto encimado sobre la ilustración o metido en un hueco que no le alcanza.
- Diagramas que arrancan vacíos, que cambian de tamaño mientras se animan o tan extendidos que se leen chicos.
- Conectores o animaciones que no son de la notación; un conector que salta de renglón en renglón.
- Efecto de boceto, calcomanías sobre caras, negros sólidos, tira cómica, mascota de chihuahua.

## 10. Lista para una sección o página nueva

1. Decide la composición: lámina en V, lámina a tres columnas, dos columnas (texto y escena) o clase UML.
2. Escribe en positivo: qué es, qué permite, cómo se lee. Revisa que no haya comparaciones ni los tres signos prohibidos.
3. Encabezado: `.sec-head` por defecto; `.ctxhead` solo si la ilustración va a todo el ancho debajo.
4. Ilustración: arma la escena con el kit, define su marco `VB`, coloca los textos con `data-at` en los huecos y llena las esquinas vacías con escena, no con texto.
5. Si hay diagrama: renderízalo con el motor, compacto para que se lea, con una zona como máximo y sus paquetes animados.
6. Animación: que cuente un flujo, con autoavance y barra si hay pasos, y estado final con movimiento reducido.
7. Revisa en claro y oscuro a 1440 de ancho, sin encimados ni recortes, y a 900 px que se apile bien.
8. Divide de la sección anterior con la línea fina y anota la decisión en `decisiones.md`.
