---
name: Roll2Go
description: Fichas, creador de personajes y campañas de rol en español, sobre una mesa oscura con la marca en rojo.
colors:
  brand: "#d0303a"
  brand-hover: "#b8262f"
  brand-dark: "#8f1d25"
  brand-soft: "#f27474"
  surface: "#121214"
  panel: "#222224"
  line: "#45454a"
  line-strong: "#737378"
  fg: "#f5f5f5"
  muted: "#b8b8bc"
  danger: "#ef4444"
  success: "#6fd08c"
  warning: "#e0a33a"
typography:
  display:
    fontFamily: "Lilita One, Montserrat, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1.25
  headline:
    fontFamily: "Montserrat, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.2
  title:
    fontFamily: "Montserrat, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Open Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
  meta:
    fontFamily: "Montserrat, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.4
  label:
    fontFamily: "Montserrat, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  control: "6px"
  card: "12px"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "20px"
  lg: "24px"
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
    rounded: "{rounded.control}"
    padding: "10px 20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  chip:
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  chip-active:
    backgroundColor: "#d0303a1a"
    textColor: "{colors.fg}"
  card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
---

# Design System: Roll2Go

## Overview

**Creative North Star: "La ficha viva"**

Roll2Go convierte la hoja de personaje de papel en una herramienta: precisa, siempre a mano y sin adornos. Casi toda la app está en modo Operate. El jugador prepara en el ordenador y juega con el móvil o el portátil en la mesa, así que la interfaz se lee de un vistazo, es densa donde hace falta (PV, conjuros, inventario) y no hace esperar con coreografías.

El mundo es una mesa a oscuras. El fondo es casi negro y los paneles se elevan un escalón por tono, no por sombra. El rojo de la marca es el dado: marca la acción principal, el elemento activo y la identidad, y nada más. La personalidad vive en los detalles: los retratos de clase fundidos con el panel, los iconos propios de la ficha y el logotipo con el dado. No vive en efectos.

La impresión y el PDF son parte del sistema: la ficha se imprime en claro y sin navegación, con la misma jerarquía.

**Key Characteristics:**
- Tema oscuro único (`color-scheme: dark`), con impresión en claro.
- Rojo de marca reservado a la acción principal y al estado activo.
- Profundidad por tono (surface → panel), bordes finos y sombras discretas.
- Montserrat para la voz de la interfaz, Open Sans para leer.
- Movimiento corto y de estado: aparecer, desvanecer y saltar.
- Objetivo de accesibilidad WCAG 2.1 AA.

## Colors

Una paleta contenida de grises fríos casi neutros con un único acento rojo saturado.

### Primary
- **Rojo dado** (brand): el fondo del botón principal, el subrayado de la pestaña activa del menú, el chip activo (borde y fondo al 10 %) y la línea fina bajo el título de las tarjetas de catálogo.
- **Rojo dado presionado** (brand-hover): el hover y el estado pulsado del botón principal.
- **Rojo sangre seca** (brand-dark): acentos profundos y el rojo de marca al imprimir.
- **Rojo brasa** (brand-soft): el rojo cuando tiene que ser texto o icono sobre fondo oscuro (contadores de chips activos, iconos de aviso, enlaces de «volver») y el anillo de foco.

### Neutral
- **Mesa nocturna** (surface): el fondo general de la página y de los inputs; los inputs quedan «hundidos» en el panel.
- **Tapete** (panel): tarjetas, modales, menús y la ficha; es el primer escalón de elevación.
- **Hilo** (line): bordes de tarjetas y separadores.
- **Hilo marcado** (line-strong): bordes de inputs y botones secundarios, y el hover de las tarjetas.
- **Pergamino** (fg): el texto principal.
- **Ceniza** (muted): texto secundario, metadatos, placeholders y etiquetas de campos.

### Semantic
- **Peligro** (danger): errores de formulario y acciones destructivas.
- **Éxito** (success): confirmaciones.
- **Aviso** (warning): estados que piden atención sin ser un error (cuenta suspendida, concentración, PV por debajo de la mitad).

### Named Rules
**La regla del dado único.** El rojo de marca rellena como mucho una acción por zona: la principal. Las acciones secundarias van en panel con borde, nunca en rojo.

**La regla del dado en la ficha.** En la ficha, el rojo brasa marca lo que se tira (golpe, daño, el número de la iniciativa) y el rojo de marca, los estados que cambian las tiradas (ventaja o desventaja activas, el modo que impone un estado con contorno discontinuo, usos disponibles, PV bajos). Las CD que no se tiran, los títulos de caja, el nombre, los modificadores negativos y los marcadores de competencia van en `fg`. Los interruptores (preparar, equipar) son un estado, no una tirada: activados van en `fg`, nunca en rojo. El verde se reserva para la curación. El modo «Normal» activo es neutro.

