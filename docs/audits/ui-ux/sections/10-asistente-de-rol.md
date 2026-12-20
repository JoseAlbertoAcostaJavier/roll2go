# Asistente de Rol

Componentes: `app/components/chat/ChatAssistant.tsx`, `AssistantContextCard.tsx`, `AssistantHistory.tsx`, `ChatText.tsx`, `ChatRefLink.tsx`, `ChatRefCards.tsx`, `ChatActionCard.tsx`, `ChatAbilityProposal.tsx`, `OpenAssistantButton.tsx`, `app/components/assistant/AssistantProvider.tsx`, `lib/shared/assistant.ts`, `lib/server/chat/history.ts`, `app/api/chat/*`.

Complementa la auditoría específica del 29-11 ([`docs/asistente/auditoria-ux-diseno-2026-11-29.md`](../../../asistente/auditoria-ux-diseno-2026-11-29.md)); aquí se recogen los hallazgos **nuevos u observados de nuevo** en navegador y no se repiten los ya documentados allí salvo para confirmarlos.

## Modos verificados en navegador

| Modo | Dónde se abrió | Resultado | Captura |
|---|---|---|---|
| General (sin sistema) | Inicio | Selector de sistema + vincular personaje/campaña + 4 temas | [general](../screenshots/assistant/r2-1440x900-open-general.png) |
| General con sistema | Detalle de clase (compendio) | Recupera la conversación general de D&D 5.5 | [compendio](../screenshots/assistant/r2-1440x900-open-compendium.png) |
| Ficha de personaje | `/characters/[id]` | «Contexto activo», sistema bloqueado, 3 sugerencias | [ficha](../screenshots/assistant/r2-1440x900-open-sheet.png) |
| Creación de personaje | Borrador de Aodh | Recupera una conversación de **otro** borrador (ASIS-02) | [creador](../screenshots/assistant/r2-1440x900-open-creator.png) |
| Subida de nivel | `/level-up` | Contexto de personaje + «Sube de nivel» | [subida](../screenshots/assistant/r2-1440x900-open-levelup.png) |
| Campaña como director | Galatea | «Modo director» con conversación previa | [DM](../screenshots/assistant/r2-1440x900-open-campaign-dm.png) |
| Campaña como jugador | — | **Pendiente**: no se abrió el panel con la cuenta de jugadora. |
| Edición de personaje | — | Comparte conversación con la ficha (`scopeKey`, comentario en `lib/shared/assistant.ts:117`); no capturado. |
| Ayuda de Roll2Go | Tarjeta «Roll2Go · Aprende a usar la web» en el modo general | Existe como tema; no se envió pregunta. |

Se envió **una** pregunta real (ficha de Theren): generación ~5,3 s ([generando](../screenshots/assistant/r2-1440x900-generating.png), [respuesta](../screenshots/assistant/r2-1440x900-response-sheet.png)). Se probaron ampliar ([1440](../screenshots/assistant/r2-1440x900-expanded.png), [2560](../screenshots/assistant/r2-2560x1440-expanded.png)), historial ([captura](../screenshots/assistant/r2-1440x900-history.png)) y móvil/tablet ([390](../screenshots/assistant/r2-390x844-open-sheet.png), [768](../screenshots/assistant/r2-768x1024-open-sheet.png)).

## 1. Evaluación general

La arquitectura de contexto es la más ambiciosa del producto: el asistente sabe en qué ficha, borrador, subida o campaña está, bloquea el sistema cuando procede, propone preguntas pertinentes y enlaza referencias del compendio. Visualmente es limpio y coherente con la marca. Pero falla en tres frentes que determinan la confianza: **(1)** el panel flota encima de lo que el usuario pregunta en lugar de convivir con ello; **(2)** el contexto puede ser incorrecto (conversaciones compartidas entre borradores); **(3)** la respuesta observada fue errónea en reglas y la interfaz no ofrece ninguna forma de verificarla o corregirla. Comparado con ChatGPT o con el panel lateral de Notion AI, le falta un modo acoplado, controles de generación y un tratamiento editorial de las respuestas.

## 2. Aspectos positivos

- Contexto explícito y legible («Contexto activo · Theren Teinithra · Elfo (Alto elfo) · Mago · Nivel 1 · Sistema bloqueado») con explicación de por qué está bloqueado.
- Sugerencias específicas por modo (combate, supervivencia, «¿Qué capacidades desbloqueo en este nivel?»).
- Estado de carga con verbo propio («Consultando los libros») y región `aria-live="polite"`.
- Referencias del compendio como enlaces con icono de tipo («Agarre electrizante») y contador «1 referencia del compendio».
- Historial agrupado por Personajes / Campañas / Generales con buscador.
- Móvil a pantalla completa (375×844), sin panel desbordado.
- Aviso «Las respuestas pueden contener errores» siempre visible.

