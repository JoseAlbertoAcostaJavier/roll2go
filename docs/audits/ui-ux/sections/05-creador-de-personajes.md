# Creador de personajes

Ruta: `/characters/new?system=…&books=…[&draft=…]` · Componentes: `app/components/characters/creator/*` (`CharacterCreator.tsx` ≈1.600 líneas, `CreatorSteps.tsx`, `OptionCards.tsx`, `AbilityScores.tsx`, `EquipmentPicks.tsx`, `CharacterSummary.tsx`, `RuleSelect.tsx`).

Recorrido real sobre un borrador existente (Aodh, bárbaro aasimar, «Listo para finalizar») sin modificar valores. Pasos que **existen**: Identidad → Clase → Trasfondo → Especie → Idiomas → Características → Información. Las competencias, habilidades, maestrías y equipo de clase viven en «Clase»; la dote de origen y el equipo de trasfondo en «Trasfondo». **No existe** un paso de conjuros independiente ni una revisión final.
**Pendiente de revisión:** selección de conjuros en creación (el borrador usado no es lanzador; no se creó otro para no alterar datos).

## 1. Evaluación general

El creador es sólido en reglas y guarda solo («Cambios guardados»), con un resumen lateral útil (PG, CA, iniciativa, requisitos). Su debilidad es la presentación de decisiones: las elecciones más importantes (habilidades, maestrías) son `select` nativos que esconden las opciones, el texto de la clase está en inglés, la barra de acciones se parte en dos filas y hay dos CTA primarios a la vez. Falta un cierre: no hay pantalla de revisión antes de «Crear personaje».

## 2. Aspectos positivos

- Stepper con estados completo/pendiente/bloqueado anunciados (`aria-label="Pasos"`, «(completo)»).
- Tarjetas de clase ilustradas con dado de golpe y característica principal ([clase](../screenshots/character-creator/r2-1440x900-step2-clase.png)).
- Guardado automático visible y borradores recuperables desde la lista.
- Características: cuatro métodos, bonificación de trasfondo con progreso «3/3», total y modificador en vivo ([captura](../screenshots/character-creator/r2-1440x900-step6-caracteristicas.png)).
- «Ya tienes: Atletismo (trasfondo)…» evita elegir dos veces lo mismo.
- 0 violaciones axe.

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| CRE-01 | Al abrir el creador o cambiar de paso, el formulario permanece **invisible (opacidad 0) ~2,5 s** mientras el resumen ya se ve. | [borrador abierto](../screenshots/character-creator/r2-1440x900-draft-open.png) | Parece roto o lento; en móvil, pantalla vacía. | `animate-fade-up` con `backwards` (`globals.css:49`) bloqueado durante la hidratación. Observado en `next dev`; **verificar en build de producción**. Ver G-01. | **P1** · Bajo | Quitar la animación de entrada en Create/Operate o animar solo `transform` (sin opacidad 0 inicial). |
| CRE-02 | No hay revisión final: el último paso es «Información» (biografía) y el CTA cambia entre «Crear personaje» y «Crear sin biografía». | [características](../screenshots/character-creator/r2-1440x900-step6-caracteristicas.png) | El usuario no ve todas sus decisiones juntas antes de confirmar; «Crear sin biografía» suena a penalización. | `CharacterCreator.tsx:1611` | **P1** · Medio | Paso 8 «Revisión»: ficha previa (características, habilidades, equipo, rasgos, conjuros) con enlaces «Cambiar» a cada paso. Biografía opcional dentro de Identidad o como pestaña. |
| CRE-03 | Habilidades y maestrías de clase son `select` nativos: no se ven las opciones, su característica ni su descripción. | [clase](../screenshots/character-creator/r2-1440x900-step2-clase.png) | Decisión crítica tomada a ciegas; el usuario novel no sabe qué elegir. | `RuleSelect.tsx` | **P1** · Medio | Rejilla de chips seleccionables («Percepción · SAB · +1») con contador «2/2», deshabilitando las ya concedidas, y tooltip con la descripción. Maestrías como tarjetas de arma con su propiedad. |
| CRE-04 | La barra de acciones se parte en dos filas a 1440 («Anterior / Guardar borrador / Cambios guardados» y «Siguiente / Crear personaje»), con dos botones de peso primario. | [clase](../screenshots/character-creator/r2-1440x900-step2-clase.png), [características](../screenshots/character-creator/r2-1440x900-step6-caracteristicas.png) | Jerarquía confusa: ¿siguiente o crear? | Contenedor del formulario (~640 px) | P2 · Bajo | Una sola fila: «Anterior» (terciario) · estado de guardado (texto) · «Siguiente» (primario). «Crear personaje» solo en el último paso. «Guardar borrador» sobra si el guardado es automático. |
| CRE-05 | «Sobre Bárbaro» en inglés y en serif («Barbarians are mighty warriors…»). | [clase](../screenshots/character-creator/r2-1440x900-step2-clase.png) | Rompe el idioma en el flujo principal. | Descripciones de 5etools sin traducir | **P1** · Medio | Traducir los 12 textos de clase del Manual del Jugador (prioridad) o mostrar el resumen en español de `/systems/…/classes`. |
| CRE-06 | En móvil no hay barra de acciones fija: «Siguiente» queda al final de 3.600 px; al entrar por `#clase`, el stepper queda fuera de vista. | [móvil arriba](../screenshots/character-creator/r2-390x844-step-clase-fold.png), [móvil abajo](../screenshots/character-creator/r2-390x844-step-clase-bottom.png) | Navegación entre pasos costosa; el usuario pierde el contexto de progreso. | `CharacterCreator.tsx`, `CreatorSteps.tsx` | **P1** · Medio | Barra inferior fija (`position: sticky; bottom: 0`) con «Paso 2 de 7 · Clase», Anterior y Siguiente; stepper compacto como chip superior. |
| CRE-07 | El resumen lateral no es sticky y no refleja elecciones de habilidades/equipo; en móvil desaparece. | [características](../screenshots/character-creator/r2-1440x900-step6-caracteristicas.png) | Se pierde la referencia mientras se baja por el paso. | `CharacterSummary.tsx` | P2 · Bajo | `sticky top-20` en escritorio; en móvil, chip expandible «Aodh · PG 16 · CA 17». |
| CRE-08 | Unidades: «30 pies» en el resumen, cuando el resto de la app usa metros. | [borrador](../screenshots/character-creator/r2-1440x900-draft-open.png) | Ver G-07. | `CharacterSummary.tsx` | P1 · Bajo | Unidad única configurable. |
| CRE-09 | Todas las secciones de todos los pasos están en el DOM a la vez (H2 de Especie, Trasfondo, Clase…), ocultas visualmente. | Árbol de encabezados extraído | Navegar por encabezados con lector de pantalla mezcla pasos. | `CharacterCreator.tsx` | P2 · Medio | Renderizar solo el paso activo o `hidden`/`inert` en los demás. |

