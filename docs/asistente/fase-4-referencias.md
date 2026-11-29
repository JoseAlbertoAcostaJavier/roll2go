# Asistente de Rol contextual — Fase 4: referencias verificadas y vista previa

Base: fases 1 a 3 y la especificación del usuario (§8, AC-12, AC-13, AC-14 y AC-17). Estado: implementada el 2026-11-25.

## 1. Decisión: el servidor marca las referencias, no el modelo

La fase 0 proponía que el modelo escribiera `[[ref:id]]` con los ids de lo recuperado y que el servidor los validara. Se ha cambiado por una variante más segura y más fiable con `qwen3:8b`:

1. **Se borra lo que escriba el modelo.** Cualquier `[[…]]` de la respuesta desaparece (`stripRefTokens`), así que no hay referencias ni enlaces inventados (AC-13).
2. **El servidor detecta las referencias** (`referencesFor`, en `lib/server/chat/references.ts`). Busca en la respuesta los nombres, en español o en inglés y también en plural, de entradas **reales** de los libros que el usuario puede usar en ese sistema, edición y campaña: los mismos `books` que la búsqueda del catálogo. Así no se enlaza nada de otra edición ni de libros prohibidos (AC-12).
   - Primero cuentan las entradas recuperadas para la pregunta; después, las que nombra la respuesta.
   - Si un nombre está en varios libros, gana el de las reglas básicas.
3. **La marca.** La primera aparición de cada una se marca como `[[ref:N|texto original]]` (`markReferences`), como mucho 8 por respuesta. Si se solapan, gana el nombre más largo, y solo cuentan las palabras completas.
4. **La respuesta** de `/api/chat` es `{ reply, refs }`, donde `refs[N] = { name, kind, book, key, href }`.

**Qué se enlaza:**
- conjuros, dotes, clases, subclases, especies, legados, trasfondos, objetos, estados y rasgos opcionales;
- **no** las acciones básicas («Ataque», «Ayudar»), que aparecerían en cualquier frase.

Pedir al modelo que escriba tokens dependía de que los escribiera bien. Así, el enlace no depende del modelo y la validación (solo entradas reales de libros permitidos) es la misma.

## 2. En el chat

- **Cómo se pinta** (`ChatText` y `ChatRefLink`):
  - las especies y las clases, con página propia, son un **enlace** a `/systems/<sistema>/species|classes/<slug>`;
  - el resto es un **botón que abre la vista previa**: un `Dialog` con el nombre, el tipo y la descripción en BBCode (`Bbcode`);
  - una marca con un índice que no existe se pinta como texto.
- **AC-14.** La vista previa pide la entrada a `/api/rules/entries/[bookId]/[key]`, la ruta que ya existía. Esa ruta vuelve a comprobar en cada petición los libros que puede usar el usuario (con la campaña del contexto si se adapta). Si ha perdido el acceso, responde 404 y se muestra «Esta entrada no está disponible». Sin sesión, «Inicia sesión para ver esta entrada».
- **Historial sin marcas.** El historial que el panel reenvía va sin marcas (`plainText`). La ruta también las quita de los mensajes anteriores.
- **Prompt.** Se pide nombrar cada entrada por su nombre en español del catálogo, sin enlaces, direcciones ni corchetes, porque el chat las enlaza solo.
- **Accesibilidad.** Las referencias son enlaces o botones con foco visible y `title` («Conjuro: Bola de fuego»). La vista previa atrapa el foco y Escape la cierra devolviendo el foco a la referencia.
- **Corrección.** Antes, el Escape de la vista previa cerraba también el chat, porque este escucha Escape en `window`. Ahora el chat ignora un Escape que ya ha atendido otra ventana (`defaultPrevented`).

## 3. Pruebas

- `tests/shared/references.test.ts`:
  - se borran los `[[…]]` del modelo;
  - se marca sin tildes y conservando el texto original;
  - alias en inglés y plurales (AC-17);
  - gana el nombre más largo y las marcas no se solapan;
  - solo palabras completas;
  - las marcas no válidas quedan como texto.
- `tests/server/references.test.ts`:
  - solo entradas de los libros permitidos; una de 2014 o una que intenta colar el modelo no se enlaza (AC-12, AC-13);
  - la clase lleva su página;
  - las acciones básicas no se enlazan;
  - alias en inglés.
- `tests/api/ruleEntry.test.ts` (AC-14): con acceso, 200; con el libro retirado o fuera de la edición, 404; con una campaña ajena, 404; sin sesión, 401.
- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1739 de 1739.
  - `next build` correcto.
- **Navegador** (modo general, D&D 2024):
  - «¿Qué hace Bola de fuego y puede lanzarla un mago o un elfo?»: «Bola de fuego» abre su vista previa; «mago» enlaza a `/systems/dnd-2024/classes/mago` y «elfo» a `/systems/dnd-2024/species/elfo`.
  - «¿Qué hace la dote Alerta?»: «Alerta» y «incapacitado» abren su vista previa. Escape la cierra, el chat sigue abierto y el foco vuelve a la referencia.

## 4. Pendiente y límites

- **Sin página propia:** subclases, dotes, trasfondos, conjuros y objetos van con vista previa. Las subclases tienen página, pero su dirección necesita la clase padre y no se ha añadido.
- **Falsos positivos posibles:** un nombre de entrada que también es una palabra corriente de 4 letras o más (por ejemplo, un objeto que se llame como algo común). Se ha excluido lo más frecuente (las acciones básicas). Si molesta, se puede limitar a las entradas recuperadas para la pregunta.
- **Guías de Roll2Go:** las referencias a la ayuda (`knowledge/roll2go`) quedan para la fase 5.
