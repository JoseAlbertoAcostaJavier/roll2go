---
name: Roll2Go
description: Sistema de diseño para fichas, creación de personajes, catálogos, campañas y comunidad de rol en español, con una identidad oscura y el dado rojo como firma.
colors:
  brand: "#d0303a"
  brand-hover: "#b8262f"
  brand-dark: "#8f1d25"
  brand-soft: "#f27474"
  brand-bg: "#d0303a1a"
  surface: "#14181a"
  surface-inset: "#111517"
  panel: "#1d2326"
  panel-raised: "#262d30"
  # Mismo tono que panel-raised: lo flotante se distingue por sombra, no por color.
  overlay: "#262d30"
  line: "#36403f"
  # Subido desde #66736f para llegar a 3:1 también sobre panel-raised y overlay (inputs en diálogos).
  line-strong: "#6c7975"
  fg: "#f2f4f3"
  muted: "#b4bdbb"
  # Subido desde #f45d5d para llegar a 4,5:1 también sobre panel-raised y overlay (errores en diálogos).
  danger: "#f56464"
  danger-bg: "#f564641a"
  success: "#6fd08c"
  success-bg: "#6fd08c1a"
  warning: "#e0a33a"
  warning-bg: "#e0a33a1a"
typography:
  hero:
    fontFamily: "Rokkitt, Georgia, serif"
    fontSize: "clamp(2.5rem, 4vw, 3.5rem)"
    fontWeight: 800
    lineHeight: 1.1
  display:
    fontFamily: "Rokkitt, Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1.25
  headline:
    fontFamily: "Rokkitt, Georgia, serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.2
  title:
    fontFamily: "Rokkitt, Georgia, serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-compact:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  prose:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
  meta:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.4
  label:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.4
  micro:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  control: "6px"
  card: "12px"
  full: "9999px"
spacing:
  # Escala de Tailwind (1 unidad = 4px); no se definen alias propios.
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
shadows:
  sm: "0 1px 2px rgba(0, 0, 0, 0.35)"
  overlay: "0 12px 30px rgba(0, 0, 0, 0.6)"
motion:
  fast: "150ms"
  base: "200ms"
  slow: "300ms"
focus:
  ring: "2px solid #f27474"
  offset: "2px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.fg}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 20px"
  input:
    backgroundColor: "{colors.surface-inset}"
    textColor: "{colors.fg}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  chip:
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  chip-active:
    backgroundColor: "{colors.brand-bg}"
    textColor: "{colors.fg}"
  card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "{spacing.6}"
---

# Design System: Roll2Go

## 1. Overview

**Creative North Star: «La ficha viva».**

Roll2Go convierte la hoja de personaje de papel en una herramienta precisa y siempre disponible, pero también es un lugar donde descubrir sistemas, crear personajes, organizar campañas y relacionarse con otros jugadores. La experiencia debe ser rápida mientras se juega y expresiva cuando se explora. **Una sola identidad visual, cuatro modos de interfaz.**

El mundo es una mesa a oscuras. El fondo es casi negro, los paneles se distinguen por tono y bordes finos, y el rojo del dado identifica acciones importantes y estados activos. La personalidad se apoya en el logotipo, los iconos y las ilustraciones de fantasía; no requiere efectos constantes. Se permiten imágenes protagonistas y composiciones editoriales en vistas de descubrimiento, mientras la ficha prioriza la claridad y la densidad útil.

El jugador puede preparar en escritorio, jugar desde móvil o portátil y consultar o imprimir su ficha. La impresión y la exportación a PDF mantienen una jerarquía equivalente, pero en claro, sin navegación ni controles irrelevantes.

**Características invariantes:**
- Tema oscuro para la interfaz (`color-scheme: dark`); impresión en claro.
- Paleta de pizarra con un acento rojo reconocible y colores semánticos independientes.
- Source Sans 3 para interfaz y números; Rokkitt para identidad; Source Sans 3 para lectura extensa.
- Profundidad por tono, borde y composición; sombras discretas reservadas a elementos flotantes.
- Movimiento breve, informativo y compatible con `prefers-reduced-motion`.
- Objetivo de accesibilidad: **WCAG 2.1 AA**, verificado por componente y flujo; los tokens por sí solos no garantizan conformidad.

### 1.1 Modos de interfaz

Los modos **no son temas distintos**: comparten colores, tipografía, radios, componentes y lenguaje visual. Cada página escoge un modo principal según la tarea, con excepciones locales justificadas.

| Modo | Se aplica a | Prioridad | Tratamiento visual |
| --- | --- | --- | --- |
| **Explore** | Inicio público, sistemas, clases, especies y catálogos | Descubrir, entender, entrar | Mayor aire, titulares expresivos, imágenes más visibles, tarjetas editoriales y CTA claros. |
| **Create** | Crear personaje, editar perfil, iniciar campaña, subir de nivel | Tomar decisiones sin perderse | Progreso explícito, formularios cómodos, ayudas contextuales, resumen de decisiones y estados de guardado. |
| **Operate** | Ficha de personaje, inventario, conjuros en partida, herramientas rápidas | Actuar y consultar en segundos | Datos compactos, números prominentes, acciones táctiles, cambios de estado inmediatos y mínima animación. |
| **Read** | Reglas, diario de campaña, hilos del foro y textos largos | Leer y encontrar información | Prosa de 16px o más, líneas de 65–75 caracteres aprox., navegación por secciones y pocos controles secundarios. |

**Regla de densidad:** la aplicación no es compacta por defecto. Usa `body` (16px) en Explore, Create y Read; `body-compact` (14px) solo para datos y controles que justifiquen una mayor densidad en Operate, y nunca para explicar decisiones complejas.

**Regla de expresividad:** las ilustraciones, banners y degradados de máscara pueden ganar presencia en Explore; nunca dificultan acciones ni lectura. Create debe ayudar, Operate debe responder y Read debe desaparecer detrás del contenido.

## 2. Colors

Paleta de pizarra mate con un leve matiz verde azulado, texto de alto contraste y un único acento rojo de marca. Los colores semánticos comunican significado sin sustituir texto, iconos o etiquetas.

### 2.1 Primary

- **Rojo dado** (`brand`): botón primario, selección y señales puntuales de identidad.
- **Rojo dado presionado** (`brand-hover`): hover/pulsado de botones primarios.
- **Rojo sangre seca** (`brand-dark`): acentos profundos y aplicaciones adecuadas para impresión.
- **Rojo brasa** (`brand-soft`): texto o iconos rojos sobre superficies oscuras, enlaces contextuales y anillo de foco.
- **Tinte de marca** (`brand-bg`): fondo translúcido al 10 % para chips activos y resaltados suaves.

**Tres usos distintos:**
1. **Acción:** CTA primario de una unidad de decisión.
2. **Estado:** selección activa o mecánica de ficha que necesite énfasis.
3. **Identidad:** trazo fino, detalle de catálogo o elemento de marca, sin competir con CTA o alertas.

**Lo que no es rojo:** metadatos y etiquetas informativas (edición «2024», libro, «Próximamente»), recordatorios y tareas pendientes («Te toca»: tono `warning`), filtros y pestañas activos (borde `brand` y tinte al 10 %, nunca relleno rojo) ni subrayados decorativos de títulos. Si todo es rojo, nada destaca.

**La regla del dado único:** dentro de una **unidad de decisión** (un formulario, un diálogo, un bloque de acciones relacionadas) hay como máximo un botón primario rojo. Se permiten primarios en secciones independientes de una página. No pintar de rojo acciones secundarias por mera importancia visual.

### 2.2 Neutral y superficies

- **Mesa nocturna** (`surface`): fondo general.
- **Hueco** (`surface-inset`): inputs y áreas deliberadamente hundidas. Usar con borde distinguible.
- **Tapete** (`panel`): tarjetas y contenedores principales.
- **Tapete elevado** (`panel-raised`): módulos anidados que deban distinguirse, controles contextuales y bloques destacados no flotantes.
- **Capa flotante** (`overlay`): menús, popovers, diálogos y drawers. Tiene el mismo tono que `panel-raised`; lo que la separa del fondo es `shadows.overlay` y, en los modales, el velo oscuro detrás.
- **Hilo** (`line`): separación estructural discreta.
- **Hilo marcado** (`line-strong`): límites que deban percibirse, inputs y hover.
- **Pergamino** (`fg`): texto principal.
- **Ceniza** (`muted`): información secundaria, nunca información que deba parecer deshabilitada sin estarlo.

