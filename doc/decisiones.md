# eUML: decisiones de diseño

Registro vivo de lo que se ha decidido para eUML (Extended Unified Modeling Language). La referencia visual completa está en `showcase/index.html`, publicado en https://claude.ai/artifact/UdXgLwfLx5tU4hX8woDT9p.

Estado: borrador 0.3, 22 de octubre de 2026. Implementación en curso desde el 24 de octubre de 2026 (secciones 13 y 14).

## 1. Qué es eUML

Una notación visual que extiende UML para dibujar sistemas por capas (infraestructura, servicios, datos) y conceptos que UML no puede expresar hoy: agentes, modelos, tools, MCP, RAG, embeddings.

eUML funciona como un **perfil de UML**: cada símbolo es un estereotipo que extiende una metaclase existente (`«ai:agent»` extiende Component, `«ai:guardrail»` extiende Constraint, etc.).

Etapas del proyecto:

1. Kit visual (en curso, `showcase/index.html`).
2. Editor online de arrastrar y soltar, con interfaz estilo Excalidraw.
3. Sitio público con documentación y una galería de patrones de IA, que se publicarán poco a poco y se promoverán en LinkedIn.
4. Cuentas para guardar diagramas.

## 2. Reglas de identidad

### Prohibido

- Íconos tipo chispa o estrella de cuatro puntas, en cualquier contexto.
- Guiones largos y puntos medios como separadores de texto, en copy, etiquetas, captions o badges.
- El signo de sección (U+00A7), en cualquier archivo del proyecto. Las cláusulas se numeran con dos dígitos (01, 02) y las referencias a este documento se escriben "sección 13".
- Fondo blanco o rectángulo detrás de las etiquetas de los conectores.
- Cualquier marca visual extra para los símbolos de IA (se probaron chispa y pedestal rayado; ambos se descartaron).
- Mostrar páginas como ventanas dentro de otra página, y tarjetas sobre fondo punteado.

### Base visual

- **Monocromo puro, sin color de acento.** El significado lo cargan la forma, el tipo de trazo y el estereotipo.
- **Tipografía IBM Plex:** Plex Sans Condensed 700 para títulos y plataforma, Plex Sans 600 para nombres de nodo, Plex Sans 400 para notas y etiquetas, Plex Mono para estereotipos, hosts e ids.
- **Wordmark** "eUML" con "UML" en gris; logo de componente UML con una "e".
- **Botones** sólidos color tinta con sombra inferior plana.
- **Estética** industrial y rústica, inspirada en las ilustraciones de refactoring.guru sin copiarlas: trazo de tinta, rellenos grises planos, sombra de contacto sin blur.

### Tokens

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--ink` | `#262624` | `#ECEBE6` | Trazo y texto principal |
| `--ink-2` | `#5E5E5A` | `#A8A7A1` | Texto secundario |
| `--ink-3` | `#8C8C87` | `#76756F` | Texto terciario, bordes de zona |
| `--f1` / `--f2` / `--f3` | `#EFEFEC` / `#DCDCD8` / `#BDBDB7` | `#292927` / `#373734` / `#55544F` | Rellenos de íconos |
| `--paper` | `#F4F4F2` | `#151514` | Fondo de página |
| `--sheet` | `#FFFFFF` | `#1D1D1C` | Superficies |
| `--zone` | `#EBEBE8` | `#222220` | Fondo de plataforma |
| `--grid` | `#E3E3DF` | `#232322` | Cuadrícula del lienzo |

Trazos: zona 1.2, conector 1.4, ícono 2.4 sobre una retícula de 64 (unos 1.65 a 44 px), acceso a datos 3.

## 3. Anatomía de un nodo

Ícono de 64×64, sombra de contacto, nombre, «estereotipo», host o identificador en mono y notas (máximo dos líneas). Debe haber aire entre el ícono y el texto. Los símbolos de IA se distinguen solo por su ícono y el prefijo `ai:` del estereotipo.

## 4. Catálogo de símbolos

### Clásicos

| Símbolo | Estereotipo | Extiende |
| --- | --- | --- |
| Actor | `actor` | Actor |
| Usuarios | `actor:users` | Actor |
| CLI o cliente API | `client:cli` | Node |
| App web | `client:web` | Artifact |
| App móvil | `client:mobile` | Artifact |
| Tienda | `client:storefront` | Artifact |
| Servicio (y servicio con runtime) | `component` | Component |
| Base de datos | `datastore` | Node |
| Cola | `queue` | Node |
| Almacenamiento | `storage` | Node |
| Paquete | `package` | Package |
| Identidad | `auth` | Component |
| CDN o red | `cdn` | Node |
| Servicio externo | `external` | Node |
| Canal de mensajes | `channel` | Interface |
| Job programado | `scheduler` | Component |

### IA

| Símbolo | Estereotipo | Extiende |
| --- | --- | --- |
| Agente | `ai:agent` | Component |
| Modelo (LLM) | `ai:llm` | Component |
| Tool | `ai:tool` | Interface |
| Servidor MCP | `ai:mcp` | Component |
| Orquestador | `ai:orchestrator` | Component |
| Prompt | `ai:prompt` | Artifact |
| Memoria | `ai:memory` | Node |
| Pipeline RAG | `ai:rag` | Component |
| Índice vectorial | `ai:vector-store` | Node |
| Embeddings | `ai:embedding` | Component |
| Fuente de conocimiento | `ai:knowledge` | Artifact |
| Guardrail | `ai:guardrail` | Constraint |
| Evaluador | `ai:judge` | Component |
| Humano en el loop | `ai:hitl` | Actor |

## 5. Zonas

Plataforma (fondo sólido, título grande y dominio), proveedor o entorno (punteada), repositorio (doble punteado), red privada (punteado fino con candado), límite de confianza (raya y punto en tinta) y loop de agente (punteada redondeada con flecha circular). Se anidan como la infraestructura.

## 6. Conectores

La etiqueta va sobre la línea, sin fondo, en minúsculas; en tramos verticales va a la derecha. La flecha apunta hacia quien recibe.

| Conector | Trazo | Notación textual |
| --- | --- | --- |
| Llamada síncrona | Sólido con flecha | `->` |
| Webhook | Raya y punto | `-webhook->` |
| Acceso a datos | Grueso, sin flecha | `--` |
| Evento asíncrono | Punteado | `..>` |
| Hacia terceros | Raya larga | `-ext->` |
| Publicación | Raya corta | `-pub->` |
| Unión | Punto | (geométrico) |
| Llamada a tool | Punto de origen y chevrón | `-tool->` |
| Recuperación | Doble línea | `=>` |
| Stream de tokens | Grueso entrecortado | `-stream->` |
| Delegación | Doble flecha | `->>` |
| Bucle de razonamiento | Arco sobre el agente | (geométrico) |

Todo diagrama lleva su recuadro «Key», generado con los elementos usados, abajo a la derecha.

## 7. Editor

- Los símbolos conservan su estilo; la **interfaz** es moderna, estilo Excalidraw: barra de herramientas flotante al centro, islas flotantes, zoom y deshacer abajo a la izquierda, leyenda y ayuda abajo a la derecha.
- Paneles propios: biblioteca con buscador y pestañas, propiedades según la selección y lista de elementos.
- Lienzo con **cuadrícula de líneas claras sobre el gris de la página** (ni blanco ni puntos).
- Atajos: V seleccionar, H mano, C conector, F zona, L biblioteca, M movimiento, Supr eliminar, Ctrl D duplicar, Ctrl Z deshacer, Ctrl Shift Z rehacer, Shift 1 ajustar, Espacio para mover el lienzo.
- **Movimiento opcional** (tecla M): gestos de símbolos y paquetes en conectores, cada capa activable por separado. Motivo: que diagramar no se vuelva monótono; depende del gusto de cada persona.

Ideas registradas para el producto (de `ideas.docx`):

- Al salir del editor sin cuenta, avisar que se perderán los cambios y mostrar los planes para guardarlos.
- Exportar debe dar un resultado limpio, sin la cuadrícula de fondo, como StarUML; esa es la diferencia frente a una captura de pantalla.
- Un solo plan Pro mensual que permite guardar diagramas.
- El diagrama de ejemplo del editor se borra sin preguntar; si es un diagrama propio, se pide confirmación. **Implementado:** un diagrama pasa a ser propio en cuanto se edita, se abre de un archivo o de un link.
- Modo para animar diagramas. **Implementado** como movimiento opcional (tecla M).
- Cambiar el tema automáticamente según la hora. **Implementado** en el menú del editor: tema del sistema, claro, oscuro o según la hora (claro de 7 a 19 h).

## 8. Sitio público de patrones

- **Catálogo** con filtros por categoría y buscador; cada patrón muestra su diagrama directo sobre la página, código, categoría, título y descripción.
- **Documentación a página completa**, que aprovecha el ancho:
  - Izquierda: menú de patrones con el índice del patrón abierto.
  - Centro: contenido sobre fondo gris (`--paper`) para leer mejor.
  - Derecha: panel de diagrama fijo, no demasiado ancho, con zoom, arrastre, pestaña de notación eUML, pantalla completa, reproducir flujo y abrir en el editor.
- Contenido de cada patrón: ficha rápida (complejidad, costo, latencia), problema, solución, consejo, cuándo usarlo y evitarlo, componentes, flujo, notación eUML, relacionados.
- **Copiar para IA:** copia la página como Markdown lista para pegar en un asistente; también se puede copiar solo la notación o ver el Markdown.
- Enlace directo por patrón: en el sitio real cada patrón tiene su página, `/patrones/p-01` (en el kit era `#p-01`), y su Markdown en `/patrones/p-01.md` para dárselo directo a un asistente.
- Preferencia general: la documentación debe ser rica en funciones y atractivos visuales.

