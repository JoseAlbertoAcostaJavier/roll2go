# Asistente de Rol contextual — Fase 6: historial persistente

Base: fases 1 a 5 y la especificación del usuario (§5, §6 y AC-21). La fase 6 de la especificación junta tres piezas fuera del MVP; el usuario eligió solo el **historial persistente**. Las acciones confirmadas y el *tool calling* real quedan sin hacer. Estado: implementada el 2026-11-28.

## 1. Qué hace

- **Una conversación por usuario y contexto**, en la colección `assistantconversations` (`lib/models/AssistantConversation.ts`).
- **La clave la calcula el servidor** (`historyKey`, en `lib/server/chat/history.ts`) a partir del contexto ya resuelto, no la manda el navegador:
  - `general:<sistema>`;
  - `character:<id>`, y `character:<id>:teorico` sin «Adaptar a campaña»;
  - `creation:<sistema>:<campaña>`;
  - `campaign:<id>`.
- **Qué se guarda.** Con sesión, `/api/chat` guarda al final de la conversación la pregunta y la respuesta, con sus referencias (`saveTurn`, `$push` con `$slice`). Se quedan los **40 últimos mensajes**. Si el guardado falla, la respuesta llega igual. Los visitantes no guardan nada.
- **Retención.** Cada conversación se borra sola **30 días después del último mensaje** (índice TTL sobre `expiresAt`).
- **Lectura** (`GET /api/chat/history?<contexto>`).
  - **Reautoriza en cada lectura:** el contexto se vuelve a resolver con `resolveAssistantContext`, igual que una pregunta. Si el usuario ya no puede ver ese personaje o esa campaña (expulsado, personaje ajeno, id manipulado), la respuesta es el mismo 404 y el historial ni se consulta (**AC-21**). `isDm` y los demás campos del cliente se ignoran.
  - El panel la pide al abrir un contexto con la conversación vacía, una vez por contexto y sistema.
- **Borrado.**
  - `DELETE /api/chat/history?<contexto>` reautoriza igual que la lectura.
  - En el panel, la papelera de la cabecera pide confirmación («¿Borrar esta conversación? También se borra de tu cuenta.»), cancela la petición en curso y devuelve el foco al campo de texto.
  - Al borrar la cuenta, `deleteUserData` borra todo su historial.
- **Ayuda.** El artículo `content/help/asistente.md` explica el guardado, los 30 días y la papelera.

## 2. Escritura en Atlas

- **El modelo no escribe al cargarse:** tiene `autoCreate: false` y `autoIndex: false`. Los índices se crean con un script que, por defecto, simula:

  ```powershell
  npm run assistant:indexes
  npm run assistant:indexes -- --apply
  ```

  Índices: `{ user, key }` único, `{ expiresAt }` TTL, `{ campaign }` y `{ character }` (dispersos).
- **Hecho con permiso del usuario (2026-11-28):** índices creados y comprobados.
- **Incidencia.** La primera simulación, antes de añadir `autoCreate: false`, creó la colección vacía: mongoose la crea al cargar el modelo. No tenía documentos ni índices propios.
- **Limpieza de las pruebas:** se borraron las conversaciones de prueba. En la conversación general solo se quitaron los dos mensajes de prueba; la pregunta del usuario hecha en esos minutos se conservó.

## 3. Decisiones

- **El historial que llega al modelo sigue viniendo del panel**, como hasta ahora (son mensajes del propio usuario, validados y recortados en la ruta). El servidor guarda y devuelve el historial, pero no lo reenvía por su cuenta. Así no cambia el flujo de las fases anteriores. Si algún día se resume o se reenvía en el servidor, habrá que reautorizar también ahí.
- **Al cambiar de rol** (por ejemplo, si el DM deja de serlo), las respuestas que ya vio con notas privadas siguen en **su** historial: es suyo y ya las vio (§5: «No prometer retirar información que ya fue vista»). Si pierde el acceso a la campaña, deja de recibirlas.
- **Sin pantalla de «todas mis conversaciones».** Se recuperan por contexto. Un listado con borrado masivo en Ajustes queda como mejora.

## 4. Pruebas

- `tests/server/history.test.ts`:
  - claves por contexto;
  - guardado con tope, caducidad a 30 días y `upsert`;
  - lectura sin caducadas;
  - `GET` y `DELETE` con reautorización: expulsado da 404 sin consultar ni borrar (AC-21);
  - 401 sin sesión, 400 con un contexto no válido;
  - el borrado afecta solo a esa conversación.
- `tests/server/accountCleanup.test.ts`: borrar la cuenta borra su historial.
- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1773 de 1773.
  - `next build` correcto.
- **Navegador**, con sesión:
  - Modo general: se pregunta, se recarga la página y la conversación vuelve con sus enlaces (Alerta, Curar heridas…) y la papelera.
  - Campaña «Galatea»: la pregunta se guarda; la papelera, tras confirmar, la borra del panel y de la cuenta (el historial queda vacío).
  - Ids manipulados de campaña o personaje dan 404; `isDm=true` en la dirección no cambia nada.

## 5. Pendiente

Todo lo que quedaba (acciones confirmadas, *tool calling*, listado en Ajustes y borrado en cascada) está hecho; ver `fase-6-acciones-y-herramientas.md`.
