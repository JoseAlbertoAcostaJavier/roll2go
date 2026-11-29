# Asistente de Rol contextual — Fase 1: contexto, modos y permisos

Base: `fase-0-auditoria.md` y la especificación del usuario (§3–§7, §14 y §15). Estado: implementada el 2026-11-25.

## 1. Qué hace

- **Un motor, tres modos y una intención.** `general`, `character` (personaje) y `campaign` (campaña). La ayuda de Roll2Go (`platform-help`) es una intención transversal: la detecta el servidor en la pregunta y añade un bloque al prompt sin cambiar el modo, el contexto ni los permisos.
- **Contexto declarado por la página.** Las páginas registran su contexto con `AssistantContextScope`. La dirección (URL) no se usa ni autoriza nada.
- **El servidor decide.** El panel manda `mode`, `characterId`, `campaignId`, `stage` y `step`. La ruta comprueba la propiedad o la pertenencia, saca el sistema de la entidad y el rol de la sesión. El sistema que manda el cliente se ignora cuando hay personaje o campaña. `isDm`, `ownerId` y los permisos del cliente se descartan al leer el cuerpo.
- **Por fin se envía la campaña.** Las páginas de una campaña registran su `campaignId`, así que el contexto de campaña (`loadCampaignContext`) ya se usa desde la interfaz. Antes de esta fase, el panel nunca lo enviaba.
- **Selector de sistema bloqueado** con personaje o campaña:
  - un candado y una explicación accesible (`aria-describedby`);
  - un bloque de contexto compacto: sistema, nombre del personaje o de la campaña, etapa y paso, rol en la campaña y la marca «Borrador» en el creador.
  - En modo general, el selector funciona como antes.
- **Conversaciones en memoria por contexto.** Hay dos: la general y la del personaje o la campaña actual.
  - Al pasar a otro personaje o campaña, la conversación anterior se descarta y su petición en curso se cancela con `AbortController`.
  - Cada respuesta lleva su clave de conversación y su número de petición: una respuesta que llega tarde nunca se pinta en otro contexto (AC-20).
  - El servidor también corta la generación cuando el panel cancela (`req.signal`).
  - La ficha, la edición y la subida de nivel del mismo personaje comparten conversación. Pasar por la página de carga entre ellas no la borra.
- **Prompt por modo.** Solo se envían los bloques pertinentes (`promptBlocksFor`):

  | Bloque | Cuándo |
  |---|---|
  | Identidad, ámbito, estilo, precisión, fuentes, spoilers y seguridad | Siempre |
  | `CHARACTER_PROMPT` | Modo personaje, o una pregunta de creación (crear, *build*, subir de nivel, dote, multiclase…) en cualquier modo |
  | `GM_PROMPT` | Modo general, o si el servidor decide que el usuario es DM del contexto |
  | Personaje activo | Modo personaje: etapa, paso, nombre y aviso de borrador; pide los datos en vez de suponerlos (la ficha llega en la fase 2) |
  | Campaña | Si el contexto tiene campaña (sin cambios) |
  | Ayuda de Roll2Go | Si la pregunta es sobre la web (sin inventar pasos ni direcciones) |
  | Catálogo | Como antes |

  - El texto de los bloques del usuario no cambia. La sección «SPOILERS» se separó de `GM_PROMPT` en su propio bloque para que también la reciban los jugadores y el modo personaje.
  - Con el sistema bloqueado, el bloque de sistema ya no remite al botón «Cambiar».
  - `systemPromptFor` se mantiene por compatibilidad: es el modo general, o el de campaña si se le pasa una.

## 2. Reglas de acceso (`lib/server/chat/assistantContext.ts`)