## 9. Movimiento

Idea de origen: el video `Screen_Recording_20261018_143842_X.mp4` (un paper con un loop animado). El movimiento sale del trazo, sin color ni brillos. Siempre es opcional.

- **Capas activables:** gestos de símbolos, paquetes en conectores y atenuar lo inactivo.
- **Modos:** flujo narrado (paso a paso, foco con esquinas de plano, texto resaltado como marcador, medidores de tokens y latencia) y todo a la vez (todo animado, nada atenuado).
- Respeta la preferencia de reducir movimiento.

### Gesto por símbolo

| Símbolo | Gesto |
| --- | --- |
| Actor | Se balancea |
| Usuarios | Las líneas aparecen, como escribiendo |
| CLI | El cursor parpadea |
| App web | Los indicadores de carga se encienden en secuencia |
| App móvil | Vibra |
| Tienda | El toldo se mece |
| Servicio | Las pestañas se acoplan |
| Base de datos | Los datos corren por los anillos |
| Cola | Los mensajes avanzan |
| Almacenamiento | La carpeta se entreabre |
| Paquete | La tapa se levanta |
| Identidad | La cerradura late |
| CDN | El globo gira |
| Servicio externo | Flota a la deriva |
| Canal de mensajes | Llega una respuesta |
| Job programado | La manecilla da la vuelta |
| Agente | Parpadea y la antena late |
| LLM | Los pines transmiten |
| Tool | La llave gira |
| MCP | El conector entra y sale |
| Orquestador | Las ramas se encienden una a una |
| Prompt | Se escribe la instrucción |
| Memoria | Las capas se apilan |
| Pipeline RAG | La lupa recorre los documentos |
| Índice vectorial | Los puntos se reordenan |
| Embeddings | Las celdas cambian de valor |
| Fuente de conocimiento | Se pasa la página |
| Guardrail | La pluma se levanta y baja |
| Evaluador | Se marcan las casillas |
| Humano en el loop | Aparece la aprobación |

### Paquete por conector

| Conector | Paquete |
| --- | --- |
| Llamada síncrona | Cuadro sólido |
| Webhook | Cuadro hueco |
| Acceso a datos | Pulso que va y viene |
| Evento | Tres puntos huecos en ráfaga |
| Hacia terceros | Rombo |
| Publicación | Caja |
| Llamada a tool | Chevrón |
| Recuperación | Documento |
| Stream | Fila de tokens |
| Delegación | Doble chevrón |

## 10. Notación textual (propuesta pendiente de validar)

Formato de texto para que un asistente de IA lea o modifique una arquitectura y, más adelante, para que el editor la convierta en diagrama:

```euml
patrón "Agente con tools" {
  categoría: agentes
  notación:  eUML 0.3

  actor      usuario
  ai:agent   agente
  ai:tool    buscar
  ai:mcp     mcp-crm

  usuario -> agente : "pide"
  agente -tool-> buscar : "tool_use"
  agente -tool-> mcp-crm
}
```

**Decidido (24 oct 2026):** la notación textual **no** es el formato de archivo. Es la importación y exportación del modelo: "pegar desde IA", "copiar para IA" y la pestaña de notación. No guarda posiciones. El formato de archivo es el documento JSON de la sección 13. La generación desde el modelo ya existe (`toNotation` en `@euml/core`); el parser sigue pendiente hasta validar la sintaxis.

## 11. Logo

Exploración completa en `showcase/logo.html`, publicada en https://claude.ai/artifact/9o4LqXuiDPxYz6y6aNwrLX. Cada variante tiene un número que no cambia entre rondas.

**Logo en uso (31 oct 2026):** la ficha 159 de `showcase/logo-iso.html` (el nodo que piensa); detalle más abajo. **Antes (24 oct 2026):** la variante 113. Es la E de nodos de la 111 (tronco con punto de unión y tres ramas que terminan en anillos) con la hoja cuadriculada y la entrada punteada de la 93, dentro del contenedor oscuro de ícono de app. Cada línea usa un tipo de conector de eUML, de lo más ligero a lo más firme: entrada punteada, rama de abajo con raya corta (publicación), barra del centro con raya larga (terceros) y rama de arriba sólida (llamada).

| Archivo en `brand/` | Uso |
| --- | --- |
| `euml-icono.svg` | Ícono fijo (sigue el tema del sistema); el favicon del sitio y del editor salen igual |
| `euml-icono-animado.svg` | Ícono con parpadeo y antena; barra del editor |
| `euml-avatar.png` | Avatar de 512 px para npm y GitHub |
| `euml-logo.svg` | Ícono con "eUML", fondo claro |
| `euml-logo-oscuro.svg` | Ícono con "eUML", fondo oscuro |

Siempre se usa con todo el detalle, también a 16 px: el usuario pidió no usar una versión simplificada. Junto al ícono, la palabra va al revés que en el hero: "e" en gris y "UML" en tinta. El contenedor es oscuro en los dos temas. La pila de capas (31, 32 y 29) quedó descartada.

**Cambio de dirección (31 oct 2026):** el usuario encontró el nombre repetido (ícono E, palabra y título del hero dicen lo mismo) y el 113 demasiado detallado frente al resto del sitio, que es plano. Decidido y aplicado en `apps/web`:

- El nombre escrito es el logo principal y va igual en todos lados: "e" en gris y "UML" en tinta, como en el pie (barra, hero, pie, editor y lockups de `brand/`). El usuario lo pidió así el 31 oct 2026 después de probar la versión inversa.
- En la landing la barra muestra solo el ícono; el nombre aparece con un fundido cuando el título del hero sale de pantalla (`wordmark="scroll"` en `Base.astro`). En las demás páginas va ícono y nombre.
- El pie ya no repite ícono y nombre arriba: queda la descripción y el borrador, y el "eUML" gigante cierra la página.
- El ícono queda para favicon, editor, npm y redes, y se busca uno más simple: ronda 15 (fichas 114 a 121) en `showcase/logo.html`, de dos o tres piezas con un solo grosor. Pendiente que el usuario elija.
- En prueba (31 oct 2026): el usuario pidió probar la 34 (De plano a dibujo). Estuvo a prueba en la barra del sitio (animada; luego se reemplazó por la 154 y se borró el archivo) y como favicon (`apps/web/public/favicon.svg`, versión fija con colores para claro y oscuro). `brand/` y el editor siguen con el 113. Ronda 16 (fichas 122 a 128) en `showcase/logo-iso.html`: la 34 redibujada con el kit de las láminas de la landing. El usuario dijo que se ve mejor pero sin mucho sentido, y pidió ideas más ingeniosas con el robot o los nodos con botón de la lámina "El plano": ronda 17 (fichas 129 a 135) en la misma página, cada una con su significado escrito. Luego pidió cosas más experimentales: ronda 18 (fichas 136 a 142) en la misma página. Le gustó la 137 (el nodo que piensa: nodo de la lámina con visor de robot y antena), pero aplastada; pidió más tierna sin llegar a kawaii y con guiños al tema que no se pierdan en chico: ronda 19 (fichas 143 a 148). Eligió la 145 (orejas de componente) pero la sintió alta y quiso otra cosa en la oreja, con parpadeo simple o antena animada: ronda 20 (fichas 149 a 153), caja a 80 % de su lado. Eligió la 152 (comillas en el costado, parpadeo y antena) pero las comillas no lo convencen: ronda 21 (fichas 154 a 158) cambia solo el detalle del costado.
- **Elegido (31 oct 2026): la 154, el nodo que piensa** (cubo de la lámina con visor y ojos, botón con antena y comillas ‹ › de estereotipo en relieve en el costado; parpadeo simple y antena que se balancea). Al reducirlo se empastaba porque las caras del kit usan trazo fijo en pantalla; la ficha 159 le da óptica por tamaño: trazo proporcional (2.6 px en grande, 1.55 a 32 px, 1.25 a 16 px), sin sombra ni relieve fino entre 36 y 43 px, y de 35 px para abajo solo caja, visor más alto con ojos y antena (sin comillas ni botón). Está en la barra del sitio (`apps/web/src/components/logo-bot.svg`, 30 px, animado) y en el favicon (`apps/web/public/favicon.svg`, fijo, colores para claro y oscuro). Ambos salen de `exportLogo()` en `showcase/logo-iso.html`. Ya está también en `brand/` (íconos fijo y animado, lockups claro y oscuro, avatar PNG de 512 px para npm), en el favicon y la barra del editor. Todo se regenera con `brand/export.js`, que necesita playwright-core (instrucciones en el archivo).

Preferencias registradas durante la exploración:

