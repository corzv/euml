// Herramientas de eUML: una página por herramienta en /tools/<slug>. El estado dice si ya existe o viene después,
// para no prometer lo que aún no está (31 oct 2026: MCP, CLI, PDF y documentación generada son "pronto").

export type ToolStatus = 'disponible' | 'pronto';
export type ToolVisual = 'editor' | 'diagram' | 'icons' | 'terminal' | 'cli' | 'files' | 'doc';

export interface Tool {
  slug: string;
  name: string;
  /** Rótulo corto para la tarjeta del hub y la ruta. */
  kind: string;
  tagline: string;
  status: ToolStatus;
  plan: string;
  /** Párrafos de introducción (el primero también es la descripción para buscadores). */
  intro: string[];
  features: [string, string][];
  /** Ejemplo de uso: archivo y contenido. */
  code?: { file: string; text: string };
  visual: ToolVisual;
  cta?: { label: string; href: 'editor' | string };
}

export const TOOLS: Tool[] = [
  {
    slug: 'editor', name: 'Editor online', kind: 'editor', status: 'disponible', plan: 'Todos los planes', visual: 'editor',
    tagline: 'Dibuja tu sistema en el navegador, sin instalar nada ni crear cuenta.',
    intro: [
      'El editor de eUML funciona en el navegador. Arrastras símbolos desde la biblioteca, los conectas con el tipo de conector que corresponde y los agrupas en zonas por capa.',
      'Todo lo que dibujas es un modelo: cada pieza tiene su estereotipo, su nombre y sus notas, y el diagrama se puede volver a dibujar en otra vista sin perder nada.',
    ],
    features: [
      ['Biblioteca de símbolos', 'Agentes, modelos, tools, MCP, RAG y los símbolos de UML 2.5, con búsqueda y filtros por tipo de diagrama.'],
      ['Conectores con tipo', 'Llamadas, eventos, datos, stream de tokens, tools y recuperación; cada uno con su trazo y su etiqueta.'],
      ['Zonas por capa', 'Plataformas, proveedores y repositorios que se anidan para agrupar el sistema.'],
      ['Cuatro presentaciones', 'Ícono, decoración, etiqueta o sin marca, sin cambiar el modelo.'],
      ['Deshacer y rehacer', 'Historial completo mientras editas.'],
      ['Movimiento opcional', 'Paquetes que recorren los conectores para explicar el flujo.'],
    ],
    cta: { label: 'Abrir el editor', href: 'editor' },
  },
  {
    slug: 'export', name: 'Exportar', kind: 'exportar', status: 'disponible', plan: '.euml en todos los planes; imágenes en Pro Personal', visual: 'files',
    tagline: 'Lleva el diagrama a donde lo necesites, como archivo o como imagen.',
    intro: [
      'Un diagrama de eUML es un archivo .euml: un JSON con el modelo y sus vistas. Lo guardas en tu equipo y lo vuelves a abrir en el editor cuando quieras.',
      'Para presentaciones, documentos y repositorios, el mismo diagrama sale como imagen limpia: sin cuadrícula ni selección, con su leyenda y en tema claro.',
    ],
    features: [
      ['Archivo .euml', 'El modelo completo, para guardar, versionar en git y volver a abrir.'],
      ['SVG', 'Vectorial, con los estilos adentro; se ve igual fuera de la página.'],
      ['PNG', 'Imagen a doble resolución para presentaciones y chats.'],
      ['PDF', 'Para imprimir y adjuntar. Pronto.'],
      ['Leyenda incluida', 'El recuadro «Key» lista solo lo que usa el diagrama.'],
    ],
    code: { file: 'arquitectura.euml', text: '{\n  "euml": "0.3",\n  "title": "Asistente Acme",\n  "model": { "elements": { ... }, "connectors": { ... } },\n  "views": { "main": { ... } }\n}' },
    cta: { label: 'Abrir el editor', href: 'editor' },
  },
  {
    slug: 'react', name: 'Componentes de React', kind: 'librería', status: 'disponible', plan: 'Libre (MIT)', visual: 'diagram',
    tagline: 'El mismo diagrama, dibujado en tu landing o en tu documentación.',
    intro: [
      '@euml/react dibuja un archivo .euml como SVG dentro de tu aplicación, con el mismo motor que usa el editor. Sirve para documentación, landings y paneles internos.',
      'Además del diagrama completo, cada pieza es un componente: un símbolo, un conector o la leyenda.',
    ],
    features: [
      ['<Diagram />', 'El diagrama completo a partir del documento, con su leyenda opcional.'],
      ['<Icon />', 'Cualquier símbolo de la notación por su id.'],
      ['<EdgePath /> y <Legend />', 'Un conector suelto o el recuadro «Key».'],
      ['<Packets />', 'Paquetes animados que recorren los conectores.'],
      ['Sin estilos globales', 'Los estilos van dentro del SVG o una sola vez en la página.'],
    ],
    code: { file: 'Arquitectura.tsx', text: "import { Diagram } from '@euml/react';\nimport acme from './arquitectura.euml.json';\n\nexport const Arquitectura = () => <Diagram doc={acme} legend />;" },
  },
  {
    slug: 'svg', name: 'Motor de dibujo SVG', kind: 'librería', status: 'disponible', plan: 'Libre (MIT)', visual: 'diagram',
    tagline: 'Dibuja diagramas eUML como SVG, sin framework, en el navegador o en el servidor.',
    intro: [
      '@euml/svg convierte un documento eUML en SVG: rutas de los conectores, zonas, etiquetas y leyenda. Es el motor del editor, de este sitio y de @euml/react.',
      'Funciona en el servidor, así que los diagramas llegan como parte del HTML, sin JavaScript, y los buscadores los leen.',
    ],
    features: [
      ['paint()', 'Árbol SVG del diagrama, listo para convertir a texto o a nodos del DOM.'],
      ['exportSvg()', 'El archivo SVG final, con estilos adentro y tema claro.'],
      ['Rutas ortogonales', 'Conectores en ángulo recto, con puntos de paso y troncos de unión.'],
      ['Tema claro y oscuro', 'Sigue al sistema o a un data-theme de la página.'],
    ],
    code: { file: 'render.ts', text: "import { exportSvg } from '@euml/svg';\n\nconst svg = exportSvg(doc); // texto SVG con su leyenda" },
  },
  {
    slug: 'icons', name: 'Íconos', kind: 'librería', status: 'disponible', plan: 'Libre (MIT)', visual: 'icons',
    tagline: 'Los símbolos de la notación y los íconos de interfaz, para tu propia aplicación.',
    intro: [
      'Los símbolos de eUML (agente, modelo, tool, MCP, base de datos y el resto) se pueden usar sueltos en tu interfaz, con el mismo trazo que en los diagramas.',
      '@euml/icons incluye además los íconos de interfaz del editor: redondeados, de un solo grosor y sin relleno.',
    ],
    features: [
      ['Símbolos de la notación', 'Los 49 símbolos del perfil, por su id.'],
      ['Íconos de interfaz', 'Seleccionar, conectar, zona, exportar, compartir y más.'],
      ['SVG o React', 'Como texto SVG o como componente.'],
    ],
    code: { file: 'Boton.tsx', text: "import { Icon } from '@euml/react';\n\n<Icon id=\"agent\" />" },
  },
  {
    slug: 'mcp', name: 'MCP para Claude', kind: 'IA', status: 'pronto', plan: 'Todos los planes, con los diagramas en la nube', visual: 'terminal',
    tagline: 'Claude lee tu repositorio y mantiene al día el diagrama de su arquitectura.',
    intro: [
      'El servidor MCP de eUML le da a Claude herramientas para leer un repositorio, inferir sus piezas y escribir el diagrama en la notación.',
      'El resultado es un archivo .euml que abres en el editor o dibujas con las librerías. Cuando el código cambia, Claude actualiza el diagrama en lugar de empezar de cero.',
    ],
    features: [
      ['euml.comparar', 'Compara el diagrama con el repositorio y dice qué falta.'],
      ['euml.inferir', 'Detecta servicios, agentes, datos y sus conexiones a partir del código.'],
      ['euml.diagramar', 'Escribe el archivo .euml con la notación.'],
      ['Diagramas en la nube', 'Trabaja sobre los diagramas que guardas en tu cuenta.'],
    ],
    code: { file: 'terminal', text: '> actualiza el diagrama de arquitectura con lo que hay hoy en el repo\n\n euml.comparar (arquitectura.euml)\n   faltan 7 piezas: pagos, memoria y RAG\n euml.inferir (mcp/pagos, memory/, rag/)\n\nListo: de 6 a 13 nodos.' },
  },
  {
    slug: 'docs', name: 'Documentación generada', kind: 'documentación', status: 'pronto', plan: 'Pro Personal; publicada y viva en Team', visual: 'doc',
    tagline: 'Cada pieza lleva su descripción y el diagrama se vuelve un documento.',
    intro: [
      'Cada elemento, conector y zona puede llevar una descripción. Con ellas el diagrama se convierte en documentación de arquitectura: índice por zonas, una ficha por pieza con sus conexiones y un glosario de estereotipos.',
      'En el plan Team la documentación se publica en un enlace que se actualiza en cada guardado, para compartirla con quien no usa eUML.',
    ],
    features: [
      ['Índice por zonas', 'La estructura del sistema en el mismo orden que el diagrama.'],
      ['Ficha por pieza', 'Estereotipo, descripción y la tabla de sus conectores.'],
      ['Glosario', 'Los estereotipos que usa el diagrama, con su definición.'],
      ['Markdown, HTML y PDF', 'Para el repositorio, un sitio o un documento.'],
      ['Comentarios', 'En Team, las decisiones y pendientes de los comentarios entran a la documentación.'],
    ],
  },
  {
    slug: 'cli', name: 'CLI', kind: 'terminal', status: 'pronto', plan: 'Libre (MIT)', visual: 'cli',
    tagline: 'Valida y exporta diagramas eUML desde la terminal y en tu integración continua.',
    intro: [
      'La CLI de eUML lee archivos .euml, revisa que sigan el estándar y los exporta a SVG desde la terminal, para que los diagramas del repositorio se mantengan al día en cada cambio.',
    ],
    features: [
      ['euml check', 'Valida el archivo contra el esquema del perfil.'],
      ['euml export', 'Genera el SVG de cada vista.'],
      ['En CI', 'Falla la revisión si un diagrama deja de ser válido.'],
    ],
    code: { file: 'terminal', text: '$ npx @euml/cli check arquitectura.euml\n$ npx @euml/cli export arquitectura.euml --out docs/' },
  },
];

export const toolHref = (t: Pick<Tool, 'slug'>) => `/tools/${t.slug}`;
