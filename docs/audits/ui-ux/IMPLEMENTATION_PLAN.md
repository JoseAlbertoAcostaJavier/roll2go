# Plan de implementación — Auditoría UI/UX 30-11-2026

Deriva de [`UI_UX_AUDIT.md`](UI_UX_AUDIT.md). Los identificadores (G-xx, HOME-xx, ASIS-xx…) remiten a los informes de [`sections/`](sections/).
Esfuerzo: **Bajo** ≤ ½ día · **Medio** 1–3 días · **Alto** > 3 días o decisión de producto. «Rápida» = no toca arquitectura; «Refactor» = cambia componentes compartidos o datos.

> Nada de este plan se ha implementado. `DESIGN.md` no se ha modificado: las fases 1 y 2 proponen cambios que **requieren autorización** para actualizarlo (tokens de contenedor, reglas de uso del rojo, regla de animación en Operate/Create).

## Estado de la Fase 0 (30-11-2026)

Implementada salvo 0.8. Verificación: 1843 tests pasan, `tsc` y ESLint limpios, y comprobación en navegador (`next dev`) con capturas `after-*` en `screenshots/`.

| # | Estado | Resultado medido |
|---|---|---|
| 0.1 | ✅ | Nueva animación `animate-rise` (solo desplazamiento) en ficha, creador, subida de nivel y edición. A 300 ms la ficha se ve entera ([captura](screenshots/character-sheet/after-1440x900-sheet-300ms.png)). Falta confirmarlo con build de producción. |
| 0.2 | ✅ | Clave `creation:<sistema>:<campaña>:<borrador>`; al guardar el primer borrador adopta la conversación previa y al crear el personaje pasa a `character:<id>`; el historial lo titula «Nombre (borrador)». El borrador de Aodh ya no muestra la conversación del pícaro tiefling ([captura](screenshots/assistant/after-1440x900-open-creator-draft.png)). La conversación antigua compartida sigue listada como «Personaje nuevo». |
| 0.3 | ✅ | `aria-invalid="true"`, `aria-describedby="email-msg"` y foco en el campo ([captura](screenshots/authentication/after-1440x900-forgot_password-empty-submit.png)). |
| 0.4 | ✅ | Borradores después de los personajes: primer personaje en y=565 (antes ≈830). El objetivo y<500 llega con la cabecera compacta (1.4). |
| 0.5 | ✅ | Banner solo en Resumen; en Diario el título baja de ≈460 a y=329 ([captura](screenshots/campaigns/after-1440x900-dm-log.png)). |
| 0.6 | ✅ | Paso 1 de la subida: 962 px de alto (antes 2.534); «Añadir otra clase (multiclase) · 8 disponibles» y las 19 no elegibles en un desplegable ([captura](screenshots/level-up/after-1440x900-step1-multiclass.png)). |
| 0.7 | ✅ | `/systems/xyz` responde **404** (la carga se movió a `[system]/loading.tsx`); `/characters/new` sin sistema lleva a `/characters?nuevo=1` con el diálogo abierto. |
| 0.8 | ⏸ No aplicado | El asistente funciona sin sesión (la API lo permite con límite por IP): ocultarlo a visitantes quitaría una función pública. Al final de la página ya no tapa contenido (el pie deja sitio); la superposición durante el desplazamiento se resuelve con el modo acoplado (2.1). |
| 0.9 | ✅ | «Nv. 2» en vez de «LVL 2»; pestañas vacías y «Sin campaña» con contraste suficiente: axe sin violaciones en `/characters`. |
| 0.10 | ✅ | axe sin violaciones en el Resumen de campaña. |
| 0.11 | ✅ | El H1 contiene solo el nombre; el pronombre sigue al lado con «Pronombres:» para lectores. |
| 0.12 | ✅ | Menú Sistemas: D&D 5.5 primero y «Todos los sistemas» al final; diálogo de nuevo personaje con D&D 5.5 primero. |

## Últimos pendientes de las secciones (06-12-2026)

Pedida por el usuario: cerrar lo que quedaba en el plan y en las secciones. Verificación: 1872 tests, `tsc` y ESLint limpios. Comprobado en el navegador con la cuenta de prueba, sin errores de consola: sistema a 1440, Inicio a 2560, lista y fichas de personaje, subida de nivel, diario («⋯» → «Borrar entrada»), cabecera de campaña sin «Pantalla del DM», perfil, Ajustes (columna de 720 px), chip del creador a 390 («… · PG 10 · CA 9») y asistente (contexto en una línea y etiqueta «Historial») ([ficha](screenshots/character-sheet/after-p4-sheet-1440.png), [asistente](screenshots/assistant/after-p4-compact-tooltip-1440.png), [diario](screenshots/campaigns/after-p4-log-menu-1440.png)). De paso se corrigió una clave duplicada en Competencias (`ProficienciesBox`): dos herramientas con el mismo nombre en español («Herramientas de ladrón») salían dos veces.