**No se introducen colores improvisados** para diferenciar paneles. Elegir el siguiente escalón tonal o cambiar composición, espaciado y jerarquía antes que recurrir a sombras fuertes.

### 2.3 Semantic

- **Peligro** (`danger` / `danger-bg`): validaciones fallidas, errores, PV críticos y acciones destructivas.
- **Éxito** (`success` / `success-bg`): confirmaciones, curación, campañas activas y operaciones finalizadas cuando corresponde.
- **Aviso** (`warning` / `warning-bg`): estados que requieren atención, PV medios o carga elevada, sin implicar necesariamente error.

### 2.4 Reglas de contraste y ficha

- `fg` y `muted` son los colores principales de lectura en superficies oscuras. Las combinaciones con fondos nuevos deben comprobarse antes de adoptarlas.
- `brand` **no** se usa para texto sobre ninguna superficie oscura (3,2:1 sobre `panel`, 2,8:1 sobre `panel-raised`). Sí vale como relleno, borde o trazo de 3px o más sobre `surface` y `panel` (≥3:1). Para texto e iconos rojos se usa `brand-soft`.
- La selección o el estado no dependen solo del rojo: acompañar con texto, icono, forma o `aria-selected` / `aria-pressed` según corresponda.
- En la ficha, `brand-soft` marca valores de tirada (golpe, daño, iniciativa); `brand` (como fondo o borde, no como texto) identifica estados que modifican tiradas (ventaja/desventaja, usos disponibles). Los PV bajos son `danger`, no `brand` (ver 7.11). Las CD que no se tiran, títulos, nombres, modificadores negativos y competencias se muestran en `fg`.

**Contrastes medidos** (WCAG 2.1, paleta de este documento):

| Primer plano | `surface` | `panel` | `panel-raised` / `overlay` | Uso permitido |
| --- | --- | --- | --- | --- |
| `fg` | 16,2 | 14,4 | 12,7 | Todo texto |
| `muted` | 9,3 | 8,3 | 7,3 | Todo texto |
| `brand-soft` | 6,4 | 5,7 | 5,0 | Texto e iconos rojos, foco |
| `danger` | 5,9 | 5,2 | 4,6 | Texto de error |
| `success` | 9,4 | 8,4 | 7,4 | Texto |
| `warning` | 8,1 | 7,2 | 6,3 | Texto |
| `line-strong` | 3,9 | 3,5 | 3,1 | Bordes de controles (1.4.11) |
| `brand` | 3,5 | 3,2 | 2,8 | Rellenos y trazos; nunca texto |
| `line` | 1,7 | 1,5 | 1,3 | Separadores decorativos; nunca el único límite de un control |

Blanco sobre `brand`: 5,0:1; sobre `brand-hover`: 6,3:1. `surface-inset` y `surface` son casi iguales (1,03:1): un campo sobre `surface` se reconoce por su borde, no por su fondo.
- Preparar o equipar son interruptores: activos en `fg`, no en rojo. «Normal» activo es neutro. Verde reservado a curación/éxito cuando tenga significado.

**Regla del token:** usar `fg`, `muted`, `panel`, `line`, etc. en vez de `white`, `gray-*` o hexadecimales dispersos. `text-white` solo sobre un fondo pleno cuyo contraste se haya comprobado.

**Tintes:** los fondos al 10 % (`brand-bg`, `danger-bg`, `success-bg`, `warning-bg`) se escriben en código con el modificador de opacidad de Tailwind (`bg-brand/10`, `bg-danger/10`…), sin registrar variables aparte.

## 3. Typography

- **Display / identidad:** Rokkitt (respaldo Source Sans 3), para encabezados semánticos y nombres de sistema; el logotipo conserva su imagen original. No se usa en cifras de la ficha.
- **Interfaz y números:** Source Sans 3.
- **Prosa prolongada:** Source Sans 3 (`prose` / `font-prose` en `Bbcode` y otras vistas de lectura).

Source Sans 3 es variable (200-900): títulos de página en 800, títulos de tarjeta en 700, botones y navegación en 600-700 y números en 700 con cifras tabulares (`tabular-nums`) para alinear PV, CA y bonificadores. Los encabezados h1–h6 usan Rokkitt; las cifras conservan la sans.

### 3.1 Escala tipográfica

| Rol | Token | Tamaño objetivo | Uso |
| --- | --- | --- | --- |
| Hero | `hero` | `clamp(40px, 4vw, 56px)` | Titulares promocionales en Explore; no usar como H1 universal. |
| Display | `display` | 30–36px | Nombre visual de sistemas y piezas de identidad. |
| Headline | `headline` | 32px (36px si el contexto lo necesita) | H1 de página. |
| Title | `title` | 20px; hasta 24px en secciones protagonistas | Títulos de secciones y tarjetas. |
| Body | `body` | **16px** | Texto estándar y formularios. |
| Body compact | `body-compact` | 14px | Datos secundarios y áreas densas en Operate. |
| Prose | `prose` | **16px+** | Lectura extensa de reglas, diarios y foro (Source Sans 3). |
| Label | `label` | **14px** | Etiquetas y botones normales. |
| Meta | `meta` | 13px | Metadatos y navegación compacta. |
| Micro | `micro` | 12px | Contadores o anotaciones no esenciales; evitarlo para acciones y ayuda crítica. |

La prosa de reglas, foro y diario utiliza un tamaño no inferior a 16px, interlineado amplio y un ancho máximo de unos 68 caracteres (`max-w-[68ch]`). **No hacer que los textos extensos adopten el tamaño compacto de la ficha.**

### 3.2 Reglas

- Las mayúsculas con tracking se reservan a la **navegación superior** (seña de identidad) y a etiquetas diminutas tipo «eyebrow». Pestañas (las de la ficha incluidas) y botones («Inspiración», «Iniciativa», «Normal / Ventaja / Desventaja») van con capitalización habitual, como títulos y etiquetas.
- No añadir etiquetas redundantes («FILTROS DE BÚSQUEDA») encima de un grupo que ya tiene un título claro.
- Los números de recursos y modificadores tienen jerarquía visual propia; considerar cifras tabulares (`font-variant-numeric: tabular-nums`) en tablas, contadores y estadísticas.
- Evitar romper títulos y cifras en líneas arbitrarias. Las abreviaturas deben tener nombre accesible o información contextual.

## 4. Spacing, Layout & Responsive

### 4.1 Espaciado

La escala es la de Tailwind (1 unidad = 4px). No se definen alias con nombre (`sm`, `md`…): en Tailwind v4 chocarían en lectura con `max-w-sm`, `text-sm` o `rounded-md`, que significan otra cosa.

| Px | Clase | Uso |
| --- | --- | --- |
| 4–8 | `1`, `2` | Icono con texto, microseparaciones, controles densos |
| 12–16 | `3`, `4` | Separación de campos y elementos relacionados; relleno denso de la ficha |
| 20–24 | `5`, `6` | Relleno de tarjetas y grupos habituales |
| 32 | `8` | Separación entre secciones de un formulario o página |
| 48–64 | `12`, `16` | Separación entre bloques grandes de Explore |

Evitar valores fuera de la escala (`p-[18px]`, `gap-7`) salvo para alinear con un elemento de tamaño fijo.

**Regla de ritmo:** cuanto más compleja y densa sea la tarea, más consistente y reducido el espaciado; cuanto más protagonismo editorial, más aire. No aplicar 64px indiscriminadamente a una ficha.

### 4.2 Contenedores y rejillas

- **Cuatro anchos de página** (tokens `--container-*` de `globals.css`, utilidades `max-w-*`), con 20px de margen lateral:
  - `max-w-read` (768px): lectura y formularios de una columna (notificaciones, crear o editar campaña o personaje).
  - `max-w-form` (1024px): formularios con columna lateral. Ajustes usa el contenedor común (`max-w-app`) con el apartado en una columna de 720px (SET-03, 06-12-2026).
  - `max-w-app` (1280px): listas, rejillas, catálogos, campañas, creador, subida de nivel, perfil, mensajes y el pie.
  - `max-w-operate` (1440px): la ficha de personaje.
  No se crean anchos nuevos por página (`max-w-300`, `max-w-[1100px]`…). En `max-w-app` los catálogos siguen dando tres tarjetas por fila.