| Contexto | Quién | Sistema | Campaña en el prompt |
|---|---|---|---|
| General | Cualquiera, también sin sesión | El elegido en el chat | Nunca (aunque se envíe `campaignId`) |
| Campaña | Miembros. El rol (DM o jugador) lo decide el servidor | El de la campaña | Sí. Las notas del DM, solo para el DM |
| Personaje, ficha | El dueño. Los miembros de su campaña (si la solicitud está pendiente, solo el DM) | El del personaje | Si el personaje está aprobado en ella y el usuario es miembro |
| Personaje, edición o subida de nivel | Solo el dueño | El del personaje | Igual que la ficha |
| Creador | Con sesión. Con `campaignId`, solo los miembros | El de la campaña o, sin ella, el pedido (debe tener creador) | Si se crea para una campaña |

- **Errores:**
  - **401:** personaje o campaña sin sesión.
  - **404:** id mal formado, inexistente o ajeno, siempre con el mismo texto: no revela si existe (AC-06).
  - **400:** modo, etapa o sistema no válidos.
- **Límite de peticiones:** se aplica antes de resolver el contexto, así que probar ids en bucle también lo gasta.

## 3. Archivos

| Archivo | Qué |
|---|---|
| `lib/shared/assistant.ts` | Contrato compartido: modos, etapas, pasos del creador, `AssistantScope`, `scopeKey`, `requestContextOf` |
| `lib/server/chat/assistantContext.ts` | `parseRequestContext` (solo campos del contrato), `resolveAssistantContext` (con accesos inyectables), `dbContextDeps` |
| `lib/server/chat/rolAssistant.ts` | `BLOCKS`, `promptBlocksFor`, `buildAssistantPrompt`, `isCreationQuestion`, `isHelpQuestion` y `systemPromptFor` (compatibilidad) |
| `app/api/chat/route.ts` | Resuelve el contexto, pasa el sistema y la campaña resueltos al RAG, el prompt por modo y la cancelación desde el panel |
| `app/components/assistant/AssistantProvider.tsx` | `AssistantProvider`, `useAssistantScope`, `AssistantContextScope` |
| `app/components/chat/ChatAssistant.tsx` | Conversación por contexto, cancelación, candado y bloque de contexto |
| `app/(main)/layout.tsx` | Monta el provider |
| Páginas | La vista de campaña (`campaigns/[id]/(view)/layout.tsx`), la ficha, la edición, la subida de nivel y el creador (`CharacterCreator`, con su paso). Rehacer la creación cuenta como edición del personaje |
| `tests/server/assistantContext.test.ts`, `tests/server/rolAssistant.test.ts` | Resolución y permisos (positivos y negativos), bloques del prompt, intenciones y claves de conversación |

## 4. Contrato para la fase 2

`AssistantRequestContext` en `lib/shared/assistant.ts`:

```ts
{
  mode: "general" | "character" | "campaign";
  systemId?: string;    // solo en modo general y en el creador sin campaña
  campaignId?: string;  // campaña, o la del creador
  characterId?: string; // ficha, edición, subida de nivel
  stage?: "creation" | "edition" | "sheet" | "level-up";
  step?: string;        // paso del creador (lista cerrada: CREATION_STEP_LABELS)
  draft?: unknown;      // RESERVADO, fase 2: hoy el servidor lo ignora
}
```

En la fase 2:
- `draft` llevará el estado del creador. Se validará con los esquemas de creación, con límite de tamaño, y se marcará como provisional.
- Para un personaje guardado, el servidor calculará una ficha compacta con `derive()`.
- Se añadirá a `ResolvedAssistantContext.character` y al bloque «Personaje activo», que hoy pide los datos al usuario.

## 5. Pendiente

- **Vincular a mano desde el modo general** un personaje propio o una campaña accesible (§3.1). No está hecho. El contrato ya lo admite: bastaría con que el panel registre un `AssistantScope` elegido por el usuario.
- **Fase 2:** hecha (ficha, borrador, «Adaptar a campaña» y sugerencias); ver `fase-2-personaje.md`.
- **Fase 3:** diario, foro y spoilers por rol.
- **Fase 4:** referencias `[[ref:id]]`.
- **Fase 5:** guías de ayuda en `knowledge/roll2go`. La intención de ayuda ya existe, pero depende de lo que recupere el RAG.
- **Sin tocar:**
  - el RAG del personaje no aplica todavía su filtro de libros propio (`character.books`): usa los libros del sistema o de la campaña, como antes;
  - la página de ajustes de la campaña (`campaigns/[id]/edit`) no registra contexto, porque no estaba en el alcance.