| Pendiente | Estado | Resultado |
|---|---|---|
| Widget de sesión (HOME-03) | ✅ | Sin campaña preseleccionada: «Elige campaña…» y el botón desactivado hasta elegir. |
| Portada pública (HOME-04) | ✅ | La sección editorial usa otra ilustración (bardo) para no repetir la del sistema. |
| D&D 5.5 destacado (HOME-05) | ✅ | Tarjeta grande «Disponible» con «Crear personaje» y «Explorar las reglas»; los demás, en un carrusel «En desarrollo» atenuado. |
| Nombres duplicados (HOME-08) | ✅ | El logotipo es decorativo y el nombre va una vez en `sr-only`. |
| Eje a 2560 (HOME-09) | ✅ | Desde 1920 px el contenido de la barra se alinea con `max-w-app`: logo y título de la portada en x = 652 a 2560 px. |
| Registro (AUTH-04, AUTH-05) | ✅ | Sin «Repite la contraseña» (el ojo deja comprobarla; el servidor sigue aceptándola); hueco de la ayuda solo cuando es de dos líneas. |
| Portada del sistema (COMP-05) | ✅ | Dos bloques: «Jugar» (Crear personaje como acción principal, Mis personajes, Campañas) y «Compendio» (solo lo disponible y «Más secciones en desarrollo») ([captura](screenshots/compendium/after-p4-system-1440.png)). |
| «Sin campaña» (CHAR-06) | ✅ | La tarjeta solo nombra la campaña cuando la hay. |
| Resumen del creador (CRE-07) | ✅ | Ya era fijo en escritorio y plegable en móvil; ahora el chip móvil enseña «Nombre · PG · CA» y el resumen lista habilidades y equipo elegidos. |
| Barra de la subida de nivel (LVL-04) | ✅ | Pegada abajo, como en el creador. |
| Inspiración e Iniciativa (SHEET-07) | ✅ | Inspiración es un interruptor (`role="switch"`, riel que se enciende); Iniciativa, una fila con el número en su caja como Velocidad. |
| Acciones de una línea (SHEET-08) | ✅ | Rasgos a una línea (el texto completo en su ficha); las acciones de objetos, juntas en una fila «Acciones de objetos (n)» plegada; al imprimir salen completas. |
| Trazo rojo de las cajas (SHEET-09) | ✅ | `boxTitle` sin trazo; sigue en catálogo y BBCode (DESIGN.md). |
| Pantalla del DM duplicada (CAMP-04) | ✅ | Fuera de la cabecera: queda en «El grupo» y en la pestaña Personajes. «Mi ficha» solo si quien mira tiene personaje. |
| Borrar en el diario (CAMP-09) | ✅ | «Borrar» dentro de un menú «⋯» (`LogEntryMenu`, con confirmación); filtro con `chip`/`chipActive`. |
| Metadatos del perfil (PROF-03) | ✅ | Fila con etiquetas visibles: Pronombres · Ubicación · Miembro desde. |
| Contenedor de Ajustes (SET-03) | ✅ | `max-w-app` con el apartado en una columna de 720 px. |
| Contexto del asistente (ASIS-07) | ✅ | En modo ficha arranca en una línea que se despliega («Detalles»). |
| Conversación recuperada (ASIS-10) | ✅ | Una vez por conversación y pestaña (`sessionStorage`), como separador en el hilo con «Empezar de cero», no encima del campo de texto. |
| Iconos de la cabecera del asistente (ASIS-11) | ✅ | Etiqueta visible al pasar el ratón o con el teclado. |
| Sin tocar | — | HOME-01 (descartado), HOME-07 y ASIS-13 (el asistente sigue flotante, preferencia del usuario), SOC-01 (en espera). |

## Estado de la Fase 3 (01-12-2026)