- Favoritas en el camino: 01 Componente, 02 Marcas de foco, 05 Bloque isométrico, 08 En movimiento, 11 Contorno.
- Descartadas: 04 La "e" es el componente, 07 Sello, 22 Cubo que gira, y la ronda 3 en general (09 a 13) no aportó.
- Ronda 6 (24 oct 2026): le gustaron el plano punteado (34), el tronco con unión (33) pero sin animación, el recuadro de selección del editor (36) y el contenedor oscuro de ícono de app (37).
- Ronda 7 (24 oct 2026): **la pila de capas queda descartada**; se ve pesada, sobre todo en tema oscuro. Las propuestas nuevas (41 a 50) son planas y usan solo tinta y hoja, sin grises de relleno. La tabla de arriba sigue vigente hasta elegir un reemplazo.
- Rondas 7b a 10 (24 oct 2026): la línea elegida es la E de nodos (51): tronco con punto de unión y ramas que terminan en nodos, dentro del contenedor oscuro de app. Pidió que no parezca tridente ni racimo a tamaño chico (de ahí la óptica por tamaño: en 32 y 16 px se quitan los nodos), que lleve más identidad de plano, UML y dibujo (ronda 9), y que no sea simétrica de arriba abajo, porque la simetría perfecta le quita carácter (ronda 10).
- Rondas 11 a 13 (24 oct 2026): no le gustan los cuadros en las puntas ni las puntas de UML de la ronda 12. Favoritas hasta ahora: 57 y 68 en tamaño grande, 61, 63, 66 y la entrada punteada de la 48. La ronda 13 (91 a 98) las combina: entrada en plano punteado que se une en un punto y sale como la E de nodos.
- Animaciones: prefiere rebote a desvanecido; no le gustan las líneas que se funden en un trazo grueso ni las capas demasiado delgadas.

**Archivos:** los SVG listos para usar están en `brand/` y se regeneran desde la página con `node brand/export.js showcase/logo.html brand`; después se copia `euml-icono.svg` como `favicon.svg` de `apps/web/public` y `apps/editor/public`. El ícono no lleva texto y funciona como `<img>`; los lockups usan Plex Sans Condensed por `@import` para "UML", así que para impresión hay que convertir la palabra a trazos.

## 12. Archivos del repositorio

- `apps/web`, `apps/editor`, `packages/*`: la implementación (ver la sección 13).
- `scripts/extract-symbols.mjs`: copia los símbolos del kit a `packages/svg` como árboles SVG (`pnpm symbols`).
- `showcase/index.html`: kit visual, editor, patrones y movimiento (una sola página). Sigue siendo la referencia visual.
- `showcase/logo.html`: exploración del logo con todas sus variantes.
- `brand/`: logos exportados en SVG y el script `export.js` que los genera.
- `doc/decisiones.md`: este documento.
- `research/`: especificaciones de UML de OMG y capturas de referencia.
- Imágenes `*-2x.png` y captura: referencias de refactoring.guru (inspiración, no se copian).
- `2293be2d-c152-42d6-936e-bf46d64ca66c.png`: diagrama de Hyper Hub que dio origen al estilo.
- `runtime.docx`, `ideas.docx`: notas del producto.

## 13. Arquitectura y stack

Decidido el 24 de octubre de 2026.

### Web y editor separados desde el inicio

Son dos apps con dos despliegues: el sitio en `euml.dev` y el editor en `app.euml.dev`. Tienen necesidades opuestas: el sitio vive de SEO, carga rápida y contenido que se publica poco a poco; el editor es una app pesada que corre toda en el navegador. Lo que comparten (modelo, símbolos, patrones, tokens) vive en paquetes, para que un diagrama se vea igual en los dos lados.

Cómo se comunican, sin compartir dominio ni almacenamiento:

- **Abrir un patrón:** `app.euml.dev/?patron=p-01`. El editor descarga `euml.dev/patrones/p-01.json`, que la web genera al compilar, y lo valida con el esquema. La web es la única fuente de los patrones publicados: publicar o corregir uno solo despliega la web, y el editor no crece con cada patrón. La web responde esos JSON con CORS (`apps/web/vercel.json`); en desarrollo, Vite los reenvía al dev server de la web. `euml.dev/patrones/index.json` lista los patrones publicados.
- **Abrir cualquier diagrama** (link compartido, panel interactivo de la web): `app.euml.dev/#d=...`, el documento comprimido en la URL, como Excalidraw. Va en el hash, así que no llega a ningún servidor.
- **Con cuentas** (etapa 4): el diagrama se guarda en la base de datos y se abre por su id.

### Monorepo

pnpm workspaces y Turborepo. Los paquetes internos se consumen como TypeScript directo, sin paso de compilación.

| Carpeta | Qué es | Stack |
| --- | --- | --- |
| `apps/web` | Landing, documentación y galería de patrones | Astro, MDX |
| `apps/editor` | El editor | Vite, React, Zustand, Immer |
| `packages/core` | Esquema del documento, catálogo del perfil, notación textual, links | TypeScript, Zod |
| `packages/svg` | Geometría, dibujo a un árbol SVG, texto y DOM, exportación (sección 16) | TypeScript, sin framework |
| `packages/react` | `<Diagram>`, `<Legend>`, `<Icon>` y movimiento sobre `@euml/svg` | React |
| `packages/patterns` | Diagramas de los patrones publicados; solo lo importa la web | JSON validado con el esquema |
| `packages/tokens` | Colores claro y oscuro, IBM Plex local | CSS |

### Por qué este stack

- **Astro para el sitio.** Genera HTML estático: cada página de patrón sale con su diagrama como SVG dentro del HTML y sin JavaScript, así que se indexa y carga al instante. MDX permite escribir la documentación de cada patrón como texto con componentes. Las partes interactivas (zoom, reproducir flujo, copiar para IA) se activan como islas solo donde hacen falta.
- **React para el editor y el sitio, sin atar el dibujo a React.** El dibujo vive en `@euml/svg` (sección 16); `<Diagram>` de `@euml/react` lo traduce, y lo usan Astro al compilar (sin JS en la página) y el editor con eventos. La exportación usa `@euml/svg` directo. React tiene el ecosistema más amplio para lo que viene (paneles, atajos, colaboración). Next.js no aporta aquí: el editor no necesita servidor y el sitio es estático.
- **Render propio en SVG, no React Flow ni tldraw.** La exportación debe salir limpia como en StarUML, las animaciones salen del trazo y los símbolos son del kit. Con SVG propio, exportar es serializar. React Flow mezcla HTML y SVG, y tldraw impone su propio estilo y modelo. El costo es escribir la selección, el arrastre y el enrutado, que ya existen en el prototipo.
- **Zustand e Immer.** Estado simple sin ceremonia; Immer hace cada cambio inmutable, lo que da deshacer y rehacer guardando versiones del documento.
- **Zod.** Un solo esquema valida archivos, links y patrones y genera los tipos de TypeScript.
- **Vite.** Arranque instantáneo en desarrollo y build estático para el editor.
- **Backend en la etapa 4:** Supabase (auth, Postgres con RLS, storage para miniaturas) y Stripe para el plan Pro. Hasta entonces el editor guarda en el navegador.
- **Hosting en Vercel:** un solo repo y dos proyectos de Vercel conectados a él: `euml-web` (Root Directory `apps/web`, dominio `euml.dev`) y `euml-editor` (Root Directory `apps/editor`, dominio `app.euml.dev`). Vercel salta el proyecto que no se ve afectado por un push: un patrón nuevo solo construye la web; un cambio en `core`, `svg` o `react` construye los dos. Las dos apps son estáticas y no usan funciones serverless ni edge, así que caben en el plan Hobby. Hobby es solo para uso no comercial: al cobrar el plan Pro de eUML hay que pasar a Vercel Pro (o mudar a Cloudflare Pages, que permite uso comercial gratis). El webhook de Stripe puede vivir en una Edge Function de Supabase.
- **Contenido en el repo, sin CMS.** Cada patrón es un JSON en `packages/patterns` y un MDX en `apps/web/src/content/patrones`. Cada cambio tiene vista previa en Vercel e historial en git. Si algún día escriben personas que no programan, se conecta un CMS a Astro sin tocar el editor.

### Formato del documento

Modelo y vista separados, como StarUML. `model` dice qué existe (elementos con su estereotipo, conectores, zonas y qué contienen) y `views` dice dónde se dibuja (posiciones, puntos de paso, tamaño de zonas). Un elemento puede aparecer en varias vistas; por ahora el editor usa una sola (`main`), pero el esquema ya admite más. La notación textual se genera desde `model` (sección 10). Esquema en `packages/core/src/schema.ts`.

### Versiones

Node 22.22 o más reciente. Astro está fijo en 7.4.1 porque 7.4.2 pide Node 22.23.4; al actualizar Node se puede subir. TypeScript 6 (no 7) porque `@astrojs/check` aún no admite la 7.

### Comandos

- `pnpm dev`: sitio en `localhost:4321` y editor en `localhost:5173`.
- `pnpm build`, `pnpm check`, `pnpm test`.
- `pnpm symbols`: vuelve a copiar los símbolos del kit a `@euml/svg`.

## 14. Lo que ya está construido

Estado al 24 de octubre de 2026, sin desplegar todavía.

### Dibujo compartido (`packages/svg` y `packages/react`)

- Los 30 símbolos salen del kit con `pnpm symbols`; el render dibuja nodos, zonas (con candado en red privada y doble borde en repositorio), conectores con sus puntas, bucle de razonamiento y el recuadro «Key».
- **Enrutado automático**, como en el prototipo: cada conector sale por el lado que mira al otro nodo; los que comparten lado se reparten en puertos; los del mismo tipo que salen juntos de un nodo forman un **tronco con punto de unión**; si dos puertos casi se alinean, se corre uno para evitar un escalón.
- La vista puede fijar **puntos de paso** y la **posición de la etiqueta** de un conector, para diagramas grandes donde la ruta automática no basta. En el editor, mover solo uno de los extremos devuelve el conector a la ruta automática.
- Resaltado de nodos (pasos del flujo), ocultar etiquetas o estereotipos, gestos por símbolo y paquetes por conector.