- En una landing de Explore se permiten cabeceras o banners más anchos que el contenido normal, respetando alineaciones y legibilidad.
- Rejillas de 1–3 columnas según contenido y espacio disponible; preferir puntos de ruptura basados en ancho útil de tarjeta y no solo en dispositivo.
- Detalle de un sistema: contenido principal + columna de accesos rápidos de hasta 20rem; sticky en escritorio si no tapa contenido, debajo o reordenada en móvil.
- Paneles: 20px de relleno en móvil y 24px desde `sm`, con variantes densas de 16px para la ficha.
- Navegación completa desde 1248px (`--breakpoint-nav: 78rem`); debajo, menú adaptado. Este breakpoint es de navegación y no debe dictar todos los layouts de la app.

### 4.3 Reglas por pantalla

- **Escritorio:** aprovechar el espacio para contenido + contexto, evitando líneas excesivamente largas.
- **Tableta:** reducir columnas de forma progresiva; no trasladar sin cambios un diseño de tres columnas.
- **Móvil:** priorizar una columna, acciones frecuentes accesibles, formularios sin desplazamiento horizontal y tablas con representación adaptada o scroll identificado cuando sea inevitable.
- **Ficha:** conservar pestañas y `MobileCollapse` donde simplifiquen el recorrido; permitir acceder rápidamente a PV, tiradas y estados sin desplegar grandes secciones.
- **Catálogo:** las tarjetas con imagen a la derecha pueden convertirse en imagen superior o en una composición más vertical; preservar orden de lectura y CTA.
- **Create:** mostrar el progreso y la acción siguiente, pero sin ocultar errores o decisiones previas detrás de un control fijo.

## 5. Elevation & Depth

La profundidad se expresa en capas:

1. `surface`: base de la página.
2. `surface-inset`: campos y áreas hundidas.
3. `panel`: tarjetas y grupos principales.
4. `panel-raised`: submódulos necesarios dentro de paneles.
5. `overlay`: elementos flotantes (popover, modal, menú, drawer) con sombra más marcada.

El borde de 1px `line` separa bloques; `line-strong` aporta énfasis a campos y hover. La sombra `shadows.sm` solo se usa si aporta separación perceptible. Las sombras profundas (`shadows.overlay`) quedan reservadas para elementos flotantes, como el menú móvil o modales. **Solo existen estas dos sombras**: nada de variantes intermedias por componente ni halos de color (`rgba` de `brand`). Para impresión se eliminan.

**Regla del escalón:** nunca anidar dos paneles indistinguibles del mismo tono. Primero probar espaciado o un separador; cuando el submódulo deba destacarse, utilizar `panel-raised` o `surface-inset` según su función.

**Regla del trazo de marca:** el trazo rojo de 24 × 2px es una firma de identidad, no un estado: va en las tarjetas del catálogo y en los títulos `[h]` de BBCode. Los títulos de caja de la ficha ya no lo llevan (SHEET-09, 06-12-2026): repetido en cada caja competía con los datos, y la jerarquía la dan el peso y el espacio. No se reproduce en barras, acordeones ni en todos los encabezados. El escudo de CA conserva el uso de rojo brasa con relleno sutil.

**Ficha al estilo de la hoja de Roll20 (06-12-2026):** la ficha toma la composición de la hoja D&D 2024 de Roll20 sin salir de la familia pizarra (nada de su dorado ni de sus bordes marrones):
- Títulos de caja (`panelTitle`/`boxTitle` en `statUi.tsx`): mayúsculas espaciadas en rojo brasa, sin trazo. Los rótulos de las secciones de las pestañas (Ataques, Acciones…) van en rojo brasa sin mayúsculas. Las pestañas y los botones siguen en minúscula normal.
- Cabecera: clase, especie y trasfondo, una línea cada uno desde md. «Inspiración» es un botón contorneado que se enciende; «Iniciativa», el botón rojo relleno de la tirada.
- Características: abreviatura y puntuación en su recuadro de 24 px arriba; debajo, modificador y salvación en cajas de 40 px con la silueta de Roll20 (`SheetShape.tsx`, trazadas aquí): el modificador con esquinas cóncavas («ticket», `panel-raised` con trazo `line-strong`) y la salvación achaflanada («notch», `surface-inset`; si es competente, tinte y trazo de marca) con su punto de competencia redondo en el borde inferior. Al pasar el ratón el trazo se aviva a `brand-soft`.
- CA y velocidad (panel «CA / Velocidad»): cada fila lleva la etiqueta en mayúsculas, el valor dentro de su silueta en contorno gris (`ac.svg` el escudo, `speed.svg` el hexágono, 38 px, se avivan al pasar el ratón) y una flecha hacia abajo; abre su desglose.
- Puntos de golpe: la caja «actuales / máximos» es oscura (`surface-inset`) y el color de la vida va solo en la barra de 6 px del pie (ya no se tinta la caja). Temporales en su propia caja; Daño y Curar son botones grises con el corazón a los lados de la cantidad. Dados de golpe: la etiqueta «D6 (Mago)» pegada a una caja «libres / total».
- Pestañas: rasgos con el origen en rojo brasa y un resumen de tres líneas; en el inventario, equipar es un interruptor (como preparar conjuros) y las monedas van en una tira compacta.
- Modo de tirada: pestañas inclinadas (`-skew-x-12`) con el texto enderezado.
- Dragón, en rojo de marca y decorativo (nunca al imprimir): la cabeza (`dragon-head.svg`, 162 × 231) delante de la tarjeta de cabecera, asomando unos 20 px sobre su esquina superior izquierda y el resto en el margen, desde 1728 px; la cola (`tail.svg`, 76 × 168) detrás de la esquina superior derecha del panel CA / Velocidad, desde 1536 px. Por debajo de esos anchos no hay margen y no se muestran.
- Espacios de conjuro: rombos (`spell-slot.svg`); disponible = relleno rojo, gastado = solo el contorno rojo (no gris). Se gastan de derecha a izquierda: pulsar el de la derecha gasta solo ese. Los usos de rasgos siguen la misma regla con cuadrados (disponible = rojo con ✓, gastado = contorno).
- Interruptores (`switchTrack`/`switchThumb`): píldora de Roll20; apagado, pista gris y botón claro; encendido, pista roja y botón blanco. Preparar conjuro lleva además el rombo rojo dentro del botón; los siempre preparados muestran una píldora blanca fija con la estrella roja (`four-pointed-star.svg`).
- Marca de competencia (habilidades), en rojo carmesí: sin competencia, circunferencia discontinua; media, contorno con la mitad izquierda rellena; competencia, contorno y relleno algo transparente; pericia, diana (anillo, hueco y núcleo sólido).
- Caja del valor de cada habilidad y caja de salvación (`PROFICIENCY_BOX` en `statUi.tsx`), con la misma progresión que la marca de competencia: sin competencia, carbón `#18181B` sin borde; media, el mismo fondo con un borde fino rojo apagado; competencia, `#5C1D1D` con borde `#B93838`; pericia, `#732222` con doble marco (borde, canal oscuro y segundo marco interior). Texto `#F4F4F5`. La salvación solo tiene los dos primeros pasos (sin competencia o competente).
- Nivel del retrato: rombo rojo de 40 px (32 en móvil) con la cifra en 20 px.
- Ayuda de la ficha (`SheetHelp.tsx`, textos en `sheetHelp.ts`): el nombre del personaje y los títulos de caja (Características, Habilidades, CA / Velocidad, Puntos de golpe, Recursos, Defensas, Estados, Sentidos, Herramientas, Competencias e idiomas) abren un panel flotante como los de Roll20: título apagado, línea, texto con los términos clave en `brand-soft`, desplazable si es largo. Va en un portal con posición fija (las filas tienen su propio contexto de apilado) y se abre hacia el lado con sitio. Texto propio en español, no traducido de Roll20.
- Inventario: tres secciones, Equipamiento (lo que se empuña o se lleva puesto: armas, armaduras, ropa, mochilas), Sintonización y Otras posesiones, con un desplegable «Mostrar». Repetir un objeto suma a su línea. «Añadir objetos» es una lista con casilla roja, logo de D&D (con el sello «2024» si toca), peso, coste, rareza, cantidad y etiquetas; filtra por tipo y subtipo, rareza, libro, tipo y dado de daño, edición, sintonización y cargas, y lo elegido queda en el pie. «Gestionar inventario» es una ventana centrada con Objetos, Carga y Monedas: nada se guarda hasta «Guardar»; su pestaña «Personalizado» añade uno propio.
- Acciones: las básicas (Atacar, Ayudar…) van juntas en la fila «Acciones en combate», con los nombres seguidos; cada nombre abre su panel. Cada reacción y cada objeto que se usa tiene su fila, con dos líneas de detalle; los objetos llevan su contador «− 10/10 +» (usos, cargas o cantidad).
- Efectos: sección con interruptor, modificador y a qué afecta. Los encendidos cuentan en los números de la ficha; los permanentes salen encendidos y fijos; «+» crea uno propio. Descansar apaga los del catálogo (Armadura de mago aguanta el descanso corto).
- Maestría con armas: columnas Arma, Propiedad (pulsable: abre lo que hace) y Origen (la clase que la da). Cada maestría es la misma píldora que preparar conjuro, con `mastery.svg` dentro del botón al encenderla. Al gestionarlas solo se ofrecen las armas que el personaje lleva en el inventario (más las maestrías ya elegidas, para poder quitarlas).
- Tiradas en línea (ataque, daño, curación): sin subrayado de texto; al pasar el ratón aparece bajo toda la expresión un subrayado elíptico afilado en los extremos con un halo difuso, en el color de la tirada (rojo coral el daño, verde la curación). No se muestra en pantallas táctiles ni al imprimir.
- Las barras de sección conservan las flechas de ordenar (no los candados de Roll20).