## 3. Problemas detectados

| ID | Problema | Evidencia | Impacto | Causa / archivos | Prioridad · Esfuerzo | Solución |
|---|---|---|---|---|---|---|
| ASIS-01 | Panel flotante de 440×760 (720 ampliado) **encima** del contenido: en la ficha tapa PV, recursos, defensas y estados; en el creador tapa el stepper. No hay modo acoplado que empuje el contenido. | [ficha](../screenshots/assistant/r2-1440x900-open-sheet.png), [creador](../screenshots/assistant/r2-1440x900-open-creator.png) | El usuario no puede ver los datos sobre los que pregunta; tiene que cerrar y reabrir. | `ChatAssistant.tsx:409` (posición `fixed` bottom-right) | **P1** · Medio | Modo **acoplado** en ≥1280 px: columna derecha de 400–480 px que reduce el ancho del contenido (`main { margin-inline-end: var(--assistant-w) }`), redimensionable; flotante solo en <1280. Ver [prototipo](../prototypes/asistente-acoplado.html). |
| ASIS-02 | Todos los borradores de un mismo sistema comparten **una** conversación: en el borrador de Aodh (bárbaro aasimar) se recupera «Voy a hacerme un pícaro tiefling…» y la recomendación de Erudito/Acólito de otro borrador. El historial lo titula «Personaje nuevo». | [creador](../screenshots/assistant/r2-1440x900-open-creator.png), [historial](../screenshots/assistant/r2-1440x900-history.png) | Consejo aplicado al personaje equivocado; confusión sobre qué recuerda el asistente. | `lib/shared/assistant.ts:124` (`creation:${systemId}:${campaignId}` sin id de borrador); `lib/server/chat/history.ts:166` | **P1** · Bajo | Incluir el id del borrador en la clave (`creation:${draftId}`) y titular la conversación con el nombre del borrador. Al crear el personaje, migrar la conversación a `character:${id}`. |
| ASIS-03 | Respuesta incorrecta sin mecanismo de verificación: a «¿Qué dos conjuros de nivel 1 me recomiendas preparar?» responde con dos **trucos** (Agarre electrizante, Atronar) y describe Atronar como «para atacar a distancia» (es de alcance personal). Ignora los 6 conjuros de nivel 1 del libro del personaje, visibles en su ficha. Solo 1 de las 2 menciones está enlazada. | [respuesta](../screenshots/assistant/r2-1440x900-response-sheet.png); ficha [conjuros](../screenshots/character-sheet/r2-1440x900-wizard-spells.png) | Pérdida de confianza en el producto cuyo principio 2 es «reglas correctas antes que adornos». | Contexto enviado al modelo / prompt (`app/api/chat/route.ts`); no es un defecto de UI pero la UI no lo mitiga | **P1** · Medio (UI) | UI: enlazar **toda** entidad citada y marcar visualmente las no encontradas en el compendio; botones «👍/👎 + motivo» por respuesta; «Ver en mi ficha» cuando cite algo del personaje. Contenido: pasar al modelo la lista estructurada de conjuros preparables y validar niveles antes de responder. |
| ASIS-04 | Sin botón «Detener» durante la generación; el botón de enviar se convierte en un spinner sin función. | [generando](../screenshots/assistant/r2-1440x900-generating.png) | Confirmado lo descrito el 29-11 (hallazgo 6): no se puede cancelar una pregunta mal formulada. | `ChatAssistant.tsx` | P2 · Bajo | Botón «Detener» (cuadrado) en lugar del spinner, con `AbortController`. |
| ASIS-05 | «Ampliar» se queda en 720×760 anclado abajo a la derecha incluso a 2560×1440 (ocupa el 28 % del ancho y el 53 % del alto). | [2560 ampliado](../screenshots/assistant/r2-2560x1440-expanded.png) | No aprovecha el espacio para respuestas largas, tablas o propuestas de ficha. | `ChatAssistant.tsx:409` | P2 · Bajo | Ampliado = panel a altura completa (`top: header; bottom: 0`) y ancho 40–50 vw con máximo de lectura de 760 px por mensaje; o vista de página completa `/assistant`. |
| ASIS-06 | Exceso de negrita en las respuestas: en la recuperada del creador, más de la mitad de cada línea va en negrita («**Equipo:** Puedes elegir entre un **bastón**, **suministros de calígrafo**, **libro (de historia)**…»). | [creador](../screenshots/assistant/r2-1440x900-open-creator.png) | La negrita deja de jerarquizar; lectura fatigosa. | Prompt del modelo + `ChatText.tsx` | P2 · Bajo | Instrucción de estilo (negrita solo para el término clave de cada punto) y, en render, `strong { font-weight: 650; color: var(--fg) }` sin cambiar tamaño. |
| ASIS-07 | La tarjeta «Contexto activo» ocupa ~170 px en el estado inicial del modo ficha (avatar con inicial «T», nombre, sistema, candado, explicación). | [ficha](../screenshots/assistant/r2-1440x900-open-sheet.png) | Empuja las sugerencias; en 760 px de alto queda poco para conversar. | `AssistantContextCard.tsx` | P2 · Bajo | Línea compacta por defecto (como tras enviar: «Theren Teinithra · D&D 5.5 · Ficha 🔒») con «Detalles» desplegable; retrato real del personaje cuando exista. |
| ASIS-08 | En móvil el panel no se declara modal (`aria-modal` ausente) ni bloquea el scroll del documento (`body.style.overflow` vacío) aunque ocupa toda la pantalla. | Medido en navegador a 390×844 | El lector de pantalla puede salir del panel a contenido invisible; scroll del fondo al deslizar. | `ChatAssistant.tsx:444` | P2 · Bajo | En `<640 px`: `aria-modal="true"`, `useFocusTrap` (existe en `ui/useFocusTrap.ts`) y bloqueo de scroll. En escritorio acoplado, no modal. |
| ASIS-09 | Escape en el historial cierra **todo** el panel (no vuelve a la conversación). | Prueba con teclado: tras Escape desde el historial el panel desapareció y la tabulación siguió fuera de él | Confirmado el hallazgo 8 del 29-11. | `ChatAssistant.tsx` | P2 · Bajo | Escape por capas: historial → conversación → cerrar. |
| ASIS-10 | El aviso «Conversación anterior recuperada · Empezar de cero» vuelve a mostrarse tras cada recarga y tapa la última línea de la respuesta en móvil. | [390](../screenshots/assistant/r2-390x844-open-sheet.png) | Ruido repetido; resta espacio a la conversación. | `ChatAssistant.tsx` | P3 · Bajo | Mostrarlo una vez por conversación (marca en `sessionStorage`) y como separador en el hilo, no como banner sobre la entrada. |
| ASIS-11 | Cabecera con 5 iconos sin texto (nueva, historial, ampliar, más, cerrar). | [general](../screenshots/assistant/r2-1440x900-open-general.png) | Descubribilidad baja; tienen `aria-label`, pero no tooltip visible. | Cabecera del panel | P3 · Bajo | Tooltips visibles al hover/foco; «Nueva» y «Historial» juntos a la izquierda como en ChatGPT. |
| ASIS-12 | Nombres mixtos en respuestas («Acólito (Acolyte)»). | [creador](../screenshots/assistant/r2-1440x900-open-creator.png) | Coherencia de idioma (G-06). | Prompt / glosario | P3 · Bajo | Usar el glosario de `lib/rules/i18n` en el prompt y no duplicar el término inglés. |
| ASIS-13 | FAB «Asistente» visible para visitantes y superpuesto a contenido en todas las páginas (ver G-03). | [inicio público](../screenshots/home/r2-1440x900-public-fold.png) | Oclusión y ruido. | `OpenAssistantButton.tsx` | P2 · Bajo | Con modo acoplado, el FAB pasa a ser un botón de la cabecera («✦ Asistente») en escritorio; FAB solo en móvil y con `bottom` por encima de barras fijas. |

