# Sección «Sistemas» — diseño

**Fecha:** 2026-11-10 · **Estado:** aprobado en conversación, pendiente de revisión escrita

## Objetivo

Dar a Roll2Go una sección por sistema de juego, como la de Nivel20: un desplegable «Sistemas» en la navegación y, para D&D 5.5
(2024), una página con una descripción del sistema y accesos rápidos. En esta entrega se construyen las páginas de Especies y de
Clases (con el detalle de cada clase) y los accesos a Mis personajes, Campañas y Crear personaje filtrados por sistema.

## Requisitos (del usuario)

1. «Sistemas» en la navegación abre un desplegable con los sistemas. Solo D&D 5.5 funciona; los demás llevan a una página
   «Este sistema aún está en desarrollo, espera próximas actualizaciones».
2. Página del sistema: descripción en el centro y menú de accesos rápidos a la derecha.
3. Especies y Clases: **todas, agrupadas por libro, solo de los libros a los que tiene acceso el usuario** (oficiales visibles y
   propios, como en el creador).
4. Tarjetas al estilo de D&D Beyond, con los retratos de `public/assets/species-portraits` y `class-portraits` y un degradado
   que los funde con el fondo.
5. Detalle de clase al estilo de Nivel20: cabecera con descripción, equipo y datos, tabla de progresión y rasgos por nivel.
6. Mis personajes y Campañas desde el sistema muestran solo los de ese sistema. Crear personaje abre el creador con él.
7. Textos de presentación: **originales en español escritos para Roll2Go**. No se traducen ni copian textos del Manual, de
   D&D Beyond ni de Nivel20 (solo el SRD tiene licencia libre); las capturas son referencia de estilo.

## Fuera de alcance

Las páginas de Trasfondos, Dotes, Conjuros, Bestiario, Estados y Libros de reglas (salen como «Próximamente»), un detalle de
especie propio (basta un diálogo), el acceso sin sesión y cualquier escritura en la base de datos.

## Rutas

| Ruta | Contenido |
|---|---|
| `/systems/[system]` | Página del sistema; si no está disponible, la de «en desarrollo». Id desconocido → 404. |
| `/systems/[system]/species` | Especies por libro. Solo en sistemas disponibles (si no, la de «en desarrollo»). |
| `/systems/[system]/classes` | Clases por libro. |
| `/systems/[system]/classes/[class]` | Detalle de una clase. `[class]` es la clave sin tipo ni libro (`barbarian`); con `?book=<id>` se elige el libro si hay varias. Sin ninguna accesible → 404. |
| `/characters?system=<id>` | Listado de siempre filtrado por sistema, con aviso y enlace para quitar el filtro. |
| `/campaigns?system=<id>` | Ídem. |

Todas dentro de `app/(main)`, con sesión (`requireUser`), como el resto. Las rutas siguen en inglés, como las existentes.

## Componentes

### Navegación (`app/components/layout/Navbar.tsx`)
Elemento «Sistemas» con un botón que abre un menú (`role="menu"`, teclado: flechas, Escape cierra y devuelve el foco) con los
sistemas de `lib/utils/systems.ts`: logo o título y edición; los no disponibles con la marca «En desarrollo». Activo en
`/systems/...`. En el menú móvil, una lista plegable dentro del panel lateral.

### Página del sistema
- Columna central: ilustración del sistema (`System.image`), descripción propia y un aviso «Contenido en desarrollo» con lo que
  falta. La descripción y el aviso van en `lib/utils/systems.ts` (campo nuevo `about` con párrafos), no en el componente.
- Columna derecha («Accesos rápidos»): Especies, Clases, Mis personajes, Campañas y Crear personaje enlazados; Trasfondos, Dotes,
  Conjuros, Bestiario, Estados y Libros de reglas sin enlace, con «Próximamente» (`aria-disabled`). Iconos de `lucide-react`.
- En móvil, los accesos van debajo de la descripción.
- Página «en desarrollo»: nombre e ilustración del sistema, el mensaje y un enlace a Inicio.

### Especies
- Datos: `listEntries({ books, kind: "species" })` con los libros del usuario (`usableBooks` sin campaña ni filtro), agrupados
  por `bookName` en el orden de la lista de libros. El Manual del Jugador 2024 va primero.
