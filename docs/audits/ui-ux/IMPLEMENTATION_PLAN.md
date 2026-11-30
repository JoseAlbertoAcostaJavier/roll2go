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