## 4. Mejoras visuales y estéticas

- **Respuestas editoriales**, no burbujas: el asistente sin burbuja, ancho completo del panel, 16 px / 1,6, listas con viñeta roja pequeña, títulos de sección en `title` 17 px. Las preguntas del usuario sí en burbuja a la derecha (ya es así).
- **Referencias como chips** debajo de la respuesta (icono de tipo + nombre + fuente), con previsualización al pasar el ratón (ya existe `ChatRefLink`).
- **Componentes enriquecidos**: la propuesta de características (`ChatAbilityProposal`) y las acciones (`ChatActionCard`) deberían tener el mismo marco: borde `line-strong`, cabecera con icono, botón primario «Aplicar a la ficha» y secundario «Descartar».
- Sustituir el icono de robot por un dado/emblema propio de Roll2Go: refuerza identidad y evita la estética genérica de chatbot.

## 5. Mejoras de experiencia de usuario

- Acoplado + contexto vivo: si el usuario cambia de pestaña en la ficha (p. ej. a Conjuros), la línea de contexto lo refleja y las sugerencias cambian.
- «Preguntar sobre esto»: botón en rasgos, conjuros y dotes de la ficha y del compendio que abre el asistente con la entidad citada.
- Acciones de mensaje: copiar, regenerar, valorar, «abrir referencia».
- Entrada multilínea con contador cerca del límite (hallazgo 9 del 29-11 sigue vigente: `maxLength=500`).

