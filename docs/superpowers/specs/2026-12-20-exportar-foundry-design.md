# Exportar personajes a FoundryVTT — diseño

Fecha: 2026-12-20. Estado: **aprobado por el usuario el 2026-12-20**. Rama: `feat/exportar-foundry`.

Las decisiones marcadas con **[propuesta]** no las ha pedido el usuario: son mías y se pueden cambiar.

## 1. Qué se quiere y por qué

Un jugador crea y sube de nivel su personaje en Roll2Go y lo juega en FoundryVTT, sin rehacer la ficha a mano. El README
y `PRODUCT.md` ya anuncian esta función, pero no existe. Es también el primer paso del plan de libros propios: enseña qué
datos mecánicos necesita Foundry antes de construir el importador de 5etools y el editor de libros.

### Objetivos

1. Dar a cada personaje un enlace para importarlo, y un archivo como alternativa sin conexión.
2. Un módulo, **Roll2Go Importer**, que se abre desde la ficha de Foundry, se pega el enlace y se elige qué importar, como
   DDB Importer.
3. Reutilizar los compendios instalados y crear desde los datos de Roll2Go lo que falte.
4. Volver a importar al subir de nivel sin duplicar nada ni perder lo ocurrido en la mesa.
5. Enviar de vuelta a Roll2Go lo que cambia jugando: PG, espacios, usos, monedas, equipo.
6. Decir con claridad qué ha quedado completo y qué hay que resolver a mano.

### Fuera de esta versión

Automatizaciones propias, Midi-QOL y DAE · importar libros completos · otros sistemas y D&D 2014 · sincronizar sin
pulsar un botón · compañeros e invocaciones (Roll2Go aún no los guarda en la ficha) · importar la lista completa de
conjuros de la clase · publicar el módulo en el catálogo de Foundry.

### Lo que sería un fracaso, aunque funcione

- Que actualizar borre botín, notas o cambios hechos en la mesa.
- Que una habilidad parezca completa y en la partida no haga lo que dice.
- Que Roll2Go tenga que cambiar cada vez que cambie dnd5e.

## 2. Entorno y datos comprobados

- Versión soportada: Foundry 14 y dnd5e 6.1. Instalado: dnd5e 6.1.2. Con otra versión menor, el módulo avisa; con otra
  versión principal de dnd5e, no importa.
- dnd5e trae el SRD 5.2, no el Manual del Jugador. Coincidencias por nombre con el catálogo `XPHB`:

| Tipo | En los compendios 2024 |
| --- | --- |
| Clases | 12 de 12 |
| Subclases | 12 de 48 |
| Especies | 9 de 10 |
| Trasfondos | 4 de 16 |
| Dotes | 19 de 80 |
| Conjuros | 323 de 391 |
| Objetos | 164 de 223 |

- Hay rasgos con nombre repetido en los compendios («Extra Attack», 5; «Weapon Mastery», 5; «Spellcasting», 7): el
  nombre no basta para emparejar.