- Cada grupo es plegable (abierto el primero) y hay un buscador por nombre (en español o inglés) y libro, en el cliente.
- Tarjeta: nombre (`nameEs` o `name`), libro, frase propia, «Rasgos de <especie>» con los nombres de sus rasgos en español
  (`nameEs`; si no hay, el inglés) y botón «Ver detalles» que abre un diálogo con su descripción (`descriptionEs` o
  `description`, con la etiqueta «Sin traducir» si es la inglesa), con el mismo diálogo accesible que la ficha.
- Retrato: `portraitSrc("species", id)` alineado a la derecha, con un degradado del color del panel (izquierda) a transparente
  (derecha) encima, para que el texto se lea sobre él.

### Clases
- Datos: `listEntries({ books, kind: "class" })`, agrupadas por libro como las especies.
- Tarjeta: icono de clase (`iconSrc("class", id)`), nombre, libro, frase propia, característica principal, dado de golpe y
  salvaciones (de `ClassData`, con los nombres en español de `labels.ts`) y botón «Ver detalles» a su página. Retrato con el
  mismo degradado.
- Detalle (`/classes/[class]`):
  - Cabecera: icono y nombre; párrafo propio de introducción; equipo inicial (opciones de `ClassData.equipment`, como el
    creador); a la derecha, origen (libro), dado de golpe, requisito de multiclase, «Crear personaje <clase>»
    (`/characters/new?system=<id>`) y «Compartir» (copia la dirección); el retrato debajo.
  - Pestañas (enlaces con `?tab=`, accesibles como las de la ficha): **Tabla de clase** (nivel, bonificador de competencia,
    rasgos del nivel y las columnas de `ClassData.table`), **Rasgos de clase** (cada rasgo por nivel con su descripción, en
    español si la hay y si no la inglesa con «Sin traducir») y **Subclases** (las de la clase en los libros del usuario, con sus
    rasgos por nivel).
  - Lo que ya calculan la ficha y el creador (rasgos por nivel, tabla de clase, nombres de equipo) se reutiliza en vez de
    reescribirse.

### Filtros por sistema
`listMyCharacters` y `listMyCampaigns` aceptan `system` (opcional). Con un id de la lista de sistemas filtran por `systemId`;
con uno desconocido se ignora. Las páginas muestran «Mostrando solo <sistema>» con un enlace que quita el parámetro.

## Textos propios

`lib/rules/i18n/es-blurbs.json`: `{ "species": { "<nombre en inglés en minúsculas>": { "card": "…" } }, "classes": { "<id>": { "card": "…", "intro": "…" } } }`.
Por nombre y no por clave, para que una especie repetida en varios libros comparta texto. Frases de tarjeta de una o dos líneas
(máx. 200 caracteres) y párrafo de clase de 2–4 frases (máx. 700). Originales: describen el concepto con palabras propias, sin
seguir la estructura ni las frases de ningún texto publicado. Se escriben para todas las especies y clases del catálogo oficial;
lo que no tenga texto muestra solo sus datos y rasgos.

## Pruebas

- Agrupación por libro: orden (Manual 2024 primero), libros sin entradas omitidos, entradas de libros no accesibles excluidas.
- Filtro por sistema de personajes y campañas: id válido filtra, desconocido se ignora.
- Tabla de clase: filas 1–20 con bonificador y rasgos por nivel a partir de `ClassData` (una clase de prueba).
- Textos propios: cada clave existe en el catálogo oficial, ninguno pasa de los máximos y todos están en español.
- Navegación: el desplegable lista los 6 sistemas y marca los no disponibles.
- Revisión en la web con la sesión del usuario, solo lectura: navegación, páginas, búsqueda, diálogo, pestañas, móvil y teclado.

## Riesgos

- **Volumen de textos:** unas 100 especies. Se escriben en tandas; las que falten no rompen nada (solo datos y rasgos).
- **Rendimiento:** `listEntries` ya está en caché por libros; el detalle de clase pide sus rasgos con `getEntries` en una
  consulta.
- **Clases repetidas:** una misma clase en varios libros (2014 y 2024) se distingue con `?book=`.
