# Auditoría del Asistente de Rol — 29 de noviembre de 2026

Método: dos revisiones independientes (design_review y technical_audit), síntesis y comprobación del navegador por el agente principal. Se revisa el árbol de trabajo, incluidos cambios previos sin confirmar. No se modifica la aplicación. Las líneas pueden desplazarse por trabajo concurrente.

## Alcance y evidencia

- Código del panel, contexto, historial, referencias, propuestas de cambio, ajustes, API de conversación y persistencia; contraste con PRODUCT.md y DESIGN.md.
- Navegador local: apertura sin sesión, elección D&D 5.5, envío de la sugerencia sobre combate, respuesta con referencia, historial sin sesión y regreso al chat. Inspección en escritorio y viewport 390 × 844; no dispositivo físico ni teclado virtual.
- 135 pruebas aprobadas en 10 archivos: assistantPanel, rolAssistant, assistantContext, assistantActions, history, panelData, references, assistantTools, assistantDraft y abilityProposal.
- Sin sesión autenticada disponible en el navegador: flujos privados evaluados por código y pruebas, no ejecutados de extremo a extremo. Sin borrados ni aplicación de cambios a personajes.
- No certifica WCAG, exactitud general del modelo ni rendimiento de producción. Una consulta real no constituye un benchmark. El navegador permite evaluación DOM de solo lectura: no se inyecta overlay.

## Dictamen

La identidad visual es coherente con Roll2Go. El mayor riesgo es la confianza: el historial no siempre refleja el contexto elegido, reiniciar se presenta como crear y la recuperación de errores obliga a repetir trabajo. Conservar la dirección visual y corregir primero continuidad, control y claridad.

## Experiencia de usuario

Puntuación heurística orientativa, no métrica de usuarios: **21/40**.

| Heurística | /4 | Motivo |
|---|---:|---|
| Estado del sistema | 2 | Carga visible; guardado y modo compacto incompletos |
| Lenguaje y modelo mental | 3 | Contexto de rol claro; Nueva promete otra operación |
| Control y libertad | 1 | Sin detener y cierre de preview vulnerable a respuesta tardía |
| Consistencia | 2 | Historial y contexto no siempre coinciden |
| Prevención | 2 | Confirmaciones útiles; acción destructiva mal nombrada |
| Reconocimiento | 3 | Sugerencias y contexto; límites poco visibles |
| Eficiencia | 2 | Enter y referencias; falta reintento directo |
| Estética y minimalismo | 3 | Sobrio y legible; lectura larga encajonada |
| Recuperación | 1 | Errores sin acción de recuperación |
| Ayuda | 2 | Existe, pero describe controles antiguos |

## Hallazgos priorizados

**5 P1 y 9 P2; ningún P0 confirmado.** P1: corregir antes de considerar estable el flujo; P2: mejora importante en siguiente iteración. Son 14 grupos, algunos agrupan variantes del mismo problema.