## 6. Cómo probarlo

1. Arranca el servidor con la configuración `roll2go-dev-g` de `.claude/launch.json` (Ollama con `qwen3:8b` en `localhost:11434`).
2. **AC-01, el creador:**
   - Abre `/characters/new?system=dnd-2024` con sesión y luego el asistente.
   - Debe mostrar «Personaje», un candado junto a «D&D 5.5 (2024)», «Nuevo personaje · Creación · Identidad» y «Borrador», y no ofrece «Cambiar».
   - Al cambiar de paso, cambia la etiqueta y la conversación se conserva.
3. **Campaña:**
   - En `/campaigns/<id>`, el panel muestra el nombre de la campaña y el rol.
   - En la petición a `/api/chat` viaja `{"mode":"campaign","campaignId":"<id>"}`.
4. **AC-06:** desde la consola del navegador, con sesión:

   ```js
   fetch("/api/chat", {
     method: "POST",
     headers: { "Content-Type": "application/json" },
     body: JSON.stringify({ messages: [{ role: "user", text: "hola" }], mode: "campaign", campaignId: "000000000000000000000000", isDm: true }),
   }).then((r) => r.status)
   ```

   - Da `404` con el mensaje genérico.
   - Lo mismo con el id de un personaje ajeno, con `stage: "edition"` sobre un personaje que no es tuyo, o con un id no válido.
5. **AC-20:**
   - Pregunta en la ficha de un personaje y, mientras carga, navega a la ficha de otro personaje.
   - La respuesta anterior no aparece, y la petición queda cancelada (en la pestaña de red, `canceled`).
6. **AC-24:**
   - Con el modelo apagado o lento, el panel muestra un error recuperable en esa conversación y se puede volver a preguntar.
   - El error no aparece en otro contexto.
7. **Comprobaciones:** `npx tsc --noEmit`, `npx eslint app lib tests scripts`, `npx vitest run` y `npx next build`.

La ruta admite 20 preguntas cada 10 minutos: dosifica las pruebas.

## 7. Resultados (2026-11-25)

- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `next build` correcto.
  - `vitest`: 1684 de 1685 pasan. Falla un test de tiempo de `tests/server/auth.test.ts` («recuperar la contraseña…»), que no se ha tocado: con toda la suite en paralelo compara marcas de tiempo con 30 ms de margen. Ejecutado solo, pasa tres de tres veces.
- **Navegador, con el servidor de desarrollo en `localhost:3000` y la sesión ya iniciada:**
  - **AC-01:** el creador de D&D 2024 abre el asistente en modo «Personaje», con candado, «Nuevo personaje · Creación · Identidad» y «Borrador». La respuesta llega del modelo local.
  - **AC-06:** campaña inexistente con `isDm: true`, `edition` sobre un id ajeno con `ownerId` y un id con forma de objeto (`{"$ne": null}`). Las tres dan **404** con el mismo mensaje genérico.
  - **AC-20:** se preguntó en la ficha del personaje A y se navegó con el enrutador a la ficha de B mientras cargaba. La petición quedó `ERR_ABORTED`, B empezó vacía y la respuesta de A no apareció tras más de 20 s.
  - **AC-24:** con `fetch` interceptado para devolver un 503, el panel muestra el error en la conversación de B y el campo sigue activo. Al navegar a una campaña, el error no la sigue. En la campaña, la petición lleva `{"mode":"campaign","campaignId":"…"}` y responde 200.
- **Detalles observados:**
  - Una página pesada (la ficha) registra su contexto al hidratarse. Si se abre el panel antes, se ve el modo general un instante y luego cambia solo.
  - La calidad de la respuesta sobre libros permitidos depende del RAG y de si la campaña restringe libros: queda para la fase 3.
