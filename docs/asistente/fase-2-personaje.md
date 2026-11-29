# Asistente de Rol contextual — Fase 2: modo personaje

Base: `fase-1-contexto.md` y la especificación del usuario (§3.2, §4, §5, §9 y §15). Estado: implementada el 2026-11-25.

## 1. Qué hace

- **Ficha guardada.** En la ficha, la edición y la subida de nivel, el servidor:
  - carga el personaje con `loadCharacterFor`, que vuelve a comprobar el acceso;
  - lo calcula con `derive()`, el mismo cálculo que la ficha;
  - pasa al modelo una ficha compacta (`assistantSnapshot`).
- **Contenido de la ficha compacta:**
  - nivel, clases y subclases, especie, legado y trasfondo;
  - características con su modificador, competencia, PG máximos, CA, iniciativa, velocidad y visión;
  - salvaciones y habilidades con competencia;
  - hasta 6 ataques, con bonificador y daño;
  - CD y ataque de conjuros, conocidos y espacios;
  - rasgos y dotes, y objetos equipados.
  - **Nunca** incluye notas, biografía, dinero ni datos de la cuenta. Las listas se recortan y el total no pasa de unos 3.500 caracteres.
  - El prompt la marca como datos («No los recalcules»).
- **Borrador del creador (AC-02).** El creador envía en su contexto solo las elecciones que cambian las reglas (`AssistantDraft`): nombre, especie, legado, tamaño, habilidades, trasfondo, bonificación, dote de origen, clase, subclase, método, puntuaciones base y lo que falta por elegir. En el servidor:
  - `parseAssistantDraft` valida la forma, el tamaño (4.000 caracteres como máximo), los rangos (puntuaciones de 1 a 20, bonificación de +1 o +2 con un total de 3) y las referencias. Quita `<` y `>`, e ignora cualquier otro campo (`isDm`…).
  - `restrictDraftToBooks` quita las elecciones de libros que el usuario no puede usar (los de su campaña si se adapta) y la ficha lo dice («Elecciones fuera de los libros permitidos»).
  - `draftPreviewSheet` monta la misma hoja provisional que la ficha lateral del creador. Se calcula con `derive()` y se marca como `borrador provisional sin guardar`.
  - Un borrador inválido se descarta sin romper la pregunta. Nada se guarda.
- **Adaptar a campaña (AC-03 y AC-04).**
  - **Cuándo aparece:** si el personaje está **aprobado** en una campaña, o si se crea desde una (`?campaign=`), el panel muestra el interruptor «Adaptar a *Campaña*», activo por defecto. Sin campaña vinculada, no se muestra.
  - **Activo:** se envían las reglas de la casa, el homebrew, los libros permitidos y el contexto de la campaña. El RAG y los libros del borrador usan los de la campaña.
  - **Desactivado** (`adaptToCampaign: false`):
    - no se envía nada de la campaña, y el RAG y el borrador usan los libros que el usuario consulta;
    - el prompt marca las opciones como teóricas y pide cerrar con «Son opciones teóricas: comprueba con tu director si están permitidas en la campaña.»;
    - el DM sigue siendo DM;
    - se abre otra conversación (`…:teorico`), para que no se mezclen respuestas válidas y teóricas;
    - el guardado del personaje no cambia: sigue validado por sus rutas.
  - **AC-05, varias campañas:** en Roll2Go un personaje pertenece a una sola campaña (`Character.campaign`), así que no hay nada que elegir ni reglas que fusionar. El tipo `AssistantScope.campaign` y el interruptor están preparados para un selector si algún día hay más.
- **Sugerencias por etapa** (`suggestionsFor`):
  - una o dos por cada paso real del creador; «Conjuros» solo existe si la clase lanza conjuros;
  - por etapa: ficha, edición y subida de nivel;
  - en campaña, por rol (DM o jugador); en modo general, las de siempre.
- **Historial contextual:** sigue en memoria, con una conversación por personaje, campaña o adaptación (fase 1).

### Habilidades inventadas o mal recomendadas (corrección posterior)

**El problema.** El modelo recomendó «Conocimiento (Arte)» y «Furtividad», que no existen en D&D. Después, con las habilidades ya corregidas, repetía las que ya da el trasfondo. Las causas, comprobadas una a una:

1. **No tenía la lista cerrada de habilidades.**
2. **No sabía qué permite elegir la clase** ni qué da ya el trasfondo.
3. **El RAG metía fragmentos que no venían a cuento.** Con la pregunta «¿Qué habilidades de clase me recomendarías?», la búsqueda semántica traía la Pericia del bardo de **nivel 9** («Se recomiendan Interpretación y Persuasión»), el Académico del mago y rasgos de subclase. El modelo copiaba esa frase aunque el personaje fuera de nivel 1.
   - **Prueba:** contra Ollama directamente, con el mismo prompt sin esos fragmentos, sí respetaba la lista.
4. **Elegía las primeras opciones de la lista,** que iban por orden alfabético inglés.

Activar el razonamiento de Qwen3 (`reasoning_effort`) mejora poco y tarda entre 33 y 85 s, frente a 4 s: se descartó.

**Correcciones, todas deterministas:**

- **Lista cerrada.** En D&D 2014 y 2024 (`systemId` `dnd-2024` y `dnd-5`), el prompt incluye el bloque «HABILIDADES DE D&D»:
  - las 18 habilidades, con su nombre en español y en inglés, sacadas de `SKILL_NAMES`;
  - avisa de que no hay otras;
  - recuerda que los instrumentos son competencias con herramientas.

  La ruta pasa `systemId` a `buildAssistantPrompt`.