## 6. Shapes & Imagery

- **Controles:** 6px.
- **Tarjetas, paneles, diálogos y ficha:** 12px.
- **Chips, avatares y algunos contadores:** redondos.
- **Botones flotantes:** redondos cuando su uso sea reconocible y accesible.

### Ilustraciones

- Las ilustraciones de clases y especies pueden fundirse con el panel por una máscara lateral/inferior. Nunca incrustar texto funcional dentro de la imagen: títulos, metadatos y CTA van en HTML/CSS.
- **Explore:** admite ilustraciones hero, banners, composiciones más editoriales y capas con gradientes de contraste para separar texto de arte.
- **Create:** ilustraciones pequeñas o contextuales para reforzar la elección; no deben desplazar información o progreso.
- **Operate:** imágenes reducidas y secundarias; la ficha y los datos tienen prioridad.
- **Read:** el contenido escrito domina; imágenes solo si aportan información o contexto real.
- No utilizar brillos, blur o animación decorativa constante. Una máscara de imagen o un degradado legible no equivale a un efecto gratuito.
- Siempre describir las imágenes informativas con texto alternativo; las puramente decorativas deben quedar fuera del árbol accesible.

**Regla de la barra de estado:** la barra roja izquierda de 4px identifica el activo en navegación vertical (menú móvil, ajustes, sistemas). No se aplica a títulos ni a cualquier tarjeta seleccionada sin un patrón de selección definido.

## 7. Components

### 7.1 Buttons & actions

- **Primary:** `brand`, texto blanco, Source Sans 3 700 de 14px (16px cuando el contexto lo necesite), esquinas de 6px y padding habitual de 10 × 20px. Una acción principal por unidad de decisión.
- **Secondary:** `panel`, borde `line-strong`, texto `fg`, 14px, con versión compacta de 6 × 12px cuando proceda.
- **Ghost / tertiary:** acción de bajo énfasis, sin caja permanente, pero con foco y área interactiva reconocibles.
- **Destructive:** color y lenguaje explícitos de peligro; requerir confirmación solo cuando el daño no sea fácilmente reversible.
- **Hover:** cambios de color o borde en ~150ms; sin escalado ornamental.
- **Focus:** anillo global visible `:focus-visible` de 2px `brand-soft` (`focus.ring`), con separación de 2px (`focus.offset`), evitando recortes por `overflow-hidden`. No eliminarlo cuando un componente define su propio borde.
- **Disabled:** reducir protagonismo, impedir activación y explicar la causa cuando no sea evidente; no usar solo opacidad si el contenido debe seguir leyéndose. El botón de `SaveBar` sin cambios pendientes no es un rojo apagado: pasa a neutro (`panel-raised`, borde `line`, texto `muted`) y dice «Sin cambios».
- **Loading:** conservar anchura, desactivar dobles envíos y ofrecer un estado reconocible («Guardando…»).

### 7.2 Inputs & forms

- **Campo:** fondo `surface-inset` (o `surface` en componentes existentes hasta su migración), borde de 1px `line-strong`, radio 6px, padding 10 × 12px, altura mínima de 44px.
- **Etiqueta:** encima del campo, Source Sans 3 700 de 14px (`label`), vinculada con `htmlFor` / `id` o equivalente.
- **Ayuda contextual:** debajo y antes del error, en lenguaje claro; no depender de placeholder para explicar el campo.
- **Focus:** conservar el anillo global de foco y usar también un cambio de borde a `brand` si mejora la localización.
- **Error:** mensaje concreto debajo del campo, icono o texto de error y `aria-describedby`/`aria-invalid`; no expresar el fallo solo con rojo.
- **Disabled / read-only:** distinguir visual y semánticamente. Un valor de solo lectura debe seguir siendo legible y seleccionable.
- **Autoguardado:** indicar «Guardando», «Guardado» y «No se pudo guardar» cuando sea aplicable; ofrecer recuperación/reintento.

### 7.3 Chips, filters & tabs

- **Chip:** borde `line`, texto `muted`, redondo; contador compacto cuando haga falta.
- **Activo:** borde `brand`, fondo `brand-bg` (rojo al 10 %), texto `fg`, contador `brand-soft`, y un icono de marca (✓) o `aria-pressed` para no depender del color. Es el mismo estilo en todos los listados (personajes, campañas, diario, compendio) y en los controles segmentados de orden: nunca relleno rojo pleno.
- **Vacío** (contador 0): sin fondo, borde `line` atenuado y texto `muted`; nunca opacidad reducida, que deja el texto por debajo de 4,5:1.
- El chip mide unos 28px de alto; en táctil, ampliar su área interactiva hasta 44px con padding vertical o un pseudo-elemento, sin cambiar su tamaño visual.
- Los filtros de selección exclusiva pueden usar `radiogroup`; los de selección múltiple deben usar semántica de checkbox/toggle según interacción real.
- Las pestañas implementan semántica `tablist` / `tab` / `tabpanel`, navegación por teclado y estados activos claros. Una navegación de enlaces no debe fingir ser una pestaña ARIA.
- Mostrar opciones y filtros activos de forma que puedan quitarse sin reiniciar todo el formulario.

### 7.4 Cards & catalog

- **Base:** `panel`, radio 12px, borde `line`, padding 20px móvil / 24px escritorio. Hover `line-strong` solo si la tarjeta es interactiva.
- **Tarjeta compacta:** variante con padding de 16px y jerarquía de datos explícita (por ejemplo, módulos de la ficha).
- **Disposición del catálogo:** tarjetas cuadradas, tres por fila en escritorio. Para arreglar un problema de contenido no se ensancha la tarjeta: se recorta el texto o se elige la variante apilada.
- **Catálogo / apilada (prioritaria cuando hay densidad de metadatos):** imagen en cabecera superior y texto/chips debajo sobre `panel` plano. Preferir esta variante siempre que la tarjeta incluya múltiples etiquetas de rasgos o descripciones de más de 2 líneas, garantizando contraste pleno sin competir con zonas luminosas de la ilustración.
- **Catálogo / retrato lateral (firma):** tarjeta de al menos 256px en contextos amplios con textos breves; texto a la izquierda y arte a la derecha, fundido mediante una máscara opaca que cubra al menos el 65 % izquierdo de la tarjeta. El retrato puede pasar de ~75 % a 100 % de opacidad en hover, sin zoom.
- **Editorial / destacada:** variante para Explore o campañas con imagen protagonista, overlay de contraste y CTA perfectamente legible.
- No envolver botones o enlaces dentro de otro enlace de tarjeta. Elegir una superficie clicable o acciones independientes, con áreas de interacción inequívocas.
- Si toda la tarjeta es clicable, también debe permitir foco y activación con teclado.

### 7.5 Navigation

