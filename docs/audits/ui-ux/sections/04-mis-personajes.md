# Mis personajes

Ruta: `/characters` · Componentes: `app/(main)/characters/page.tsx`, `app/components/characters/CharacterCard.tsx`, `CharacterCardMenu.tsx`, `DraftCard.tsx`, `DraftCarousel.tsx`, `DeleteCharacter.tsx`, `creator/NewCharacterDialog.tsx`, `ui/ListFilters.tsx`.

## 1. Evaluación general

Página funcional y completa (buscador, sistema, orden, estados Activos/Retirados/Fallecidos/PNJ, menú por tarjeta, borradores con progreso). El problema es de prioridad: un banner de 300 px y un carrusel de seis borradores ocupan la primera pantalla, y los personajes terminados —lo que el usuario viene a abrir— empiezan en y≈830 px a 1440 y fuera del primer pliegue en móvil.

## 2. Aspectos positivos

- Tarjetas con retrato, icono de clase, especie, campaña y sistema ([lista](../screenshots/characters/r2-1440x900-list-full.png)).
- Borradores con progreso («5 de 7 pasos», «Listo para finalizar») y acciones claras «Seguir creando / Descartar».
- Filtros de estado con contador; los vacíos se atenúan.
- Diálogo «Prepara tu personaje» explica sistema, campaña y libros antes de empezar ([captura](../screenshots/character-creator/r2-1440x900-new-dialog.png)).
- Foco visible en todos los controles recorridos con teclado ([captura](../screenshots/characters/r2-1440x900-keyboard-focus.png)).

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| CHAR-01 | Los borradores van por delante de los personajes y ocupan la primera pantalla; en móvil no se ve ningún personaje terminado sin desplazarse ~900 px. | [1440](../screenshots/characters/r2-1440x900-list-full.png), [390](../screenshots/characters/r2-390x844-list.png) | La tarea principal (abrir una ficha) queda por debajo de una secundaria. | `characters/page.tsx`, `DraftCarousel.tsx` | **P1** · Bajo | Personajes primero. Borradores como fila compacta plegable («6 borradores · continuar Aodh») o pestaña «Borradores (6)» junto a los estados. |
| CHAR-02 | Banner ilustrado de ~300 px con franja de piedra encima de una herramienta de gestión. | Mismas capturas | Empuja el contenido; repite el patrón de Campañas y Social (G-05). | `PageHeader`/banner de sección | P2 · Bajo | Cabecera compacta (≤120 px) con título, contador y «Crear personaje»; el retrato temático como acento a la derecha, no como hero. |
| CHAR-03 | «LVL 1» en inglés y en un badge diminuto sobre el retrato. | [lista](../screenshots/characters/r2-1440x900-list-full.png) | Rompe el idioma; el nivel, dato clave, es lo menos legible. | `CharacterCard.tsx:69` | P2 · Bajo | «Nv. 1» o «Nivel 1» junto a la clase («Mago 1»), como ya hace el perfil. |
| CHAR-04 | Los personajes sin retrato muestran un icono de clase en un cuadrado oscuro de 80 px: 5 de 9 tarjetas parecen «vacías». | [lista](../screenshots/characters/r2-1440x900-list-full.png) | Página triste; difícil distinguir personajes. | `CharacterCard.tsx` | P2 · Medio | Retrato por defecto según especie/clase (los retratos de `public/assets` ya existen) con un tinte del color de clase, y CTA «Añadir retrato» en el menú. |
| CHAR-05 | Filtros en dos sistemas: tres selects grandes + pills de estado rellenas en rojo de marca. «Fallecidos 0» y «PNJ 0» quedan con contraste 2,54:1 (axe). | [lista](../screenshots/characters/r2-1440x900-list-full.png); axe `color-contrast` ×10 | Inconsistencia con Campañas/Diario; texto ilegible. | `ListFilters.tsx`; pills `.opacity-40` | P2 · Bajo | Componente `SegmentedFilter` único; estado vacío con `text-muted` (no opacidad 40 %) o deshabilitado semánticamente. |
| CHAR-06 | «Sin campaña» en cada tarjeta. | [lista](../screenshots/characters/r2-1440x900-list-full.png) | Información negativa repetida 8 veces. | `CharacterCard.tsx` | P3 · Bajo | Mostrar solo cuando hay campaña (badge). Usar el espacio para PV/CA o última modificación. |
| CHAR-07 | `/characters/new` sin `?system=` devuelve 404 en lugar de abrir el diálogo de preparación. | [captura](../screenshots/character-creator/r2-1440x900-new-entry.png) | Enlaces externos o compartidos rotos. | `characters/new/page.tsx` | P2 · Bajo | Redirigir a `/characters?nuevo=1` o renderizar el diálogo. |
| CHAR-08 | El diálogo de nuevo personaje lista Pathfinder 2 (Próximamente) antes que D&D 5.5. | Texto del diálogo extraído | Primer contacto con una opción no disponible. | `NewCharacterDialog.tsx` | P3 · Bajo | Disponibles primero; preseleccionar el único disponible. |