| Mejora | Estado | Resultado |
|---|---|---|
| Descubrimiento «Buscan grupo» (SOC-01) | ⏸ en espera | El usuario lo replantea como buscador de campañas y marketplace de libros (con libros creados por los jugadores); se definirá con sus imágenes. No se ha tocado código. |
| Destacados y portada del perfil (PROF-01, PROF-02) | ✅ | PROF-01 ya estaba resuelto (encuadre con punto focal y zoom, ancho común `max-w-app`). Destacados: hasta 3 en Ajustes › Perfil de jugador, en orden; el perfil los muestra en tarjetas 3:4 con el retrato grande ([perfil](screenshots/profile/after-1440x900-featured.png), [ajustes](screenshots/settings/after-1440x900-featured-picker.png)). Validación en servidor (suyos y no PNJ) y tests. |
| Mensajes y notificaciones (SOC-03, SOC-05) | ✅ | Mensajes sin pie y sin desplazamiento de página (`scrollHeight − innerHeight` = 0) ([captura](screenshots/social/after-1440x900-messages.png)); Notificaciones con «Configurar avisos» (el ancho de lectura ya era común). |
| Menciones en el foro (CAMP-10) | ✅ | «@anneta» como enlace al perfil con aspecto de chip ([captura](screenshots/campaigns/after-1440x900-forum-mention.png)); `lib/utils/mentions.ts` con 4 tests (no confunde correos). |
| Demo de dados (HOME-06) | ✅ | Una sola tarjeta; resultado sobre la silueta del dado con giro breve (fundido con movimiento reducido) ([captura](screenshots/home/after-1440x900-dice-demo.png)). |
| Retratos por defecto (CHAR-04) | ✅ | El usuario añadió las ilustraciones (`public/assets/default-portraits/<especie>/`) y el catálogo (`lib/shared/defaultPortraits.ts`, `loadPortraitCatalog`) para elegirlas en el creador y en la edición. Desde el 06-12-2026 también sirven de portada del perfil (`HAS_PORTRAIT`). |
| Antes → después en la subida de nivel (LVL-05) | ✅ | Tabla siempre visible: nivel, PG (dado y media hasta elegir), competencia y espacios de conjuro («1.º 2 → 1.º 3», pacto) ([captura](screenshots/level-up/after-1440x900-before-after.png)). LVL-02 ya estaba hecho. |
| Enlace a «Bloqueados» (SOC-04) | ✅ | «Gestionar bloqueados» en Ajustes › Privacidad abre la lista en Mi círculo ([captura](screenshots/social/after-1440x900-blocked.png)). |
| «Guardar cambios» sin cambios (SET-01) | ✅ | Neutro y con el texto «Sin cambios». |
| Pista de desplazamiento (CAMP-08, tabla del mago) | ✅ | `ScrollFade` en las tablas de clase y subclase ([mago a 390](screenshots/compendium/after-390x844-mago-table-fade.png)); las pestañas de campaña ya lo tenían y ahora comparten el hook. |

Verificación: 1864 tests, `tsc` y `lint` limpios; comprobado en el navegador con la cuenta de prueba (los destacados elegidos para la captura se quitaron después).

## Tanda de pendientes (01-12-2026)

Pedida por el usuario tras la Fase 2. Verificación: 1855 tests, `tsc` y ESLint limpios, navegador a 390, 1024, 1440 y 2560.