- Algunos conjuros SRD tienen otro nombre («Bigby's Hand» → «Arcane Hand»).
- `BookEntry.foundry` guarda datos de Foundry en la forma abreviada de 5etools. Trae acciones para 294 de 391 conjuros,
  67 de 283 rasgos de clase, 148 de 309 de subclase y 27 de 80 dotes; ninguna para especies ni trasfondos.

## 3. Enfoques considerados

| Enfoque | A favor | En contra |
| --- | --- | --- |
| A. Archivo en formato de Foundry | No se instala nada | Reimportar sustituye la ficha; ata Roll2Go a cada versión de Foundry |
| **B. Módulo propio (elegido por el usuario)** | Reutiliza compendios, actualiza sin duplicar, sirve para el homebrew | Otro proyecto que mantener |
| C. Repetir la subida de nivel de dnd5e | Resultado más nativo | Depende de piezas internas; las subclases que faltan habría que prepararlas igual |

Referencias (ambas MIT): **DDB Importer**, modelo de la ventana y del flujo por enlace, de conservar el daño y los usos
gastados y de enviar cambios de vuelta; **Pathmuncher**, por la búsqueda en compendios, la marca de «importado»,
el informe y las pruebas dentro de Foundry. Se adaptan las ideas; si se copia código, se conserva su aviso de licencia.

## 4. Cómo se usa

### En Roll2Go

En la cabecera de la ficha, junto a «Imprimir», un botón **Exportar a FoundryVTT** que abre un diálogo:

```text
┌ Exportar a FoundryVTT ──────────────────────────┐
│ Enlace de Gromar                                │
│ https://…/characters/66f…#foundry=k3X… [Copiar] │
│ Quien tenga este enlace puede leer esta ficha.  │
│ [Generar otro]  [Anular]                        │
│ ─────────────────────────────────────────────── │
│ [ ] Permitir actualizar esta ficha desde Foundry│
│ ─────────────────────────────────────────────── │
│ ¿Foundry no puede conectar con Roll2Go?         │
│ [Descargar archivo]     Cómo instalar el módulo │
└─────────────────────────────────────────────────┘
```

- El personaje **no tiene enlace hasta que el dueño pulsa «Crear enlace»**. Solo el dueño lo crea, lo ve, lo cambia o lo
  anula. Generar otro anula el anterior.
- El mismo enlace da siempre la ficha actual: no hay que volver a exportar tras cada cambio.
- «Permitir actualizar» muestra una **clave de actualización**, distinta del enlace (§5.3).
- El archivo pueden descargarlo quienes pueden descargar el PDF: el dueño y los miembros de su campaña (si está pendiente
  de aprobación, solo el director). El botón se muestra al dueño y al director; este ve solo la parte del archivo.
- Una hoja antigua que no se puede convertir muestra el aviso que ya existe.

### En Foundry (decidido por el usuario: como DDB Importer)

1. Se crea un personaje vacío en Foundry, o se abre uno que ya exista.
2. En la cabecera de su ficha se pulsa el **icono de Roll2Go**.
3. Se pega el enlace. Aparecen una marca verde, el retrato y el nombre.
4. Se marca qué importar y se pulsa «Importar personaje».

```text
┌ Roll2Go Importer: Gromar ─────────────────────────────────────────────┐
│ ┌────┐  Enlace ✓                                       ID personaje   │
│ │foto│  [https://…/characters/66f…                ][↗]  66f1c0…        │
│ └────┘  Gromar · Guerrero 5 (Guerrero psiónico)                       │
│  [IMPORTAR PERSONAJE]   ACTUALIZAR ROLL2GO   AVANZADO   AYUDA         │
│  ─────────────────────────────────────────────────────────────────    │
│        [Importar]        Opciones        Fuentes                      │
│ ┌ Qué importar ─────────────────────────────────────────────────────┐ │
│ │ [x] Nombre          [x] PG                 [x] Armas              │ │
│ │ [x] Características [x] Dados de golpe     [x] Otro equipo        │ │
│ │ [x] Clases          [x] Espacios           [x] Monedas            │ │
│ │ [x] Especie y       [x] Usos gastados      [x] Conjuros           │ │
│ │     trasfondo       [x] PX                 [x] Biografía          │ │
│ │ [x] Rasgos y dotes  [x] Idiomas            [ ] Imagen             │ │
│ └───────────────────────────────────────────────────────────────────┘ │
│                     [ IMPORTAR PERSONAJE ]                            │
│ ┌ Detalles ─────────────────────────────────────────────────────────┐ │
│ │ ✓ 14 completos   ! 6 a mano   ▸ Ver cambios                       │ │
│ └───────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────┘
```

**Importar.** Una casilla sin marcar no toca nada de esa parte; las marcadas siguen el §7.

- «Características» incluye las competencias. Los rasgos de clase, subclase y especie y lo añadido a mano en la ficha van
  con «Rasgos y dotes»; las armaduras, con «Otro equipo».
- La inspiración y el agotamiento van con «PG». Los demás estados no se importan; solo se pueden enviar a Roll2Go.
- «Imagen» copia el retrato a Foundry. Exige su permiso para subir archivos; sin él, la casilla sale bloqueada.
- **Primera importación:** todo marcado salvo «Imagen». **Siguientes:** se recuerdan las casillas de ese personaje, con
  «PG», «Dados de golpe», «Espacios», «Usos gastados» y «Monedas» sin marcar, para no pisar la partida **[propuesta]**.
- Si una casilla necesita otra que no está marcada ni importada antes (los conjuros de una clase que no está en la
  ficha), se avisa al elegirla.
- Si la ficha ya viene de **otro** personaje de Roll2Go, o tiene clase u objetos que no puso el módulo, se avisa antes de
  importar. Lo que no puso el módulo no se borra.
- En un personaje ya importado el enlace aparece escrito si se importó desde ese navegador.

**Opciones**

| Opción | Por defecto |
| --- | --- |
| Nombres en español | Sí |
| Usar los iconos de los compendios | Sí |
| Mantener lo que se ha editado a mano en Foundry | Sí |
| Usar los conjuros preparados de Roll2Go | Sí |
| Quitar los objetos que ya no están en Roll2Go | No |
| Volver a añadir los objetos importados que se borraron en Foundry | No |

**Fuentes.** Lista ordenable de los compendios de objetos del mundo, con casilla. El primero que tenga la entrada gana, así
que un compendio propio colocado arriba hace de «Override». Por defecto, el Manual oficial si está instalado y los de
dnd5e 2024. La opción «No usar compendios» crea todo desde Roll2Go.

**Actualizar Roll2Go.** Envía a Roll2Go lo marcado (§7.2). Sin clave de actualización explica cómo conseguirla.

**Avanzado.** Importar desde un archivo en lugar del enlace, añadir o quitar la clave de actualización de este personaje,
olvidar el enlace y descargar el informe de la última importación. **Ayuda.** Pasos, problemas frecuentes y enlace a Roll2Go.

**Qué no se copia de DDB Importer.** No hay cookie ni clave de Patreon, porque Roll2Go es nuestro. Las pestañas Compañeros y
Automatización no aparecen hasta que hagan algo.

**El icono** va visible en la cabecera de la ficha de dnd5e, con el logotipo de Roll2Go. dnd5e 6 agrupa los botones de los
módulos en el menú «⋮», así que se añade también allí, por si otra hoja no admite el icono. Se prueba en la hoja de dnd5e y
en Tidy5e, que está instalada. Solo lo ve quien es dueño del personaje en Foundry.

Cada elemento termina en uno de estos estados:

| Estado | Significado |
| --- | --- |
| Completo | Viene del compendio, o se ha creado con todas sus mecánicas conocidas |
| A mano | Está en la ficha (con su texto), pero su efecto lo resuelve el jugador |
| No importado | No se ha podido crear; se indica el motivo |

«Completo» significa que la ficha tiene sus tiradas, usos y efectos propios de dnd5e, no que se automatice en combate.
Un rasgo cuyos datos de Foundry se conviertan solo en parte cuenta como «a mano» y se dice qué falta.

## 5. El contenido exportado

El enlace y el archivo dan exactamente lo mismo, salvo el retrato: datos de Roll2Go, no documentos de Foundry. El tipo
`FoundryExport` vive en `lib/shared/foundryExport.ts`, sin dependencias, y lo usan la web y el módulo.

```ts
type FoundryExport = {
  format: "roll2go-character";
  formatVersion: 1;
  exportedAt: string;
  system: { id: "dnd-2024" };
  character: { id: string; name: string; updatedAt: string; url: string; details: Details };
  /** Puntuaciones sin los objetos mágicos: sus efectos los aplica Foundry. */
  abilities: Record<Ability, number>;
  proficiencies: Proficiencies; // salvaciones, habilidades con su grado, armaduras, armas, herramientas, idiomas, maestrías
  classes: { instanceId: string; level: number; hp: ("max" | number)[] /* uno por nivel */; subclass?: string }[];
  entries: ExportEntry[];       // clases, subclases, especie, trasfondo, rasgos, dotes
  spells: ExportSpell[];
  inventory: ExportItem[];      // con el id de línea, cantidad, contenedor, equipado y sintonizado
  coins: Coins;
  custom: CustomEntry[];        // lo añadido a mano en la ficha
  /** Lo que cambia jugando. */
  state: { xp: number; hp: { current: number; temp: number }; slotsUsed: …; hitDiceUsed: …; exhaustion: number;
    inspiration: boolean; conditions: string[] };
  /** Resultados de Roll2Go, para comprobar la importación. */
  expected: { hpMax: number; ac: number; initiative: number; speed: number; saves: …; skills: …; spellDc: … };
};

type ExportEntry = {
  /** Estable entre exportaciones del mismo personaje. */
  instanceId: string;
  kind: EntryKind;
  key: string;                  // clave del catálogo: "classFeature:rage|barbarian|xphb|1"
  book: { id: string; key: string; name: string };
  name: string; nameEs: string | null;
  from?: { instanceId: string; level: number }; // quién lo concede y a qué nivel
  /** HTML ya limpio; ausente solo si la entrada no tiene texto o ya no existe. */
  text?: string;
  data: unknown;                // EntryData[kind]
  foundry?: unknown;            // datos abreviados de 5etools
  uses?: ExportUse[];            // contadores: { key, name, max, used, short }; una especie puede tener varios
};
```

- **`instanceId`**: en el inventario y en lo personalizado, el id que ya tienen; en lo demás, `clave + origen + nivel de
  obtención`, para distinguir una dote repetida. Un conjuro lleva además la clase o el rasgo que lo da.
- Rasgos, usos, conjuros y valores salen de `derive()`: el exportador no recalcula reglas. El HTML sale de `parseBbcode`.
- Una entrada que ya no existe en el catálogo se exporta con su nombre guardado y acaba en el estado «a mano».

### 5.1. Qué texto se incluye (decidido por el usuario)

Se incluye la descripción de todo lo que usa el personaje, también la oficial que no es SRD. Se usa el texto en español y,
si no hay, el inglés. Para limitar la difusión de texto protegido:

- solo viajan las entradas de **ese** personaje, nunca otras opciones de la clase ni el libro;
- cada entrada lleva el nombre de su libro, y el SRD su atribución CC BY 4.0;
- el diálogo recuerda que es para jugar en tu mesa y no para publicarlo;
- las respuestas van con `Cache-Control: private, no-store`.

### 5.2. El enlace (decidido: fijo y revocable)

- **Forma:** `<Roll2Go>/characters/<personaje>#foundry=<clave>`. Al abrirlo en el navegador se ve la ficha si se tiene
  permiso, como siempre. Lo que va tras `#` no llega a los registros del servidor.
- **Por qué lleva clave.** D&D Beyond pide que el personaje sea público. Aquí las fichas son privadas y la dirección la
  conocen los miembros de la campaña: la clave permite importar sin hacer pública la ficha **[propuesta]**. Si alguien pega
  la dirección sin ella, el módulo explica que debe copiar el enlace desde «Exportar a FoundryVTT».
- **Clave:** 16 bytes al azar, como `Campaign.inviteCode`. Se guarda en `Character.exportKey` con `select: false`. Legible,
  porque el dueño debe poder volver a copiarla. Se borra con el personaje.
- **Qué permite:** leer el contenido exportado de ese personaje en su estado actual, y su retrato. No da la cuenta, la
  campaña ni otros personajes, y no permite escribir.
- **Consulta:** `POST /api/v1/foundry/character` con el personaje y la clave en el cuerpo. Un personaje que no existe y una
  clave anulada o errónea responden el mismo 404. Límite por IP y por personaje.
- **Otro origen:** las rutas `/api/v1/foundry/*`, y solo esas, admiten peticiones desde cualquier web, sin cookies: lo que
  autoriza es la clave.
- **En Foundry:** el enlace completo y la clave de actualización se recuerdan en el navegador de quien importa, no en el
  actor, porque los datos del actor los reciben todos los jugadores del mundo. El actor guarda solo la dirección sin clave.
- **Dirección nueva:** la primera vez que el módulo va a conectar con una, la muestra y pide confirmación.

### 5.3. La clave de actualización **[propuesta]**

Escribir exige más que leer: el enlace se comparte con el director, y con él nadie debe poder cambiar la ficha.

- El dueño activa «Permitir actualizar esta ficha desde Foundry» y copia una clave que se muestra **una sola vez**. Roll2Go
  guarda solo su hash. Desactivar la opción la anula.
- Se pega en la pestaña «Avanzado» de Foundry.
- Solo permite cambiar los datos del §7.2 de ese personaje. No cambia nivel, clase, rasgos ni conjuros conocidos.

### 5.4. Conexión

**Cuándo no conecta.** La petición sale del navegador de quien importa, que debe llegar a Roll2Go:

| Situación | Resultado |
| --- | --- |
| Foundry y Roll2Go en el mismo ordenador | Funciona con `localhost` |
| Roll2Go en ZeroTier | Funciona si ese navegador está en la red, con su IP y no `localhost` |
| Foundry en HTTPS y Roll2Go en HTTP | El navegador lo bloquea, salvo `localhost`: se usa el archivo |

El módulo explica el fallo y ofrece el archivo.

## 6. Cómo importa el módulo

Cinco pasos. Los tres primeros no escriben nada.

1. **Leer.** Comprueba formato, versión y tamaño, y valida los campos. Un archivo con `formatVersion` mayor pide
   actualizar el módulo.
2. **Emparejar** cada entrada con los compendios (§6.1).
3. **Planear.** Función pura: recibe el archivo, las coincidencias y el actor actual, y devuelve qué crear, cambiar,
   conservar y quitar, solo en las casillas marcadas. «Ver cambios» muestra ese plan.
4. **Aplicar.** Guarda antes una copia del actor en memoria. Si algo falla, restaura la copia y lo dice. No admite
   dos importaciones a la vez sobre el mismo actor.
5. **Comprobar.** Compara los valores que calcula dnd5e con `expected` y muestra las diferencias. No las fuerza.
   Solo compara lo que depende de las casillas marcadas.

### 6.1. Emparejar con compendios

Se busca en los compendios marcados en «Fuentes», en su orden. Siempre se exige el mismo tipo y
`system.source.rules = "2024"`.

1. **Clases, especies, trasfondos, dotes, conjuros y objetos:** por nombre en inglés normalizado.
2. **Subclases:** además, la misma clase (`classIdentifier`).
3. **Rasgos de clase y subclase:** entre los que concede su clase o subclase a ese nivel (avances `ItemGrant`). Así no se
   confunden los nombres repetidos.
4. **Nombres distintos:** una tabla de equivalencias en el módulo («bigby's hand» → «arcane hand»).

Sin coincidencia exacta no se adivina: se crea desde Roll2Go. Un libro propio nunca se empareja por nombre, para que un
«Monk» de la comunidad no reciba los rasgos del oficial.

### 6.2. Crear lo que falta

- **Mecánicas:** las de `foundry` se convierten a acciones de dnd5e (ataque, salvación, daño, curación y utilidad).
  Si no hay, se usan los datos del catálogo que bastan: el daño de un arma, la armadura, los usos.
- **Usos:** en el propio rasgo, con su máximo y su recuperación.
- **Efectos:** solo los que usan campos de una lista comprobada. El resto no se crea y se avisa.
- **Fórmulas `@scale`:** si la columna no existe en la clase de Foundry, el rasgo queda «a mano».
- Nunca se ejecuta código del archivo, y el HTML se vuelve a limpiar en Foundry.

### 6.3. Evitar que las reglas cuenten dos veces

dnd5e calcula muchas cosas a partir de los objetos de la ficha, así que:

- Las características van con mejoras y dotes ya sumadas; los objetos mágicos que las cambian quedan fuera.
- Los PG máximos no se escriben: se guarda el valor de cada nivel en el avance de PG de la clase y dnd5e suma Constitución.
- Las competencias se escriben en el actor. No se abren los asistentes de subida de nivel de dnd5e.
- Los rasgos quedan enlazados con la clase y el nivel que los concede.

### 6.4. Idioma

Por defecto, nombres en español. El `identifier` se mantiene siempre en inglés, porque de él dependen las fórmulas. Lo
que viene del compendio conserva sus mecánicas y lleva el texto español cuando el archivo lo trae.

## 7. Reimportar y devolver cambios

### 7.1. Volver a importar

El actor guarda en `flags.roll2go-importer` el personaje, la dirección sin clave y la fecha de la versión importada. Cada
objeto guarda su `instanceId` y una huella de lo que se escribió. Con ellos se sabe qué es de Roll2Go y qué se ha tocado en
Foundry. Estas reglas valen para las casillas marcadas; lo demás no se toca.

| Qué | Al reimportar |
| --- | --- |
| Clases, nivel, características, competencias, idiomas, rasgos, dotes | Manda Roll2Go |
| PG actuales y temporales, dados de golpe, espacios, usos gastados, PX, monedas | Con su casilla, manda Roll2Go |
| PG actuales si «PG» no está marcada | Se conserva el **daño recibido**: 30/42 pasa a 38/50 **[propuesta]** |
| Espacios y usos si no están marcados | Se conservan, sin pasar del nuevo máximo |
| Objetos sin marca (botín, añadidos a mano) | No se tocan nunca |
| Objeto de inventario ya importado | Cantidad, equipado, sintonizado y contenedor: manda Foundry |
| Objeto nuevo en Roll2Go | Se añade |
| Objeto importado que se borró en Foundry | No vuelve, salvo con su opción |
| Objeto que ya no está en Roll2Go | Se conserva, salvo con su opción |
| Rasgo o conjuro que ya no tiene el personaje | Se quita |
| Elemento importado y editado a mano en Foundry | Se conserva la edición, salvo con su opción, y se indica |
| Conjuros preparados | Manda Roll2Go, salvo con su opción |
| Token, permisos y carpetas | No se tocan nunca |

Los objetos se actualizan en su sitio y conservan su id, para no romper accesos directos. Importar dos veces el mismo
archivo no cambia nada. Para no resucitar lo borrado, el actor guarda la lista de líneas de inventario ya importadas.

### 7.2. Actualizar Roll2Go

Casillas: **PG · Dados de golpe · Espacios · Usos gastados · Inspiración · Estados y agotamiento · Monedas · PX · Conjuros
preparados · Equipo**. Las salvaciones de muerte no: Roll2Go no las guarda.

1. El módulo pide la ficha actual y muestra solo lo que cambia: «PG 42 → 30», «+ Espada rúnica», «Poción ×3 → ×1».
2. Se desmarca lo que no se quiera enviar y se pulsa «Actualizar Roll2Go».
3. Si la ficha de Roll2Go ha cambiado entre medias, no se escribe nada: se enseñan las diferencias otra vez.
4. El servidor valida cada dato con las mismas funciones que usa la ficha (`applyHp`, `applyInventoryOp`,
   `applyStatus`…). Se guarda todo junto o nada.

- **Equipo importado:** cantidad, equipado y sintonizado, por su id de línea.
- **Objeto añadido en Foundry:** si coincide sin dudas con uno de los libros del personaje, se añade ese; si no, como objeto
  personalizado con su nombre, cantidad y peso. Nunca se inventan mecánicas.
- **Objeto quitado en Foundry:** aparece en la lista sin marcar, para no borrarlo sin querer.
- **Estados:** solo los que existen en las dos fichas; los demás se indican.
- Roll2Go devuelve el id de línea de cada objeto añadido y el módulo lo anota en el objeto de Foundry: así la siguiente
  importación lo reconoce y no lo duplica.
- Después de enviar, las dos fichas quedan iguales en lo enviado y no hay que reimportar.

## 8. Dónde va el código

```text
lib/shared/foundryExport.ts              tipos del archivo
lib/rules/dnd2024/export/                construye el archivo (puro, sin Next ni base de datos)
lib/server/characters/foundryExport.ts   carga el personaje y gestiona las claves
app/api/characters/[id]/foundry/route.ts descarga; mismo acceso y límites que la ruta del PDF
app/api/characters/[id]/foundry/keys/route.ts  crear, cambiar y anular las claves (solo el dueño)
app/api/v1/foundry/character/route.ts    consulta con la clave del enlace
app/api/v1/foundry/portrait/route.ts     retrato, con la misma clave
app/api/v1/foundry/state/route.ts        cambios desde Foundry, con la clave de actualización
app/components/characters/sheet/         botón y diálogo
foundry-module/                          el módulo, con su package.json
  module.json   src/   lang/es.json   lang/en.json   styles/   tests/
```

- El módulo va **en este repositorio [propuesta]**: comparte el tipo del archivo sin publicar un paquete y el TFG queda en
  un solo sitio. Se compila a un archivo con esbuild.
- Dentro de `foundry-module/src/`: `read` (pedir con el enlace o abrir el archivo, y validar), `match`
  (compendios), `plan` (puro), `convert/` (dnd5e 6.1), `apply` (escribir y restaurar), `check`, `push`
  (devolver cambios) y `ui/`. Todo lo que conoce la forma de dnd5e vive en `convert/` y `match`.
- El diálogo de la web sigue `DESIGN.md`; el del módulo usa los estilos de Foundry.
- La ruta nueva exige leer antes la guía de rutas de `node_modules/next/dist/docs/`, como pide `AGENTS.md`.

## 9. Etapas

1. **Exportar desde Roll2Go.** Contenido exportado, enlace, archivo, diálogo y pruebas. Se puede comprobar sin Foundry.
   **Hecha el 2026-12-20.** El contrato vigente es `lib/shared/foundryExport.ts`.
2. **Primera importación.** Módulo, icono, ventana, casillas, fuentes, emparejado, creación, informe y comprobación.
   **Hecha el 2026-12-20.** Probada en FoundryVTT 14.371 con dnd5e 6.1.2: instalación desde `/foundry/module.json`, 2054
   objetos de 48 subclases válidos en modo estricto e importación de un personaje real sin diferencias.
3. **Reimportar.** Enlace, casillas y opciones recordados, plan con cambios, conservación de la mesa y restauración.
   **Hecha el 2026-12-21.** Probada en FoundryVTT 14.371: reimportar lo mismo no escribe nada; al subir de nivel se conservan
   ids, daño, usos y espacios gastados, lo puesto o editado a mano y lo borrado; un fallo a mitad deja la ficha como estaba.
4. **Actualizar Roll2Go.** Clave de actualización, comparación, ruta de escritura y pestaña. Va la última porque necesita las
   marcas de la etapa 3 para saber qué objeto es cada uno.
   **Hecha el 2026-12-23.** Probada de ida y vuelta en FoundryVTT 14.371 con un personaje de la web. El módulo guarda los valores
   de la última sincronización: lo que cambió en la web sale sin marcar y avisado.

Cada etapa se entrega funcionando.

### Pendiente del contenido exportado, para el plan de la etapa 2

Salió en la revisión de la etapa 1. Conviene decidirlo antes de que el módulo fije el formato:

- Máximo y tipo de las cargas de los objetos: hoy solo viaja lo gastado.
- La velocidad incluye los rasgos de clase (Bárbaro, Monje): comprobar que dnd5e no los suma otra vez.
- Enlazar invocaciones, maniobras, metamagia y dotes con la clase o el trasfondo que las da.
- Las maestrías y los idiomas van sin el libro: dos libros pueden compartir clave.
- Documentar qué campos son texto plano y cuáles HTML; el módulo debe escapar los primeros.
- El legado sustituye la velocidad y las defensas de la especie, y dnd5e solo admite una especie.
- `method: "special"`: el módulo no debe ofrecer esos conjuros como gratuitos.

Límites del motor de la ficha, que la exportación hereda: las competencias del Protector (Orden divina) y la salvación de
Resiliente no se calculan, y una dote repetida usa en todos sus conjuros la última característica elegida.

## 10. Pruebas

**Personajes de prueba**

| Personaje | Qué comprueba |
| --- | --- |
| Guerrero 5, Campeón, Soldado | Todo está en el SRD |
| Mago 5, Adivino | Subclase que no está en los compendios, libro de conjuros y preparados |
| Brujo 3 / Pícaro 2 con dote y objeto mágico | Multiclase, magia de pacto, competencias y puntuaciones |
| Enano con la dote Duro | PG extra que no se suman dos veces |

**Automáticas (vitest):** construcción del archivo, emparejado, plan y conversión, con fixtures mínimos del SRD. La
validación rechaza archivos corruptos, enormes o de otra versión.

**Dentro de Foundry:** en un mundo nuevo, nunca en «Renacidos», con una copia de los datos de prueba.

**Se acepta cuando:**

1. Los cuatro personajes se importan en una ficha vacía y sus valores coinciden con `expected`, o la diferencia está explicada.
2. Atacar, lanzar un conjuro con salvación y gastar un uso funciona desde la hoja de dnd5e.
3. Reimportar el mismo archivo no cambia ni duplica nada.
4. Al subir de nivel se conservan el daño, los usos gastados, un objeto añadido a mano y una nota.
5. Un objeto borrado en Foundry no vuelve.
6. Un fallo provocado a mitad de la importación deja el actor como estaba.
7. Lo exportado contiene solo entradas que usa el personaje, con su descripción y su libro.
8. Quien no puede ver el personaje recibe un 404; también un enlace anulado, cambiado o inexistente.
9. Ninguna clave aparece en el actor, en los registros ni en una respuesta que reciba alguien que no sea el dueño.
10. El enlace y el archivo dan el mismo personaje.
11. Importar con una sola casilla marcada no cambia nada de las demás, probado con cada una.
12. El icono se ve y funciona en la hoja de dnd5e.
13. Todo lo que no es completo aparece en el informe.
14. Con el enlace solo no se puede escribir; con la clave de actualización no se puede cambiar nada fuera del §7.2 ni otro
    personaje.
15. Enviar cambios y reimportar a continuación no cambia nada.
16. Si Roll2Go cambió entre medias, no se pierde ninguno de los dos cambios sin avisar.

## 11. Riesgos

- **La conversión de los datos abreviados de 5etools** es la parte más incierta: puede dejar más rasgos «a mano»
  de los previstos. Se mide al empezar la etapa 2 con todo el catálogo `XPHB`, antes de pulir la interfaz.
  **Medido el 2026-12-20** con 48 subclases a nivel 20: de unos 1000 rasgos con mecánica, unos 45 quedan a mano (4 %, lejos
  del 25 % que obligaba a parar). Los demás «a mano» son rasgos que en Roll2Go solo tienen texto. La comparación con dnd5e
  mostró que la ficha de Roll2Go no aplica algunos rasgos de clase (Roving, Disciplined Survivor, Aura of Protection,
  Draconic Resilience); en esos casos FoundryVTT da el valor correcto.
- **Texto protegido:** lo exportado incluye descripciones oficiales que no son SRD. El usuario lo ha decidido conociendo el
  riesgo; conviene consultarlo con el tutor antes de abrir la web al público.
- **Enlace compartido sin querer:** da la ficha actual a quien lo tenga hasta que se anule. El diálogo lo avisa.
- **Escribir desde fuera:** es la primera ruta de Roll2Go que modifica fichas sin sesión. Por eso tiene clave propia, guardada
  como hash, alcance cerrado y validación completa.
- **Cambios de dnd5e:** aislados en `convert/` y `match`; la versión soportada se declara y se comprueba.
- **Cambios sin guardar en git:** al escribir esto hay 278 rutas modificadas de otros trabajos. Conviene confirmarlas
  antes de la etapa 1.

## 12. A decisión de quien construya

Nombres internos, reparto fino de archivos, textos exactos de los avisos y forma de calcular la huella, siempre que se
cumplan los apartados 5 a 7 y las pruebas del 10.
