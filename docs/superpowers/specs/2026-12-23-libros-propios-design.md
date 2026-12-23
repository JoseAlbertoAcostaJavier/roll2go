# Libros propios: crear a mano e importar de 5etools

Fecha: 23 de diciembre de 2026. Estado: pendiente de aprobación.

## Para qué

Cualquier usuario podrá tener sus propios libros de reglas y usarlos al crear personajes y en sus campañas. Un libro se llena de dos formas que se pueden mezclar: con formularios (como los de Dungeon 20 del PDF del autor) o importando contenido de la comunidad en formato 5etools. Lo importado se retoca con los mismos formularios.

### Objetivos

- Crear, editar y borrar libros propios desde la web.
- Importar un archivo JSON de 5etools o elegirlo en la lista pública de la comunidad.
- Revisar qué entra antes de guardar, y volver a importar sin perder lo editado.
- Crear a mano los ocho tipos del PDF: clases, especies, trasfondos, conjuros, listas de conjuros, equipo, dotes y criaturas.
- Que la ficha, el creador y la exportación a Foundry usen ese contenido como el de cualquier libro.

### Fuera de este trabajo

- Marketplace, valoraciones y copias de libros de otros. Añadir a tu biblioteca un libro público ajeno queda para la Biblioteca (marzo).
- Traducir lo importado: el texto queda en el idioma del archivo.
- Automatizar en Foundry el contenido propio.
- Aventuras, tablas sueltas, reglas variantes, variantes mágicas genéricas e ilustraciones de los archivos de 5etools.

### Lo que lo estropearía

- Que importar un libro privado cambie los libros oficiales o los de otra persona.
- Que una reimportación borre trabajo del usuario o rompa un personaje.
- Que contenido de otros autores acabe publicado como propio.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Base, importador y después formularios** (elegida por el autor) | Libros completos pronto; los formularios se prueban con contenido real | Los formularios del PDF llegan después |
| Base, formularios y después importador | Se ve antes lo del PDF | Hasta el final todo se escribe a mano |
| Solo formularios de texto | Muy rápida | La ficha no aplicaría nada |

## Etapas

Cada etapa tiene su plan, su rama y su aprobación, y deja algo que se puede usar.

1. **Base:** mis libros, crear y editar, imagen, acceso, página del libro y uso en campañas.
2. **Importar un archivo:** análisis, revisión, guardado y reimportación.
3. **Lista pública:** buscar en la colección de la comunidad e importar desde ella.
4. **Formularios sencillos:** conjuros, equipo, criaturas y trasfondos.
5. **Especies y dotes**, con modificadores.
6. **Clases, subclases y listas de conjuros.**

Las etapas 1 a 3 quedan cerradas aquí. De la 4 a la 6 se fijan el alcance y los campos; los modificadores (5) y las clases (6) tendrán un diseño breve propio antes de su plan.

---

## Etapa 1. Base

### Pantallas

- **Libros de reglas** (`/systems/[system]/books`): botones «Crear libro» e «Importar» (etapa 2) con sesión iniciada. El filtro «Creados por mí» ya existe.
- **Crear y editar libro:** nombre (obligatorio), descripción, imagen, acceso y edición de reglas. El sistema es el de la sección donde se está. Usa el editor BBCode actual, con vista previa.
- **Página del libro:** la actual, con «Editar», «Borrar» y, por cada tipo de contenido, su lista. Los botones «Añadir» aparecen cuando exista el formulario de ese tipo.

```
Libros de reglas > Reglas D20                    [Compartir] [Editar]
REGLAS D20   (casero · privado · reglas de 2024)
Descripción…
Contenido
  > 12 conjuros: Bola de sombra, …                         [Añadir]
  > 3 dotes: …                                             [Añadir]
```

El PDF separa «Descripción» y «Contenido»; se unen en un solo texto, porque la página enseña uno. «Tipo de contenido» no se pregunta: lo que crea un usuario es siempre casero. Aspecto y cabeceras son los de Roll2Go, no los del PDF.

### Acceso

| Acceso | Quién puede verlo |
|---|---|
| Privado (por defecto) | Solo su autor |
| Solo con enlace | Quien tenga la dirección |
| Amigos o enlace | Lo mismo, y sale en la lista de sus amigos |
| Público | Todos, y sale en la lista |

- Ver un libro no es lo mismo que usarlo. En un personaje se pueden usar los oficiales, los propios y los que el director comparte en la campaña.
- Un libro ajeno que no se puede ver responde «no encontrado», como hoy.
- **Los libros con contenido importado son siempre privados.** Lo impone el servidor; hoy la API deja hacer público cualquier libro propio.