| Pendiente | Estado | Resultado |
|---|---|---|
| Autenticación como Heart of Daggers | ✅ | Pantalla partida a altura completa: ilustración a la izquierda (≈40 %) con el logo en una píldora y formulario centrado a la derecha; en móvil, solo el formulario ([captura](screenshots/authentication/after-1440x900-sign_in.png)). |
| Distancias en el texto largo de reglas | ✅ | `Bbcode` (variante `rules`) aplica la unidad elegida: «Tienes visión en la oscuridad hasta 60 pies» en el elfo. |
| Vocabulario en español del asistente | ✅ | Glosario de 30 términos de reglas y los 15 estados de la ficha en el prompt (`lib/server/chat/glossary.ts`). |
| Migas y buscador comunes del compendio | ✅ | «Sistemas › D&D 5.5 (2024) › Clases › Mago» en listados y detalles; buscador a ancho completo (1240 px) en todos. |
| Filtro único y portada por defecto en campañas | ✅ | «Todas · Dirijo · Juego · Inactivas» con contadores + orden; sin portada propia, la ilustración del sistema atenuada ([captura](screenshots/campaigns/after-1440x900-list-merged.png)). Los enlaces antiguos `?owner=`/`?status=` siguen funcionando. |
| Literata solo en reglas | ✅ | Foro, diario, descripción de campaña, noticias, historia y vista previa del editor en Plus Jakarta Sans (variante `user`). |
| Controles < 24 px de la ficha | ✅ | Medidos teniendo en cuenta los pseudoelementos que amplían la zona: solo fallaba el enlace de la campaña de la cabecera (20 px), ya corregido. Los 38 de la auditoría eran falsos positivos. |
| Valoración 👍/👎 | ✅ | Copiar, «Útil» e «Incorrecta» (con motivo opcional) bajo cada respuesta; se guarda en `AssistantFeedback` (una por usuario y respuesta), API `/api/chat/feedback`, se borra con la cuenta; tests. No se envió ninguna valoración de prueba. |
| Detalles de clase y especie al estilo Nivel20 | ✅ | Sin banner (recortaba una franja de 1200×600 y se veía borrosa); retrato vertical completo (≈1000×1414) fijo en la columna derecha, 4:5 en clases para no dejar hueco ([bárbaro](screenshots/compendium/after-1440x900-class-barbaro.png), [tiefling](screenshots/compendium/after-1440x900-species-tiefling.png)). |
| Sello de Reglas básicas | ✅ | Sello rojo con marca blanca en las entradas del SRD 5.2.1: tarjetas de clases y especies, filas y diálogos de dotes y trasfondos, cabecera de los detalles ([tarjeta](screenshots/compendium/after-badge-card-zoom.png), [detalle](screenshots/compendium/after-badge-detail-zoom.png)). Sin desbordes a 390 px. |
| Chips en el creador | ✅ | `SkillPicker` usa chips en listas de hasta 40 opciones: habilidades (4) y maestrías (28) del bárbaro; también en la subida de nivel ([captura](screenshots/character-creator/after-1440x900-skill-chips.png)). |
| Cabecera ilustrada en detalles | ✅ | `DetailHero` con el banner de la clase o especie en clase, subclase y especie; desaparece el retrato suelto de la columna ([captura](screenshots/compendium/after-1440x900-class-detail-mago.png)). |
| Asistencia desde el bloque del jugador | ✅ sin verificar en navegador | `QuickRsvp` en «Tu personaje en …» cuando hay sesión fijada (misma API que la tarjeta). Galatea no tiene sesión fijada y no se creó una para no alterar datos. |
| «Abandonar campaña» en un menú | ✅ | Menú «⋯» en la cabecera de la campaña para jugadores (con confirmación); fuera de la columna del Resumen. Sigue también en Participantes. |

## Estado de la Fase 2 (30-11-2026)

Decisiones del usuario: **asistente acoplado** en escritorio; ficha móvil con **cabecera compacta y pestañas fijas arriba** (sin barra inferior); **2.3 descartado**: el Inicio con sesión no se convierte en panel personal (las referencias D&D Beyond, Nivel20 y Heart of Daggers tampoco lo hacen); por la misma prudencia con el Inicio, 2.9 queda sin tocar. Verificación: 1853 tests, `tsc` y ESLint limpios, navegador a 390, 1024, 1440 y 2560 con capturas `after-*`.

| # | Estado | Resultado medido |
|---|---|---|
| 2.1 | ✅ | Desde 1280 px el panel se acopla (columna de 440 px, altura completa bajo la navegación, sigue al desplazar) y `main`/pie se estrechan: a 1440 la ficha termina en x=984 y el panel empieza ahí ([captura](screenshots/assistant/after-1440x900-docked-sheet.png)). La ficha usa `@container`: 3 columnas cerrado, 2 con el panel abierto, 3 a 2560. A 1024 flota; a 390 es modal (`aria-modal`, foco atrapado, fondo bloqueado). Escape por capas (historial → chat → cerrar) y el foco vuelve al botón. |
| 2.2 | ✅ parcial | Botón «Detener» durante la generación; el aviso pide comprobar las referencias; el prompt limita la negrita a un término por elemento, separa trucos de conjuros de nivel 1 y prohíbe el inglés entre paréntesis. Pendiente: valoración por respuesta (necesita guardarse en el servidor) y marcar entidades no encontradas. |
| 2.3 | ❌ Descartado | Por decisión del usuario. El prototipo `prototypes/inicio-con-sesion.html` queda solo como registro. |
| 2.4 | ✅ | Cabecera móvil de 224 px (antes ≈560): retrato de 64 px, Inspiración e Iniciativa en una fila; PG en la primera pantalla y pestañas fijas bajo la barra PG/CA ([captura](screenshots/character-sheet/after-390x844-fold.png)). |
| 2.5 | ✅ parcial | Barra de pasos fija abajo en todas las resoluciones (81 px a 1440, 73 px en una fila a 390, sin desbordes, con hueco para el botón del asistente); último paso «Revisión» con todas las decisiones y «Cambiar» ([captura](screenshots/character-creator/after-1440x900-review.png)). CRE-09 era un falso positivo (los pasos ocultos usan `hidden`). Pendiente: chips para habilidades y maestrías (CRE-03). |
| 2.6 | ✅ parcial | Dotes agrupadas por categoría y plegadas: 959 px de alto (antes 19.270); se abren todas al buscar o filtrar. Las tablas en línea de las descripciones (linajes del elfo) se pintan como tablas (`lib/utils/inlineTables.ts`, 4 tests), sin desbordar en móvil. Pendiente: detalle con cabecera ilustrada (COMP-09) y miga común (COMP-04). |
| 2.7 | ✅ parcial | Bloque «Tu personaje en …» para jugadores (retrato, clase, «Abrir ficha», «Mis notas») ([captura](screenshots/campaigns/after-1440x900-player-home.png)); axe sin violaciones. Pendiente: asistencia a la sesión desde ese bloque y mover «Abandonar campaña» a un menú (CAMP-02). |
| 2.8 | ✅ | Acceso, registro y recuperación con la ilustración «Todo tu universo rolero en un lugar» (`public/assets/log in/inicio.webp`) a la izquierda desde 1024 px ([captura](screenshots/authentication/after-1440x900-sign_in.png)). AUTH-02 era un falso positivo: los requisitos de la contraseña ya se veían antes de escribir. |
| 2.9 | ⏸ | Sin tocar: es el Inicio y el usuario prefiere no cambiar su estructura sin revisar antes las referencias. |

