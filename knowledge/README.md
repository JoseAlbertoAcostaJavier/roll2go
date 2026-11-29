# Conocimiento propio del Asistente de Rol

Las guías de esta carpeta las usa el Asistente de Rol para responder, junto al catálogo de reglas. No se le enseñan al
modelo: se trocean, se guardan en Atlas con su huella (embedding) y, en cada pregunta, se buscan los fragmentos que más
se parecen por su significado.

## Cómo añadir una guía

1. Crea un archivo `.md` en esta carpeta o en una subcarpeta (por ejemplo `guias/bardo-2024.md`).
2. Ponle una cabecera con el título y el libro al que se refiere:

   ```markdown
   ---
   title: Cambios del bardo entre 2014 y 2024
   book: XPHB
   ---
   El bardo de 2024 gana Pericia a nivel 2 en vez de a nivel 3…
   ```

   - `title`: lo que verá el modelo como origen («Guía: … — Roll2Go»). Si falta, se usa el nombre del archivo.
   - `book`: sigla del libro oficial al que se refiere la guía. Decide quién la recibe, con las mismas reglas que el
     catálogo: `XPHB` (por defecto) sale siempre en D&D 2024; `PHB` solo si la campaña o un personaje del usuario usa el
     Manual del Jugador 2014.
3. Escribe en Markdown normal: títulos, listas, negritas y enlaces. Mejor párrafos cortos, cada uno sobre una sola idea.
4. Indexa (primero simula, después guarda):

   ```powershell
   npm run index:knowledge
   npm run index:knowledge -- --apply
   ```

   Solo se recalculan los fragmentos nuevos o cambiados. Si borras o acortas una guía, sus fragmentos sobrantes se borran.

Este README no se indexa.

## Qué contenido poner (y cuál no)

- Sí: textos propios. Tus notas de reglas, cambios entre ediciones con tus palabras, consejos de builds que escribas tú,
  preguntas frecuentes de Roll2Go, reglas de la casa.
- Sí: contenido con licencia libre (SRD 5.2, CC-BY-4.0), con su atribución.
- No: copiar guías, artículos o manuales de otros (RPGBOT, D&D Beyond, blogs, PDF oficiales). Tienen copyright y la app
  los reutilizaría en sus respuestas. Los hechos de las reglas sí se pueden explicar con tus palabras; puedes enlazar la
  fuente original.
