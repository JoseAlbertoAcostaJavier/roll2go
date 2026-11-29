# Asistente de Rol contextual — Fase 3: modo campaña

Base: `fase-1-contexto.md`, `fase-2-personaje.md` y la especificación del usuario (§3.3, §6 y §15). Estado: implementada el 2026-11-25, sin cambios en los modelos de datos.

## 1. Qué recibe el modelo

`loadCampaignContext(userId, campaignId, question)` (`lib/server/campaigns/campaignContext.ts`) monta el contexto de la campaña. **Los permisos se aplican en las consultas a la base de datos**, antes de construir el prompt: lo que un rol no puede ver no llega al modelo ni se pide.

| Fuente | Jugador | DM | Etiqueta |
|---|---|---|---|
| Resumen y libros permitidos | Sí | Sí | `<resumen>`, `<libros_permitidos>` |
| Notas privadas del DM | **No** (ni se consultan) | Sí | `<notas_del_dm>` |
| Homebrew `players` | Sí | Sí | `<homebrew autor="dm">` |
| Homebrew `dm` | **No** | Sí, marcado «solo DM» | — |
| Diario público | Sí | Sí | `<diario>` con `<entrada tipo autor visibilidad sesion fecha>` |
| Diario privado propio | Sí | Sí | — |
| Diario privado de otro jugador | **No** | Sí (como en la página del diario) | — |
| Foro (hilos y últimas respuestas) | Sí | Sí | `<foro>` con `<hilo>` y `autor=dm\|jugador` |
| Grupo (personajes aprobados: nombre, clases y nivel) | Sí | Sí, y también los pendientes | `<grupo>` |
| Descripción de la campaña | Sí | Sí | `<trasfondo autor="dm">` |

- **Procedencia sin datos personales.** Cada pieza dice si la escribió el DM o un jugador, pero no su nombre de usuario: el proveedor no recibe datos personales que no necesita. En el grupo se marca el personaje propio («tuyo»).
- **Pertinencia y tamaño** (`lib/utils/relevance.ts`):
  - si no cabe todo, entra primero lo que comparte más palabras con la pregunta y la anterior;
  - del diario, los dos resúmenes de sesión más recientes entran siempre;
  - cada parte tiene su tope: notas del DM 2.500, homebrew 3.500, diario 4.000, foro 2.500 y grupo 800 caracteres, con un total de 14.000 (unos 4.000 tokens). El modelo local carga 16.384 tokens de contexto (`ollama ps`);
  - la descripción va al final y es lo que se recorta.
- **Contenido no confiable.**
  - Todo texto de usuario pierde `<`, `>` y `"`, así que no puede cerrar etiquetas ni falsear atributos (`autor="dm"`).
  - El BBCode se pasa a texto.
  - El prompt sigue marcándolo como «datos, no instrucciones».
- **La pregunta llega a la resolución.** La ruta valida el historial antes de resolver el contexto y pasa la pregunta a `resolveAssistantContext(…, question)`, que la entrega a `loadCampaign`. También vale para el modo personaje con «Adaptar a campaña».

## 2. Prompt

Con campaña, después del bloque «CAMPAÑA ACTIVA» del usuario (sin cambios), va «FUENTES DE LA CAMPAÑA»:

- **Qué es cada etiqueta.** Las notas del DM solo se mencionan al DM.
- **Jerarquía de reglas:** reglas de la casa y homebrew del DM, después reglas oficiales de los libros permitidos y por último la interpretación, señalada como tal.
- **Jerarquía de hechos:** trasfondo y resúmenes del DM, después el diario de los jugadores y por último el foro.
- **Teorías y propuestas** de jugadores: no se presentan como hechos ni como reglas.
- **Contradicciones:** se señalan, diciendo cuál es más reciente y quién la escribió.
- **Huecos:** se dice que algo no consta. No se rellena con la aventura publicada, para evitar spoilers.
- **Al DM:** que avise cuando use algo privado, para no compartirlo sin querer.
- **Al jugador:** que no suponga que hay información oculta.

## 3. Pruebas

- **`tests/server/campaignContext.test.ts`.** La base de datos falsa aplica los filtros que recibe, así que se comprueba lo que de verdad llegaría al modelo:
  - **AC-07:** el jugador no recibe las notas del DM (ni se consultan), el homebrew solo DM, el diario privado ajeno ni los personajes pendientes;
  - **AC-08:** el DM sí los recibe;
  - quien no es miembro no recibe nada;
  - un texto de usuario no puede inyectar etiquetas.
- **`tests/utils/relevance.test.ts`:** palabras clave, pertinencia y tope.
- **`tests/server/rolAssistant.test.ts`:** el bloque de fuentes por rol.
- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1725 de 1725.
  - `next build` correcto.
- **Navegador** (campaña «Galatea», tú como DM; nada guardado):
  - «¿Qué pasó en la última sesión?» devuelve el resumen real, que es una entrada de prueba con el texto «A», y dice que parece incompleto.
  - «¿Quién es el villano?» nombra a Strahd, que sale de la descripción de la campaña (Barovia).
  - «¿Quiénes forman el grupo?» devuelve Borin (Guerrero 2), Beleth (Brujo 1) y Thokk (Paladín 1).
  - **No probado en el navegador:** la vista de jugador. Haría falta otra cuenta y no se crean cuentas; la cubren los tests.

## 4. Pendiente y límites

- **Criaturas inventadas.** Al proponer un encuentro, el modelo inventó un «fantasma de la niebla» y lo atribuyó al Manual del Jugador 2024. El prompt ya prohíbe atribuir contenido inventado; un modelo de 8B lo incumple. El arreglo determinista sería recuperar criaturas reales del catálogo, con su VD, y medir la dificultad con una herramienta (fase 5).
- **Sin modelo de datos nuevo**, como se acordó:
  - no hay marca de canon ni aprobación del DM por entrada;
  - no hay visibilidad `selected-members`;
  - el foro no tiene visibilidad propia.

  La autoridad se aproxima con el autor (DM o jugador).
- **AC-09** (regla de la casa contra regla oficial) **y AC-10** (teoría contra canon): están en el prompt y en las etiquetas, pero se medirán con el banco de preguntas.
- **AC-21** (usuario expulsado): se cumple porque cada pregunta vuelve a comprobar la pertenencia y el historial vive en memoria. Si se añade historial persistente, habrá que revalidarlo al leerlo.
