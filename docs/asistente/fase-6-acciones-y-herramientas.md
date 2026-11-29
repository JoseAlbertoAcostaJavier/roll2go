# Asistente de Rol contextual — Fase 6 (2): acciones confirmadas, *tool calling* y gestión del historial

Base: `fase-6-historial.md` y la especificación del usuario (§5, §9, §13 y AC-26). Este documento cierra lo que quedaba pendiente de la fase 6. Estado: implementado el 2026-11-28.

## 1. Acciones confirmadas (§13, AC-26)

El asistente puede proponer cambios en la ficha, pero **nunca los hace solo**.

1. **Solo órdenes.** `actionIntent` (`lib/shared/assistantActions.ts`) reconoce peticiones en imperativo o con «quiero…»:
   - «prepárame / prepara…»;
   - «quiero dejar de preparar / desprepara…»;
   - «equípame / ponme…»;
   - «quítate / desequipa…».

   «¿Debería preparar…?» es una consulta y no propone nada.
2. **La propuesta se valida sin guardar** (`proposeAction`, en `lib/server/chat/actions.ts`). Solo el dueño, en la ficha o la edición de un personaje guardado de D&D 2024 (hoja v2).
   - Se valida con las mismas funciones que la ficha:
     - `applySpellOp`: lista de la clase, libro de conjuros y límite de preparados;
     - `applyInventoryOp`: qué se puede equipar; equipar una armadura desequipa la otra.
   - Lo que se pide se busca entre los conjuros de los libros del personaje o en las líneas de su inventario.
   - El resultado es una propuesta con lo que cambia (por ejemplo «Conjuros preparados de Mago: 4 de 6 → 5 de 6», «CA: 16 → 11») y la **huella** de los datos que toca (`versionOf` de los preparados, o del inventario).
   - Si no se puede, el motivo («Escudo ya está equipado», «No he encontrado ese objeto en el inventario…»).
3. **El modelo la explica, pero no está hecha.** El bloque «CAMBIO EN LA FICHA» pide no decir que está hecha. Con error, el bloque pide explicar el motivo.
4. **El panel la muestra** con **Aplicar** y **Descartar** (`ChatActionCard`). Descartar no toca nada.
5. **Aplicar** llama a `POST /api/chat/actions`. `applyAction` vuelve a cargar el personaje y:
   - solo el dueño, con un límite de 60 acciones por hora;
   - si la huella ha cambiado desde la propuesta, **409 sin tocar nada** («El personaje ha cambiado desde la propuesta…»);
   - si no ha cambiado, la operación la arma el servidor con los campos validados (`parseAction` ignora `isDm`, `op` y lo demás) y la aplica con el servicio de la ficha (`applySpellOperation`, `saveInventory`), que la vuelve a validar;
   - al aplicarse, la página se refresca.
6. **Sin persistencia.** Las propuestas no se guardan en el historial: al recargar no queda ninguna tarjeta que pudiera aplicarse sobre datos viejos.

**Alcance:** preparar y dejar de preparar conjuros, y equipar y desequipar objetos. Otras acciones (añadir objetos, elegir dotes, PNJ, encuentros, resúmenes) quedan fuera; se añadirían con el mismo esquema: propuesta validada, huella y servicio del dominio.

## 2. *Tool calling* real: implementado, medido y desactivado por defecto

- **Herramientas.** `TOOL_DEFINITIONS` y `runToolCall` (`lib/rules/dnd2024/assistantTools.ts`):
  - herramientas: `ability_modifier`, `proficiency_bonus`, `attack_bonus`, `spell_save_dc`, `encounter_difficulty` y `roll_dice`;
  - los argumentos se validan siempre (tipos y rangos);
  - fuera de D&D 5e solo se tiran dados; los encuentros, solo con las reglas de 2024.
- **Bucle.** `generateOpenAiWithTools` (`lib/server/chat/providers.ts`) hace como mucho 2 rondas de llamadas, que se ejecutan en el servidor. En la última ronda ya no se ofrecen herramientas, así que el modelo tiene que responder.
- **Interruptor.** **`AI_TOOL_CALLING=on`** en `.env.local`, solo con el modelo propio: Gemini, la reserva, sigue sin herramientas. Con el interruptor, el prompt añade un bloque «HERRAMIENTAS». El reconocimiento determinista de la fase 5 sigue siempre activo.
- **Medición.** `npx tsx --conditions=react-server scripts/eval-tool-calling.ts 2` llama directamente a Ollama, sin catálogo ni base de datos. El banco tiene 13 preguntas con su resultado esperado; cada una se repite dos veces y se prueba en cuatro variantes.

**Resultados con `qwen3:8b`** (2026-11-28):