- **Escritorio:** Source Sans 3 700 de 13px en mayúsculas con tracking. Activo en `fg` con subrayado `brand` de 3px; hover discreto.
- **Móvil:** menú accesible con filas cómodas de pulsar, icono opcional y activo mediante barra roja izquierda. Debe cerrarse al navegar, con Escape y al gestionar el foco cuando corresponda.
- **Jerarquía:** navegación global separada de navegación de sistema, campaña o ficha; no presentar varias barras de navegación compitiendo por atención.
- **Contexto:** breadcrumbs o enlace «Volver» cuando el recorrido tenga más de un nivel y la ubicación no sea evidente.
- **Posición:** la navegación global va siempre arriba. No se usan rail lateral ni barra inferior.
- **Asistente:** el asistente de chat es un botón flotante redondo, abajo a la derecha, fuera del menú. No debe tapar el CTA principal ni la barra de guardado: si coinciden, el botón sube (o la barra le deja hueco a la derecha, como la del creador en móvil).
- **Panel del asistente:** desde 1280px se **acopla** como columna derecha de altura completa bajo la barra de navegación y la página se estrecha para dejarle sitio (`--assistant-dock`); nunca tapa los datos sobre los que se pregunta. Por debajo flota; en móvil ocupa la pantalla y es modal (foco atrapado, fondo sin desplazar). Escape cierra por capas: menú, historial y, por último, el panel; el foco vuelve al botón. Mientras responde, el botón de enviar pasa a «Detener».

### 7.6 PageHeader

Patrón común de encabezado (`app/components/ui/PageHeader.tsx`): título H1 único, descripción opcional, enlace «‹ Volver» o migas y una acción primaria si la pantalla la necesita. Sin etiquetas encima del título: la orientación la da el enlace de vuelta. Dos variantes (la banda ilustrada de las secciones se retiró: todas las páginas abren con la cabecera estándar):

- **`standard`** — secciones de primer nivel, subpáginas, formularios, catálogos y administración: título de 32px (`headline`), descripción en `muted` de 60ch como máximo y acciones a la derecha.
- **`compact`** — Operate (mensajes, ficha): título de 24px en una línea, sin descripción.

**Contenedor** (`PageShell` en el mismo archivo): `wide` (`max-w-app`, 1280px) para listas, rejillas y catálogos; `form` (`max-w-form`, 1024px) para formularios con columna lateral (Ajustes usa `wide` con el apartado a 720px); `read` (`max-w-read`, 768px) para listas de lectura de una columna. Ver 4.2.

**Autenticación** (`app/(auth)/layout.tsx`): desde 1024px, pantalla partida como Heart of Daggers: ilustración a la izquierda (≈42 %, altura completa), logo en una píldora arriba y lema «Todo tu universo rolero en un lugar» como texto abajo. A la derecha, formulario centrado en un panel de hasta 576px con radio de 24px. En móvil, cabecera ilustrada de 224px seguida del formulario. `AuthBackground` reutiliza las 13 imágenes y encuadres de `HOME_IMAGES.publicHero`: elige una por documento y guarda su ruta en `sessionStorage` para excluirla en la siguiente recarga; navegar entre formularios mantiene la imagen. Si el almacenamiento está bloqueado, sigue eligiendo al azar sin garantizar que no repita.

**Compendio:** migas comunes «Sistemas › Sistema › Sección › Entrada» (`CompendiumCrumbs`) en listados y detalles; el buscador ocupa el ancho del contenedor en todos los listados. Los detalles de clase, subclase y especie abren con `DetailHero` (miniatura cuadrada sin borde, `DetailThumb`, como en Nivel20: el emblema cuadrado de color en las clases que lo tienen, `classEmblemSrc`, y si no, el retrato; en especies, el retrato; nombre y, si procede, el sello de Reglas básicas), **sin banner**: la franja apaisada se veía borrosa. El retrato vertical completo va en la columna derecha, bajo los datos y las acciones (`DetailPortrait`, fijo al desplazar en escritorio; 5:7 en especies, 4:5 en clases y subclases, que tienen menos texto al lado), como en Nivel20.

**Sello de Reglas básicas:** las entradas del SRD 5.2.1 (`srd52`) llevan `BasicRulesBadge`, el sello de `public/assets/icons/verified-symbol-icon.svg` en `brand-soft` con la marca en blanco: solo el icono (con nombre accesible y título) en tarjetas, filas de dotes y trasfondos y sus diálogos; con el texto «Reglas básicas» bajo el título de los detalles.

### 7.7 EmptyState

Cuando no haya personajes, campañas, amigos, búsquedas o mensajes, mostrar:
- Título explícito que explique qué falta.
- Breve texto que diga qué puede hacer la persona.
- Acción pertinente («Crear personaje», «Explorar sistemas», «Limpiar filtros»).
- Icono o ilustración opcional acorde al modo; nunca un vacío ambiguo.

Diferenciar vacío inicial, búsqueda sin resultados, error de carga y falta de permisos: son situaciones distintas.

### 7.8 Stepper & guided flows

- **Creador:** la barra de pasos (Anterior · Guardar · Siguiente/Crear) va **fija abajo** en todas las resoluciones; en móvil, en una fila, con Anterior y Guardar solo con icono y solo «Siguiente» hasta el último paso. El último paso es **Revisión**: todas las decisiones en una lista con «Cambiar» para volver a cada paso, y la biografía opcional debajo.

Para Create (creación de personaje, subida de nivel, configuración de campaña):
- Mostrar nombre y posición de los pasos y cuáles están completos, pendientes o requieren revisión.
- Permitir volver sin perder datos; impedir avanzar solo si faltan requisitos reales, explicando cuáles.
- El paso actual tiene título, explicación breve, campos y una decisión primaria clara.
- Cuando sea útil, mantener un resumen de elecciones visible en escritorio y plegable en móvil.
- Guardar borradores y tratar abandono, recarga y errores de guardado explícitamente.
- En «Subir de nivel», separar acciones irreversibles de «Continuar» y «Confirmar».

### 7.9 Feedback, loading & states

- **Toast:** confirmaciones breves y no críticas. No esconder un error que requiere reparación dentro de un toast efímero.
- **Alert / inline error:** problemas persistentes, de conexión, permisos o validación, con remedio claro.
- **Skeleton:** reproducir la estructura aproximada del contenido cuando la espera sea perceptible; evitar parpadeos.
- **Loading inline:** usarlo para acciones cortas manteniendo estable el layout.
- **Success:** confirmar el resultado con texto, no solo un icono o un cambio de color.
- **Optimistic update:** solo si existe reversión o recuperación comprensible ante fallo.

### 7.10 Dialog, drawer & popover

- **Dialog:** para decisiones concentradas o confirmaciones, con título claro, foco inicial apropiado, Escape cuando no provoque pérdida accidental y retorno del foco al elemento de origen.
- **Drawer:** para tareas secundarias o navegación, especialmente cuando un modal estrecharía excesivamente el contenido.
- **Popover:** para información y controles breves, nunca para formularios complejos sin espacio o accesibilidad suficiente.
- Limitar anchos, evitar acciones principales fuera de la vista y bloquear la interacción con el fondo cuando sea modal.

### 7.11 StatCard, RollButton & resources

- **StatCard:** rótulo, valor principal, unidad/denominador y estado cuando proceda; usar cifras tabulares y no confiar solo en el color.
- **Diferenciación de competencias (Mod vs. Salv.):** en bloques de características, las tiradas de salvación con competencia deben distinguirse visualmente del modificador base mediante superficie `panel-raised`, borde `line-strong` y un icono de escudo junto a la etiqueta.
- **RollButton:** la tirada se percibe como acción inequívoca (encapsulada en superficie interactiva con borde `line` y hover `line-strong`). En pantallas táctiles, su área interactiva es al menos de 44 × 44px, incluida la variante `inline`.
- **Recursos (PV, usos, espacios de conjuro, carga):** mostrar valor actual y máximo, acciones inmediatas y una barra de progreso integrada con umbrales semánticos (`success` > 50 %, `warning` 25–50 %, `danger` < 25 % para PV; inversión progresiva de alerta al acercarse al límite de carga). Los cambios deben actualizar el estado sin retrasos ornamentales.
- Deshacer/confirmar se decide por consecuencias: las acciones frecuentes y reversibles no necesitan un modal por defecto.

### 7.12 Responsive tables

- En pantallas amplias, columnas con encabezados y alineación consistente de números.
- En móvil, transformar a filas apiladas/tarjetas si la relación campo-valor se conserva; si el scroll horizontal es imprescindible, hacerlo perceptible y mantener encabezados/contexto. Para eso está `ScrollFade` (`app/components/ui/ScrollFade.tsx`): el borde por el que sigue habiendo contenido se funde con un degradado (tablas de clase y subclase, pestañas de la campaña con `useScrollEdges` / `edgeMask`).
- No truncar datos críticos (costes, modificadores, nombre de recurso) sin forma accesible de verlos completos.
- Filtrar, ordenar y paginar con controles etiquetados y accesibles.

