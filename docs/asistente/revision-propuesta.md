# Revisión del Asistente de Rol frente a la propuesta y los diseños

Fecha: 2026-11-29. Base revisada: commit `ecd7fb7` (fases 1-6). Se ha leído el código real (`ChatAssistant.tsx`,
`lib/shared/assistant.ts`, `lib/server/chat/*`, `app/api/chat/*`, páginas que registran contexto), no solo los
documentos de fase.

Leyenda: **Cumplido** · **Parcial** · **Ausente** · **N/A** (no aplica al modelo de datos actual).
La columna «Tras esta revisión» indica qué cambió en esta sesión (ver el final del documento).

## 1. Lista de comprobación de la propuesta

| # | Punto | Estado antes | Qué había / qué faltaba | Tras esta revisión |
|---|---|---|---|---|
| 1 | Un motor, cuatro modos, detección por página, ayuda transversal | Cumplido | `AssistantProvider` + `AssistantContextScope`; la ayuda es una intención (`isHelpQuestion`, `helpFor`) que no cambia el contexto. El panel solo decía «General/Personaje/Campaña» en texto pequeño. | Cabecera con modo explícito («Asistente general», «Creación de personaje», «Modo jugador/director»…). |
| 2a | General disponible en Inicio, Social, Perfil, compendio | Cumplido | El panel está en el layout `(main)`: todas las páginas con sesión o sin ella. | — |
| 2b | Sistema elegible libremente | Parcial | Elegir sistema obligaba a una lista de botones y «Cambiar» borraba la conversación. Sin desplegable. | Tarjeta «SISTEMA DE JUEGO» con desplegable (imagen 98). |
| 2c | Vincular a mano un personaje o una campaña (bloquea el sistema) | **Ausente** | No existía. | Implementado: «Vincular personaje» y «Vincular campaña» con lista de los propios / de las que es miembro (`GET /api/chat/linkable`). Al vincular, el panel pasa a modo personaje (ficha) o campaña y el sistema queda bloqueado; «Desvincular» vuelve al modo general. El servidor reautoriza igual que en la página. |
| 3a | Cuatro etapas (crear, editar, ficha, subir nivel) | Cumplido | Las cuatro páginas registran contexto. La subida de nivel no manda paso. | — |
| 3b | Detecta sistema, datos, paso, campaña; sugerencias del paso | Cumplido | `CREATION_SUGGESTIONS` por paso real del creador. | Textos alineados con la imagen 100 (clase, especie, características, conjuros, subida de nivel). |
| 3c | «Adaptar a campaña» por defecto; teórico con aviso; sin saltarse guardado ni libros | Cumplido (UI parcial) | Funcionaba con una casilla. Faltaba la tarjeta de la campaña con sus reglas y libros. | Interruptor con «Aplicar reglas y libros permitidos» y tarjeta de campaña con los libros como etiquetas (imagen 99). |
| 3d | Selector si hay varias campañas | N/A | Un personaje pertenece a una sola campaña (`Character.campaign`). No hay caso que seleccionar; documentado. | — |
| 3e | Contexto estructurado, incluido el borrador sin guardar | Cumplido | `assistantSnapshot` (datos, clase, características, competencias, combate, rasgos, magia, equipo, dotes, pendientes) y `draftPreviewSheet` provisional. Solo D&D 2024 tiene motor. | — |
| 3f | No limitar demasiado; lo ajeno al modo general | Cumplido | Bloques de prompt por modo; probado en el banco de preguntas. | — |
| 4a | Jugador / director según permisos | Cumplido (UI parcial) | Filtros en las consultas (`loadCampaignContext`). El panel no mostraba qué ve cada rol. | Tarjeta con portada, nombre, sistema, insignia Jugador/Director y lo que ve cada rol (imagen 101), cuatro consultas por rol. |
| 4b | Fuentes: descripción, casa, libros, homebrew, foro, diario, notas, personajes, sesiones, lore | Parcial | Todas salvo «lore» como categoría propia (no existe modelo de lore; entra por descripción, homebrew y diario). | — (requiere modelo de datos) |
| 4c | Teorías de jugadores frente a hechos confirmados | Parcial | Se marca autor `dm`/`jugador` y el prompt trata lo de jugadores como no confirmado. No hay marca de «oficial». | — |
| 4d | Categorías de publicación, `isCanonical`, `visibility` con `selected-members`, `approvedBy` | **Ausente** | `ForumPost` no tiene categoría ni canon; `HomebrewEntry.visibility` es `players/dm`. | Aplicado con la aprobación del usuario (2026-11-30): ver la sección 3. |
| 4e | Jerarquía mecánica y narrativa | Cumplido | En el prompt de campaña (`rolAssistant.ts`). | — |
| 4f | Protección contra spoilers | Cumplido | Notas del DM y homebrew solo DM fuera de la consulta del jugador; el prompt no completa con el módulo original. | — |
| 5a | IDs del servidor, nunca URLs del modelo | Cumplido | `stripRefTokens` + `markReferences` en el servidor. | — |
| 5b | Validación (existe, dado al modelo, edición, acceso) | Cumplido | Libros usables del contexto; vista previa reautorizada (`/api/rules/entries/...`). | — |
| 5c | En línea, tarjeta y vista previa con datos de BD | Parcial | Solo enlace en línea y un diálogo con la descripción. Sin tarjetas ni datos del conjuro. | Tarjetas bajo la respuesta (icono, nombre, «Conjuro de nivel 1 · XPHB», resumen, enlace) e icono en la referencia en línea; la vista previa muestra lanzamiento, alcance, duración, concentración y libro (imágenes 102-103). |
| 5d | Enlace a la página completa | Parcial | Solo especies y clases tienen página propia; el resto abre la vista previa. | Igual (no hay página propia de conjuros/dotes en el compendio). |
| 5e | Recuento de referencias | **Ausente** | — | Pie «N referencias del compendio». |
| 6 | Permisos centralizados (`AssistantPermissions`, libros legibles/usables) | Parcial | La autorización está en el servidor (`resolveAssistantContext`, `usableBooks`, `loadCampaignContext`, historial reautorizado), pero no hay un objeto `AssistantPermissions` único ni distinción legible/usable. Expulsión: cumplido (pertenencia comprobada en cada consulta). | — (refactor sin efecto visible; se documenta) |
| 7 | Herramientas de cálculo | Parcial | Modificador, competencia, ataque, CD de conjuro, dificultad de encuentro (2024) y tiradas, con desglose. Faltan CA, daño, salvación, espacios, validar build, dotes/conjuros disponibles, subida de nivel como herramienta. | — |
| 8 | RAG híbrido con alias, metadatos y filtros | Parcial | Exacto por nombre (ES/EN) + semántico (bge-m3) con filtro de edición. Indexado de `knowledge/` por script; el contenido de campaña se recupera en vivo (no indexado), lo que evita fugas pero no es «indexado automático». | — |
| 9a | Ayuda en Markdown con cabecera YAML | Parcial | Cabecera con `title, section, slug, status, keywords, links, reviewed`; faltaba `type`. | `type: platform-help` añadido y leído. |
| 9b | Tarjetas de navegación de un registro verificado | Parcial | Enlace en línea a `HELP_ROUTES`. Sin tarjeta ni «Referencia: …». | Tarjeta «Ir a …» con descripción y flecha + «Referencia: <artículo>» (imagen 104). |
| 9c | No inventa funciones | Cumplido | Banco de preguntas (función inexistente). | — |
| 10 | Conversaciones por contexto, agrupadas, buscador, reautorización | Parcial | Persistencia y reautorización correctas; el listado solo estaba en Ajustes, sin grupos ni buscador, y el panel no tenía historial. | Vista «Conversaciones» dentro del panel (imagen 105): buscador, grupos Personajes/Campañas/Generales con subtítulo (clase · sistema; campaña · rol), abrir (lleva a su contexto), borrar y «nueva conversación». Aviso «Conversación recuperada» al entrar en un contexto con historial. Una sola conversación por contexto (el índice único `user+key` lo impone). |
| 11 | Acciones con vista previa y confirmación | Parcial | Preparar/equipar en la ficha con versión. Faltaba la de la imagen 106. | Propuesta de características en el creador (paso Características): cuadrícula con valor y modificador, vista previa y «Aplicar distribución al personaje», que solo cambia el formulario del borrador (nada se guarda hasta que el usuario guarda). |
| 12 | Pruebas imprescindibles y AC-01…AC-26 | Parcial | Cubiertas en tests de servidor y banco de preguntas salvo AC-05 (N/A), AC-19 (sin indexado de campaña) y AC-25 (solo manual). | Tests nuevos de lo añadido; AC-25 probado en navegador (escritorio y móvil). |

