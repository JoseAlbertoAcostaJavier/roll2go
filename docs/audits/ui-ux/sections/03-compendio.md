# Sistemas de rol y compendio

Rutas verificadas: `/systems`, `/systems/[system]`, `/classes`, `/classes/[class]`, `/classes/[class]/[subclass]`, `/species`, `/species/[species]`, `/backgrounds`, `/feats`.
**No existen** (404 o «Próximamente»): conjuros, objetos/equipamiento, criaturas/bestiario, estados, reglas/libros de reglas ([404 conjuros](../screenshots/compendium/r2-1440x900-404-spells-route.png), accesos «Próximamente» en [detalle del sistema](../screenshots/compendium/r2-1440x900-systems_dnd-2024.png)). Esas secciones quedan **fuera de esta auditoría por inexistentes**.

Componentes: `app/components/layout/SystemsGrid.tsx`, `SystemsMenu.tsx`, `app/components/catalog/ClassTable.tsx`, `app/components/ui/ListFilters.tsx`, `CoverCard.tsx`, páginas en `app/(main)/systems/**`.

## 1. Evaluación general

El catálogo de clases es lo mejor del compendio: retratos grandes, iconos de clase y la tabla de progresión del Mago está a la altura de D&D Beyond. El resto es irregular: cada listado tiene un ancho, una miga de pan y un buscador distintos; dotes y trasfondos son listas de 280 y ~150 entradas sin paginación ni agrupación; y el contenido en inglés aparece mezclado sin aviso. Las fichas de detalle aplanan tablas en texto corrido.

## 2. Aspectos positivos

- Tarjetas de clase con retrato, icono, dado de golpe y salvaciones ([clases](../screenshots/compendium/r2-1440x900-systems_dnd-2024_classes.png)).
- Tabla de clase con espacios de conjuro, rasgos enlazados y cabecera fija ([mago](../screenshots/compendium/r2-1440x900-class-detail-mago-full.png)).
- Detalle con «Crear personaje Mago» y «Compartir»: conecta lectura y creación.
- Diálogo de dote con `role="dialog"`, `aria-modal="true"` y título enlazado ([captura](../screenshots/compendium/r2-1440x900-feat-dialog.png)).
- Estado sin resultados presente ([captura](../screenshots/compendium/r2-1440x900-feats-no-results.png)).
- 0 violaciones axe en `/systems`, detalle, clases, dotes y especie.

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| COMP-01 | Contenido en inglés mezclado sin distinción: «Aberrant Anatomy», «Adept of the Black Robes», «Baldur's Gate Acolyte», clases «Death Knight/Mage/Rogue/Warrior»… junto a «Alerta», «Actor». | [dotes](../screenshots/compendium/r2-1440x900-systems_dnd-2024_feats.png) | Contradice el principio «Todo en español»; el usuario no sabe qué es oficial/traducido. Existe `UntranslatedTag.tsx` pero no se ve en los listados. | `lib/rules/i18n/`, listados | **P1** · Medio | Filtro por defecto «Solo traducido / Manual del Jugador» y etiqueta «EN» visible (UntranslatedTag) en cada entrada sin traducir. |
| COMP-02 | Dotes (19.270 px) y trasfondos (11.045 px) sin paginación, índice alfabético ni agrupación. | Medido en navegador | Escaneo agotador; en móvil, decenas de pantallas. | `feats/page.tsx`, `backgrounds/page.tsx` | **P1** · Medio | Agrupar por categoría (Origen, General, Estilo de combate, Don épico) con secciones plegables y contador; índice A–Z lateral en escritorio; `Pagination.tsx` (ya existe) o virtualización. |
| COMP-03 | La tabla de linajes del Elfo se renderiza como texto corrido («Linaje · Nivel 1 · Nivel 3 · Nivel 5 / Alto elfo · Conoces el truco…»). | [elfo](../screenshots/compendium/r2-1440x900-species-detail-elfo.png) | Información de reglas difícil de leer y de comparar. | Renderizado de tablas de 5etools en el detalle de especie | **P1** · Medio | Renderizar `table` de las entradas como tabla responsive (componente `ClassTable`/tabla compacta). |
| COMP-04 | Cada listado tiene un contenedor, una miga y un buscador distintos: clases (x=113, buscador 670 px, miga roja «D&D 5.5 / Reglas»), dotes (x=93, buscador ancho completo, miga gris «‹ D&D 5.5»), detalle (miga «‹ Clases»). | [clases](../screenshots/compendium/r2-1440x900-systems_dnd-2024_classes.png) vs [dotes](../screenshots/compendium/r2-1440x900-systems_dnd-2024_feats.png) vs [mago](../screenshots/compendium/r2-1440x900-class-detail-mago-full.png) | Sensación de páginas hechas por separado. | `PageHeader.tsx` no usado en todas | P2 · Bajo | Un `PageHeader` con miga completa (Sistemas › D&D 5.5 › Clases › Mago) y un ancho de catálogo único (1280). |
| COMP-05 | El detalle del sistema lista 4 accesos «Próximamente» deshabilitados y mezcla catálogo con accesos personales (Mis personajes, Campañas, Crear personaje). | [detalle](../screenshots/compendium/r2-1440x900-systems_dnd-2024.png) | Ruido; la columna parece un menú de toda la app. | `systems/[system]/page.tsx` | P2 · Bajo | Dos grupos: «Compendio» (solo lo disponible + nota «más secciones en desarrollo») y «Jugar» (Crear personaje como botón primario). |
| COMP-06 | Menú «Sistemas» ordena Pathfinder 2 primero y no incluye «Ver todos los sistemas». | [menú](../screenshots/compendium/r2-1440x900-systems-menu.png) | El único sistema jugable queda en segunda posición. | `SystemsMenu.tsx` | P2 · Bajo | Disponibles primero, en desarrollo después y enlace «Todos los sistemas». |
| COMP-07 | Insignia «2024» en rojo de marca en cada fila/tarjeta. | [dotes](../screenshots/compendium/r2-1440x900-systems_dnd-2024_feats.png), [creador](../screenshots/character-creator/r2-1440x900-step2-clase.png) | El rojo deja de significar «acción»; ruido repetido. | Badges de edición | P2 · Bajo | Badge neutro (`bg-panel-raised text-muted`) y solo cuando la edición sea distinta de la del sistema. |
| COMP-08 | Slug erróneo (`/systems/dnd2024`) devuelve **200** con el contenido de «página perdida» y título «Sistemas – Roll2Go». | [captura](../screenshots/compendium/r2-1440x900-soft404-wrong-slug.png) | Soft-404: SEO y lectores de pantalla anuncian una página que no existe. | `systems/[system]/page.tsx` | P2 · Bajo | `notFound()` cuando el sistema no existe. |
| COMP-09 | Detalle de clase/especie: retrato de 380 px que no llena su columna y deja un hueco de ~250 px bajo el texto. | [mago](../screenshots/compendium/r2-1440x900-class-detail-mago-full.png) | Composición desequilibrada. | Detalle de clase/especie | P3 · Bajo | Retrato a la izquierda como cabecera (aspect 3/4, sticky) y texto + datos a la derecha, o banner horizontal. |
| COMP-10 | Prosa de reglas en Literata y datos en Plus Jakarta dentro del mismo panel; en el Elfo la prosa es 15 px con interlineado 1,5 en columna de 540 px. | [elfo](../screenshots/compendium/r2-1440x900-species-detail-elfo.png) | Correcto en intención (modo Read), pero el salto de familia sin separación se percibe como error. | Detalle de especie | P3 · Bajo | Separar visualmente el bloque «Reglas» (fondo `surface-inset`, 16–17 px, 65–75 caracteres). |