### Sitio (`apps/web`)

- **Portada:** diagrama del agente con movimiento opcional, tres patrones y el ejemplo completo del asistente de soporte.
- **Especificación** (`/especificacion`): fundamentos, anatomía, símbolos clásicos y de IA, zonas, conectores con su operador, leyenda, notación textual y gramática de movimiento.
- **Patrones:** los 8 del kit, con catálogo filtrable (`/patrones?cat=control`) y documentación en tres columnas con todo lo de la sección 8. Los pasos y la tabla de componentes resaltan el diagrama del panel.
- Tema claro y oscuro (sigue al sistema; el botón "tema" lo fija en este navegador).

### Editor (`apps/editor`)

- Todo lo de la sección 7: herramientas con sus tipos de conector y zona, herramienta fija con el candado, biblioteca con arrastre, propiedades y lista de elementos, leyenda, ayuda de atajos.
- Mover una zona mueve lo que contiene; las zonas recalculan qué contienen al soltar.
- Los ids de los elementos salen del nombre (`base-de-datos`), porque aparecen en la notación textual.
- Exportar: SVG limpio con su leyenda, PNG al doble de resolución, archivo `.euml.json` (también con Ctrl S), copiar la notación y copiar un link con el diagrama dentro.
- Se guarda solo en el navegador; el ejemplo no se guarda hasta que se edita.

### Pendiente

- Cuentas, plan Pro y el aviso al salir sin cuenta (etapa 4).
- Parser de la notación textual para "pegar desde IA" (sección 10, falta validar la sintaxis).
- En el editor: selección múltiple, arrastrar etiquetas y puntos de paso, y zoom con pellizco en pantallas táctiles.
- Escena narrada de movimiento con medidores de tokens y latencia (está en el kit, sección 11; el sitio tiene la gramática y el modo "todo a la vez").

## 15. eUML como librería (propuesta, 24 oct 2026)

Que todo lo que dibuja eUML se pueda usar fuera del sitio y del editor: en una app React, en cualquier página con una etiqueta, en Markdown (docs, blogs, READMEs) y desde la terminal. Es lo que convierte a eUML en un estándar y no solo en una herramienta, como hizo Mermaid.

### Nombre

- La organización `@euml` en npm es nuestra (cuenta `mcortezv`, owner, confirmado el 24 de octubre de 2026): todos los nombres `@euml/*` están protegidos.
- `euml` sin alcance **no se puede publicar**: npm lo rechaza por parecerse a paquetes existentes (`xml`, `esm`, `yaml`, `toml`, `umi` y otros), como protección contra suplantación. Todo se publica bajo `@euml`.
- El nombre "eUML" ya se usó dos veces, sin conflicto directo: un front-end de Boost.MSM para máquinas de estado en C++ (hoy marcado como obsoleto) y eUML2, un plugin antiguo de Eclipse. Afecta un poco la búsqueda, no el uso del nombre.

### Paquetes propuestos

| Paquete | Para qué | Depende de React |
| --- | --- | --- |
| `@euml/core` | Formato del documento, catálogo del perfil, notación textual (generar y leer), links | No |
| `@euml/layout` | Acomodo automático de un modelo sin posiciones (para dibujar desde texto) | No |
| `@euml/svg` | Dibujar a SVG como texto o DOM, en servidor o navegador; exportar | No |
| `@euml/react` | `<Diagram>`, `<Legend>`, movimiento | Sí |
| `@euml/element` | Etiqueta `<euml-diagram>` para cualquier página, incluso desde un CDN | No |
| `@euml/markdown` | Bloques ` ```euml ` en remark, markdown-it, Astro, Docusaurus, VitePress | No |
| `@euml/cli` | CLI con el comando `euml`: `npx @euml/cli render arquitectura.euml -o arquitectura.svg` | No |
| `@euml/tokens` | Colores y fuentes | No |
| `@euml/icons` | Íconos de interfaz (sección 17), como texto SVG o componentes React | Opcional |

El editor no se publica como librería por ahora; es el producto (cuentas, plan Pro). Más adelante podría ser un componente embebible.

### Lo que hoy no está listo (límites reales)

1. **El render depende de React.** **Resuelto el 24 de octubre de 2026 (sección 16).** `packages/render` solo existía como componentes de React; usarlo en una etiqueta HTML, en Markdown o en la CLI obligaría a cargar React y `react-dom/server` (unos 200 kB). Hay que mover el dibujo a funciones puras que generen SVG (`@euml/svg`) y dejar React como capa delgada encima. Es el cambio más importante y conviene hacerlo antes de que crezca más código sobre el render actual.
2. **Dibujar desde texto necesita acomodo automático.** La notación no guarda posiciones (sección 10), así que ` ```euml ` en Markdown o la CLI con un archivo de texto necesitan un motor de layout. Opciones: dagre (MIT, ligero, pensado para grafos dirigidos) o ELK (mejor con zonas anidadas y puertos, pero pesa más de 1 MB y su licencia es EPL 2.0). Además falta el parser de la notación, que espera a validar la sintaxis.
3. **Los paquetes se publican como TypeScript sin compilar.** Funciona dentro del monorepo; para npm hace falta compilar a JavaScript con sus tipos (tsdown o tsup), mapas de `exports` y marcar qué no tiene efectos secundarios.
4. **Los estilos se escapan a la página.** **Resuelto (sección 16).** El `<style>` dentro de un SVG en línea aplica a todo el documento. Hoy las clases van bajo `.euml`, pero los nombres de animaciones (`mbob`, `mflow`) y las variables (`--ink`, `--paper`) son globales y pueden chocar con las del sitio que use la librería. Hay que prefijarlas (`--euml-ink`, `euml-bob`) con valores por defecto, e inyectar los estilos una sola vez.
5. **El ancho de los nodos se calcula con la tipografía IBM Plex.** Si quien usa la librería no carga Plex, los textos no cuadran con las cajas y las rutas. La librería debe incluir las fuentes (su licencia OFL lo permite) o medir el texto en el navegador; en la CLI se mantiene la tabla de anchos.
6. **Los íconos y el catálogo están cerrados.** Un estereotipo desconocido se dibuja como servicio. Una librería va a recibir pedidos de símbolos propios (AWS, Stripe, la empresa). Hay que decidir si el perfil es cerrado o si se pueden registrar símbolos; si se abre, el SVG de terceros debe limpiarse antes de insertarlo para evitar inyección de código.
7. **El movimiento depende de JavaScript.** Los paquetes se mueven redibujando con React en cada cuadro. Para una librería es mejor animarlos con SVG nativo (`animateMotion` o `offset-path`); así funcionan sin JavaScript y hasta en un SVG exportado. Eso habilita "exportar SVG animado", que hoy no es posible.
8. **Zod pesa en `@euml/core`.** Quien solo dibuja no necesita validar. Conviene separar la validación en su propia entrada (`@euml/core/validate`) o usar la versión mínima de Zod.
9. **Versiones del formato.** Los documentos dicen `euml: "0.3"`. Al publicar, cada cambio del esquema necesita una migración y una regla clara: la versión mayor de la librería sigue a la del formato.

### Decisiones pendientes

- **Licencias.** Decidido para `@euml/icons`: MIT (sección 17). Propuesta para el resto: librerías MIT, especificación CC BY 4.0, editor y cuentas cerrados (núcleo abierto). Con MIT, cualquiera puede construir su propio editor encima; es lo normal en este modelo (Mermaid, Excalidraw) y es lo que hace que la notación se adopte.
- **Perfil cerrado o extensible** (punto 6).
- **Motor de layout** (punto 2).

### Orden sugerido

1. ~~Separar `@euml/svg` del render de React y prefijar estilos y variables (puntos 1 y 4).~~ Hecho (sección 16).
2. Compilación y publicación con versiones automáticas (changesets y GitHub Actions con procedencia de npm).
3. Publicar `core`, `svg`, `react` y `element` en 0.x, con una página "Usar eUML en tu código" en el sitio.
4. Parser y layout; después `markdown` y la CLI.

## 16. Dibujo en capas (24 oct 2026)

El dibujo dejó de depender de React. Ahora va en tres capas:

```
documento ──▶ escena ──▶ árbol SVG ──▶ texto (stringify)   exportar, CLI, Markdown, SSR
             geometry     paint         DOM   (toDom)       <euml-diagram>, JS sin framework
                                        React (toReact)     sitio y editor
```

- **`@euml/svg`** (sin dependencias de framework): `geometry` calcula la escena (cajas, rutas, puertos, uniones, leyenda); `paint(doc, opciones)` devuelve un árbol de nodos `{ tag, attrs, children }`; `stringify` y `toDom` lo convierten. `exportSvg(doc)` da el archivo listo, en tema claro y con su leyenda.
- **`@euml/react`**: `toReact` traduce el árbol; `<Diagram>` conserva la misma API de antes. Los eventos van por delegación: un solo listener en el `<svg>` lee `data-node`, `data-edge`, `data-zone` y `data-resize`, así `paint` no sabe nada de interacción.
- **Íconos como datos.** `pnpm symbols` convierte el sprite del kit en árboles; ya no se inserta HTML crudo en ningún destino (cerrado el riesgo de inyección si después se permiten símbolos propios). Los textos y atributos siempre se escapan.
- **Estilos aislados.** Variables `--euml-*` con valores por defecto de especificidad cero (`:where`), tema claro u oscuro según el sistema o fijo con `data-theme`, y animaciones `euml-*`. El sitio y el editor mapean sus tokens a `--euml-*` en `tokens.css`, así su botón de tema también cambia los diagramas.
- **Rendimiento.** Un nodo sin cambios devuelve el mismo subárbol (los elementos son inmutables con Immer) y React lo reutiliza sin compararlo.
- **El editor ya no carga `react-dom/server`** para exportar: se fueron 202 kB.