La eliminación con confirmación se comprobó en la auditoría anterior ([captura previa](../screenshots/characters/1440x900-delete-confirmation.jpg)); no se repitió para no alterar datos.

## 4. Mejoras visuales y estéticas

- Tarjeta de personaje vertical (retrato 3:4 arriba, nombre, «Mago 1 · Elfo», PV/CA abajo) en rejilla de 4 columnas a 1440: más «galería de héroes», menos lista.
- Color de la clase como borde superior de 3 px.
- Badge de estado (Retirado/Fallecido) en esquina con icono + texto.

## 5. Mejoras de experiencia de usuario

- Acciones rápidas visibles al pasar el ratón: «Abrir ficha», «Subir de nivel» (si procede), «PDF».
- Recordar filtros y orden (ya hay `viewParams.tsx`).
- Vista lista densa opcional para quien tenga muchos personajes.

## 6. Propuesta de rediseño

Cabecera compacta → barra de filtros única (búsqueda + segmentado de estado + sistema + orden) → «Continuar creando» en una línea si hay borradores → galería de personajes. Ver estructura similar en [`prototypes/inicio-con-sesion.html`](../prototypes/inicio-con-sesion.html).

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Primer personaje en y≈830. |
| 768×1024 | 2 columnas; borradores en carrusel ([captura](../screenshots/characters/r2-768x1024-list.png)). |
| 390×844 | Primer pliegue: banner + 1 borrador; buscador y dos selects apilados ([captura](../screenshots/characters/r2-390x844-list.png)). |

## 8. Accesibilidad

- axe: `color-contrast` en las pills vacías (2,54:1).
- Jerarquía: «Borradores» es H2 con nombres H3, pero los personajes son H2 sin encabezado de sección. Añadir H2 «Personajes» y bajar nombres a H3.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 6,5 | Correcta; muchos placeholders. |
| Jerarquía visual | 5 | Lo secundario arriba. |
| Coherencia | 6 | Filtros distintos a otras listas. |
| Usabilidad | 7 | Completa, con pasos de más. |
| Accesibilidad | 7 | Contraste de pills y encabezados. |
| Responsive | 6,5 | Móvil sin contenido en el pliegue. |
| Identidad visual | 7 | Iconos de clase propios. |
| Acabado profesional | 6,5 | «LVL», «Sin campaña» repetido. |

## 10. Checklist

- [x] P1 CHAR-01 Personajes antes que borradores (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 CHAR-03 «Nv.» en vez de «LVL» (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 CHAR-05 Contraste de pestañas vacías y «Sin campaña» (Bajo) — hecho (Fase 0, 30-11-2026) · el filtro único queda para la Fase 1
- [x] P2 CHAR-07 `/characters/new` sin sistema abre el diálogo (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 CHAR-02 Cabecera compacta (Bajo) — hecho (Fase 1, 30-11-2026) · 153 px; primer personaje en y=413
- [x] P2 CHAR-04 Retratos por defecto (Medio) — hecho: ilustraciones del usuario en `public/assets/default-portraits/` y catálogo `lib/shared/defaultPortraits.ts`, elegibles en el creador y la edición; también como portada del perfil (06-12-2026)
- [x] P3 CHAR-08 D&D 5.5 primero en el diálogo (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P3 CHAR-06 (Bajo) — hecho (06-12-2026)