## 2. Imagen por imagen

| Imagen | Antes | Tras esta revisión |
|---|---|---|
| 98 · Modo general | Lista de sistemas en una burbuja; sin vincular; sin aviso de errores. | Cabecera con icono, «Asistente de Rol / Asistente general», historial, menú y cerrar; tarjeta «Sistema de juego» con desplegable, «Vincular personaje» y «Vincular campaña»; estado vacío «¿En qué puedo ayudarte?» con 3 sugerencias; campo «Pregunta al Asistente de Rol…»; «Las respuestas pueden contener errores». |
| 99 · Personaje en creación | Línea de texto con el título y una etiqueta «Borrador». | «Contexto activo» con retrato (o inicial), nombre, especie · clase · nivel y «Borrador»; sistema con candado; interruptor «Adaptar a campaña»; tarjeta de campaña con «Reglas de campaña activas» y libros; «Paso actual: …»; estado vacío «Construye tu personaje». |
| 100 · Sugerencias por paso | Existían, con otros textos. | Textos de la imagen, dos por paso, sin sugerencias imposibles (Conjuros solo si el creador muestra el paso). |
| 101 · Campaña jugador/director | Línea «Campaña · Jugador». | Portada, nombre, sistema, insignia de rol; filas de permisos por rol; cuatro consultas por rol. |
| 102 · Referencias en lista | Solo enlaces en línea. | Tarjetas de referencia + recuento. |
| 103 · En línea y vista previa | Enlace subrayado; diálogo con descripción. | Icono en la referencia en línea; vista previa con lanzamiento, alcance, duración, concentración y libro para conjuros. |
| 104 · Ayuda con navegación | Enlace en línea. | Tarjeta de navegación verificada + «Referencia: …». |
| 105 · Historial | Solo Ajustes, sin grupos. | Vista en el panel con buscador y grupos. |
| 106 · Acción de características | Ausente. | Propuesta en el creador con vista previa y confirmación. |