## Estado de la Fase 1 (30-11-2026)

Decisiones del usuario: **pies por defecto** con ajuste a metros; cabeceras **compactas con retrato**; la **navegación superior sigue en MAYÚSCULAS** (solo pestañas y botones pasan a minúscula); DESIGN.md actualizado con cada regla. Verificación: 1849 tests, `tsc` y ESLint limpios, comprobación en navegador a 1440 y 390 con capturas `after-*`.

| # | Estado | Resultado medido |
|---|---|---|
| 1.1 | ✅ | `lib/utils/distance.ts` (6 tests) + `DistanceUnitProvider` desde la cookie `dist` + Ajustes › Preferencias. Ficha, conjuros (alcance y área), referencias del asistente, resumen del creador, diálogo de velocidad y página de especie: en pies no queda ningún «m» y en metros ningún «pies»; nunca las dos ([pies](screenshots/character-sheet/after-1440x900-spells-feet.png), [metros](screenshots/character-sheet/after-1440x900-spells-meters.png), [ajuste](screenshots/settings/after-1440x900-preferences.png)). Pendiente: el texto largo de reglas (descripciones). |
| 1.2 | ✅ parcial | «EN» junto al nombre en dotes, trasfondos y clases de la subida de nivel; interruptor «Solo en español» (dotes: 280 → 20). **Desactivado por defecto** para no esconder contenido sin avisar. El creador muestra la presentación propia en español de especies y clases y deja el original plegado y marcado. Pendiente: glosario en el prompt del asistente (ASIS-12). |
| 1.3 | ✅ | Tokens `max-w-read/form/app/operate`; 34 contenedores en `max-w-app`, la ficha en `max-w-operate`, lectura en `max-w-read`. Los catálogos siguen con tres tarjetas por fila. |
| 1.4 | ✅ | Cabecera de sección de 153 px (antes ≈300) sin piedra: primer personaje en y=413 a 1440 (objetivo de 0.4 cumplido) y en y=643 a 390 ([1440](screenshots/characters/after-1440x900-list-p1.png), [390](screenshots/characters/after-390x844-list.png)). Pendiente: migas y buscador comunes del compendio (COMP-04). |
| 1.5 | ✅ | Un único estilo activo (borde rojo + tinte 10 %) en personajes, campañas, diario y orden de dotes; vacíos sin opacidad. Pendiente: portada por defecto de campaña y fusionar sus dos filtros (CAMP-06). |
| 1.6 | ✅ | «2024» neutro en compendio y creador; «Te toca» en tono aviso. Ataque y daño de la ficha **se mantienen** en `brand-soft`: son botones que tiran dados (regla documentada en DESIGN.md §2.4). |
| 1.7 | ✅ parcial | Pestañas de la ficha, Inspiración, Iniciativa, Normal/Ventaja/Desventaja y botones de objetos en minúscula; navegación superior intacta. Pendiente: delimitar Literata en «Sobre la campaña» y fichas de especie (CAMP-07, COMP-10). |
| 1.8 | ✅ parcial | Foco unificado en `brand-soft` (66 `outline` + 15 `ring`). Pendiente: auditar los 38 controles <24 px de la ficha, muchos ya amplían su área con un pseudoelemento (G-14). |
| 1.9 | ✅ | El Inicio con sesión ya no reutiliza el arte de Comunidad para «Borradores»: tarjetas Personajes (con «· 6 borradores» y «sigue con Aodh»), Campañas y Comunidad ([captura](screenshots/home/after-1440x900-auth-full.png)). El acceso directo al último borrador vuelve con el bloque «Continuar» de la Fase 2 (2.3). |