Cómo se comprobó que nada cambió: antes del cambio se exportaron los 8 patrones y los 2 ejemplos; después, mismo árbol de elementos y 0 pixeles distintos con la misma pila de fuentes. La única diferencia a propósito es la pila de fuentes de respaldo de la exportación, que ahora es la del sitio. Quedan como pruebas: instantáneas del SVG de los 10 diagramas en `@euml/svg`, y en `@euml/react` que React y `stringify` dan exactamente el mismo SVG (también con selección, resaltado y modo editor).

Pendiente de la sección 15: el movimiento con `<animateMotion>` (cambia cómo se ve la animación, va aparte), la etiqueta `<euml-diagram>`, compilar los paquetes para npm, el parser y el layout.

## 17. Íconos de interfaz (25 oct 2026)

Los íconos de la interfaz del editor y del sitio son propios y viven en `@euml/icons`. Antes eran trazos a mano, varios casi iguales a Lucide y sin su aviso de licencia; se redibujaron todos desde cero.

**Estilo:** redondeado y pulido, en la línea de Lucide y SF Symbols. Se probó primero un juego de rectas a 90 y 45 grados con anillos y punteado de plano (propuesta 01) y se descartó por verse genérico. Reglas de la propuesta 02, la que se usa:

1. Todo redondeado: puntas y uniones redondas, esquinas de radio 2.5 a 4.
2. Curvas continuas en los cambios de dirección.
3. El estado activo se marca solo con el fondo del botón; el ícono no cambia. Se probó volverlo sólido al activarse, al estilo de Apple, y al usuario no le gustó. La opción `filled` sigue en el paquete pero el editor no la usa.
4. Peso óptico parejo entre círculos, cuadros y triángulos.
5. Lo propio de eUML solo donde suma: anillo de origen en conectar y paquetes, punteado en zona y duplicar, tipos de línea en la leyenda.

Retícula de 24 y trazo de 1.75. La comparación con los anteriores está en `showcase/iconos-ui.html`.

**Cómo se ajusta un ícono:** cada uno es un archivo en `packages/icons/svg/<nombre>.svg`. Se edita ese archivo y se corre `pnpm icons`, que regenera los datos y los componentes. Clases con significado dentro del SVG: `solid` se rellena con `filled`, `cut` se recorta del relleno y `dot` siempre va lleno. Un ícono nuevo es un archivo nuevo con las mismas reglas. Mientras el paquete esté en 0.x los dibujos pueden cambiar sin aviso; desde 1.0, cambiar un dibujo es una versión menor y renombrar o quitar un ícono es mayor.

**Uso:** `iconSvg('connect', { size: 18 })` da el texto SVG (Astro, HTML); `import { Connect, Icon } from '@euml/icons/react'` da componentes al estilo de Lucide, con `size`, `strokeWidth`, `color` y `filled`.

**Licencia:** MIT, para que se adopten y el nombre circule, como pasó con Lucide. El valor de eUML está en el editor, el perfil y la IA, no en los íconos. El nombre eUML y el logo no entran en la licencia: son marca. Conviene registrar la marca antes del lanzamiento.

## 18. Compatibilidad con UML y biblioteca por diagrama (25 oct 2026)

**Meta:** que cualquier diagrama UML se pueda hacer en eUML como lo pide el estándar, y que el perfil lo extienda con símbolos, perspectivas y niveles de abstracción sin romper esa compatibilidad. El inventario completo, con cada símbolo dibujado en el estilo de eUML, está en `showcase/uml-catalogo.html`.

**Tres capas:** UML estándar (metaclases de la OMG), perfil eUML (estereotipos sobre esas metaclases, hoy 30) y perfiles extendidos (los que registre el usuario). Un elemento estereotipado se puede mostrar de cuatro formas, como permite UML: ícono, caja con decoración, caja con etiqueta o sin marca. Cambiar de forma no toca el modelo.

**Estilo de los símbolos UML:** cajas de radio 3 con renglones de 11, 4.5 de margen por compartimento y 6 a los lados; encabezado centrado con estereotipo gris y nombre en negritas, miembros a la izquierda, todo en Plex Sans; sombra de contacto. Sin relleno: clase, interfaz, enumeración, objeto, componente, paquete, caso de uso, estado, límite del sistema y el frente de los nodos. Con relleno gris suave: robustez, línea de vida, acción, decisión, nodo de objeto y los estados internos. Los nodos 3D llevan la cara de arriba y el lateral sombreados, con 6 de profundidad. Inicio, fin y la barra de fork van en gris con contorno, no en negro, y las líneas del fork son punteadas. El rombo de decisión es un cuadrado girado. El caso de uso crece con su texto: renglones de 20 caracteres como máximo y el óvalo calculado para que el texto quepa en su rectángulo interior.

**Ruta:** fase 1 relaciones y clases, fase 2 las cuatro presentaciones con componentes, puertos y nodos estándar, fase 3 robustez y casos de uso, fase 4 secuencia, fase 5 actividad y estados, fase 6 perfiles propios.

**Biblioteca del editor:** el lienzo no se limita por tipo de diagrama (a diferencia de StarUML); los tipos solo filtran la biblioteca. Cada elemento del catálogo declara su origen (`uml`, `euml`, `ai`, `ext`), su tipo (seis grupos amplios: personas y clientes, servicios e infraestructura, datos, agentes e IA, UML y zonas) y los diagramas donde se usa. El panel tiene buscador (nombre, estereotipo, metaclase y descripción) y, a su lado, dos botones con ícono que abren listas cortas: tipo de diagrama y origen. Lo elegido aparece como chip para quitarlo; se recuerda en el navegador. Los diagramas sin elementos aparecen como "pronto". Panel de 300 px (igual que la isla del título), cuatro columnas, grupos fijos y barra de desplazamiento propia que flota sobre el contenido. El editor no usa controles nativos del navegador: selector, interruptor, menú y barra están en `apps/editor/src/ui.tsx`.

**Fase 1 hecha (25 oct 2026):** clase, interfaz, enumeración, tipo de dato y objeto son elementos `uml` con forma de caja (`shape: 'classifier'` en el catálogo) y compartimentos editables (`attributes`, `operations`, `literals`, uno por renglón, más `abstract`). Siete relaciones UML como tipos de conector: asociación (`-assoc-`), asociación dirigida (`-->`), agregación (`--o`), composición (`--*`), generalización (`--|>`), realización (`..|>`) y dependencia (`-dep->`); la decoración siempre va en el extremo de destino. Las de asociación admiten `fromEnd` y `toEnd` para multiplicidad o rol. En el lienzo las cajas reciben los conectores en el borde mismo; en el editor se mezclan con los íconos del perfil sin restricción. La notación escribe los miembros entre llaves y los extremos entre comillas: `linea "1..*" --* "1" pedido`. La página de especificación del sitio sigue documentando solo el perfil eUML.

**Fase 2 hecha (25 oct 2026):** la vista tiene `presentation` (`icon`, `decoration`, `label`, `none`) y cada nodo puede cambiarla con su propia `presentation`; sin valor es ícono, así que los diagramas que ya existían se ven igual. Fuera del ícono, cada símbolo toma la forma de su metaclase: Component con el glifo de componente, Artifact con la hoja, Node como caja 3D (cara de arriba y lateral sombreados, 10 de profundidad), Package como carpeta e Interface con «interface» aunque vaya sin marca. Decoración pone el ícono del perfil en pequeño arriba a la derecha y escribe el estereotipo; etiqueta escribe el estereotipo con el glifo de la metaclase; sin marca deja solo el nombre. El actor siempre es el monito de UML fuera del ícono, y sin marca pierde «actor». Nuevo conector `assembly` (`-()-`): bola y enchufe a medio camino del tramo más largo y un puerto en cada extremo; la etiqueta nombra la interfaz. En el editor se elige en el panel del diagrama y, por símbolo, en sus propiedades. Un diagrama acomodado para íconos queda más apretado con cajas, porque son más anchas.

**Íconos para los elementos UML (25 oct 2026):** a pedido del usuario, los elementos del estándar también tienen ícono eUML (`packages/svg/src/icons.uml.ts`, retícula de 64 y rellenos del kit) y se ven como ícono en la presentación de ícono, con su palabra clave debajo («class», «interface»). La caja con compartimentos aparece en decoración, etiqueta y sin marca. Un diagrama de clases que se quiera ver como tabla se pone en "Sin marca".

**Fase 3 hecha (25 oct 2026):** boundary, control y entity (extienden Class; fuera del ícono, caja con su estereotipo), caso de uso (UseCase; fuera del ícono, óvalo que crece con el texto en renglones de 20), nota (Comment; siempre con la esquina doblada y el texto en renglones de 28, en todas las presentaciones) y la zona `subject` para el límite del sistema (borde en tinta). Conectores nuevos: `include` (`-include->`) y `extend` (`-extend->`), punteados con flecha abierta, que escriben «include» o «extend» si no llevan etiqueta, y `anchor` (`..`), punteado gris sin flecha para unir una nota. Nuevos grupos en la biblioteca: "Análisis y casos de uso" y "Anotaciones".