### 7.13 Horizontal carousels

Para listas de acceso rápido que no deban empujar el contenido principal hacia abajo (como borradores recientes en «Mis personajes»):
- **Una sola fila:** usar *CSS Scroll Snap* (`scroll-snap-type: x proximity`; `mandatory` atrapa la rueda y el trackpad entre tarjetas), ocultando la barra de desplazamiento nativa, mostrando 4 tarjetas en escritorio, ~2,2 en tableta y ~1,2 (`82%` de ancho) en móvil para insinuar continuidad.
- **Controles en cabecera:** botones `‹` y `›` de 32 × 32px visuales (área de 44 × 44px) con borde `line-strong`, con nombre accesible («Anteriores» / «Siguientes»), alineados a la derecha del título de sección. En los extremos se desactivan con el atributo `disabled` (no basta `pointer-events: none`: el botón seguiría activándose con el teclado) y se atenúan a `opacity: 0.35`.
- **Máscaras de desbordamiento:** degradados laterales dinámicos desde `surface` hacia transparente en los bordes izquierdo y derecho únicamente cuando existan tarjetas ocultas en esa dirección.
- **Teclado:** las tarjetas siguen siendo enfocables en orden; al recibir foco, la fila se desplaza para mostrarlas completas.
- **Componente compartido:** `app/components/ui/Carousel.tsx` (región con `aria-roledescription="carrusel"`, flechas con nombre «Ver {lo que contiene} anteriores / siguientes», ← y → mueven el foco entre tarjetas). El ancho de cada elemento lo fija `itemClass`: ~4,5 portadas en escritorio para sistemas, 3 noticias, ~1,2 en móvil. Nunca avanza solo y respeta `prefers-reduced-motion` (desplazamiento instantáneo).
- **«Ver todos»:** si existe una página de listado, el enlace va junto a las flechas, en `brand-soft`.

### 7.14 Portadas públicas (hero)

- **Panorámica a todo el ancho**, 560–650px de alto en escritorio (`PublicHero`). La ilustración ocupa toda la portada (también en móvil), bajo un velo diagonal de `surface` (95 % arriba a la izquierda, 40 % en el centro, transparente abajo a la derecha); en móvil se añade un velo uniforme del 45 %. El texto lleva una sombra suave (`0 1px 12px` negro al 45 %) para leerse sobre cualquier imagen. En el borde inferior, el **remate de piedra** (`public/assets/home/stone.png`, franja de 36px a todo el ancho) separa la portada del resto; las tarjetas montan encima.
- **Ilustraciones rotatorias** (`HeroSlideshow`, imágenes en `public/assets/home/hero/` y lista en `homeImages.ts`): cada imagen hace un zoom lento (Ken Burns, `animate-ken-burns`: de 1,09 a 1,18 con un 2 % de deriva) durante `HERO_INTERVAL` (7 s); al terminar, la siguiente aparece encima con un fundido de 1,2 s y la anterior conserva su zoom final hasta ser invisible, sin saltos. Solo se montan la visible, la que se va y la siguiente. Con la pestaña oculta no avanza. Con movimiento reducido no hay zoom, solo el fundido.
- **Texto a la izquierda**, ancho máximo ~600px: etiqueta corta en mayúsculas (`text-meta`, tracking amplio, `brand-soft`), titular de 52–68px en Rokkitt 800, subtítulo de 16–18px y dos acciones: la principal en rojo y la secundaria de cristal (`glassButton`: blanco al 10 %, anillo blanco al 20 % y desenfoque), que se lee sobre cualquier imagen.
- La ilustración es decorativa (`alt=""`) y se precarga (`preload`); nada que importe vive dentro de la imagen.

### 7.15 Tarjetas de funcionalidad

- Tres tarjetas apaisadas (`FeatureCards`, estilos en `globals.css` → `.feature-card`) justo debajo del remate de piedra de la portada (`mt-8`/`mt-10`), sin montar sobre él. Proporción 1,82:1 en escritorio (tres por fila), 2,6:1 entre 640 y 1023px y alto mínimo de 264px en móvil (una por fila). La rejilla usa `grid-cols-1` en móvil: con columna implícita, `aspect-ratio` + `min-height` ensancharían la tarjeta.
- **Color propio por tarjeta** (`theme` en `homeImages.ts`): fondo `base` con un brillo `light` elíptico arriba a la derecha (violeta para personajes, rojo profundo para campañas, verde para comunidad). La ilustración es apaisada, con el personaje a la derecha y la izquierda lisa del mismo color que `base`.
- **Ilustración** anclada a la derecha, algo mayor que la tarjeta, con una máscara que funde sus cuatro bordes; encima, una sombra del color `shade` desde la izquierda (94 % → transparente al 72 %) y desde abajo (96 % → transparente al 60 %) para el texto.
- **Texto abajo a la izquierda:** el área como título (28–36px, Rokkitt 800, mayúsculas, blanco), el dato propio si lo hay (`text-meta`, 700), una frase corta (14px, blanco al 85 %) y la llamada en mayúsculas de 12px con el color `accent` y una flecha en un círculo de 32px con borde.
- **Movimiento:** la ilustración deriva muy despacio (1 % y 3,5 % de zoom en 18 s, ida y vuelta), desfasada 6 s entre tarjetas. Al pasar el ratón la ilustración crece un 2,5 %, la flecha se adelanta 2px y el borde interior se enciende en `accent`. Con movimiento reducido, sin deriva ni zoom.
- Toda la tarjeta es un único enlace; el foco es un contorno de 2px en `accent` separado 4px.

### 7.16 Tarjetas de portada (CoverCard)

- Tarjeta vertical 3:4 para carruseles de descubrimiento (`app/components/ui/CoverCard.tsx`): sistemas hoy, creaciones de la comunidad en el futuro. Ilustración a sangre, degradado inferior y, abajo, nombre (logotipo o Rokkitt), línea secundaria (`text-meta`), descripción de 3 líneas como máximo y una etiqueta de estado arriba a la izquierda.
- **Disponible:** enlace, etiqueta roja «Disponible», borde `line-strong`. **Próximamente:** sin enlace, ilustración atenuada (opacidad ~55 %, saturación reducida), etiqueta neutra con borde. Lo que no se puede usar no debe parecer usable.

### 7.17 Noticias y publicaciones oficiales

- **NewsCard:** portada 16:9 arriba con borde inferior `line`, fecha (`text-meta`), título (18px, 700, 2 líneas), resumen (3 líneas) y «Leer más» en `brand-soft`. Toda la tarjeta es un enlace.
- **Sin portada:** presentación de marca fija (pizarra con trama de cuadrícula muy tenue, d20 en trazo `line-strong`, logotipo y trazo rojo de 64 × 4px). Nunca una imagen al azar ni de stock.
- **Encuadre:** la portada admite arriba, centro o abajo (`object-position`) para no cortar lo importante.
- **Página de la noticia (Read):** columna de ~68 caracteres, título de 30–44px, fecha y portada a todo el ancho del artículo; el cuerpo en Source Sans 3 a 17px mediante `Bbcode`. Navegación de vuelta arriba y al final.
- El bloque «Noticias y actualizaciones» del Inicio se oculta si no hay publicaciones reales; nunca tarjetas de relleno.
- **Títulos de sección en BBCode** (`[h]…[/h]`, en todos los editores): Rokkitt 800 en mayúsculas, 20px, con el trazo rojo de 24 × 2px debajo. Sirven para estructurar textos largos (noticias, diario, foro); no sustituyen a los títulos de la página.

### 7.18 Bandas editoriales

- Para cambiar de ritmo en una landing se permite una banda a todo el ancho en `#22292c` (pizarra un punto más clara que `panel`; nunca blanco ni tonos cálidos), con texto a la izquierda y una ilustración grande a la derecha con radio 12px y borde `line`. Una por página como máximo.

## 8. Accessibility & Interaction

### 8.1 Objetivos táctiles y teclado

