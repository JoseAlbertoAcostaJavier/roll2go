# Asistente de Rol contextual — Fase 5: ayuda de Roll2Go, cálculos y tiradas

Base: fases 1 a 4 y la especificación del usuario (§9, §11, AC-15, AC-16, AC-22 y AC-23). Estado: implementada el 2026-11-25.

## 1. Ayuda de Roll2Go

- **Dónde están los artículos.** En **`content/help/*.md`**, con una cabecera:
  - `title`, `section`, `slug`;
  - `status: published`;
  - `keywords`;
  - `links` (claves de páginas);
  - `reviewed` (fecha de revisión).

  Ver `content/help/README.md`.
- **Qué cubren:**
  - **personajes:** crear, borradores, ficha y subida de nivel;
  - **campañas:** crear, invitar y unirse, y sesiones, diario y foro;
  - social;
  - cuenta y notificaciones;
  - el propio asistente.
- **Cómo se escribieron.** Los pasos se sacaron de las pantallas reales (nombres de botones, pestañas y apartados del código de `app/`), no de suposiciones.
- **Fuera de Atlas.** No se indexan: el servidor los lee del disco (`lib/server/chat/help.ts`, una vez por proceso) y elige los pertinentes por palabras clave (`pickHelp`). Así sirven en cualquier sistema de rol, no dependen de un libro, no hay que escribir en Atlas y no se mezclan con las guías de reglas de `knowledge/`. `next.config.ts` incluye `content/help` en el despliegue de `/api/chat` (`outputFileTracingIncludes`).
- **Cuándo se usan.** La intención «ayuda de Roll2Go» (`isHelpQuestion`, ampliada: «¿dónde está…?», «¿cómo cambio…?», contraseña, ajustes, invitación, imprimir…) trae hasta 2 artículos con un mínimo de 3 puntos. Sin esa intención, solo si el artículo coincide mucho (6 puntos). Una pregunta de reglas no trae ayuda.
- **Prompt.** El bloque «AYUDA DE ROLL2GO» lleva los artículos como datos (`<ayuda><articulo>…`).
  - Si no hay ninguno, el prompt pide decir que no consta y no inventar pasos (AC-23).
  - **AC-22:** la ayuda no cambia el modo ni quita el personaje o la campaña.
- **Enlaces solo a páginas que existen** (`lib/shared/help/routes.ts`). Las páginas de los artículos usados se enlazan cuando la respuesta las nombra («Mis personajes» → `/characters`) con el mismo mecanismo de referencias de la fase 4. Un test comprueba que cada página registrada tiene su `page.tsx` en `app/`. Las páginas con id (una ficha, una campaña) no se enlazan desde la ayuda.

## 2. Cálculos y tiradas deterministas

Sin *tool calling*. `toolsFor` (`lib/rules/dnd2024/assistantTools.ts`, puro) reconoce en la última pregunta los cálculos más habituales, los hace y pasa al modelo el resultado con su desglose, en el bloque «CÁLCULOS DE ROLL2GO». Ese bloque va al final del prompt y pide usar los números tal cual.

| Herramienta | Reconoce | Resultado |
|---|---|---|
| Modificador | «modificador de 16» | `(16 − 10) / 2` hacia abajo = +3 |
| Competencia | «competencia a nivel 13» | `2 + (13 − 1) / 4` hacia abajo = +5 |
| Ataque (**AC-15**) | «ataque con Fuerza 16 y competencia +2», «con 16 de Destreza a nivel 5» | +3 +2 = **+5**, con sus supuestos (el arma usa esa característica, competencia, sin otros modificadores) |
| Lanzamiento | «CD de mis conjuros con Sabiduría 17 a nivel 9» | CD 8 +3 +4 = 15; ataque +7 |
| Encuentro (solo 2024) | «4 personajes de nivel 3… 6 goblins de VD 1/4 y un osgo de VD 1» | PX de las criaturas frente al presupuesto por personaje (baja, moderada y alta), sin multiplicadores; dificultad estimada |
| Tirada | «tírame 1d20+5», «tira un d20» | La hace el servidor con `crypto.randomInt`, nunca el modelo |

- **AC-16:**
  - con valores fuera de rango (puntuación fuera de 1–30, nivel fuera de 1–20, VD inexistente) o una expresión de dados no válida, se pasa `valido="no"` con el motivo, y el prompt pide explicarlo sin dar ningún número;
  - en un sistema sin herramientas (Pathfinder…) se dice que no hay cálculo, en vez de inventarlo;
  - los encuentros de D&D 2014 no se calculan, porque usan multiplicadores.