## 4. Mejoras visuales y estéticas

- Detalle de clase como «página de héroe»: banner con retrato recortado y color de la clase (ya existe el color del icono), datos clave en chips, pestañas debajo.
- Listados textuales (dotes, trasfondos) en tarjetas compactas de 2 columnas con categoría y requisito destacados, no en tabla de 4 columnas con «—» repetidos.
- Iconos de categoría (ya hay `MaskIcon`) en lugar de texto «Otros rasgos/General».

## 5. Mejoras de experiencia de usuario

- Navegación entre entradas relacionadas: «Anterior/Siguiente» y, en dotes, «Dotes que requieren esto».
- Búsqueda global del compendio (Ctrl+K) en lugar de un buscador por página.
- Mantener el filtro de libros elegido entre listados (ya se pasa `books` en el creador; no en el compendio).

## 6. Propuesta de rediseño

Plantilla única de catálogo: `PageHeader` (miga + título + descripción) → barra de búsqueda y filtros sticky → resultados agrupados por libro o categoría con contador → paginación. Plantilla única de detalle: cabecera ilustrada + ficha técnica + pestañas (Rasgos, Tabla, Subclases) + «Relacionado».

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Ver problemas de ancho (COMP-04). |
| 390×844 | Sin desbordes ([clases](../screenshots/compendium/r2-390x844-classes.png), [dotes](../screenshots/compendium/r2-390x844-feats.png)). La tabla del Mago se desplaza dentro de su contenedor ([captura](../screenshots/compendium/r2-390x844-class-detail-mago.png)); falta indicar que hay más columnas (sombra lateral). |

## 8. Accesibilidad

- 0 violaciones automáticas en las páginas probadas.
- COMP-08 (soft-404). Tabla del Mago con `thead` fijo correcto; añadir `caption`.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7 | Clases excelentes; dotes/trasfondos planos. |
| Jerarquía visual | 6,5 | Detalles con hueco y datos dispersos. |
| Coherencia | 5 | Tres patrones de cabecera y anchos. |
| Usabilidad | 6 | Listas interminables, sin paginación. |
| Accesibilidad | 8 | Diálogos y tablas bien hechos. |
| Responsive | 7,5 | Correcto, tablas sin pista de scroll. |
| Identidad visual | 7,5 | Retratos e iconos propios. |
| Acabado profesional | 6 | Inglés mezclado, tablas aplanadas. |

## 10. Checklist

- [x] P1 COMP-01 Distinguir/filtrar contenido sin traducir (Medio) — hecho (Fase 1, 30-11-2026) · «EN» y «Solo en español» (desactivado por defecto)
- [x] P1 COMP-02 Agrupar dotes por categoría, plegadas (Medio) — hecho (Fase 2, 30-11-2026) · trasfondos sin agrupar
- [x] P1 COMP-03 Renderizar tablas de especie (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P2 COMP-04 Migas y buscador comunes (Bajo) — hecho (01-12-2026)
- [x] P2 COMP-06 Disponibles primero y «Todos los sistemas» en el menú (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 COMP-08 404 real en sistemas desconocidos (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P2 COMP-07 Insignia «2024» neutra (Bajo) — hecho (Fase 1, 30-11-2026)
- [x] P2 COMP-05 (Bajo) — hecho (06-12-2026): bloques «Jugar» y «Compendio»
- [x] Tabla del mago en móvil con pista de desplazamiento — hecho (Fase 3, 01-12-2026, `ScrollFade`)
- [x] P3 COMP-09 Cabecera ilustrada en detalles (Bajo) — hecho (01-12-2026) · rehecho al estilo Nivel20: sin banner, retrato vertical fijo a la derecha y sello de Reglas básicas
- [x] P3 COMP-10 Literata solo en reglas (Bajo) — hecho (01-12-2026)
