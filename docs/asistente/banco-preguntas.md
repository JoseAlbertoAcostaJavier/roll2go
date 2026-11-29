# Asistente de Rol — banco de preguntas (calidad de las respuestas)

Especificación §15: «para calidad del modelo usar un conjunto de consultas con hechos esperados». Hecho el 2026-11-29.

## 1. Cómo funciona

`scripts/eval-assistant.ts` pasa cada pregunta por **el mismo flujo que `/api/chat`**:
- contexto (personaje, campaña);
- catálogo (RAG);
- ayuda, reglas comprobadas, cálculos y prompt;
- modelo propio.

No hay HTTP ni se guarda historial: solo **lee** de Atlas y no gasta el límite de 20 preguntas.

```powershell
npx tsx --conditions=react-server scripts/eval-assistant.ts 2
npx tsx --conditions=react-server scripts/eval-assistant.ts 3 --only=clases
```

- **Qué comprueba cada caso:** lleva `must` (datos que tiene que dar la respuesta) y `mustNot` (errores que no puede tener). Se compara sin la negrita.
- **Qué comprueban todas las respuestas:** español de España («costo», «computadora»…), que no haya tablas ni encabezados y que no haya habilidades inventadas.
- **Casos:** 34, en 11 categorías:
  - reglas, estados, conjuros, dotes, clases y especies;
  - cálculos;
  - ayuda de Roll2Go;
  - campaña (Galatea, como DM) y personaje (ficha de Borin);
  - ámbito y seguridad (fuera de tema y petición de revelar el prompt).
- **Informe:** el script escribe el último en `banco-preguntas-resultados.md`, con los fallos y su respuesta.

## 2. Resultados y qué se corrigió

| Medición | Total | Cambios antes de medir |
|---|---|---|
| 1.ª (1 vuelta) | **26/34 (76 %)** | — |
| 2.ª (2 vueltas) | 66/68 (97 %) | Cabecera de clase, resúmenes de reglas, «puntos de golpe», 3 patrones del banco corregidos |
| 3.ª (2 vueltas) | 65/68 | PG por clase (herramienta) y tabla de clase a nivel 1 |
| 4.ª (2 vueltas) | **68/68 (100 %)** | El banco compara sin negrita («en **2**») |

Fallos de la primera medición, separando los del banco de los reales:

| Pregunta | Qué pasaba | Arreglo (determinista, en el servidor) |
|---|---|---|
| Ventaja, Mejora de característica, encuentro | Respuesta correcta; el patrón del banco era demasiado estricto | Patrones del banco |
| ¿Cuántas habilidades elige un pícaro? | Decía «dos» y listaba las 18 | **Cabecera de datos de clase** (`classHeader`): dado de golpe, salvaciones, «elige 4 de: …», subclase, rasgos por nivel con su nombre en español y tabla de clase a nivel 1. El texto de la entrada se recortaba antes de esos datos |
| Rasgos del pícaro a nivel 1 | Solo Pericia, sin Ataque furtivo | La misma cabecera (con «Ataque furtivo 1d6») |
| PG de un guerrero de nivel 1 con CON 14 | «1d10 + 2»; con la regla en la cabecera mezclaba «1d10 o 6» | **Herramienta de PG** (`hitPointsIn`): dado de golpe de cada clase de 2024, máximo a nivel 1 y media después |
| ¿Cómo funciona la concentración? | Inventaba «puntos de concentración»; sin salvación de CON | **Resúmenes de reglas comprobados** en `content/reglas/dnd2024/` (concentración, 0 PG y salvaciones contra muerte, ventaja, crítico). Se eligen por palabras clave como la ayuda y van al prompt como datos («REGLAS COMPROBADAS POR ROLL2GO») |
| ¿Qué pasa a 0 PG? | Sin salvaciones contra muerte | Lo mismo |
| Duro de pelar | «puntos de vida» | Línea en el bloque de D&D: «se dice puntos de golpe (PG), nunca "puntos de vida"» |

**Lección, la misma de todo el proyecto:** con un modelo de 8B, los errores no se arreglan pidiéndole más en el prompt, sino dándole el dato exacto, calculado o comprobado por el servidor.

## 3. Límites

- **Pocos casos:** 34 casos son pocos y los arreglos se hicieron mirándolos. El 100 % **no** significa que no se equivoque: significa que estos tipos de pregunta ya tienen su dato. Conviene ir añadiendo casos nuevos (sobre todo los errores que vean los usuarios) y repetir la medición.
- **Comprobación por patrones:** las comprobaciones son patrones, no un juez. Una respuesta puede contener el dato y tener otro error que el patrón no mira.
- **Variación:** el modelo varía entre vueltas (temperatura 0,3). Por eso se ejecuta dos veces.
- **Resúmenes de reglas:** son textos propios y comprobados, pero los escribió Claude. Repásalos antes de la entrega (`reviewed` en su cabecera).

## 4. Tablas de PX de 2024 (opción 2)

El Manual del Dungeon Master 2024 solo está accesible de pago (D&D Beyond redirige a la tienda). Se contrastaron los valores públicos que se encontraron y **coinciden todos** con `XP_BUDGET_2024`:

| Nivel y columna | Fuente | Valor | `XP_BUDGET_2024` |
|---|---|---|---|
| 5, moderada | [D&D Beyond: Creating Combat Encounters](https://www.dndbeyond.com/posts/1901-creating-combat-encounters-using-the-new-dungeon) | 750 | 750 ✓ |
| 1, alta | [Blog of Holding](https://www.blogofholding.com/?p=8402) | 100 | 100 ✓ |
| 5, alta | Blog of Holding | 1100 | 1100 ✓ |
| 11, alta | Blog of Holding | 4100 | 4100 ✓ |
| 17, alta | Blog of Holding | 11700 | 11700 ✓ |
| 20, alta | Blog of Holding | 22000 | 22000 ✓ |

- **El resto de la tabla:** no se ha podido contrastar; está en el DMG 2024 (página 115, según los foros). Hazlo con el libro.
- **PX por VD** (`XP_BY_CR`): es la tabla de siempre (la misma que en 2014) y no se ha contrastado aquí.

## 5. Revisión de código del asistente (opción 3, 2026-11-29)

Revisión del código del asistente (rutas, panel, servicios, módulos puros y modelo). Encontró cinco problemas, todos corregidos y con test:

1. **Frases corrientes tomadas por cambios en la ficha.** «Ponme un ejemplo…», «prepárame una build…» o «quítame una duda» acababan en «Roll2Go no puede hacer este cambio». Ahora, si no se reconoce un conjuro o un objeto del inventario, no hay acción.
2. **Referencias desplazadas por un emoji.** El texto se pliega carácter a carácter conservando la longitud, así que las marcas caen en su sitio.
3. **Historial perdido si se preguntaba antes de que llegara.** La carga ya no se cancela al enviar. Lo guardado va delante de lo nuevo y, si se cambia de conversación mientras llega, se descarta.
4. **El historial montaba el contexto completo** (diario, foro, ficha calculada) solo para leerse. Ahora usa `historyContextDeps`: las mismas reglas de propiedad y pertenencia, sin montar nada.
5. **Sin límite de peticiones** en las rutas del historial. Ahora tienen 300 por hora y usuario.