1. **P1 — Historial aparentemente perdido al volver.** `app/components/chat/ChatAssistant.tsx:125`, `:239`: loadedHistory conserva claves mientras chooseSystem vacía mensajes; al volver A→B→A no recarga. También afecta a entidades descartadas. No prueba pérdida del registro en servidor. Usar caché por clave o invalidar al descartar. Aceptación: volver conserva todos los turnos guardados.
2. **P1 — El historial no abre necesariamente lo elegido.** `ChatAssistant.tsx:186`: una general desde pageScope no cambia contexto. `lib/server/chat/history.ts:154`: variante teórica comparte ruta con normal, sin restaurar su modo al abrir. Resolver clave, entidad y modo juntos. Aceptación: la clave activa coincide con la fila seleccionada desde ficha, campaña y general.
3. **P1 — Borrado sin sincronización con el panel.** `AssistantHistory.tsx:44` elimina fila, pero no limpia conversación del padre ni cancela solicitud. Los turnos siguen visibles y pueden entrar en el siguiente prompt; una petición pendiente puede guardar un turno tras el borrado. `AssistantConversations.tsx` tampoco comunica invalidación al panel global. No significa que se vuelva a guardar todo el historial antiguo. Unificar invalidación y cancelación entre superficies.
4. **P1 — Nueva conversación significa borrar.** `ChatAssistant.tsx:359`: Nueva y Borrar desembocan en la misma confirmación destructiva. Sí hay aviso, no es borrado silencioso. Si se mantiene una conversación por contexto, llamarlo Reiniciar y quitar duplicación. Si se permite Nueva, archivar la anterior. En confirmación, enfocar Cancelar.
5. **P1 — Se oculta el modo teórico al consultar la respuesta.** `AssistantContextCard.tsx:56`: CompactLine no usa adapt; desaparece la distinción campaña/teoría al enviar. Mantener sistema y distintivo Campaña/Teórico visibles. Aceptación: identificar alcance sin desplegar nada.
6. **P2 — Espera y error sin recuperación directa.** `ChatAssistant.tsx:255`: vacía entrada y permite esperar hasta 65 s, sin Detener o Reintentar. La pregunta permanece en una burbuja, pero no editable. Añadir cancelación, reintento sin duplicar turno y restitución del borrador; explicar demora con texto breve.
7. **P2 — La referencia puede reabrirse sola.** `ChatRefLink.tsx:52`: respuesta asíncrona cambia state después de cerrar. Cancelar o invalidar solicitud; aceptación con respuesta deliberadamente retrasada: el diálogo permanece cerrado.
8. **P2 — Foco inicial, regreso y menú incompletos.** `ChatAssistant.tsx:207`: se enfoca un input inicialmente deshabilitado, no se devuelve foco al cerrar; role=menu carece del patrón de navegación asociado y Escape cierra el panel completo. Enfocar selector cuando proceda, devolver foco y resolver Escape por capas. El panel no se declara modal: no se exige un trap indiscriminadamente.
9. **P2 — Entrada de una línea con límite silencioso.** `ChatAssistant.tsx:493`: maxLength=500 sin contador. Usar textarea autoajustable y contador cerca del límite; comunicar cualquier truncamiento y Enter/Shift+Enter.
10. **P2 — Lectura larga y desplazamiento automático.** `ChatAssistant.tsx:222` desplaza al final cuando llega una respuesta; observado en navegador, se pierde su comienzo. Burbuja 88% dentro de 420 px aumenta longitud vertical. Conservar posición si se está leyendo y llevar al inicio de la respuesta nueva; aprovechar más ancho para respuestas. `ChatRefLink.tsx:118` pide text-sm para reglas extensas: alinear con lectura de 16 px del diseño.
11. **P2 — Áreas táctiles pequeñas.** Cabecera y enviar 36 px; menú historial 32 px; otros controles menores. Aumentar área interactiva a 44 px en móvil sin agrandar necesariamente iconos. No equivale por sí solo a incumplimiento WCAG 2.1 AA.
12. **P2 — Estado invitado tratado como error sin salida.** Observado: historial muestra Inicia sesión en rojo, conserva buscador/Nueva y no ofrece enlace de acceso. Mostrar estado informativo con CTA, retorno al chat y explicación de persistencia. Vinculación debe anticipar igualmente la necesidad de sesión.
13. **P2 — Promesa de memoria poco precisa.** Ajustes explica 30 días, pero solo se guardan 40 mensajes (`lib/models/AssistantConversation.ts:17`); el modelo recibe los últimos 10, recortados a 1000 caracteres (`app/api/chat/route.ts:135`). Además, un fallo al guardar solo produce console.warn (`:235`). Distinguir historial visible, contexto recordado y guardado fallido mediante información contextual y estado de persistencia.
14. **P2 — Ayuda desactualizada.** `content/help/asistente.md:12` menciona Cambiar y papelera en cabecera que ya no existen. Actualizar al selector y menú actuales; ofrecer ayuda desde el panel y explicar capacidades y límites por sistema.

