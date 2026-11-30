# Auditoría de coherencia visual de Roll2Go

Fecha: 24 de noviembre de 2026. Referencia de estilo: el **Inicio** (portada pública y tablero con sesión). Complementa a `auditoria-ui-ux-2026-11-24.md`, que trata la continuidad de tareas; aquí se trata el **lenguaje visual entre secciones**.

**Evidencia:** navegador a 1440 px sin sesión (Inicio, Sistemas, D&D 5.5, Clases, Acceso, Noticias); lectura de código de las secciones privadas (Personajes, Campañas, vista de campaña, Social, Ajustes, Notificaciones, Mensajes); detector de Impeccable sobre `app/`. **No verificado en pantalla:** las secciones privadas renderizadas (el navegador no tenía sesión) ni el móvil.

## Dictamen

El Inicio tiene un lenguaje propio y fuerte: portada panorámica a sangre, etiqueta corta en `brand-soft` sobre titular de 800, tres tarjetas temáticas con color propio (violeta, rojo profundo, verde), remate de piedra y carruseles de portada. **Ese lenguaje se queda en el Inicio.** En cuanto el usuario entra en cualquier sección, la app cambia a un registro distinto: título de 30 px a pelo, contenedor con otro ancho y una pila de paneles grises. Los tokens sí son coherentes (colores, radios, botones); lo que no lo es es la **composición de página**.

La mejora no pide rediseñar: pide **llevar tres piezas del Inicio al resto** (cabecera de sección, color temático por área y estado vacío ilustrado) y unificar contenedores y encabezados.

## Coherencia por sección

| Sección | Parecido al Inicio | Qué rompe |
|---|---|---|
| Inicio público / tablero | Referencia | — |
| Sistemas (índice) | Medio | La portada de D&D es una tarjeta encajada, no una banda; título sin etiqueta. |
| Detalle de sistema | Bajo | H1 de 30 px encima de la imagen; la imagen vive dentro de la columna; «Accesos rápidos» mezcla reglas con «Mis personajes», «Campañas» y «Crear personaje». |
| Catálogos (Clases, Especies…) | Medio | Trazo rojo bajo el H1 y bajo cada nombre de tarjeta: firma que el Inicio no usa y que DESIGN.md reserva a la ficha y a `[h]`. |
| Mis personajes / Mis campañas | Bajo | Empiezan con título y botón; ninguna conexión con las tarjetas violeta y roja que llevan hasta aquí desde el Inicio. Anchos distintos entre sí (1280 / 1120 px). |
| Vista de campaña | Alto | Banner fundido con máscara: lo más cercano al Inicio. Buen modelo. |
| Social / Mensajes / Notificaciones | Bajo | Tres anchos (1120 / pantalla completa / 672 px) y tres tamaños de título (30 / 20 / 30 px). |
| Ajustes | Bajo | Pila de tarjetas, cada una con su botón rojo; no comparte nada con el Inicio salvo los tokens. |
| Acceso y registro | Bajo | Tarjeta centrada sobre un halo rojo; ni rastro de las ilustraciones que acaban de ver en la portada. |
| Noticias (lista) | Medio | Una sola tarjeta en un contenedor de 1280 px: mucho vacío a la derecha. |

## Hallazgos por prioridad

### P1 — No existe una cabecera de página común

**Evidencia:** más de 40 `<h1>` con al menos cinco tratamientos: `text-xl` (Mensajes), `text-2xl` (detalle de clase, especie, errores), `text-3xl` (la mayoría), `sm:text-4xl` (CatalogHeader) y `clamp(2.5rem…4.25rem)` (Inicio). Solo 10 usan `pageTitle` de `formStyles.ts`; el resto repite la clase a mano. La etiqueta superior del Inicio (mayúsculas, `brand-soft`) no aparece en ninguna otra página. DESIGN.md §7.6 ya define `PageHeader`, pero no está implementado.

**Recomendación:** crear `app/components/ui/PageHeader.tsx` con tres variantes y usarlo en todas las páginas:

- **`banner`** (secciones de primer nivel: Personajes, Campañas, Social, Sistemas): banda a todo el ancho de 220–280 px con la ilustración de su tarjeta del Inicio bajo el mismo velo diagonal de `PublicHero`, etiqueta + título de 40–48 px + descripción + acción primaria. Es el Inicio en pequeño.
- **`standard`** (subpáginas, formularios, catálogos): etiqueta, H1 de 32 px (`headline`), descripción y acción; sin imagen.
- **`compact`** (ficha, mensajes, Operate): una línea, sin etiqueta.