- **Fórmulas compartidas.** El modificador y la competencia son iguales en 2014 y 2024. Los personajes guardados ya llevan sus valores calculados con `derive()` en la ficha compacta (fase 2).
- **Tablas a revisar.** La tabla de presupuesto por personaje (`XP_BUDGET_2024`) y la de PX por VD (`XP_BY_CR`) se han escrito a partir del Manual del Dungeon Master 2024. **Conviene contrastarlas con el libro**: el catálogo no las trae como datos.

## 3. Criaturas reales para encuentros: no viable todavía

El catálogo solo tiene 52 criaturas (50 de *Tal'Dorei Campaign Setting Reborn* y 2 del DMG 2024), no las del Manual de Monstruos 2025. Recomendar criaturas reales del catálogo daría propuestas pobres.

Por ahora:
- la dificultad se calcula con los VD que da el usuario;
- el prompt de dirección sigue pidiendo marcar como propuesta lo inventado.

Cuando se importe el Manual de Monstruos, bastaría con recuperar criaturas por VD (`MonsterData.cr`) y pasárselas al modelo como opciones.

## 4. Correcciones a las referencias (fase 4)

- Un objeto de **una sola palabra** que solo nombra la respuesta ya no se enlaza: «tira los **dados**» enlazaba el objeto «Dados».
- Lo que solo nombra la respuesta se enlaza **únicamente si es de los libros básicos**. Lo recuperado para la pregunta se sigue enlazando desde cualquier libro permitido, que es más fiel a la decisión de la fase 0 (validar contra lo recuperado).
- **Límite que queda:** si la pregunta nombra algo que en el catálogo solo existe como otra cosa, se enlaza esa entrada. Por ejemplo, «goblins», sin criaturas en el catálogo, enlaza la especie Goblin de un libro de terceros.

## 5. Pruebas

- `tests/dnd2024/assistantTools.test.ts`: fórmulas, reconocimiento de cálculos, AC-15, AC-16, encuentros 2024, tabla creciente, tiradas con un generador fijo y sin inyección.
- `tests/shared/help.test.ts`: los artículos reales se leen y solo enlazan páginas registradas; cada página registrada existe en `app/` (AC-23); se elige el artículo correcto y una pregunta de reglas no trae ayuda.
- `tests/server/rolAssistant.test.ts`: bloques de ayuda (con y sin guía), AC-22 y bloque de cálculos.
- `tests/server/references.test.ts`: páginas enlazadas, objetos de una palabra y libros no básicos.
- **Comprobaciones:**
  - `tsc` sin errores.
  - `eslint` sin avisos.
  - `vitest`: 1765 de 1765.
  - `next build` correcto.
- **Con el modelo** (servidor `roll2go-dev-g`, `qwen3:8b`):
  - **Ayuda:** «¿Dónde cambio mi contraseña en Roll2Go?» → «Cuenta y seguridad», enlazado a `/settings/account`.
  - **AC-15:** «¿Qué bonificador de ataque tengo con Fuerza 16 y competencia +2?» → +5 (+3 de Fuerza y +2 de competencia).
  - **Tirada:** «Tírame 1d20+5» → la hace el servidor: [18] +5 = 23.
  - **Encuentro:** 6 goblins de VD 1/4 y un osgo de VD 1 contra 4 personajes de nivel 3 → 500 PX frente a 600, 900 y 1600: dificultad baja. El modelo añadió consejos tácticos con algún término inventado («Daño Mágico»).
  - **AC-16:** «¿Qué modificador da una puntuación de 45?» → dice que no es válido (de 1 a 30), sin dar ningún número.
  - **AC-22:** en el creador, «¿Cómo guardo un borrador para seguir mañana?» → los pasos reales, con «Mis personajes» enlazado, sin salir del modo personaje.

## 6. Pendiente

- **Contrastar** con el DMG 2024 el resto de `XP_BUDGET_2024` y `XP_BY_CR`: seis valores públicos ya se contrastaron y coinciden (ver `banco-preguntas.md` §4).
- **Criaturas** del Manual de Monstruos en el catálogo (ver §3).
- **Calculadoras en el chat:** recalcular valores hipotéticos con el mismo motor, sin guardar (opcional en §9).
- **CA con fórmulas alternativas, daño por arma y espacios por clase en preguntas sueltas.** Para el personaje propio ya vienen de `derive()`; para valores sueltos haría falta más reconocimiento de lenguaje.
- **Fase 6:** acciones confirmadas, historial persistente y *tool calling* (fuera del MVP).