El dorado de las imágenes se ha traducido al acento rojo de Roll2Go (`brand`, `brand-soft`, `brand-bg`) sobre los
paneles pizarra de `DESIGN.md`.

## 3. Modelo de datos: categorías, contenido oficial y miembros elegidos (aplicado el 2026-11-30)

El usuario aprobó la propuesta. Cambios (sin migración: los documentos existentes se leen con los valores por defecto;
no se ha escrito nada en Atlas fuera del uso normal de la web):

1. `ForumPost` (mensajes principales): `category` (`discussion`, `house-rule`, `lore`, `session-summary`, `npc`,
   `location`; por defecto `discussion`), `isCanonical` (por defecto `false`), `approvedBy` y `approvedAt`.
   - Al abrir un tema se elige su **Tipo de tema**; el autor puede cambiarlo al editar.
   - Solo el DM marca o quita **Oficial** (`PATCH { canonical }`), y solo en mensajes principales; se guarda quién y
     cuándo. Si el autor (no el DM) edita un tema oficial, deja de serlo: la aprobación era de otro texto.
   - El listado y el tema muestran el tipo y la insignia «Oficial».
2. `HomebrewEntry.visibility`: `players`, `dm` o `selected`, con `visibleTo` (miembros explícitos). El jugador ve las
   de `players` y las `selected` donde aparece; el DM, todas. Al salir o ser expulsado de la campaña (y al borrar la
   cuenta) se le quita de `visibleTo`, así que no recupera el acceso al volver a entrar. **Roll2Go no tiene todavía
   pantalla para crear o editar homebrew**: el modelo y los filtros están listos, pero hoy esas entradas solo se pueden
   crear fuera de la web.
3. Asistente: cada tema del foro llega como `tipo=…, oficial=sí/no` (los oficiales primero); el homebrew de miembros
   elegidos, como «solo algunos miembros». El prompt ordena: reglas de la casa y homebrew del DM (y temas oficiales de
   tipo regla de la casa) > reglas oficiales > interpretación; y trasfondo, resúmenes del DM y temas oficiales (canon) >
   diario de los jugadores > resto del foro. Lo no oficial de un jugador es teoría o propuesta.

## 4. Otras diferencias que quedan