## Fase 0 — Victorias rápidas (1–2 días)

| # | Mejora | IDs | Prioridad | Impacto | Esfuerzo | Tipo | Componentes | Criterio de aceptación |
|---|---|---|---|---|---|---|---|---|
| 0.1 | Quitar la entrada con opacidad 0 en Operate/Create (o animar solo `transform`) | G-01, SHEET-01, CRE-01, LVL-03 | P1 | Alto | Bajo | Rápida | `globals.css:49`, `SheetLayout.tsx`, creador, subida, `Dialog.tsx` | En `next build && next start`, la ficha muestra su contenido completo en el primer frame pintado tras la hidratación; ningún elemento de `main` con opacidad <1 a los 300 ms. |
| 0.2 | Conversación del asistente por borrador | ASIS-02 | P1 | Alto | Bajo | Rápida | `lib/shared/assistant.ts:124`, `lib/server/chat/history.ts:166` | Dos borradores del mismo sistema abren conversaciones distintas; el historial muestra el nombre del borrador; al crear el personaje la conversación pasa a `character:<id>`. Test unitario en `tests/` para `scopeKey`. |
| 0.3 | Recuperación de contraseña con `AuthField` | AUTH-01 | P1 | Medio | Bajo | Rápida | `ForgotPasswordForm.tsx` | Envío vacío: borde de error, `aria-invalid="true"`, `aria-describedby` al mensaje y foco en el campo (mismo comportamiento que acceso). |
| 0.4 | Personajes antes que borradores | CHAR-01 | P1 | Alto | Bajo | Rápida | `characters/page.tsx`, `DraftCarousel.tsx` | A 1440×900 el primer personaje aparece por encima de y=500; a 390×844, en el primer pliegue o tras un solo desplazamiento. Borradores en fila compacta o pestaña. |
| 0.5 | Banner de campaña solo en Resumen | CAMP-01 | P1 | Medio | Bajo | Rápida | `campaigns/[id]/(view)/layout.tsx` | En Diario/Foro/Personajes/Participantes el contenido empieza antes de y=260 a 1440. |
| 0.6 | Plegar multiclase en la subida de nivel | LVL-01 | P1 | Medio | Bajo | Rápida | `LevelUpWizard.tsx` | Paso 1 muestra la clase actual y un botón «Añadir otra clase»; la lista aparece al pulsarlo, agrupada por libro. |
| 0.7 | 404 reales | G-13, COMP-08, CHAR-07 | P2 | Bajo | Bajo | Rápida | `systems/[system]/page.tsx`, `characters/new/page.tsx` | `/systems/xyz` responde 404; `/characters/new` sin sistema abre el diálogo de preparación. |
| 0.8 | FAB fuera para visitantes y sin tapar contenido | G-03, HOME-07, ASIS-13 | P2 | Medio | Bajo | Rápida | `OpenAssistantButton.tsx` | Sin sesión no se renderiza; con sesión, `main` tiene `padding-bottom` suficiente para que el FAB no tape la última fila. |
| 0.9 | «LVL» → «Nivel», pills vacías legibles | CHAR-03, CHAR-05 | P2 | Bajo | Bajo | Rápida | `CharacterCard.tsx:69`, `ListFilters.tsx` | axe sin `color-contrast` en `/characters`. |
| 0.10 | `dl` válido en el Resumen de campaña | CAMP-11 | P2 | Bajo | Bajo | Rápida | Bloque «Reglas de mesa» | axe sin `definition-list`/`dlitem`. |
| 0.11 | Pronombre fuera del H1 de la ficha | SHEET-04 | P2 | Bajo | Bajo | Rápida | `SheetHeader.tsx` | El H1 contiene solo el nombre. |
| 0.12 | Orden de sistemas (disponibles primero) | COMP-06, CHAR-08, G-11 | P2 | Bajo | Bajo | Rápida | `SystemsMenu.tsx`, `NewCharacterDialog.tsx` | D&D 5.5 primero en menú y diálogo; enlace «Todos los sistemas». |

## Fase 1 — Coherencia del sistema (≈1 semana)

Dependencia: autorización para actualizar `DESIGN.md` con las reglas resultantes.