### Campañas

La campaña tendrá una lista nueva, «Tus libros en esta campaña», con libros propios del director, incluidos los importados. Sus miembros los ven y los usan en los personajes de esa campaña. Es una lista aparte porque `allowedBooks` solo existe cuando la campaña restringe libros.

Si el jugador sale de la campaña, su ficha sigue leyendo lo que ya tenía, pero no puede elegir más contenido de ese libro.

### Borrar

Antes de borrar un libro o una entrada se cuentan los personajes que lo usan. Si hay alguno, no se borra: el libro se archiva (deja de ofrecerse) y la entrada queda como `superseded`; las fichas siguen funcionando. Si no hay ninguno, se borra tras confirmarlo. El borrado de la cuenta sigue como está.

### Datos

`Book` gana:

- `edition`: `"2024" | "2014"`. Obligatoria en los propios; en los oficiales se sigue deduciendo de su sigla.
- `imageId`: imagen con las reglas actuales (PNG, JPEG o WebP, 2 MB, tipo comprobado por contenido).
- `visibility`: se añaden `link` y `friends`.
- `archived`.
- `imports`: origen de cada importación (etapa 2).

La sigla de un libro importado va en su origen y no en `key`: `key` forma la dirección de los libros oficiales y chocaría con ellos.

Todo lo que hoy supone que un libro propio es de 2024 pasa a leer `edition`: filtros del creador, Asistente de Rol, etiquetas de la lista y exportación a Foundry. La edición se puede cambiar mientras el libro esté vacío.

---

## Etapa 2. Importar un archivo

### Recorrido

1. **Elegir.** Archivo JSON de hasta 8 MB y destino: libro nuevo o uno propio.
2. **Analizar.** El servidor convierte el archivo en memoria, sin guardar nada.
3. **Revisar.** Una lista por tipos con casillas, buscador y avisos.
4. **Guardar.** Se crea o actualiza el libro y se abre su página.

```
Importar · The Blood Hunter (Matt Mercer) · reglas de 2014
Destino: (•) Libro nuevo  ( ) Añadir a…
[x] Clases (1)       Blood Hunter
[x] Subclases (4)    …
[ ] Conjuros (2)     …
! 3 elementos no se pueden importar                [Ver motivos]
                                    [Cancelar] [Importar 41 elementos]
```

### Reglas de la revisión

- Elegir una clase o subclase incluye sus rasgos. Los rasgos no se eligen sueltos: se indica su número.
- Si falta algo de lo que depende un elemento (la clase de una subclase), se avisa y ese elemento no se puede marcar. Vale que la clase esté en el archivo, en un libro oficial o en otro libro propio, y el enlace apunta al libro donde está de verdad.
- Lo que no se puede convertir sale con su motivo en lenguaje normal; no impide importar lo demás.
- Lo que Roll2Go no trata (aventuras, tablas…) se resume en una línea.
- Si la fuente ya es un libro oficial de Roll2Go, se avisa antes de seguir.
- Un archivo con varias fuentes las muestra como grupos; todas pueden ir al mismo libro.
- La edición sale de `_meta.edition`; si falta, se propone 2014 y se puede cambiar. A un libro existente solo se añade contenido de su edición. Si ese libro no es privado, se avisa de que pasará a serlo.
- Los rasgos con mecánicas que la ficha no conoce, como un recurso nuevo con contador, llegan solo como texto. Se explica en la pantalla.

### Conversión

Se reutilizan `withHomebrew`, `normalizeAll`, `relinkRefs` y `validateEntryData`, que ya usa la importación por consola. Lo común de `scripts/import-5etools.ts` pasa a un módulo compartido para que consola y web conviertan igual.

En las pruebas con 60 archivos públicos se convirtieron 6806 elementos con 53 errores, en menos de 75 ms por archivo. Sin las bases de los libros oficiales los errores eran 441.

**Bases.** Muchos elementos se definen como copia de uno oficial. Una colección nueva, `ImportBase`, guarda cada elemento original de 5etools con su tipo y su clave (unos 15 MB). Al importar solo se leen las bases que el archivo nombra, y las que estas nombren a su vez. La llena un script con simulación previa y solo se ejecuta con permiso del autor. No se sube al repositorio ni la sirve ninguna ruta.