**La regla del rojo legible.** El rojo de marca no se usa como color de texto pequeño sobre surface o panel (no llega a 4,5:1). Para texto e iconos, usa el rojo brasa.

**La regla del token.** El texto principal es `fg`, no `white` ni los grises de Tailwind. Migrado el 2026-11-17: `text-white` solo queda sobre fondos de color pleno (rojo de marca, peligro, velos negros), donde el blanco es correcto; no quedan `text-gray-*` ni hex sueltos (`#6fd08c` → `success`, `#e0a33a` → `warning`).

## Typography

**Display Font:** Lilita One (con Montserrat de reserva)
**Body Font:** Open Sans (sans-serif)
**Label/Heading Font:** Montserrat

**Character:** Montserrat da a la interfaz una voz geométrica y firme en títulos, botones y navegación. Open Sans aguanta largos bloques de reglas sin cansar. Lilita One es la voz de cartel y aparece solo en los nombres de los sistemas de Inicio.

### Hierarchy
- **Display** (400, 1.875–2.25rem, 1.25): solo los nombres de sistema en la rejilla de Inicio.
- **Headline** (800, 1.875rem, 1.2): el h1 de cada página («Mis personajes», «Clases», nombre de la campaña).
- **Title** (700, 1.25rem, 1.4): los títulos de tarjeta y de sección de la ficha y de los formularios.
- **Body** (400, 0.875rem, 1.6): casi todo el texto de la interfaz. La prosa de reglas va en 1rem con un ancho de 65–75ch.
- **Label** (700, 0.75rem): etiquetas de botones del catálogo, metadatos y contadores. La navegación usa Montserrat 700 de 13px en mayúsculas.

### Named Rules
**La regla de la voz única.** Las mayúsculas con tracking son de la navegación y de los botones compactos. Los títulos de sección no se escriben en mayúsculas, y no se pone una etiqueta («FILTROS DE BÚSQUEDA») encima de un título o de un grupo de controles. Desde el 2026-11-17 los títulos y etiquetas ya no van en mayúsculas; quedan la navegación, las pestañas de la ficha y los botones compactos.

## Layout

- Contenedores centrados: unos 1120px en Inicio y 1200px en Sistemas, con 20px de margen lateral.
- La navegación completa aparece desde 1248px (`--breakpoint-nav: 78rem`); por debajo hay un menú hamburguesa desplegable.
- Rejillas de 1 a 3 columnas para las tarjetas. El detalle de un sistema usa contenido más una columna fija de 20rem con accesos rápidos (pegajosa en escritorio y debajo en móvil).
- Las tarjetas tienen 20px de relleno en móvil y 24px desde `sm`. Las tarjetas de la ficha usan 16 y 24px.
- La ficha agrupa sus secciones en paneles con pestañas y las colapsa en móvil (`MobileCollapse`).
- El ritmo vertical va en pasos de 4px: 6 y 12px dentro de un grupo, 20–24px entre bloques.

## Elevation & Depth