| # | Mejora | IDs | Prioridad | Impacto | Esfuerzo | Tipo | Componentes | Criterio de aceptación |
|---|---|---|---|---|---|---|---|---|
| 1.1 | Unidad única (m/pies) con preferencia de usuario | G-07, SHEET-02, CRE-08, SET-02 | P1 | Alto | Medio | Refactor | Formateador común en `lib/utils`, `CombatBox.tsx`, sentidos, conjuros, `CharacterSummary.tsx`, Ajustes | Ninguna pantalla muestra ambas unidades; cambiar la preferencia cambia ficha, creador y compendio. |
| 1.2 | Marcar y filtrar contenido sin traducir | G-06, COMP-01, CRE-05, LVL-01, ASIS-12 | P1 | Alto | Medio | Refactor | `UntranslatedTag.tsx`, listados, creador | Toda entrada sin traducir muestra «EN»; filtro «Solo en español» activo por defecto; las 12 clases del Manual del Jugador con descripción en español. |
| 1.3 | Tokens de contenedor | G-04 | P2 | Medio | Bajo | Refactor | `globals.css`, páginas | Solo tres anchos en uso (`768/1280/1440`). |
| 1.4 | `PageHeader` único y cabeceras compactas | G-05, COMP-04, CHAR-02, SOC-02 | P1 | Alto | Medio | Refactor | `PageHeader.tsx`, banners de sección | Mis personajes/campañas/Social con cabecera ≤140 px; misma miga y tipografía en todos los listados del compendio. |
| 1.5 | Componente de filtros único | G-12, CHAR-05, CAMP-06, CAMP-09 | P2 | Medio | Medio | Refactor | `ListFilters.tsx` | Un solo estilo de segmentado en personajes, campañas, diario y dotes. |
| 1.6 | Reglas de uso del rojo | G-08, COMP-07, SHEET-06, CAMP-03 | P2 | Medio | Bajo | Rápida | Badges, `statUi.tsx`, «Te toca» | Badges de edición neutros; daño/ataque en `fg`; recordatorios en neutro/aviso. |
| 1.7 | Tipografía: sentence case y Literata delimitada | G-09, CAMP-07, COMP-10 | P2 | Medio | Bajo | Rápida | `Navbar.tsx`, `SheetTabs.tsx`, `Bbcode.tsx` | Sin MAYÚSCULAS en navegación/pestañas; bloques Literata con fondo propio. |
| 1.8 | Objetivos ≥24 px (44 en táctil) y foco unificado | G-14, G-15, SHEET-05 | P2 | Medio | Bajo | Rápida | Iconos de acción, `globals.css` | 0 controles <24 px en la ficha de escritorio; un único estilo `:focus-visible`. |
| 1.9 | Una imagen y un color por sección | G-10, HOME-02 | P2 | Medio | Bajo | Rápida | `homeImages.ts`, `FeatureCards.tsx` | Ninguna ilustración se usa para dos secciones distintas. |

## Fase 2 — Rediseños de alto impacto (2–3 semanas)

| # | Mejora | IDs | Prioridad | Impacto | Esfuerzo | Tipo | Dependencias | Criterio de aceptación |
|---|---|---|---|---|---|---|---|---|
| 2.1 | Asistente acoplado (≥1280) y hoja modal (<640) | ASIS-01, 05, 07, 08, 09, SHEET-10 | P1 | Alto | Medio | Refactor | 0.8 | Con el asistente abierto a 1440, PV y la columna de recursos de la ficha siguen visibles; a 390, `aria-modal`, foco contenido y scroll bloqueado; Escape por capas. Prototipo: [`asistente-acoplado.html`](prototypes/asistente-acoplado.html). |
| 2.2 | Respuestas verificables del asistente | ASIS-03, 04, 06, 11 | P1 | Alto | Medio | Refactor | 2.1 | Toda entidad citada enlazada o marcada «no encontrada»; botón Detener; valoración por respuesta; negrita ≤1 término por punto; banco de preguntas (`docs/asistente/`) sin regresiones. |
| 2.3 | Inicio con sesión «Tu mesa» | HOME-01, 03 | P1 | Alto | Medio | Refactor | 1.4, 1.9 | Primer pliegue a 1440 muestra al menos: continuar (ficha o borrador) + próxima sesión + 3 personajes con retrato. Prototipo: [`inicio-con-sesion.html`](prototypes/inicio-con-sesion.html). |
| 2.4 | Ficha móvil priorizada | SHEET-03, 07, 08 | P1 | Alto | Medio | Refactor | 0.1 | A 390×844 se ven PV, CA, iniciativa y las pestañas en el primer pliegue; navegación de pestañas fija. |
| 2.5 | Creador: chips de decisión, barra fija y revisión | CRE-02, 03, 04, 06, 07, 09 | P1 | Alto | Alto | Refactor | 1.1, 1.2 | Habilidades/maestrías como chips con contador; barra de pasos sticky en todas las resoluciones; paso «Revisión» con enlaces «Cambiar»; solo el paso activo en el árbol accesible. |
| 2.6 | Compendio: agrupación, paginación y tablas | COMP-02, 03, 05, 09 | P1 | Medio | Medio | Refactor | 1.4 | Dotes agrupadas por categoría y paginadas (≤ 50 por página); tabla de linajes del Elfo como tabla; detalle con cabecera ilustrada. |
| 2.7 | Vista de jugador en campaña | CAMP-05, 02, 04 | P2 | Medio | Medio | Refactor | 0.5 | El Resumen del jugador muestra su personaje (retrato, PV, nivel), su asistencia a la próxima sesión y sus notas; acciones destructivas en menú. |
| 2.8 | Autenticación ilustrada y requisitos visibles | AUTH-02, 03, 04 | P2 | Medio | Medio | Rápida | 0.3 | Layout partido en ≥1024; requisitos de contraseña visibles antes de escribir. |
| 2.9 | Portada pública más corta | HOME-04, 05, 06 | P2 | Medio | Bajo | Rápida | 1.9 | ≤ 3.000 px a 1440; D&D 5.5 destacado; sin ilustración repetida. |