**Listas de conjuros.** La importación por consola añade la clase nueva a los conjuros oficiales. **La importación web nunca escribe fuera del libro de destino:** la lista se guarda en la propia clase (`data.extraSpells`) y se une al leer. Una sola función decide si un conjuro está en la lista de una clase, y la usan el creador, la subida de nivel, la ficha, las dotes y las páginas del catálogo.

### Volver a importar

Cada entrada importada guarda su fuente, una huella de lo que llegó y si el usuario la ha editado. Al importar de nuevo la misma fuente en el mismo libro:

| Situación | Qué se hace por defecto |
|---|---|
| Nueva | Se añade |
| Cambia y no la has editado | Se actualiza |
| Cambia y la has editado | Se conserva la tuya; puedes marcar «Usar la nueva» |
| Igual | Nada |
| Ya no viene en el archivo | Se conserva como sustituida; nunca se borra |

El origen guarda también lo que se dejó sin marcar, y así vuelve a salir. Las claves no cambian, así que los personajes siguen enlazados.

### Seguridad

- El navegador envía el archivo original, comprimido, tanto al analizar como al guardar. El servidor lo convierte otra vez: nunca acepta datos ya convertidos.
- Límite de 8 MB también después de descomprimir; máximos actuales de 50 libros y 3000 entradas por libro, y límite de intentos por usuario.
- Los textos pasan por el BBCode actual, sin HTML. Los enlaces e imágenes siguen sus reglas.
- El destino se comprueba siempre: solo un libro propio.
- El guardado escribe primero las entradas y después el origen. Si se corta, repetir la importación lo completa sin duplicar.

---

## Etapa 3. Lista pública

> Cambio del 23-12-2026, a petición del autor: se hace junto con la etapa 2 y es la forma principal de importar. Incluye también los Unearthed Arcana (`TheGiddyLimit/unearthed-arcana`) y los libros oficiales, que se leen de `ImportBase`.

La pestaña «Explorar la colección», abierta por defecto, junto a «Subir un archivo».

- Busca por nombre, sigla o autor si consta, y filtra por tipo de contenido y edición. Muestra también la fecha de actualización.
- Los datos salen de los índices del repositorio público `TheGiddyLimit/homebrew` (1345 archivos con unas 1585 fuentes). El servidor los une y los guarda en caché un día.
- Al elegir uno, el servidor descarga el archivo y sigue el mismo recorrido desde «Analizar».
- Solo se descarga de esa dirección fija y de rutas que estén en el índice; nunca de una dirección que envíe el navegador. Mismo límite de 8 MB y tiempo máximo de espera. Solo unos pocos archivos lo superan, y se avisa.
- Si el archivo depende de otro de la lista, se descarga para usarlo de base. Se avisa de que ese otro no se añade.
- El guardado comprueba que el archivo es el mismo que se revisó; si ha cambiado, se vuelve a revisar.
- Un libro importado de la lista enseña «Hay una versión nueva» cuando cambia su fecha. Actualizar es siempre decisión del usuario.
- Si la lista no responde, se dice, y subir un archivo sigue funcionando.

El repositorio no declara licencia. Por eso el libro guarda autores y enlace al original, y es privado.

---

## Etapas 4 a 6. Formularios

Reglas comunes:

- Página propia por elemento, con «Añadir», «Editar» y «Borrar». Al guardar se abre su página.
- El libro («Origen» en el PDF) viene elegido y se puede cambiar al crear.
- El servidor valida `data` con `validateEntryData`; hoy las entradas a mano se guardan sin datos. Los errores salen junto a su campo.
- Editar algo importado lo marca como editado y conserva los datos que el formulario no enseña.
- Listas cerradas para lo que la ficha necesita entender (tipo de daño, habilidades, propiedades); texto libre para lo demás.
- Distancias en pies o metros según el ajuste del usuario; se guardan en pies.

| Tipo | Campos |
|---|---|
| Conjuro | Nivel, escuela, ritual, componentes, tiempo, alcance y área, duración y concentración, ataque o salvación, daño, mejora por nivel, clases que lo tienen, etiquetas |
| Equipo | Arma, armadura u objeto; daño, propiedades, maestría, CA, precio, peso, rareza, sintonización, bonificadores |
| Criatura | Tipo, tamaño, alineamiento, CA, PG y dados, características, desafío, velocidades, sentidos, idiomas, resistencias, salvaciones, habilidades, rasgos, acciones, adicionales, reacciones, legendarias, retrato e imagen |
| Trasfondo | Características, dote de origen, habilidades, herramientas y equipo. En 2014, rasgo en vez de características y dote. Opcionales: especialización, personalidad, ideales, vínculos y defectos, para elegirlos o tirarlos al crear el personaje |
| Especie | Velocidad, tamaño, visión, rasgos (con «Mostrar en la ficha»), legados, imagen, retrato y modificadores |
| Dote | Categoría, prerrequisito, repetible, aumento de característica, conjuros y modificadores |
| Clase y subclase | Clase de la que depende, dado de golpe, competencias, equipo, rasgos por nivel, lanzamiento y tabla de espacios |
| Lista de conjuros | Clase y conjuros de cualquier libro que se pueda usar |