## 4. Mejoras visuales y estéticas

- Paso Clase: tarjeta seleccionada ampliada con retrato grande, rasgos de nivel 1 y equipo en un panel de detalle a la derecha (patrón «lista + detalle» de D&D Beyond), en lugar de apilar todo debajo de la rejilla.
- Badge «2024» neutro (COMP-07).
- Modificadores en verde (+4) se confunden con «éxito»: usar `fg` con signo, y verde solo para «completo».

## 5. Mejoras de experiencia de usuario

- Explicar consecuencias: al elegir clase, mostrar «Esto define: PG, salvaciones, habilidades (elige 2)».
- Validación por paso con mensaje junto al stepper («Falta: elegir 1 habilidad»), como ya hace la subida de nivel.
- Asistente contextual por paso (ver sección Asistente: hoy comparte conversación entre borradores).

## 6. Propuesta de rediseño

Layout 3 zonas en escritorio: stepper vertical compacto (izquierda, 200 px) · paso activo (centro, 720 px) · resumen vivo sticky (derecha, 300 px). Barra inferior fija en todas las resoluciones. Paso final «Revisión» con la ficha previa.

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 1440×900 | Formulario de ~800 px + resumen; barra de acciones partida. |
| 390×844 | Rejilla 2×N de clases legible; sin barra fija ni stepper visible; FAB tapa tarjetas. |

## 8. Accesibilidad

- CRE-09 (contenido oculto en el árbol).
- `select` nativos son accesibles, pero sin descripción asociada de cada opción.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7 | Tarjetas de clase muy buenas; resto formulario. |
| Jerarquía visual | 5,5 | Dos primarios, decisiones en selects. |
| Coherencia | 6,5 | Comparte stepper con subida de nivel. |
| Usabilidad | 6 | Sin revisión, móvil costoso. |
| Accesibilidad | 7 | Stepper bien anunciado; DOM de todos los pasos. |
| Responsive | 5,5 | Sin barra fija en móvil. |
| Identidad visual | 7,5 | Retratos de clase. |
| Acabado profesional | 6 | Inglés, barra partida, fade bloqueado. |

## 10. Checklist

- [x] P1 CRE-01 Quitar opacidad 0 inicial (Bajo) — hecho (Fase 0, 30-11-2026) · falta confirmarlo en build de producción
- [x] P1 CRE-02 Paso de revisión (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P1 CRE-03 Chips para habilidades y maestrías (Medio) — hecho (01-12-2026)
- [x] P1 CRE-05 Descripciones de clase y especie en español (Medio) — hecho (Fase 1, 30-11-2026) · presentación propia (es-blurbs) y original plegado con «EN»
- [x] P1 CRE-06 Barra de pasos fija en móvil (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P1 CRE-08 Unidades (Bajo) — hecho (Fase 1, 30-11-2026) · pies por defecto, metros en Ajustes
- [x] P2 CRE-04 Barra de acciones en una fila (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 CRE-09 (Medio) — falso positivo: los pasos ocultos usan `hidden`
- [x] P2 CRE-07 (Bajo) — hecho (06-12-2026): chip «PG · CA» en móvil, habilidades y equipo en el resumen