Es un sistema de capas por tono: surface (#121214) es el suelo y panel (#222224) es el primer escalón. Los bordes de 1px (`line`) delimitan los bloques. Las sombras son discretas y casi siempre la `shadow-sm` de las tarjetas de catálogo. Las sombras grandes quedan para lo que flota sobre la página: el menú móvil (`0 12px 30px rgba(0,0,0,.6)`), los diálogos y los desplegables. Para imprimir se eliminan todas.

### Named Rules
**La regla del trazo de marca.** Los títulos de caja de la ficha llevan debajo un trazo rojo corto (24 × 2 px, rojo de marca), la misma firma que la línea de las tarjetas del catálogo. Es identidad, no estado: no se usa en barras de sección ni en títulos plegables. El escudo de la CA va en rojo brasa con un relleno al 10 %.

**La regla del escalón.** Un bloque se eleva cambiando de surface a panel y añadiendo un borde, no con una sombra. Nunca va un panel dentro de otro panel del mismo tono.

## Shapes

Las esquinas se asignan por tamaño:
- **Controles** (botones, inputs, selects, botones del catálogo): 6px.
- **Tarjetas, paneles, diálogos y la ficha**: 12px.
- **Chips, avatares, contadores y el botón flotante del asistente**: redondos.

`card` en formStyles ya usa 12px y los controles de 4px pasaron a 6px (2026-11-17). Quedan tarjetas con `rounded-lg` (8px): al tocarlas, se migran a esta regla.

Los retratos de clase y especie se funden con el panel mediante una máscara de degradado, sin borde visible: es el gesto distintivo del catálogo.

**La regla de la barra de estado.** El borde rojo izquierdo de 4px solo marca el elemento activo en las navegaciones verticales (menú móvil, ajustes, menú de sistemas). Los títulos de tarjeta no la llevan: ganan peso con la tipografía (Montserrat 700–800 en `fg`) o, si necesitan acento, con la línea roja de 1px del catálogo. Decidido tras la crítica de la ficha (2026-11-15) y ya aplicado a `cardTitle` y a los títulos de campaña, social e Inicio.

## Components

### Buttons
- **Shape:** esquinas de control (6px).
- **Primary:** fondo rojo dado, texto blanco y Montserrat 700, con 10 × 20px de relleno e icono opcional a la izquierda. Es una por zona.
- **Hover / Focus:** pasa a rojo dado presionado en 150ms. El foco es un contorno de 2px en rojo brasa con 2px de separación (global en `:focus-visible`).
- **Secondary:** panel con borde marcado y texto pergamino; en hover, el borde pasa a pergamino. Hay una variante compacta de 6 × 12px y texto de 14px para las acciones en línea.
- **Catalog:** el botón «Ver detalles» es secundario (borde marcado, texto pergamino, 14px y sin mayúsculas): en el catálogo hay una docena por pantalla y ninguna es la acción principal.
- **Disabled:** al 50 % de opacidad, sin hover.

### Chips (filtros)
- **Style:** son redondos, con borde `line` y texto ceniza; el contador va en 12px y negrita.
- **State:** el activo lleva borde rojo, fondo rojo al 10 %, texto pergamino y el contador en rojo brasa. Por dentro son radios accesibles (`radiogroup`).

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** panel sobre surface.
- **Shadow Strategy:** ninguna o `shadow-sm`; ver Elevation & Depth.
- **Border:** 1px `line`, que pasa a `line-strong` en hover cuando la tarjeta es clicable.
- **Internal Padding:** 20px en móvil y 24px desde `sm`.

### Inputs / Fields
- **Style:** fondo surface (hundido), borde de 1px `line-strong`, 6px y 10 × 12px de relleno. La etiqueta va encima en 14px semibold.
- **Focus:** el borde pasa a rojo dado, sin halo.
- **Error / Disabled:** el mensaje va debajo en 12px y en color peligro; el campo deshabilitado queda al 60 %.

### Navigation
- **Escritorio:** Montserrat 700 de 13px en mayúsculas con tracking. El activo va en blanco con un subrayado rojo de 3px abajo; en hover, el subrayado crece de izquierda a derecha.
- **Móvil:** menú desplegable bajo la cabecera con filas de 12 × 20px e icono. El activo va en panel con la barra roja izquierda (la regla de la barra de estado, en Shapes).

### Tarjeta de catálogo (firma)
- Panel de 12px y al menos 256px de alto. El texto va a la izquierda y el retrato ocupa el 60 % derecho, fundido por una máscara doble (izquierda y abajo) al 75 % de opacidad. En hover, el retrato sube al 100 % y el borde se marca, sin escalar.
- El título va en Montserrat 800 de 20px, el libro en cursiva ceniza de 12px y debajo una línea roja de 1px que ocupa el 75 % del ancho.

## Do's and Don'ts

### Do:
- **Do** usar los tokens (`fg`, `muted`, `panel`, `line`…) en vez de `white`, `gray-*` o valores `[#hex]`.
- **Do** reservar el rojo dado para una acción principal por zona y para el estado activo.
- **Do** usar el rojo brasa cuando el rojo tenga que ser texto o icono.
- **Do** elevar cambiando de surface a panel y con un borde de 1px.
- **Do** usar 6px en los controles, 12px en las tarjetas y redondo en los chips y avatares.
- **Do** mantener las transiciones en 150–300ms y las animaciones de entrada (fade-up de 0,35s, fade-in de 0,2s y pop de 0,16s) solo al aparecer contenido. Con movimiento reducido, las entradas pasan a un fundido corto y solo se animan color y opacidad (`globals.css`).
- **Do** usar las piezas de `formStyles` (`primaryButton`, `secondaryButton`, `ghostButton`, `iconButton` de 44px, `chip`, `badge`, `pageTitle`) antes que escribir las clases a mano.
- **Do** comprobar cada pantalla de la ficha también al imprimir.

### Don't:
- **Don't** poner un segundo botón rojo junto al principal.
- **Don't** escribir los títulos de sección en mayúsculas ni poner etiquetas encima de los títulos.
- **Don't** anidar paneles del mismo tono ni añadir sombras para separar bloques.
- **Don't** usar texto con degradado, brillos de color ni desenfoque decorativo.
- **Don't** usar la barra roja izquierda en títulos ni en tarjetas; solo marca el activo en las navegaciones verticales.
- **Don't** modificar los iconos de `public/assets/icons/light/`.