| Variante | 1.ª medición (11 preguntas) | Con el aviso «HERRAMIENTAS» y patrones ampliados (13 preguntas) |
|---|---|---|
| Sin herramientas | 4/22 | 7/26 |
| Determinista (la de siempre) | 18/22 | **24/26** |
| Solo *tool calling* | 6/22 (4 llamadas) | 7/26 (4 llamadas) |
| Ambos | 19/22 | 23/26 |

**Conclusión.** Con un modelo de 8B, el modelo casi nunca llama a las herramientas (4 llamadas en 26 preguntas), aunque se le pida. El reconocimiento determinista acierta más y es más rápido. Por eso el *tool calling* queda **desactivado por defecto**, listo para medirlo con un modelo mayor (`AI_MODEL`) con el mismo script.

**Lo que dejó la medición:**
- se ampliaron dos patrones del reconocimiento determinista: «¿cuánto suma una característica de 22?» y «¿qué tienen que superar para resistir sus conjuros?»;
- se añadieron dos preguntas que ningún patrón cubre (salvación sin competencia, iniciativa) para seguir midiendo.

## 3. Historial: Ajustes y borrado en cascada

- **Ajustes › Asistente de Rol** (`/settings/assistant`) lista las conversaciones guardadas: el contexto (sistema, personaje o campaña), el número de mensajes y cuándo se usaron.
  - Se pueden borrar una a una o todas, con confirmación.
  - `DELETE /api/chat/conversations` (`{ key }` o `{ all: true }`) solo borra las del usuario de la sesión.
- **Reautoriza al listar** (`listConversations`): las de un personaje o una campaña a los que ya no tiene acceso no aparecen, ni su nombre (mismas reglas que el contexto). Siguen guardadas hasta que caducan.
- **Borrado en cascada:**
  - al borrar una **campaña**, se borran todas las conversaciones que la usaban, de cualquier usuario, porque llevan sus datos;
  - al borrar un **personaje**, todas las conversaciones sobre él (las del dueño y las de su DM).
- La ayuda (`content/help/asistente.md`) y el registro de páginas incluyen el nuevo apartado.

## 4. Pruebas

- `tests/server/assistantActions.test.ts`:
  - intención (órdenes sí, consultas no);
  - huella;
  - `parseAction` (rechaza tipos e ids inventados e ignora campos extra);
  - propuestas de preparar y equipar (con el cambio de CA);
  - motivos de error;
  - nada si no es el dueño;
  - aplicar con la operación del servidor;
  - **409 si el personaje ha cambiado (AC-26)**;
  - 404 si es otro usuario.
- `tests/dnd2024/assistantTools.test.ts`: `runToolCall` con argumentos válidos, raros, fuera de rango, de otro sistema o de una herramienta inventada; formulaciones ampliadas.
- `tests/server/chatProviders.test.ts`: el bucle de herramientas ejecuta en el servidor, devuelve el resultado y en la última ronda no ofrece herramientas.
- `tests/server/history.test.ts`: el listado reautoriza (campaña de la que ya no es miembro y personaje ajeno: fuera) y `DELETE /api/chat/conversations`.
- `tests/server/characters.test.ts` y `tests/server/accountCleanup.test.ts`: borrado en cascada.
- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1794 de 1794.
  - `next build` correcto.
- **Navegador**, con sesión y sin cambiar ninguna ficha:
  - En la ficha de Borin, «Quítate el escudo» da el motivo: no tiene escudo en el inventario, y no hay propuesta.
  - «Quítate la cota de malla» da la tarjeta «Desequipar Cota de malla · CA: 16 → 11». El modelo la explica sin decir que esté hecha. **Descartar** deja la ficha igual: la cota sigue equipada.
  - Una acción con una huella antigua da **409** sin tocar nada.
  - En Ajustes › Asistente de Rol se ve la lista; se borró desde ahí la conversación de prueba y quedó la del usuario.
- **«Aplicar» de principio a fin** (2026-11-28, con permiso del usuario), sobre un personaje desechable: una copia de Elara Prueba, sin imágenes ni campaña, llamada «Prueba asistente (borrar)».
  - «Quítate la daga» → Aplicar: en la base de datos, la daga queda sin equipar.
  - **AC-26 real:** la propuesta «Quítate el bastón» se pidió antes de aplicar la de la daga y se aplicó después. Respondió «El personaje ha cambiado desde la propuesta: no se ha aplicado» y el bastón siguió equipado.
  - «Deja de preparar Grasa» (4 de 4 → 3 de 4) y luego «Prepárame Grasa» (3 de 4 → 4 de 4) → Aplicar: comprobado en la base de datos.
  - El personaje se borró con la ruta de la app (`DELETE /api/characters/[id]`), que borró también su conversación de 8 mensajes (**borrado en cascada comprobado**). Elara quedó intacta, y quedó solo la conversación general del usuario.

## 5. Pendiente

- Más tipos de acción con el mismo esquema.
- Medir el *tool calling* con un modelo mayor.