**Fase 5 hecha (25 oct 2026):** acción (caja de radio 12, alto mínimo 40), nodo de objeto y estado (radio 10, con el compartimento "actividades internas") como cajas UML con ícono propio en la presentación de ícono. Inicio, fin, fin de flujo, decisión (cuadrado girado), fork o join e historial son nodos de control (`shape: 'pseudo'`): su forma UML se dibuja igual en todas las presentaciones, en gris con contorno y sin nombre; los conectores entran al fork siempre por arriba o por abajo. Zonas nuevas: `partition` (carril con encabezado), `composite` (estado compuesto, radio 14) y `fragment`. Conectores nuevos: `flow` (flujo de control) y `transition`, ambos con punta abierta y la guarda o el evento en la etiqueta.

**Fase 4 hecha (25 oct 2026):** la vista tiene `kind` (`free` o `sequence`). En una secuencia los participantes van en una fila (se ignora su y), cada uno con su línea de vida punteada, y los conectores son mensajes de arriba hacia abajo según `order` (sin valor, en el orden en que se crearon), uno cada 46. Una llamada (`sync`, `tool`, `delegate`, `navigation`, `create`) activa a quien la recibe hasta su `reply` de vuelta; sin respuesta, un tramo corto. El mensaje a sí mismo hace un lazo. `destroy` en el elemento termina su línea con una X después de su último mensaje. Los fragmentos alt, opt, loop y par son la zona `fragment` (título en la pestaña y guarda al lado). Conectores nuevos para mensajes: `async`, `reply` (punteada) y `create` («create»); los del perfil eUML también sirven como mensajes. En el editor: tipo de lienzo en el panel del diagrama, "Antes" y "Después" para mover un mensaje y "Termina con una X" en el participante.

## 19. Estado y próximos pasos (25 oct 2026, cierre de sesión)

Nada de lo de esta sesión tiene commit todavía; el último commit es 1e458c2. El monorepo, `@euml/icons`, las fases UML y los paneles nuevos están solo en el árbol de trabajo. `pnpm check` (7 tareas) y `pnpm test` pasan.

**Cómo correrlo:** `pnpm dev` levanta el sitio en 4321 y el editor en 5173. `pnpm icons` regenera los íconos de interfaz desde `packages/icons/svg/`; `pnpm symbols` copia los símbolos del kit a `packages/svg`.

**Hecho en esta sesión**
- Logo 113 en uso (sección 11) y favicons.
- `@euml/icons`: 47 íconos de interfaz propios, redondeados, MIT (sección 17).
- Compatibilidad UML, fases 1 a 5 (sección 18): clases y relaciones, cuatro presentaciones, robustez y casos de uso, secuencia, actividad y estados. Los elementos UML tienen ícono eUML y su forma UML fuera del ícono.
- Biblioteca: buscador, botón de tipo de diagrama, botón de origen, chips de filtros activos, seis grupos, cuatro columnas, 300 px.
- Paneles sin controles nativos: `apps/editor/src/ui.tsx` (Select, Menu, MenuItem, Switch, PresentationPicker, Section, ScrollArea).

**Páginas de referencia (artefactos privados)**
- Catálogo UML de eUML (inventario, estado y estilo de cada símbolo): https://claude.ai/artifact/W3Zwuiw15UkjpUqJ73LVbo, fuente `showcase/uml-catalogo.html`.
- Íconos de interfaz: https://claude.ai/artifact/W8Wxf6EuM9NkkSsjL5VeBK, fuente `showcase/iconos-ui.html`.
- Logo: https://claude.ai/artifact/9o4LqXuiDPxYz6y6aNwrLX, fuente `showcase/logo.html`.

**Pendiente**
1. Hacer commit de todo (el usuario no lo ha pedido aún).
2. Fase 6: perfiles propios (estereotipos con metaclase base, ícono y reglas; limpiar el SVG de terceros antes de insertarlo). Activa el origen "Extendidos" de la biblioteca.
3. Sueltos de UML: restricción y clase de asociación; enlaces entre objetos; anidar un entorno de ejecución dentro de un nodo; en secuencia, que el fragmento se ajuste a sus mensajes y que el participante creado baje a la altura de su «create».
4. Acomodo automático (sección 15): un diagrama hecho con íconos queda apretado al pasarlo a cajas UML.
5. Notación: parser de la notación textual (hoy solo se genera) y documentar en el sitio la parte UML (la página de especificación solo cubre el perfil eUML).
6. Backlog previo: `<animateMotion>`, `<euml-diagram>`, compilar y publicar los paquetes bajo `@euml` (el usuario corre `npm publish` con su OTP), decisión de licencia del resto (propuesta: librerías MIT, especificación CC BY 4.0, editor cerrado), registrar la marca eUML.
7. Revisar en el navegador real lo que solo se vio en capturas: guiones en etiquetas largas de la biblioteca ("Almacenamiento") y el favicon.

**Forma de trabajo acordada:** cuando el usuario pide ajustar un elemento, se cambia solo ese elemento, nunca una regla compartida que mueva a los demás. Antes de entregar algo visual se revisa con una captura (Chrome headless con GPU, ver CLAUDE.md global del usuario).

## 20. Footer del sitio (28 oct 2026)

Inspirado en los pies de Hyper Hub y Orwel (marca, columnas de enlaces, barra inferior y el nombre gigante al cierre), pero con piezas de eUML en lugar de partículas. Exploración en `showcase/footer.html` (fichas 01 a 08); el usuario eligió la **07**.

- Columnas: Notación (especificación y sus secciones), Patrones (los primeros cuatro y el total, salen del contenido), Herramientas (editor e índice JSON). Sin GitHub, npm ni redes hasta que haya enlaces reales.
- Cierre: "eUML" con los colores de la barra superior ("e" en gris, "UML" en tinta), apenas cortado por el final de la página, sobre la cuadrícula del lienzo del editor y con cotas de plano (ancho del nombre, cap 0.70, altura x).
- Entrada: el nombre se traza como en un plotter, se rellena y luego se dibujan las cotas con el número contando. Con `prefers-reduced-motion` aparece terminado.
- Puntero: guías ajustadas a la cuadrícula con coordenadas, y la letra debajo se selecciona con el halo del editor y su ancho.
- Temas: en claro el desvanecido es menor y cuadrícula y cotas suben un tono, para quedar al nivel del oscuro. Descartados: conectores horizontales con paquetes (no le gustaron) y el panel siempre oscuro (08).
- Código en `apps/web/src/components/Footer.astro`.

## 21. Landing: storyboard (29 oct 2026, borrador)

El estilo que resultó de esta sección quedó como estándar para patrones y secciones nuevas en `doc/estilo-landing.md`.

Orden definido por el usuario. La salida del hero usa la misma línea fina que las demás secciones, difuminada hacia la cola del diagrama que se sale del hero (31 oct 2026; antes era una escala de dibujo técnico con marcas y números). Prototipo en `showcase/hero.html`. Las demás secciones se dividen con la misma línea fina del footer, de borde a borde (30 oct 2026). Rechazado: la etiqueta de marco de UML 2.5 con esquina en pico como título de sección y la línea vertical bajo ella.

