# Asistente de Rol contextual — Fase 0: auditoría del repositorio

Base: `ROLL2GO_ASSISTANT_IMPLEMENTATION.md` (especificación del usuario). Estado del código revisado el 2026-11-25.

## 1. Qué existe y se reutiliza

| Pieza | Dónde | Estado |
|---|---|---|
| Panel de chat | `app/components/chat/ChatAssistant.tsx`, montado una vez en `app/(main)/layout.tsx` | Selector de sistema propio; historial solo en memoria del navegador; renderizado seguro con `ChatText.tsx` (párrafos, listas, negrita) |
| Ruta del chat | `app/api/chat/route.ts` | Límite de 20 preguntas / 10 min por IP; valida historial; resuelve campaña en servidor |
| Proveedores | `lib/server/chat/providers.ts` | Modelo propio compatible con OpenAI (Ollama, `qwen3:8b`) con Gemini de reserva; plazos, `tidyReply`, `stripThinking` |
| Prompt | `lib/server/chat/rolAssistant.ts` | Modular por bloques (identidad, ámbito, estilo, precisión, fuentes, personaje, dirección, seguridad) + bloques dinámicos de sistema, campaña y catálogo. Interfaz `systemPromptFor(systemName, campaign?, catalog?)` |
| Contexto de campaña | `lib/server/campaigns/campaignContext.ts` | Pertenencia y rol (`isDm`) derivados en servidor (no del cliente). Carga resumen, libros permitidos, notas privadas solo al DM, homebrew según visibilidad (`players`/`dm`) y descripción |
| RAG por nombre | `lib/rules/catalog/mentions.ts` + `listNameIndex` | Nombres ES/EN sin tildes, plurales, prioridad por tipo y libro básico |
| RAG semántico | `lib/server/chat/knowledgeSearch.ts`, colección `knowledgechunks`, índice Atlas `knowledge_vector` | bge-m3 (Ollama), filtro por libro en la propia consulta vectorial, ventaja por libro básico y por nivel |
| Filtro de edición | `lib/rules/catalog/editionBooks.ts` | En D&D 2024 solo libros 2024 y propios, salvo los activados en la campaña o en un personaje |
| Guías propias | `knowledge/**/*.md` + `scripts/index-knowledge.ts` | Troceadas por apartados; se asocian a un libro para heredar sus permisos |
| Motor de reglas | `lib/rules/dnd2024/derive` (`derive(sheet, entries)` con desgloses), `creation`, `levels`, `spells` | Solo D&D 2024. Cálculo de CA, ataques, salvaciones, CD, espacios… con `Breakdown` |
| Libros utilizables | `usableBooks`, `pickBooks` (`lib/server/catalog/catalog.ts`) | Ya combina visibles, restricción de campaña y libros elegidos |

## 2. Huecos y bloqueos

1. **El panel nunca envía `campaignId`.** El servidor sabe usar el contexto de campaña, pero desde la interfaz no se puede activar. Es lo primero que desbloquea la fase 1.
2. **No hay registro de contexto por página.** El chat no sabe si está en el creador, la ficha, la subida de nivel o una campaña. El borrador del creador solo vive en el estado de `CharacterCreator`.
3. **Sin historial persistente.** Las conversaciones viven en memoria del navegador y se pierden al recargar. Persistirlas (§5) exige una colección nueva, reautorización y retención: es trabajo y riesgo de privacidad añadidos.
4. **Herramientas.** Ni la ruta ni los proveedores usan *tool calling*. Qwen3 en Ollama y Gemini lo admiten, pero con formatos distintos, y un modelo de 8B lo usa de forma poco fiable.
5. **Un solo sistema con motor y catálogo.** Solo D&D 2024 (`dnd-2024`). El resto de sistemas: modo general sin herramientas ni catálogo.
6. **Visibilidad de contenido de campaña limitada a lo que hay:**
   - Diario (`CampaignLogEntry`): `public` / `private` (autor y DM).
   - Foro (`ForumPost`): sin visibilidad propia (todos los miembros).
   - Homebrew: `players` / `dm`.
   - No existen `selected-members`, marca de canon ni aprobación del DM. Añadirlos sería un cambio de modelo de datos.
7. **Referencias navegables.** Hay páginas de clases, subclases, especies, trasfondos y dotes; los conjuros y los objetos no tienen página propia (se abren en diálogos), así que su referencia sería solo vista previa.
8. **Límite de peticiones (20 / 10 min).** Afecta a las pruebas con banco de preguntas.

## 3. Decisiones propuestas

- **Un motor, cuatro modos.** `general`, `character`, `campaign` y la intención transversal `platform-help`. Un `AssistantProvider` en el layout y un `AssistantContextScope` que cada página monta con su contexto (personaje, etapa, paso, campaña). Limpieza al desmontar; la URL no autoriza nada.
- **El servidor decide.** El cliente pide `{ mode, characterId?, campaignId?, stage?, step?, draft?, adaptToCampaign? }`; el servidor resuelve propiedad, pertenencia, rol, sistema efectivo y libros. `isDm` nunca viaja del cliente (ya es así).
- **Prompt por modo.** Partir `rolAssistant.ts` en bloques comunes y bloques por modo/rol, y enviar solo los pertinentes: menos tokens y mejor seguimiento en el modelo de 8B. Mantener `systemPromptFor` mientras haya consumidores.
- **Herramientas deterministas sin *tool calling* en el MVP.** El servidor calcula con `derive()` una ficha compacta (CA, PG, ataques, salvaciones, CD, espacios, elecciones pendientes) y la pasa como datos, marcada como provisional si es un borrador. Las tiradas de dados, en el cliente con el generador que ya existe. El *tool calling* real queda para después y se mide antes.
- **Historial en memoria para el MVP**, una conversación por contexto (personaje/campaña), descartada al cambiar de contexto. La persistencia en base de datos queda como fase posterior.
- **Referencias**: el modelo recibe IDs de lo recuperado y escribe `[[ref:id]]`; el servidor valida que el ID estaba en lo recuperado y lo resuelve a nombre, tipo y ruta; `ChatText` lo pinta como enlace o vista previa. Un token no válido se convierte en texto.

## 4. Fases adaptadas al TFG

| Fase | Entregable | Notas |
|---|---|---|
| 1 | Provider, `AssistantContextScope`, modos, bloqueo del selector de sistema, envío de campaña/personaje, contexto resuelto en servidor, prompt por modo, cancelación al cambiar de contexto | Desbloquea campaña (hueco 1) |
| 2 | Modo personaje: ficha guardada (snapshot con `derive`), borrador del creador validado y marcado como provisional, etapa y paso, sugerencias por paso, «Adaptar a campaña» | Reutiliza esquemas de creación y `usableBooks` |
| 3 | Modo campaña: diario público y privado (autor/DM), foro, homebrew, notas del DM solo al DM, spoilers | Sin cambiar modelos de datos |
| 4 | Referencias `[[ref:id]]` validadas y vista previa | Primero clases, especies, trasfondos, dotes, conjuros |
| 5 | Ayuda de Roll2Go con guías de `knowledge/roll2go`, tiradas y cálculos deterministas ampliados | |
| 6 | Acciones confirmadas, historial persistente, *tool calling* | Fuera del MVP |

Cada fase termina con `tsc`, `eslint`, `vitest`, prueba en el navegador y el banco de preguntas.