- `AssistantPermissions` como objeto único y la distinción libros legibles/usables (hoy solo «usables»).
- Herramientas que faltan: CA, daño, salvación, espacios de conjuro, validar build, dotes/conjuros disponibles.
- Indexado automático del contenido de campaña (hoy se recupera en vivo, filtrado por permisos).
- Varias conversaciones por el mismo contexto (el índice único lo impide; «nueva conversación» sustituye a la anterior).
- Falso positivo en las referencias: palabras corrientes que coinciden con un conjuro de una palabra («resistencia» →
  el truco *Resistencia*). Ya pasaba antes de esta revisión (`findMentions` en `references.ts`); convendría tratar los
  conjuros de una sola palabra como ya se hace con los objetos (solo si se recuperaron para la pregunta).
- Modo jugador de campaña: probado con tests, no en el navegador (la cuenta de pruebas solo dirige campañas y no se han
  creado cuentas).

## 5. Lo hecho en esta revisión

Archivos nuevos:

- `app/components/chat/AssistantContextCard.tsx`: bloque de contexto general / personaje / campaña, plegable.
- `app/components/chat/AssistantHistory.tsx`: historial dentro del panel.
- `app/components/chat/ChatRefCards.tsx`, `refIcons.tsx`: tarjetas de referencias y de navegación.
- `app/components/chat/ChatAbilityProposal.tsx`: propuesta de características con vista previa (actual → propuesto).
- `lib/shared/assistantPanel.ts`: etiquetas de modo, vinculación, permisos por rol, agrupación del historial.
- `lib/server/chat/panelData.ts` y las rutas `GET /api/chat/linkable`, `GET /api/chat/campaign-info`,
  `POST /api/chat/ref-details` (todas comprueban sesión y propiedad o pertenencia; los detalles de referencias vuelven a
  comprobar los libros utilizables).
- `lib/rules/dnd2024/creation/abilityProposal.ts` y `lib/server/chat/abilityProposal.ts`: reparto determinista (matriz
  estándar por prioridad de la clase), válido también como compra de puntos (27).

Cambios:

- `ChatAssistant.tsx`: cabecera (icono, modo, historial, menú, cerrar), vinculación manual, vista de historial, estado
  vacío con sugerencias en filas, campo con el botón dentro y «Las respuestas pueden contener errores», aviso de
  conversación recuperada.
- `ChatRefLink.tsx`: icono por tipo y vista previa con lanzamiento, alcance, duración, concentración y libro.
- `lib/shared/assistant.ts`: `summary`, `portraitUrl`, `imageUrl`, `linked` en el contexto (solo presentación),
  sugerencias de las imágenes y estado vacío por contexto. Las sugerencias se han redactado para que no arrastren
  artículos de ayuda (un test lo comprueba).
- Páginas de ficha, edición, subida de nivel, creador y campaña: pasan retrato, resumen y portada al contexto.
- `GET /api/chat/conversations` y `listConversations`: grupo, subtítulo (clase · sistema; sistema · rol) y dirección.
- Ayuda: `type` en la cabecera (`platform-help` / `rule-summary`), descripciones en `HELP_ROUTES`, páginas de
  navegación en las respuestas de ayuda con «Referencia: <artículo>», artículo `asistente.md` actualizado.
- Prompt: bloque «Reparto de características propuesto» (datos, no instrucciones; no está aplicado).

## 6. Pruebas

- Modelo de datos (sección 3): `tests/server/forum.test.ts` (oficial solo el DM, quién y cuándo, se pierde al editar,
  categoría), `tests/shared/forumCategories.test.ts`, `tests/server/campaignContext.test.ts` (miembros elegidos, tipo y
  canon en el contexto), `tests/server/campaigns.test.ts` (se quita de `visibleTo` al expulsar),
  `tests/server/panelData.test.ts` y `tests/server/rolAssistant.test.ts` (prompt). En el navegador: listado y tema del
  foro con su tipo, botón «Marcar como oficial» del DM y formulario de tema nuevo (sin publicar ni marcar nada, para no
  avisar a los jugadores ni cambiar datos reales).
- Tests nuevos: `tests/shared/assistantPanel.test.ts`, `tests/dnd2024/creation/abilityProposal.test.ts`,
  `tests/server/panelData.test.ts`; ampliados `history`, `references`, `help` y `rolAssistant`.