1. **Hero.** El sistema rodea al mensaje (prototipo aprobado, sin cuadrícula de fondo).
2. **Contexto.** eUML como extensión de UML para soportar estándares nuevos y capas de abstracción que en UML no se podían dibujar, no quedaban claras o estaban muy restringidas. **Rehecha (31 oct 2026):** ya no se presenta como comparación ni como limitación de UML. Es una lámina isométrica en V al estilo de refactoring.guru (kit de `showcase/ilus/kit.js`): tu sistema enredado arriba a la izquierda, la máquina de la notación abajo al centro y el plano ordenado arriba a la derecha, con bandas animadas. El título «UML, extendido para los sistemas de hoy», la descripción (extensión del estándar UML 2.5 para dibujar los sistemas actuales por capas de abstracción) y los botones van arriba y centrados, como el título de una lámina (dentro de la abertura de la V se veía cargado); los tres puntos numerados en las esquinas libres, colocados con coordenadas de la escena para no encimarse. Cierra con la cinta de estándares en movimiento (14 conceptos, en un solo renglón de etiqueta). Las otras tres propuestas (anatomía, capas, tarjetas) quedan en `showcase/contexto.html`.
3. **Catálogo de símbolos.** Prioridad alta y mucho trabajo: que no sea repetitivo y que no genere las inconsistencias típicas de un catálogo; incluye clases y UML clásico. Los conectores no van en la página inicial.
4. **Patrones.** No solo de IA, aunque la IA tiene prioridad implícita. Aquí van las ilustraciones isométricas al estilo de refactoring.guru con la identidad eUML (validación en `showcase/isometrico.html`). **Rehecha (31 oct 2026):** el patrón elegido se muestra como lámina: propósito y botones (abrir en el editor, copiar para IA) a la izquierda, la escena isométrica del hub al centro, y a la derecha los tres pasos numerados con la notación eUML del patrón. Debajo, las cuatro tarjetas de escena de `showcase/hub-patrones.html` (P-01 a P-04) cambian el patrón; avanzan solas con barra de progreso hasta que se elige una. Los que vienen (P-05 a P-08 y los clásicos) van en una línea de «Por venir». Sustituye a la lámina anterior con índice de patrones.
5. **Herramienta de desarrollo.** El MCP futuro para conectar con Claude y que haga los diagramas de tu código, el tipo de extensión de UML que usamos y de ahí las librerías de npm; abierto y lo que viene. **Rehecha (31 oct 2026):** encabezado a dos columnas (el centrado no le gustó) y la terminal de Claude Code con su ancho de siempre (mitad y mitad). A su lado, el diagrama arranca con la v1 ya dibujada (6 nodos) y Claude la actualiza con lo que hay en el repo hasta 13 nodos con la zona de pagos; el diagrama es el mismo sistema del hero en una distribución compacta renderizada con el motor (seis columnas y tres filas) para que se lea más grande. Cada paso se ve como en el editor: recuadro de selección punteado con manijas y la cuenta «+N nodos», íconos que aparecen con rebote y conectores que se trazan. Terminal y diagrama los une un solo conector fijo de tipo stream (puntos gruesos que corren y paquetes que aceleran mientras trabaja una tool); ya no salta de renglón en renglón. Abajo, tres columnas parejas: la extensión (estereotipo y metaclase), las librerías abiertas (MIT y CC BY 4.0) y la hoja de ruta como lista de estados (sin «Perfiles propios»).
6. **Planes y modelo enterprise.** El usuario los define después. **Rehecha (31 oct 2026):** cada plan sigue siendo una clase UML («plan», atributos con lo que incluye, operaciones como botón y flechas de generalización «hereda de»), ahora con una escena isométrica arriba: un plano propio (Gratis), un equipo alrededor del plano (Pro, recomendado, encabezado en tinta) y la empresa con servidor y candado del MCP privado (Enterprise). La nota «Hablemos» cuelga de Enterprise como nota UML.
7. **Llamada final y footer.** **Cierre rehecho (31 oct 2026):** lámina a dos columnas; a la izquierda «El siguiente diagrama lo dibujas tú.», botones y `pnpm add @euml/react`; a la derecha la hoja en blanco como plataforma isométrica con huecos punteados por llenar, una pieza puesta, otra que baja flotando, el cajetín en relieve en la esquina y una persona con lápiz. **Barra y pie homogéneos (31 oct 2026):** la barra superior y las columnas del pie usan el lenguaje del nombre del pie: al pasar el puntero, cada enlace se subraya con una cota de plano (línea con remates); cada columna del pie abre con su rótulo en mono sobre una cota que mide la columna. La barra suma Herramientas, Planes y el botón «Abrir el editor»; el pie suma la columna Proyecto (planes, hoja de ruta, licencias, repositorio) y en Herramientas las librerías npm y el MCP para Claude con marca «pronto».

**En el sitio (31 oct 2026).** La landing aprobada pasó de `showcase/hero.html` a `apps/web`: `src/pages/index.astro` arma la página con `src/landing/body.html` (marcado y plantillas de los diagramas), `src/landing/landing.css` y `public/landing/landing.js`; las cifras del hero y los enlaces al editor salen de `@euml/core` y `editorUrl()`. La barra superior nueva (Especificación, Patrones, Herramientas, Planes, tema y «Abrir el editor», con cotas al pasar el puntero) vive en `Base.astro` y el pie nuevo (cuatro columnas con rótulo sobre cota, créditos como rótulos del lienzo) en `Footer.astro`, así que aplican a todo el sitio. `svg.euml` global quedó sin especificidad (`:where`) para no pisar los tamaños de la landing. Desde aquí, los cambios a la landing se hacen en `apps/web`; el prototipo queda como referencia.

**Hero más bajo (30 oct 2026).** El hero ya no ocupa la pantalla completa: mide el 87% del alto visible (mínimo 800 px, máximo 850 px). El diagrama conserva su tamaño y se ancla arriba; su cola inferior derecha (índice, embeddings, centro de ayuda) se sale del hero y la comparte con la sección de contexto, por eso la regla de salida termina antes de esa cola y el encabezado de contexto va a una columna. El texto suma las cifras del sitio actual (30 símbolos, 14 de ellos para IA, 10 conectores, 6 zonas) con conteo al entrar, y el comando de npm pasa a la fila de los botones para que todo quepa. Vuelve una sola zona punteada, como en el diagrama original, que agrupa dos nodos centrada sobre ellos: «pagos» con Stripe y Postgres (la del loop del agente quedaba descentrada por la flecha de regreso; las etiquetas cobra y SQL pasan a la izquierda de su tramo para no pisar el borde). El resto del sistema sigue sin zonas. El mensaje conserva su posición original a la izquierda (memoria se recorre 40 px a la derecha), se quita el pie «Figura 1» y las secciones ya no llevan la línea vertical bajo la etiqueta de marco; el contenido se alinea con la etiqueta.

**Ajustes del 31 oct 2026:** hero sin animación de entrada (todo visible desde el primer cuadro y los paquetes arrancan a los 400 ms); tarjetas de patrones más verticales con descripción; la sección Herramientas junta las llamadas de inferir en una y sus paneles miden 480 px; la lámina de patrones deja sus tres columnas alineadas arriba (antes centradas a media altura) y la escena recortada al alto común de las cuatro (y de 24 a 564), porque los textos se sentían dispersos; se probaron tres acomodos y el usuario eligió este. Nueva sección Producto entre contexto y símbolos: el Asistente Acme (`EXAMPLES.soporte`, renderizado con el motor en `index.astro`) en un marco de editor con botón "Abrir la demo en el editor" (`?demo=acme`: el editor abre el mismo diagrama y en ese modo no guarda nada, para no pisar lo que la persona tenía), y debajo seis funciones numeradas: editor, exportar, documentación, componentes, especificación y research, cada una con un ejemplo visual hecho con piezas reales (íconos del catálogo y miniaturas del mismo diagrama). Para que el diagrama pese menos, Voyage AI subió a la fila de Postgres, "Servicios externos" se acortó y la leyenda va en el hueco que dejó: `paint` acepta `legendAt` para colocar la leyenda en un punto. El cambio está en los dos archivos del ejemplo (`packages/patterns/src/examples/soporte.euml.json` y `apps/editor/src/example.euml.json`), así que la demo del editor sigue siendo idéntica. Después el usuario pidió venderlo más como editor: el marco es ahora una recreación de la interfaz real (barra con título, herramientas, Exportar y Compartir; biblioteca; propiedades con agente-soporte seleccionado; zoom y deshacer), generada en `index.astro` con los íconos de `@euml/icons` y de la notación, y el acceso a la demo es el aviso oscuro del propio editor, abajo al centro del lienzo ("Esta es una demo del editor. Ábrela y edítala"). El encabezado sigue el estándar (título a la izquierda, descripción corta a la derecha): un botón con nota debajo de la descripción se rechazó por cargado e inconsistente con las demás secciones. El título es "Un editor online para dibujar tu sistema" y el aviso sube y baja sin parar, lento (8 px en 2.8 s), con un latido en su botón al mismo ritmo para invitar al clic; respeta movimiento reducido. Las seis funciones se arman como storyboard: cada cuadro lleva su rótulo de lámina (01 / dibujar ... 06 / publicar) y conectores punteados con etiqueta unen los de cada fila (exporta, describe, define, se cita). Documentación se ve como sitio de docs (índice lateral, ruta, la pieza con su estereotipo y la tabla de sus conectores reales); especificación es un diagrama de perfil UML (estereotipo con ícono que extiende a la metaclase Component); research es una página de artículo completa a escala.

## 22. Ilustraciones de patrones (30 oct 2026)

Reemplaza a la lámina técnica dibujada a mano (`showcase/lamina-tecnica.html`), que quedó descartada por el "efecto Excalidraw": trazo tembloroso mezclado con formas perfectas y achurado. La dirección es un hub de patrones con el enfoque de refactoring.guru, sin copiarlo.

**Archivos.** Kit compartido en `showcase/ilus/kit.js` y `showcase/ilus/kit.css`; catálogo numerado de piezas en `showcase/kit-ilustracion.html` (los números no cambian: las secciones nuevas van al final); escenas en `showcase/hub-patrones.html`; candidatos a mascota en `showcase/mascota.html`.

**Reglas de dibujo.**
- Isométrico con contorno limpio y rellenos planos: cara de arriba la más clara, izquierda media, derecha la más oscura. Sombra de contacto suave.
- El detalle tiene volumen: lo hundido es un hueco con paredes, lo que sobresale es una caja y lo plano se extruye. Nada se pega sobre una cara como calcomanía.
- Grosor jerárquico: silueta de 3, piezas chicas entre 1.4 y 2 según su tamaño. Todo grosor pasa por `--sk` (tema) y `--sl` (grupo escalado con `big()`).
- Monocromo: el protagonista va en el gris más oscuro (`--x`), nunca en tinta sólida, que en oscuro se vuelve blanca.
- Modo oscuro: mismo orden de luz que el claro, caras casi del color del fondo, trazo #dddcd6 al 70 % y sombras suaves. Así se veía bien la lámina en oscuro; caras claras más trazo claro se sentía sobresaturado.

**Personajes.** La persona es de línea simple (cabeza con cara, torso, extremidades de un trazo con articulaciones que doblan bien). El robot es el de caja con visor hundido; el de la lámina quedó descartado como personaje. Los conceptos de eUML se personifican (documento, acción y mensaje con cara, brazos y cuatro ánimos), como vocabulario que se repite en todas las escenas.