## 6. Propuesta de rediseño

**Escritorio ≥1280:** columna derecha acoplada (420 px por defecto, redimensionable 360–640), altura completa bajo la cabecera, el contenido se reajusta; «Ampliar» = 50 vw. Cabecera: título + línea de contexto compacta + acciones. Cuerpo: mensajes editoriales con referencias en chips. Pie: textarea autoajustable, «Detener», aviso de errores.
**Tablet/móvil:** hoja inferior a pantalla completa, modal, con asa para cerrar, entrada por encima del teclado.
Prototipo navegable: [`prototypes/asistente-acoplado.html`](../prototypes/asistente-acoplado.html).

## 7. Diseño responsive

| Resolución | Observación |
|---|---|
| 2560×1440 | Panel ampliado 720×760 en una esquina (ASIS-05). |
| 1440×900 | 440×760 tapando la columna derecha de la ficha (ASIS-01). |
| 768×1024 | Flotante sobre la ficha ([captura](../screenshots/assistant/r2-768x1024-open-sheet.png)). |
| 390×844 | Pantalla completa; banner de recuperación sobre la entrada (ASIS-10); el indicador de Next en desarrollo se superpone (solo dev). |

## 8. Accesibilidad

- `role="dialog"` con `aria-label="Asistente de Rol"`; foco inicial en el campo de pregunta (observado en los seis contextos). Tras cerrar con Escape, la siguiente tabulación cae en «Abrir asistente de rol», lo que sugiere que el foco vuelve a la zona del botón; no se verificó con lector de pantalla.
- ASIS-08 (modal en móvil), ASIS-09 (Escape por capas), objetivos de 36 px en cabecera (hallazgo 11 del 29-11).
- Región `aria-live="polite"` anuncia la pregunta; comprobar que también anuncia el fin de la respuesta.

## 9. Valoración (orientativa)

| Criterio | Nota | Justificación |
|---|---|---|
| Calidad visual | 7 | Limpio y coherente; respuestas con negrita excesiva. |
| Jerarquía visual | 6,5 | Contexto inicial dominante. |
| Coherencia | 7 | Bien integrado con la marca. |
| Usabilidad | 5,5 | Tapa el contenido; sin detener; contexto compartido entre borradores. |
| Accesibilidad | 6,5 | Base correcta, gestión de capas incompleta. |
| Responsive | 6,5 | Móvil correcto; escritorio grande desaprovechado. |
| Identidad visual | 6 | Icono y patrón de chatbot genérico. |
| Acabado profesional | 6 | Respuesta incorrecta sin forma de verificar. |

## 10. Checklist

- [x] P1 ASIS-02 Conversación por borrador (Bajo) — hecho (Fase 0, 30-11-2026)
- [x] P1 ASIS-01 Modo acoplado (Medio) — hecho (Fase 2, 30-11-2026)
- [x] P1 ASIS-03 Valoración 👍/👎 guardada y copiar (Medio) — hecho (01-12-2026) · falta marcar entidades no encontradas
- [x] P2 ASIS-04 Detener (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 ASIS-05 Ampliar aprovecha el espacio: acoplado a altura completa (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 ASIS-06 Negrita contenida en el prompt (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 ASIS-08 Modal en móvil (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 ASIS-09 Escape por capas (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P2 ASIS-07 (Bajo) — hecho (06-12-2026); ASIS-13 sin tocar: el asistente sigue flotante por decisión del usuario
- [x] P3 ASIS-12 Sin inglés entre paréntesis (prompt) (Bajo) — hecho (Fase 2, 30-11-2026)
- [x] P3 ASIS-10, 11 (Bajo) — hecho (06-12-2026)
- [ ] Pendiente: modo campaña como jugador, edición de personaje y ayuda de Roll2Go con preguntas reales