- **Opciones reales y ya filtradas en la ficha:**
  - «Ya tiene por trasfondo o especie: …»;
  - «Habilidades de especie: elige N de: …»;
  - «Habilidades de clase: elige exactamente N de (con el bonificador que tendría, de mejor a peor): Engaño +5, Persuasión +5, …», ya sin las que tiene.

  Una lista vacía con cantidad, como la del bardo, es «cualquiera de las 18».
- **Sin clase elegida,** la ficha y el prompt lo dicen: no se recomiendan habilidades de clase, se ofrece ayuda para elegir la clase.
- **RAG con el contexto resuelto.** `fragmentFitsCharacter`, en `catalogContextText.ts`:
  - con un personaje, quita los rasgos de clase de otras clases y los rasgos de clase y subclase de niveles que aún no tiene;
  - los deja si la pregunta nombra ese nivel y, en la subida de nivel, deja el siguiente;
  - sin clase no filtra.

  El perfil (clases con su nombre en español e inglés, y su nivel) sale de `derive()` junto a la ficha (`characterProfile`).
- **El bloque «Personaje activo» va al final** del prompt, después del catálogo, con las instrucciones tras la ficha: un modelo pequeño atiende más a lo último.

**Resultado con `qwen3:8b`.** Mismo borrador (humano, artista, bardo; el trasfondo da Acrobacias e Interpretación):
- **Bardo:** dos de dos veces responde «Engaño +5, Persuasión +5 y Juego de manos +4»: tres habilidades válidas, ninguna repetida y con su bonificador.
- **Sin clase:** «aún no has elegido tu clase, por lo que no puedo recomendarte habilidades de clase específicas», y ofrece ayuda para elegirla.

## 2. Archivos

| Archivo | Qué |
|---|---|
| `lib/shared/assistant.ts` | `AssistantDraft`, `MAX_DRAFT_CHARS`, `adaptToCampaign`, `AssistantScope.campaign` y `draft`, `scopeKey(scope, adapt)`, `requestContextOf(…, adapt)`, `suggestionsFor` |
| `lib/rules/dnd2024/creation/assistantDraft.ts` | `parseAssistantDraft`, `restrictDraftToBooks`, `draftPreviewSheet` (puros) |
| `lib/rules/dnd2024/sheet/assistantSnapshot.ts` | Ficha compacta a partir de `Derived` (pura) |
| `lib/server/chat/assistantContext.ts` | Borrador y `adaptToCampaign` en la petición, `characterSnapshot` y `draftSnapshot` (accesos inyectables), `campaignOff` |
| `lib/server/chat/rolAssistant.ts` | «Personaje activo» con la ficha, aviso de borrador provisional y modo teórico |
| `app/components/chat/ChatAssistant.tsx` | Interruptor «Adaptar a…» (con `role="switch"` y nombre accesible) y sugerencias por contexto |
| `CharacterCreator.tsx` y páginas de ficha, edición y subida de nivel | Envían el borrador y la campaña (aprobada) al contexto |
| Tests | `tests/dnd2024/creation/assistantDraft.test.ts` (validación, libros y ficha con `derive` real); ampliados `tests/server/assistantContext.test.ts` y `tests/server/rolAssistant.test.ts` |

## 3. Resultados (2026-11-25)

- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1704 de 1704.
  - `next build` correcto.
- **Navegador** (servidor de desarrollo en `localhost:3000`, sesión ya iniciada; nada guardado ni borrado):
  - **AC-02:** el mismo borrador de Guerrero humano soldado, primero con FUE 15 y luego con FUE 8, da «modificador de Fuerza +3» y «+0». La ficha provisional da 12 PG y CA 11, y el modelo los usa.
  - Una vez el modelo dijo 10 PG cuando la ficha decía 12: se comprobó con `derive` que la ficha era correcta. Es un error del modelo de 8B, que no se repitió.
  - **AC-03:** en la ficha de un personaje aprobado en «Galatea», el panel muestra «Adaptar a Galatea» activo. «¿Cuál es mi mejor ataque?» responde con sus ataques reales (+5, 1d8+3…).
  - **AC-04:** al desactivarlo, se abre otra conversación con el aviso «Opciones teóricas…» y la petición lleva `adaptToCampaign: false`. Tras reforzar el prompt, la respuesta termina con el aviso de comprobarlo con el director.
- **Detalles observados:**
  - La calidad de las reglas depende del modelo y del RAG. En la prueba dijo que Mejora de característica da +1, cuando da +2 o +1/+1, y llamó dote a «Acción súbita». Queda para el banco de preguntas y la fase 4.
  - En desarrollo, una página pesada (la ficha) registra su contexto al terminar de hidratarse, a veces varios segundos después. Si se abre el panel antes, se ve el modo general hasta entonces.

## 4. Pendiente

- Vincular a mano un personaje o una campaña desde el modo general (§3.1).
- **Pasos de la subida de nivel:** el asistente sabe que es una subida de nivel, pero no en qué paso del asistente de nivel está.
- **Ficha en sistemas sin motor:** solo D&D 2024 la tiene. En el resto, el prompt pide los datos al usuario.
- **Libros del borrador:** el borrador usa los libros que el usuario puede usar (o los de la campaña), no el filtro de libros elegido en el creador (`chosenBooks`).
- Fases 3 (campaña: diario, foro y spoilers), 4 (referencias) y 5 (ayuda y herramientas).