**Escenas.** Tarjetas de 320 x 560 que cuentan una historia, no un inventario: contraste de escala, varios elementos chicos, un recorrido que guía la vista de arriba abajo y marcas de movimiento (velocidad, bocanadas, señal, rutas con flecha, grava). Primeras cuatro: la tarea gigante (P-01), el imán del archivo (P-02), la obra (P-03) y la aduana (P-04).

**Pendiente.** Elegir mascota entre ajolote, búho, nodo y pliego; sustituir al robot de caja en las escenas por la mascota elegida; las cuatro escenas restantes; perspectiva libre en vehículos y personajes; una escena grande para el inicio del sitio.

**En pausa (30 oct 2026).** Se detiene el trabajo de ilustraciones para avanzar el hero y la landing. Estado al pausar: hub con cuatro escenas (`showcase/hub-patrones.html`), escenas compartidas en `showcase/ilus/escenas.js`, catálogo de 90 piezas, prototipo de página de patrón al estilo refactoring.guru (`showcase/patron-aprobacion.html`: propósito, problema, solución, analogía, estructura, pseudocódigo, aplicabilidad, implementación, pros y contras, relaciones). Descartados en esta etapa: robots como mascota, el chihuahua y la tira cómica. La mascota sigue sin definirse.

## 23. Planes y precios (31 oct 2026)

Definidos con el usuario. Precios en USD, cobro mensual y sin opción anual.

| | Gratis | Pro Personal, $8 al mes | Team, $12 por usuario al mes, mínimo 2 |
| --- | --- | --- | --- |
| Landing, documentación y librerías | Sí | Sí | Sí |
| Editor completo | Sí | Sí | Sí |
| Guardar | Archivo `.euml` en el equipo de la persona y 3 diagramas en la nube | Nube ilimitada | Nube ilimitada |
| Exportar | Solo `.euml` (y abrir `.euml` en el editor) | PNG, SVG, PDF y `.euml` | PNG, SVG, PDF y `.euml` |
| MCP | Solo con los diagramas que tenga en la nube | Sin límite | Sin límite |
| Compartir y edición en tiempo real | No | No | Sí |

Razones:

- El gratis nunca pierde trabajo: siempre puede guardar el `.euml` en local y volver a abrirlo. Lo que se cobra es lo que corre en el servidor (nube, MCP sobre la nube y colaboración), que es lo único que se puede limitar de forma confiable; las librerías son MIT.
- El nombre es "Team" y no "Enterprise": Enterprise suele implicar SSO, facturación anual y soporte dedicado. Si algún día se ofrece, va aparte como "contáctanos".
- Ideas que el usuario no tomó por ahora: exportar con sello "hecho con eUML" en el gratis, plan anual con descuento, precio regional en MXN y Pro gratis para estudiantes y open source.

**Descripciones y documentación (31 oct 2026, aprobado):**

- **Todos los planes:** escribir una descripción (texto con formato) en elementos, conectores y zonas. Es un campo `description` opcional en el esquema de `packages/core`, así que los `.euml` existentes siguen abriendo igual; se edita en el panel de propiedades.
- **Pro Personal:** exportar la documentación del diagrama en Markdown, HTML y PDF, junto a PNG, SVG y PDF. Se genera del modelo, sin IA: el diagrama arriba, una sección por zona o capa con cada pieza (estereotipo, descripción y conexiones), índice y glosario de estereotipos. Un resumen narrativo con Claude queda como opción futura de pago por su costo por uso.
- **Team:** documentación publicada y viva (un enlace que se actualiza en cada guardado, para quien no usa eUML) y comentarios en el diagrama: hilos anclados a un elemento o a un punto del lienzo, con estado resuelto y menciones. Se guardan en la nube, fuera del `.euml`; los de una pieza borrada quedan archivados. Pueden aparecer en la documentación publicada como sección de decisiones o pendientes.
- Motivo del reparto: generar documentación es un formato de exportación, así que va con Pro Personal; lo que solo tiene sentido en equipo (enlace vivo y comentarios) va en Team.

**Tiempo real (Team):** Yjs para unir los cambios y Cloudflare Durable Objects (PartyServer o y-partyserver) como servidor, un objeto por diagrama. Funciona en el plan gratis de Workers (objetos con SQLite, unas 100 000 solicitudes al día y 5 GB en total, según la documentación consultada el 31 oct 2026) y escala barato. Vercel no mantiene WebSockets, por eso el tiempo real vive en Cloudflare. Alternativas evaluadas: Supabase Realtime (200 conexiones simultáneas y 2 millones de mensajes al mes en el gratis) y Liveblocks (500 cuartos activos al mes en el gratis). Confirmar límites y el cobro de almacenamiento de SQLite al implementar.

**En la landing:** la sección Planes (`PLANS3` en `apps/web/public/landing/landing.js`) muestra los tres planes como clases que heredan: Gratis, Pro Personal (recomendado, escena con una persona) y Team (escena con dos). La nota UML aclara que el `.euml` local se abre en cualquier plan.

## 24. Estructura del sitio, rutas e indexación (31 oct 2026)

Decidido con el usuario:

- **Dominios:** el editor vive en `app.euml.dev` (con `noindex`, porque no tiene contenido que indexar) y todo lo demás bajo `euml.dev`, en carpetas y no subdominios, para concentrar la autoridad del dominio.
- **Rutas en inglés** desde ahora, porque el sitio y la app tendrán traducción con i18n y selector de idioma arriba a la derecha (aún no implementado): `/specification`, `/patterns`, `/patterns/p-01` (más `.json` y `.md`), y vienen `/tools` y `/pricing`. Las etiquetas siguen en español por ahora (Especificación, Patrones, Herramientas, Precios). Los anclas de la landing también: `#tools`, `#pricing`, `#patterns`. El editor acepta `?pattern=p-01` (y `?patron=` por compatibilidad).
- **Navegación:** Especificación (el estándar eUML completo), Patrones (hub; la lámina de patrones de la landing pasará a ser su portada), Herramientas (sección completa con una página por herramienta, pensada también para SEO), Precios (antes "Planes"). El acceso a patrones queda en la barra, en el CTA del hero, en el cierre y en un botón de la sección de contexto.
- **Indexación, hecho:** el hero se genera en el servidor con su `h1` ("eUML: Dibuja tus sistemas con IA como realmente se construyen", con "eUML" solo para lectores y buscadores), cifras y botones en el HTML; `sitemap.xml` y `robots.txt` como rutas propias de Astro (`src/pages/sitemap.xml.ts`, `robots.txt.ts`), alimentados por `@euml/patterns`, sin la integración oficial para no arriesgar compatibilidad con Astro 7.4.1.
- **Hecho después:** la lámina de patrones salió de la landing y es la portada del hub `/patterns` (`src/landing/patterns-lamina.html`, con su título como `h1`), y debajo va "Todos los patrones" con filtros y búsqueda. `landing.js` sirve a las dos páginas y arranca cada parte solo si su sección existe. "Por venir" lista solo los patrones clásicos (P-05 a P-08 ya están publicados, aunque sin escena).
- **Hecho después:** página `/pricing` (`src/pages/pricing.astro`): los planes como clases (la misma lámina animada de la landing), la tabla comparativa completa y preguntas frecuentes, todo en el HTML; con nota de borrador porque los planes se activan al abrir las cuentas. La barra y el pie apuntan a `/pricing`; la sección de la landing queda como resumen con el enlace "Compara los planes".
- **Hecho después:** páginas generadas desde `@euml/core`: `/specification/symbols` y `/specification/connectors` (índices) y una ficha por símbolo (`/specification/symbols/ai-agent`) y por conector (`/specification/connectors/stream`), con definición, presentaciones (o la forma de UML), notación textual, JSON, relacionados y anterior/siguiente. Helpers en `src/lib/spec.ts`. Las tarjetas de `/specification` enlazan a cada ficha y el sitemap ya lista 89 URLs.
- **Hecho después:** `/tools` (hub en tres grupos: para dibujar, para tu código, con IA) y una página por herramienta: `/tools/editor`, `export`, `docs`, `react`, `svg`, `icons`, `cli`, `mcp`. Contenido en `src/lib/tools.ts`, ilustraciones en `src/components/ToolVisual.astro`. Cada una lleva su estado real (disponible o pronto: MCP, CLI, PDF y documentación generada son pronto) y su plan. Barra, pie y sitemap (98 URLs) apuntan ahí; la sección del MCP en la landing enlaza a `/tools/mcp`.
- **Hecho después:** `/llms.txt` (índice para asistentes de IA con enlaces a Markdown) y versiones `.md` de cada símbolo, conector y herramienta (además de las de patrones). En `Base.astro`: URL canónica, `og:url`, `link rel=alternate` al Markdown y JSON-LD por página (`src/lib/seo.ts`): `WebSite` y `SoftwareApplication` con precios en la portada y en `/tools/editor`, `TechArticle` en fichas y patrones, `FAQPage` en `/pricing` y `BreadcrumbList` en todo lo que tiene ruta.
- **Hecho después:** imagen para compartir (1200 x 630) por página: 98 PNG en `apps/web/public/og/`, con `og:image` y `twitter:card` en `Base.astro`. La plantilla es una página del sitio (`src/pages/og/[...path].astro`, con `noindex`; textos en `src/lib/og.ts`) y `apps/web/scripts/og.mjs` la captura con un navegador porque el CSS de los diagramas usa variables que los rasterizadores de SVG no entienden. Hay que volver a correr el script (con el sitio levantado) al agregar símbolos, conectores, patrones o herramientas.
- **Pendiente:** versión en inglés con `hreflang`, cuando entre el i18n.