La etiqueta sustituye al trazo rojo bajo el título y orienta («Sistemas · D&D 5.5», «Ajustes · Cuenta»). **Comando:** `/impeccable layout` + `/impeccable typeset`.

### P1 — El color temático de las tarjetas del Inicio no continúa en su sección

El Inicio promete tres mundos con color propio (`theme` en `homeImages.ts`: violeta Personajes, rojo profundo Campañas, verde Comunidad). Al pulsar, el usuario llega a una página gris idéntica para las tres. **Recomendación:** que cada sección herede su `theme` en la banda de cabecera (brillo elíptico de `light` arriba a la derecha y la misma ilustración) y, con mucha moderación, en su estado vacío. El rojo de marca sigue siendo la única acción; el tema es ambiente, nunca botón ni texto. Así el Inicio deja de ser una portada y pasa a ser el **mapa** de la app. **Comando:** `/impeccable colorize`.

### P1 — Ajustes no se parece a nada del resto (y las referencias lo resuelven)

**Evidencia:** `AccountForms.tsx` apila tarjetas `panel` (Usuario, Contraseña, Correo), cada una con su `primaryButton`; `ProfileForm.tsx` usa `SaveBar`. Dos modelos de guardado distintos dentro de Ajustes. La contraseña da la regla en una línea de ayuda que cambia de texto.

**Qué tomar de las referencias (Heart of Daggers)** — la estructura, no su tema claro ni el violeta:

1. **Columna lateral de cuenta** con iconos, el apartado activo marcado y **«Cerrar sesión»** al final, separado. Roll2Go ya tiene la columna (`SettingsNav.tsx`); falta la identidad arriba (avatar + nombre + «Ver mi perfil público») y cerrar sesión. Se puede añadir abajo una tarjeta temática pequeña (la verde de Comunidad: «Completa tu perfil para que te encuentren»), en el papel de su «Become a Creator».
2. **Cabecera por apartado:** etiqueta pequeña («Seguridad de la cuenta»), título grande («Cambia tu contraseña») y una frase. Es exactamente la etiqueta + titular del Inicio: encaja sin inventar nada.
3. **Apartados planos separados por una línea `line`**, no tarjetas apiladas. Menos cajas, más aire, más parecido al Inicio.
4. **Campos en rejilla** (nombre, apellidos, nombre visible en tres columnas en escritorio) en lugar de un campo por fila.
5. **Lista de requisitos de contraseña en vivo** (✓/✗ con icono y texto: 8 caracteres, coinciden…). Es más clara que el texto que cambia y no depende solo del color.
6. **Un solo botón de guardar por apartado**, ancho completo en el de contraseña, y la alternativa debajo («¿Prefieres hacerlo por correo? Envíame un enlace»).

No copiar: el botón primario flotando a la derecha a media altura del formulario (en la referencia 1 queda lejos de los campos que guarda) ni los textos de ayuda gris claro sobre gris, de contraste dudoso. **Comandos:** `/impeccable layout` sobre `app/(main)/settings`, `/impeccable clarify` para la lista de requisitos.

### P2 — Cuatro anchos de contenedor

`max-w-280` (1120 px: Campañas, Social, vista de campaña), `max-w-320` (1280 px: Personajes, Sistemas, Noticias), `max-w-5xl` (1024 px: Ajustes) y `max-w-2xl` (672 px: Notificaciones). Personajes y Campañas son hermanas y miden distinto: al pasar de una a otra, todo salta 80 px. **Recomendación:** 1280 px por defecto (el del Inicio: todas sus secciones usan `max-w-320`), 1024 px para formularios y ~68ch para lectura. Llevarlo a un `PageShell` junto a `PageHeader`.

> **Actualización (mismo día):** implementados `PageHeader` (banner / standard / compact) y `PageShell`. Las etiquetas sobre el título propuestas más arriba se descartaron al implementarlo: la orientación la da el enlace de vuelta o las migas, y el título se basta solo.

### P2 — Estados vacíos con cuatro estilos

