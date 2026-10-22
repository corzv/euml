# eUML: decisiones de diseño

Registro vivo de lo que se ha decidido para eUML (Extended Unified Modeling Language). La referencia visual completa está en `showcase/index.html`, publicado en https://claude.ai/artifact/UdXgLwfLx5tU4hX8woDT9p.

Estado: borrador 0.3, 22 de octubre de 2026.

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
- El diagrama de ejemplo del editor se borra sin preguntar; si es un diagrama propio, se pide confirmación.
- Modo para animar diagramas.

## 8. Sitio público de patrones

- **Catálogo** con filtros por categoría y buscador; cada patrón muestra su diagrama directo sobre la página, código, categoría, título y descripción.
- **Documentación a página completa**, que aprovecha el ancho:
  - Izquierda: menú de patrones con el índice del patrón abierto.
  - Centro: contenido sobre fondo gris (`--paper`) para leer mejor.
  - Derecha: panel de diagrama fijo, no demasiado ancho, con zoom, arrastre, pestaña de notación eUML, pantalla completa, reproducir flujo y abrir en el editor.
- Contenido de cada patrón: ficha rápida (complejidad, costo, latencia), problema, solución, consejo, cuándo usarlo y evitarlo, componentes, flujo, notación eUML, relacionados.
- **Copiar para IA:** copia la página como Markdown lista para pegar en un asistente; también se puede copiar solo la notación o ver el Markdown.
- Enlace directo por patrón con `#p-01`, `#p-02`, etc.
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

Puede convertirse en el formato de archivo del editor y en la base de la opción "pegar desde IA".

## 11. Logo

Exploración completa en `showcase/logo.html`, publicada en https://claude.ai/artifact/9o4LqXuiDPxYz6y6aNwrLX. Cada variante tiene un número que no cambia entre rondas.

**Dirección actual:** la pila de tres capas isométricas con la "e" inclinada sobre la cara superior, dentro de las marcas de foco (esquinas de plano). El logo final tendrá movimiento.

| Pieza | Variante | Uso |
| --- | --- | --- |
| Animada | 31 Saltos acumulados con marcas de foco | Sitio, editor, carga, videos |
| Fija | 32 Capas con marcas de foco, fija | Documentos, impresos, redes |
| Favicon | 29 Capas cuadradas, fija | 16 y 32 px, ícono de app |

Animación de la 31 (y de la 30, sin marcas): ciclo de 4.2 s; primero salta la capa con la "e", luego las dos de arriba juntas, luego las tres, cada salto con un rebote corto, y reinicia. Sin desvanecidos.

Geometría de la pila (retícula de 64): semiancho de la cara superior 26, grosor de cada losa 6.5, separación entre losas 11.5 (deja aire para que los bordes no se fundan), trazo de las losas al 80% del trazo base. La "e" va inclinada sobre la cara superior y centrada en ella, Plex Sans Condensed 700. Con marcas de foco, la pila se escala al 80%.

Preferencias registradas durante la exploración:

- Favoritas en el camino: 01 Componente, 02 Marcas de foco, 05 Bloque isométrico, 08 En movimiento, 11 Contorno.
- Descartadas: 04 La "e" es el componente, 07 Sello, 22 Cubo que gira, y la ronda 3 en general (09 a 13) no aportó.
- Animaciones: prefiere rebote a desvanecido; no le gustan las líneas que se funden en un trazo grueso ni las capas demasiado delgadas.

**Archivos:** los SVG listos para usar están en `brand/` y se regeneran desde la página con `node brand/export.js showcase/logo.html brand`. Usan la fuente Plex Sans Condensed por `@import`; para usarlos como `<img>` o en impresión, convertir la "e" y "UML" a trazos antes.

## 12. Archivos del repositorio

- `showcase/index.html`: kit visual, editor, patrones y movimiento (una sola página).
- `showcase/logo.html`: exploración del logo con todas sus variantes.
- `brand/`: logos exportados en SVG y el script `export.js` que los genera.
- `doc/decisiones.md`: este documento.
- `research/`: especificaciones de UML de OMG y capturas de referencia.
- Imágenes `*-2x.png` y captura: referencias de refactoring.guru (inspiración, no se copian).
- `2293be2d-c152-42d6-936e-bf46d64ca66c.png`: diagrama de Hyper Hub que dio origen al estilo.
- `runtime.docx`, `ideas.docx`: notas del producto.