## Fase 3 — Refinamientos y producto (backlog)

| Mejora | IDs | Prioridad | Esfuerzo |
|---|---|---|---|
| Descubrimiento de jugadores «Buscan grupo» | SOC-01 | P2 | Alto (producto) |
| Personajes destacados y recorte de portada en el perfil | PROF-01, PROF-02 | P2 | Medio |
| Mensajes a altura completa, notificaciones con enlace a ajustes | SOC-03, SOC-05 | P3 | Bajo |
| Menciones en el foro como enlaces | CAMP-10 | P3 | Bajo |
| Demo de dados sin tarjeta anidada y con animación de tirada | HOME-06 | P3 | Bajo |
| Retratos por defecto por clase/especie | CHAR-04 | P2 | Medio |
| Antes → después en la subida de nivel | LVL-02, LVL-05 | P2 | Bajo |
| Enlace a «Bloqueados» desde Ajustes | SOC-04 | P3 | Bajo |
| Estado deshabilitado neutro en «Guardar cambios» | SET-01 | P2 | Bajo |
| Pista de desplazamiento en pestañas y tablas móviles | CAMP-08, COMP (tabla mago) | P2 | Bajo |

## Orden recomendado y dependencias

```text
Fase 0 (independientes entre sí; 0.1 y 0.2 primero)
   └─► Fase 1: 1.3 tokens ─► 1.4 PageHeader ─► 1.5 filtros
               1.1 unidades · 1.2 idioma · 1.6 rojo · 1.7 tipografía · 1.8 objetivos · 1.9 imágenes
          └─► Fase 2: 2.1 asistente ─► 2.2 respuestas
                      2.3 Inicio (tras 1.4, 1.9) · 2.4 ficha móvil (tras 0.1)
                      2.5 creador (tras 1.1, 1.2) · 2.6 compendio (tras 1.4)
                      2.7 campaña jugador · 2.8 auth · 2.9 portada
```

## Estrategia de verificación visual

1. **Capturas de referencia:** reutilizar los guiones de esta auditoría (Playwright, mismas rutas y cuentas de prueba) para generar capturas «después» con el mismo nombre y sufijo `-after`, en 1440×900 y 390×844 como mínimo, y 2560×1440 para el asistente y el Inicio.
2. **Regresión visual:** añadir `@playwright/test` con `toHaveScreenshot()` para 10 vistas clave (Inicio público/con sesión, Mis personajes, ficha combate/conjuros, creador paso Clase, subida paso 1, campaña Resumen, asistente abierto en ficha, ajustes perfil), con umbral `maxDiffPixelRatio: 0.01`. Ejecutar contra `next build && next start` para evitar el ruido de `next dev`.
3. **Accesibilidad automatizada:** el mismo test inyecta `node_modules/axe-core/axe.min.js` (ya instalado) y falla con cualquier violación WCAG 2.2 A/AA.
4. **Medidas objetivas por criterio de aceptación:** posición `y` del primer personaje/contenido, `scrollWidth == clientWidth`, opacidad de `main` a 300 ms, número de controles <24 px, número de anchos de contenedor distintos.
5. **Revisión manual:** teclado completo de ficha, creador y asistente; NVDA en Windows para AUTH-01, SHEET-04 y ASIS-08; zoom 200 % en ficha y creador.
6. **Asistente:** repetir el banco de preguntas de `docs/asistente/` tras 2.2 y comparar resultados.