- **Objetivo de diseño:** áreas interactivas de **44 × 44px** para controles frecuentes en móvil y superficies táctiles, no solo los dados; pueden ser visualmente más pequeños si el área de interacción cumple.
- Los enlaces y botones de escritorio también deben tener foco perceptible y separación suficiente para evitar errores de puntería.
- Todas las acciones tienen equivalente de teclado; orden de foco lógico, sin trampas ni saltos inesperados.
- Los iconos sin texto poseen nombre accesible; los decorativos se ocultan a lectores de pantalla.
- Lo destructivo (por ejemplo borrar nivel o personaje) se separa espacialmente de lo frecuente (subir nivel, guardar, lanzar dado).

### 8.2 Color, estados y legibilidad

- Comprobar contraste de texto normal ≥4,5:1 y de texto grande ≥3:1; componentes gráficos y límites esenciales deben llegar a 3:1 cuando sea pertinente.
- No usar solo color para error, éxito, selección, concentración o PV bajos.
- No reducir información indispensable a 12px ni confiar en placeholders como etiquetas.
- Mantener el diseño funcional con zoom de texto, reflow y en los tamaños de pantalla previstos.

### 8.3 Motion

- Transiciones habituales de 150–300ms (`motion.fast` para hover y foco, `motion.base` para menús, `motion.slow` como máximo para diálogos y drawers); entradas existentes: fade-up ~0,35s, fade-in ~0,2s, pop ~0,16s, solo cuando el contenido aparece.
- Animar estados, no retrasar interacciones. No animar indiscriminadamente cada tarjeta de una lista larga.
- **Nada de entradas que partan de opacidad 0 en Operate y Create** (ficha, creador, subida de nivel, edición): el HTML del servidor se pintaba transparente mientras la hidratación ocupaba el hilo principal y la ficha «no estaba» durante segundos. Ahí se usa `animate-rise` (solo desplazamiento de 6px, 0,25s) o ninguna. `fade-up` y `fade-in` quedan para Explore y para contenido que aparece tras una acción.
- Con `prefers-reduced-motion: reduce`, eliminar desplazamientos, escalados y movimiento no esencial; puede permanecer un cambio instantáneo o fundido breve si no genera molestias.

### 8.4 Impresión y exportación

- Ficha con fondo claro, tinta de alto contraste, sin navegación, menús ni botones de acción.
- Conservar agrupación semántica, etiquetas de estadísticas y lectura de estados sin depender del color.
- Evitar cortes dentro de paneles críticos y verificar saltos de página.
- La exportación a PDF replica los criterios de lectura de la versión impresa.

## 9. Aplicación por área del producto

### Inicio público (Explore)

Explicar qué es Roll2Go, para quién es y qué puede hacer la persona. Priorizar propuesta de valor, CTA principal y muestra de capacidades, sin convertir el inicio en una cuadrícula uniforme de paneles. Permitir una ilustración protagonista, muestras visuales y accesos al catálogo. La densidad es menor que en la ficha.

Orden actual (`app/(main)/page.tsx`): `PublicHero` → `FeatureCards` → `SystemsCarousel` → `EditorialSection` → `DiceDemo` («Prueba una tirada»: una sola tarjeta, con `DiceRoller bare` dentro; el resultado sale sobre la silueta del dado tirado, que gira y cae con `animate-dice-roll`, o solo aparece con movimiento reducido) → `PlatformUpdates` (solo con noticias publicadas) → `FAQSection` (acordeones `details` con ilustración lateral en escritorio) → `FinalCTA`. Las ilustraciones salen de `public/assets` (portadas rotatorias y tarjetas en `public/assets/home/`, fondos de sistemas y retratos de clase), configuradas en `app/components/home/homeImages.ts`; si falta una adecuada, se deja el hueco preparado en lugar de recurrir a arte ajeno nuevo. Quien tiene sesión no ve esta portada: ve su tablero.

### Inicio con sesión (Explore + Operate)

Priorizar continuar tareas: personajes recientes, campañas activas, invitaciones o acciones pendientes. Puede incluir descubrimiento debajo, pero el primer bloque responde «¿qué quiero hacer ahora?». No replicar sin más el landing público.

Comparte el lenguaje visual de la portada pública, no su contenido (`HomeHub`): portada panorámica más baja (`HubHero`, ~480px) con el saludo, el **recordatorio de la próxima sesión** (fecha, campaña, lugar y tu respuesta; si no hay ninguna fijada no se dice nada) y las acciones de crear. El saludo usa el mismo tamaño que el titular público y todo va en blanco salvo «Crear personaje», la única acción en rojo; montadas sobre ella, las mismas tarjetas apaisadas con tus datos (Personajes, Comunidad y Campañas, cada una con su recuento o sus pendientes). Debajo sigue el tablero útil (tarjeta de sesión con «¿Asistirás?», lo reciente, tus campañas y «Tu actividad») y, al final, «Noticias y actualizaciones». Un usuario nuevo ve los primeros pasos en lugar de las tarjetas.

### Catálogos y detalle de sistema (Explore + Read)

Tarjetas con retratos, filtros claros y resultados fáciles de escanear. En detalle, fichas más informativas y contenidos extensos con ancho de lectura controlado. Las tarjetas no tienen que usar todas la misma composición visual.

### Crear personaje y subir de nivel (Create)

Pasos reconocibles, validación próxima al campo, explicaciones accesibles, borradores recuperables y resumen de decisiones. En acciones críticas, distinguir «Guardar», «Continuar» y «Confirmar» según el resultado real.

**Subida de nivel:** el resumen lateral lleva siempre una tabla «Antes → Después» (nivel, PG máximos —con el dado y su media hasta que se eligen—, bonificador por competencia y, si lanza conjuros, los espacios por nivel y la Magia de pacto); lo que cambia se resalta en `success`.

### Ficha de personaje (Operate)

Legibilidad inmediata de PV, CA, iniciativa, características, tiradas, conjuros, estados y recursos. La densidad es deliberada, pero las áreas táctiles y etiquetas siguen siendo accesibles. El arte no compite con los números.

**Maquetación por contenedor:** las tres columnas de la ficha dependen del ancho de la propia ficha (`@container`, `@6xl` = 1152px), no del de la ventana: con el asistente acoplado pasa a dos columnas en vez de apretarse.

**Móvil:** la cabecera del personaje es compacta (retrato de 64px, Inspiración e Iniciativa en una fila) para que los PG entren en la primera pantalla; las pestañas quedan fijas bajo la barra de PG/CA. Sin barra inferior.

**Distancias:** una sola unidad en pantalla, la que elija el usuario en Ajustes › Preferencias (**pies por defecto**, metros opcional), en la ficha, el creador, los conjuros y el compendio. Nunca «9 metros (30 pies)». Todo texto con distancias pasa por `localizeDistances` (`lib/utils/distance.ts`) o los componentes `Dist` / `FeetNumber` (`app/components/ui/DistanceUnit.tsx`). El texto largo de reglas (descripciones) aún no se convierte.

**Letra de los textos largos:** `Bbcode` tiene dos variantes. `rules` (por defecto) para reglas y descripciones del compendio: Source Sans 3 y distancias en la unidad elegida. `user` para lo que escriben las personas (foro, diario, descripción de campaña, noticias, historia del personaje, vista previa del editor): Source Sans 3 y el texto tal cual.

**Elecciones cortas:** habilidades, pericias, maestrías con armas y otras listas de hasta 40 opciones se eligen con chips (casillas accesibles con contador «elige 2 (1/2)»), no con desplegables que esconden las opciones.

**Contenido sin traducir:** se marca con «EN» (`UntranslatedTag`) junto al nombre en listados y selectores; los listados del compendio ofrecen «Solo en español». En especies y clases sin traducción del manual se muestra la presentación propia en español (`es-blurbs.json`) y el texto original queda plegado.

### Campañas y comunidad (Explore + Create + Read)

Las portadas e identidades de campaña pueden ser expresivas. Los formularios de creación e invitación siguen Create. El diario y el foro siguen Read. El contenido social debe distinguir estados de relación, mensajes, permisos y privacidad sin códigos visuales ambiguos.