## Diseño

Detector Impeccable: dos ejecuciones satisfactorias sobre `app/components/chat` y sobre `app/components/assistant` junto con `AssistantConversations.tsx`; ambas devuelven `[]`, código 0. Cero hallazgos y cero falsos positivos. Las inconsistencias de estado descritas quedan fuera de esas reglas automáticas. No hay overlay inyectado.

| Dimensión técnica | Resultado orientativo |
|---|---|
| Accesibilidad | 2/4: etiquetas y foco global presentes; gestión de foco incompleta |
| Rendimiento | Sin puntuación: no se midieron tiempos, memoria ni carga de producción |
| Tokens y tema | 3/4: coherencia general, sin contraste fallido demostrado |
| Adaptación | 3/4: viewport móvil correcto; áreas táctiles y teclado virtual pendientes |
| Integridad | 2/4: divergencias entre historial, memoria y contexto |

Subtotal evaluado 10/16. No se calcula un total sobre 20 con rendimiento sin medir. No equivale a conformidad de accesibilidad.

Fortalezas: paleta y tokens coherentes; texto principal de 16 px; selección de sistema explícita; sugerencias concretas; contexto de personaje/campaña; propuestas de características con comparación y aviso sin guardar. La adaptación móvil comprobada evita un panel de escritorio desbordado.

La jerarquía inicial es clara. El problema aparece después de enviar: la compactación esconde alcance y el formato de burbujas deja poco ancho para reglas, fuentes y propuestas. Mantener contexto mínimo estable; usar mayor anchura para el asistente y distinguir fuentes de acciones. Las tarjetas enlazadas pueden repetir referencias del texto: agrupar fuentes secundarias, sin eliminar acceso a la comprobación.

No se recomienda cambiar identidad, añadir ornamentación ni rediseñar la aplicación entera. La mejora debe centrarse en leer y actuar durante una partida.

## Personas y escenarios

- Principiante: buenas sugerencias; Nueva destructiva y ayuda antigua contradicen expectativas.
- Jugador móvil en partida: lectura prolongada, controles pequeños y espera sin cancelar.
- Usuario de teclado: foco inicial y retorno impredecibles; menú con comportamiento incompleto.
- Director: contexto útil, pero recuperar una variante equivocada y ocultar modo teórico afecta confianza.

## Orden de trabajo y aceptación

1. Estado por clave y navegación: A→B→A, general desde ficha, normal/teórico y sincronización del borrado. Probar con sesión de prueba y solicitudes retrasadas.
2. Control: Reiniciar frente a Nueva, Detener/Reintentar, cierre seguro de referencias, guardado visible.
3. Lectura y accesibilidad: contexto persistente, foco por capas, 44 px, textarea, lectura sin saltos, ayuda actualizada.
4. Validación: prueba autenticada completa, lector de pantalla, zoom 200%, móvil físico con teclado abierto, conexión lenta, límites y respuestas con varias referencias. Medir latencia por separado y validar exactitud de reglas con un banco de preguntas.

Las pruebas automatizadas existentes aprobadas respaldan lógica interna, pero no descartan estos defectos de interacción. No se crearon nuevas pruebas ni se aplicaron correcciones durante la auditoría.

Riesgos adicionales para validar, fuera del recuento confirmado: una cadena larga sin espacios puede desbordar porque las burbujas no definen wrap-anywhere; las propuestas de acción no se persisten con texto y referencias, por lo que desaparecen al recuperar historial. Evitar restaurar una acción antigua como ejecutable sin revalidarla: señalar que requiere una propuesta nueva.

Questions skipped: el encargo es una auditoría; las decisiones de implementación quedan planteadas sin bloquear la entrega.