- `npx tsc --noEmit`, `npx eslint app lib tests scripts`, `npx vitest run` (1832 tests tras el modelo de datos) y
  `npx next build`: correctos.
- Banco de preguntas (`scripts/eval-assistant.ts`, qwen3:8b): 34/34 (100 %), igual que antes, también tras el modelo de datos.
- Navegador (servidor de desarrollo, cuenta con sesión): modo general (desplegable, vincular personaje, pregunta con el
  personaje vinculado, historial agrupado), campaña como director (portada, permisos, tarjeta de navegación), creador
  con campaña (contexto activo, interruptor, libros, paso actual, propuesta de características aplicada al borrador:
  PG 9 → 12), subida de nivel, ficha y vista previa de un conjuro; en escritorio y en móvil. Las dos conversaciones de
  prueba creadas se borraron después.

## 7. Rediseño visual del panel (2026-11-30)

A partir de la auditoría visual del usuario (mantener el panel flotante y la identidad de Roll2Go, sin dorados):

| Propuesta | Estado |
|---|---|
| Respuestas del asistente sin burbuja, a todo el ancho; usuario en burbuja (máx. 85 %) | Hecho |
| Tipografía 15 px, interlineado 1,6, 10 px entre párrafos, 4 px entre elementos de lista, 20 px entre mensajes | Hecho |
| Menos negrita | Probado en el prompt, pero empeoraba el banco (el modelo omitía datos): se descartó; la negrita se pinta en seminegrita |
| Contexto compacto fijo bajo la cabecera, desplegable con animación, se pliega al conversar | Hecho |
| «Conversación anterior recuperada» como aviso temporal | Hecho (6 s, con «Empezar de cero») |
| Referencias: solo el recuento; al desplegar, filas compactas (nombre · tipo · libro) | Hecho |
| Vista previa con datos: conjuro (lanzamiento, alcance, duración, concentración), clase (característica principal, dado de golpe), «Ver en el compendio» | Hecho |
| Enlaces falsos («silencio» → *Silencio*) | Conjuros, dotes y objetos de una palabra solo se enlazan si se recuperaron para la pregunta |
| Descripciones en inglés | Las filas y tarjetas solo enseñan texto en español |
| Superficies: panel `panel`, cabecera y contexto `panel-raised`, campos y tarjetas `surface` | Hecho con los tokens de `DESIGN.md` |
| Cabecera: nueva conversación, historial, ampliar, más opciones (borrar, pantalla completa, ajustes) y cerrar | Hecho |
| Flotante (ancho ajustable arrastrando el borde izquierdo o con las flechas, recordado), ampliado (720 px) y pantalla completa; móvil a pantalla completa | Hecho |
| Modo general: «¿En qué puedo ayudarte?», sistema, vincular y cuatro tarjetas (Reglas, Personajes, Encuentros, Roll2Go) | Hecho |
| Preguntar sin sistema | Hecho: el servidor acepta el modo general sin sistema (sin catálogo) y el prompt no supone ninguno |
| Detectar sistema y entrada desde el compendio | Hecho: `/systems/<sistema>/…` fija el sistema por defecto y, en especies y clases, sugiere preguntas sobre esa entrada |
| Modo campaña: tarjetas con icono, título y explicación por rol | Hecho |
| Animaciones: apertura, despliegue del contexto, menú, referencias, indicador de «consultando» | Hecho, con `motion-reduce` |
| Streaming de texto | Pendiente: la ruta responde de una vez (habría que pasar el proveedor y la validación de referencias a streaming) |
| Componentes enriquecidos (conjuros, comparaciones, encuentros, tiradas…) | Solo el de características; el resto queda pendiente |
| Respuestas que mezclan la especie del borrador con otra | El prompt pide decir de cuál habla y no mezclarlas |
| Característica de lanzamiento de la especie | El prompt pide no suponerla |
| Bonificadores inventados | El prompt pide usar los de la ficha tal cual |
| Ayuda «¿Qué puedo hacer en Roll2Go?» inventaba funciones | Nuevo artículo `content/help/roll2go.md`; las páginas van como atributo del artículo (el modelo copiaba las rutas) y como mucho tres tarjetas de navegación; en desarrollo la ayuda se relee sin reiniciar |
- Banco de preguntas tras el rediseño: 34/34 (una primera versión con «negrita solo en conceptos clave» bajaba a 32/34 y se retiró).