- **Social** se divide en tres apartados enlazados (`?tab=`): *Mi círculo* (amigos y disponibilidad propia), *Explorar jugadores* (buscador con resultados en la página) y *Solicitudes* (recibidas y enviadas). Un bloque que solo mostraría un vacío («ningún amigo busca grupo») no se pinta.
- **Menciones:** en lo que escriben los usuarios (`Bbcode` variante `user`), «@usuario» es un enlace a su perfil con aspecto de chip (`bg-brand/10`, `brand-soft`); no dentro de otro enlace.
- **Mensajes** ocupan la altura disponible bajo la barra y ocultan el pie (`[data-messages-shell]`). **Notificaciones** enlazan a «Configurar avisos». Ajustes › Privacidad enlaza a «Gestionar bloqueados», que abre la lista (siempre presente, aunque esté vacía) en Mi círculo.
- **Perfil:** el resumen muestra hasta tres **personajes destacados** elegidos en Ajustes › Perfil de jugador, en tarjetas altas (3:4) con el retrato grande; sin destacados, los recientes y, para el dueño, el enlace para elegirlos. Siguen la privacidad de «Personajes» y nunca incluyen PNJ.
- **Social es para personas; Explorar será para campañas y libros.** «Busco grupo» es del jugador; «Busco jugadores», de la campaña. Ver `docs/explorar-y-biblioteca.md`.

### Ajustes (Create)

**Columna lateral** (`SettingsNav`): arriba quién eres (avatar, nombre y «Ver mi perfil»), los apartados (Perfil, Cuenta y seguridad, Notificaciones) y, separados al final, «Borrar cuenta» y «Cerrar sesión». En móvil, fila desplazable sin la identidad. **Cada apartado lleva su propia cabecera** (`PageHeader` estándar: «Tu perfil», «Cuenta y seguridad»…); no hay un H1 «Ajustes» común. Los bloques son **planos, separados por una línea `line`**, sin tarjetas apiladas; solo «Borrar cuenta» va en una caja con tinte de `danger`. En la contraseña, los requisitos (8 caracteres, que no sea fácil de adivinar, que coincidan) se marcan en vivo con icono y texto.

Los formularios largos se dividen en apartados que se muestran **de uno en uno** (navegación lateral en escritorio, chips en móvil) sobre un único formulario: los cambios de todos los apartados se conservan y una sola `SaveBar` los guarda. Los apartados con cambios pendientes se marcan. Las decisiones con efecto visual llevan **vista previa en vivo** (cabecera del perfil) y las de privacidad, una tabla de qué ve cada público (desconocidos, amigos, tú) calculada con las mismas reglas que el servidor.

## 10. Do's and Don'ts

### Do

- **Do** usar tokens de diseño en lugar de colores y tamaños sueltos.
- **Do** elegir el modo adecuado antes de componer una pantalla nueva.
- **Do** reservar una acción primaria por unidad de decisión, no por página entera.
- **Do** usar 16px para contenido normal y 14px solo cuando la densidad esté justificada.
- **Do** crear profundidad con escalones de superficie, bordes y composición.
- **Do** permitir ilustraciones significativas en Explore sin entorpecer la lectura.
- **Do** reutilizar `formStyles` (`primaryButton`, `secondaryButton`, `ghostButton`, `iconButton`, `chip`, `badge`, `pageTitle`) mientras se amplía el catálogo de componentes.
- **Do** comprobar estados vacíos, carga, fallo, foco, móvil e impresión de cada flujo relevante.

### Don't

- **Don't** adoptar la densidad de la ficha en Inicio, registro o formularios extensos.
- **Don't** poner dos CTA rojos compitiendo dentro de una misma decisión.
- **Don't** usar rojo de marca como texto pequeño sobre fondo oscuro.
- **Don't** anidar paneles sin contraste tonal o separación estructural.
- **Don't** escribir títulos normales en mayúsculas ni duplicar encabezados con etiquetas decorativas.
- **Don't** incrustar texto funcional dentro de banners e ilustraciones.
- **Don't** abusar de efectos, brillos, degradados de texto, sombras grandes o animaciones no informativas.
- **Don't** usar barra roja izquierda en títulos o tarjetas genéricas: pertenece a navegación vertical activa.
- **Don't** modificar los iconos existentes de `public/assets/icons/light/` sin una decisión explícita de rediseño.

## 11. Implementación y migración

Este documento define **la guía objetivo**. Editarlo no cambia por sí mismo el código actual de Roll2Go. Las ampliaciones requieren revisar tokens de Tailwind/CSS, componentes compartidos y pantallas afectadas.

**Estado de la migración** (`app/globals.css`):
- Hecho: `surface-inset`, `panel-raised`, `overlay`, `shadow-sm` y `shadow-overlay` están registrados; `line-strong` (`#66736f` → `#6c7975`) y `danger` (`#f45d5d` → `#f56464`) tienen ya los valores nuevos.
- Hecho: los campos de formulario usan `surface-inset`; menús, popovers, tooltips, diálogos y barras fijas usan `overlay` + `shadow-overlay`; no quedan sombras sueltas ni halos rojos, y las tarjetas ya no se elevan en hover (solo cambia el borde).
- Excepciones deliberadas: el relleno de autocompletado de `AuthField` y la máscara de `ImageCropper` usan `box-shadow` como técnica, no como sombra; el logotipo sobre la portada del sistema conserva `drop-shadow` para separarse del arte.
- Pendiente: usar `panel-raised` en submódulos (salvaciones con competencia, bloques anidados).

**Orden sugerido:**
1. Registrar tokens nuevos (`surface-inset`, `panel-raised`, `overlay`, `shadow-sm`, `shadow-overlay`) y ajustar `line-strong` y `danger`.
2. Actualizar tipografía base y botones sin alterar las medidas compactas de la ficha.
3. Extender los estilos compartidos y documentar estados de foco, error, carga y deshabilitado.
4. Implementar `PageHeader`, `EmptyState`, `Stepper`, `StatCard`, `ResponsiveTable` y patrones de diálogo.
5. Aplicar los modos por pantalla y revisar escritorio, móvil y táctil.
6. Auditar contraste, teclado, lectores de pantalla, movimiento reducido e impresión.

### 11.1 Referencia rápida de tokens en código

Para evitar valores dispersos, mapear siempre los tokens del sistema a variables CSS o utilidades semánticas:

| Token | Valor | Variable CSS | Uso habitual en utilidades |
| --- | --- | --- | --- |
| `surface` | `#14181a` | `--color-surface` | `bg-surface` (fondo de página) |
| `surface-inset` | `#111517` | `--color-surface-inset` | `bg-surface-inset` (inputs, huecos) |
| `panel` | `#1d2326` | `--color-panel` | `bg-panel` (tarjetas base) |
| `panel-raised` | `#262d30` | `--color-panel-raised` | `bg-panel-raised` (submódulos, salvaciones) |
| `overlay` | `#262d30` | `--color-overlay` | `bg-overlay` (modales, popovers, menús) |
| `fg` / `muted` | `#f2f4f3` / `#b4bdbb` | `--color-fg` / `--color-muted` | `text-fg`, `text-muted` |
| `line` / `line-strong` | `#36403f` / `#6c7975` | `--color-line` / `--color-line-strong` | `border-line`, `hover:border-line-strong` |
| `brand` / `brand-soft` | `#d0303a` / `#f27474` | `--color-brand` / `--color-brand-soft` | `bg-brand`, `text-brand-soft`, `bg-brand/10` |
| `danger` / `success` / `warning` | `#f56464` / `#6fd08c` / `#e0a33a` | `--color-danger` … | `text-danger`, `bg-danger/10` |
| `rounded.control` / `rounded.card` | 6px / 12px | (Tailwind) | `rounded-md`, `rounded-xl` |
| `shadows.sm` / `shadows.overlay` | ver arriba | `--shadow-sm` / `--shadow-overlay` | `shadow-sm`, `shadow-overlay` |

**Compatibilidad:** los valores originales de marca, `surface`, `panel`, `fg`, `muted`, `line` y radios se han conservado. Las nuevas capas y estilos son propuestas a implementar, no afirmaciones de que ya existan en el proyecto. Las notas de fechas, ramas y migraciones históricas pertenecen a un `CHANGELOG.md` o registro de decisiones, no a las reglas normativas de este archivo.

### Paneles de detalle (diciembre de 2026)

Hechizos y las fichas que reutilizan StatDialog comparten `detail-panel`: título en Rokkitt a 30px, cierre de 44px, relleno de 20px en móvil y 32px en escritorio. Los datos principales (`detail-facts`) se separan con líneas horizontales, sin tarjetas anidadas. Las reglas se leen en Source Sans 3 a 16px, peso normal e interlineado 1,75. Las etiquetas y las cifras conservan la sans. Los iconos de escuela mantienen su SVG de color completo, recortado únicamente por esquinas de 8px; las insignias de clase conservan su forma circular.