**Modificadores** (etapa 5). Cada uno tiene tipo, valor, a qué se aplica, si es fijo o a elegir, y nivel mínimo. Los que ya entiende la ficha (competencias, aumentos, velocidad, visión, defensas, conjuros) se guardan en sus campos actuales. Los nuevos son bonificadores a CA, ataque, daño, salvaciones, pruebas, PG, velocidad y conjuros. El valor puede usar nivel, bonificador de competencia y modificadores de característica, con un lector propio de fórmulas: nunca se ejecuta texto del usuario como código. Aparecen en el desglose de cada número.

---

## Más adelante. Retirar los libros por defecto

Pedido por el autor el 23-12-2026. No forma parte de la etapa 2, y nada se borra sin una copia de seguridad, una simulación y su permiso expreso en ese momento.

- Por defecto queda solo el SRD 5.2: el libro `XPHB` reducido con `--srd-only`. Sus claves no cambian, así que las reglas de la ficha que las nombran siguen valiendo.
- Los demás libros usados pasan a ser de un usuario y públicos. Propuesta: **cambiarles el dueño en vez de volver a importarlos**. Así conservan su id, las traducciones, los datos para Foundry y las imágenes, y los personajes que se decida guardar siguen funcionando.
- Lo del Manual del Jugador que no está en el SRD pasa antes a un libro de ese usuario.
- Los personajes y las campañas se limpian con una lista delante, para que el autor elija qué se queda.
- Un importador debe poder enlazar entonces con los libros públicos de ese usuario (hoy solo con los oficiales y los propios).
- Pendiente de decidir: ese material tiene derechos de autor. Si la web se despliega en internet, «público» lo deja a la vista de cualquiera; para la demostración basta con un despliegue cerrado o con el acceso de amigos.

---

## Pruebas

- Automáticas, escritas antes que el código: permisos de cada acceso, libros por campaña, archivado, edición, conversión, bases, reimportación, listas de conjuros, límites y rutas de descarga.
- Una prueba comprueba que ninguna importación web escribe fuera del libro de destino.
- Conversión de una muestra de archivos públicos en local, sin guardarlos en el repositorio.
- En el navegador, con la sesión que abra el autor: crear, importar, usar en un personaje, reimportar y borrar.

## Decisiones tomadas al escribir

Se pueden corregir antes de aprobar.

- Tope de 8 MB por archivo: deja fuera solo los mayores de la colección.
- Lo que usan los personajes se archiva en vez de borrarse.
- La edición que falte en un archivo se toma como 2014, que es la de la mayoría (52 de 60 en la muestra).
- Un libro con algo importado es privado entero, aunque tenga partes propias.
- La API antigua de entradas se adapta a la validación; no hay libros propios guardados que migrar.
- Notas de `HomebrewEntry` en campañas: no cambian.

## A cargo de quien lo construya

Nombres de componentes y rutas, reparto en archivos, forma de la huella, textos menores e índices de la base de datos.

## Pendientes de la etapa 1

Para la etapa 2:

- `removeBookEntry` solo cuenta lo que nombra la hoja: borrar un rasgo suelto de una clase en uso debe contar también a su padre, y las hijas pueden estar en otro libro.
- La edición de una entrada (`isEdition2024`) debe salir del libro en los propios, no de la clave.
- `listBookSummaries` guarda en caché la descripción entera y una etiqueta por libro (Next descarta a partir de unas 128): recortarla y guardar por lotes.
- Un libro con contenido y sin edición no debe fijar 2024 sin avisar.

Detalles menores:

- Un id de libro ya borrado en `sharedBooks` bloquea el formulario de la campaña; los propios antiguos en `allowedBooks` no se ven en el selector.
- El contador de la lista no cuadra con archivados, y el texto del acceso está escrito para el autor aunque lo lea otra persona.
- Un libro archivado no se puede borrar sin recuperarlo, y si falla el borrado de su imagen la respuesta es un error.