Borde discontinuo con `SearchX` en `text-line`; borde discontinuo con `bg-surface/30` **y** `shadow-sm` (sombra en un elemento no flotante, contra §5); `MapIcon` en `text-line-strong`; textos `text-sm` donde DESIGN pide 16 px en Explore. **Recomendación:** componente `EmptyState` (§7.7) con la ilustración temática de la sección, título, frase y acción. El vacío de «Aún no tienes ningún personaje» es la primera impresión de un usuario nuevo: merece el mismo cuidado que la portada. **Comando:** `/impeccable onboard`.

### P2 — Acceso y registro desconectados de la portada

Quien pulsa «Empieza tu aventura» pasa de una portada a sangre a una tarjeta pequeña sobre negro. **Recomendación:** composición partida en escritorio: a la izquierda la ilustración de `HeroSlideshow` (estática, sin Ken Burns, para no distraer de un formulario) con el mismo velo; a la derecha el formulario sobre `surface`. En móvil, solo una franja de imagen arriba. **Comando:** `/impeccable layout`.

### P2 — Detalle de sistema: imagen encajada y navegación mezclada

El H1 queda encima de la portada en lugar de sobre ella, y «Accesos rápidos» mezcla reglas (Especies, Clases…) con navegación global (Mis personajes, Campañas, Crear personaje), contra §7.5 («navegación global separada de navegación de sistema»). **Recomendación:** banda de portada como en `PublicHero` con el logotipo del sistema y «Crear personaje» como acción principal; columna lateral solo con reglas; lo «Próximamente» agrupado al final y atenuado como en `CoverCard`.

### P3 — Firmas de marca fuera de su sitio

- Trazo rojo bajo el H1 y los nombres de tarjeta en catálogos (`CatalogHeader`, `CatalogCard`): pasarlo a la etiqueta de `PageHeader`.
- Barra izquierda de 4 px en las entradas de sesión del diario (`campaigns/[id]/(view)/log/page.tsx:143`): §6 la reserva a la navegación vertical activa. Usar `panel-raised` o una etiqueta «Sesión».

### P3 — Deriva de tokens

Unos 45 usos de colores de la paleta de Tailwind (`black`, `gray-*`, `red-*`…) en lugar de tokens (algunos legítimos, como los velos negros sobre imágenes; conviene revisarlos uno a uno) y hexadecimales sueltos en `HomeHub.tsx` y `EditorialSection.tsx` (los de los temas deberían vivir en `homeImages.ts`). Tamaños fuera de la escala señalados por el detector: `8px` en `SkillsBox.tsx:34`, `1.375rem` en `CatalogCard.tsx:43`, `1.0625rem` en `NewsArticle.tsx:57` (este último está documentado en §7.17 como 17 px: falso positivo).

## Lo que funciona y hay que conservar

- **Tokens bien adoptados:** superficies, radios, foco y botones de `formStyles` son coherentes en toda la app; el problema es de composición, no de paleta.
- **Vista de campaña:** el banner fundido con máscara ya es el puente entre el Inicio y una sección. Es el modelo para la variante `banner`.
- **Carruseles y `CoverCard`:** reutilizados entre Inicio y Sistemas con el mismo comportamiento.
- **Navegación de Ajustes:** columna lateral con apartados de Perfil desplegados y «Borrar cuenta» separado; solo le falta identidad y cerrar sesión.

## Orden recomendado

1. **[P1] `/impeccable layout`** — `PageHeader` (banner / standard / compact) y `PageShell` con los anchos unificados; aplicarlos a Personajes, Campañas, Social y Sistemas.
2. **[P1] `/impeccable colorize`** — heredar el `theme` de cada tarjeta del Inicio en la banda de su sección.
3. **[P1] `/impeccable layout`** sobre Ajustes — apartados planos, cabecera con etiqueta, rejilla de campos, identidad y cerrar sesión en la columna, lista de requisitos de contraseña.
4. **[P2] `/impeccable onboard`** — `EmptyState` ilustrado común.
5. **[P2] `/impeccable layout`** — acceso/registro partido y portada del detalle de sistema.
6. **[P3] `/impeccable polish`** — trazos y barras fuera de sitio, tokens sueltos y tamaños fuera de escala.

Antes de cerrar, revisar con sesión iniciada y a 390 px las secciones privadas, que en esta auditoría solo se leyeron en código.
