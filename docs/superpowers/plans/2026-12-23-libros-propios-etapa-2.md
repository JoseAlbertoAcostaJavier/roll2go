# Libros propios, etapas 2 y 3 (importar de 5etools): plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Elegir un libro de la colección de 5etools sin salir de Roll2Go (o subir un archivo JSON), revisar qué trae, guardarlo en un libro propio y volver a importarlo sin perder nada.

**Architecture:** La conversión es un módulo puro que comparten la consola y la web. El servidor convierte dos veces el mismo archivo: al analizar, sin escribir, y al guardar, donde otro módulo puro decide qué cambia (`planUserImport`). Las copias de elementos oficiales se resuelven con una colección nueva, `ImportBase`, que no sirve ninguna ruta. La colección une los libros oficiales, que salen de `ImportBase`, con los de la comunidad y Unearthed Arcana, que el servidor descarga de los índices públicos de 5etools en GitHub. Todo lo que se escribe va al libro de destino; las listas de conjuros viajan en la clase y se unen al leer.

**Tech Stack:** Next.js 16.3, React 19, TypeScript, Mongoose 9, Vitest 4, `node:zlib` y `CompressionStream`. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-libros-propios-design.md` (secciones «Etapa 2», «Etapa 3» y «Pendientes de la etapa 1»)

## Global Constraints

- Leer la guía de `node_modules/next/dist/docs/` antes de tocar rutas, páginas o caché.
- Rama `feat/importar-5etools`. Commits en español, solo con los archivos de la tarea, terminados en `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Nunca se añaden al commit `public/assets/icons/sheet/UI/level-up.svg`, `.impeccable/review/`, `.playwright-mcp/`, datos de 5etools ni archivos de la comunidad. Las pruebas usan muestras pequeñas inventadas.
- **Ninguna importación web escribe fuera del libro de destino** (`Book` y `BookEntry` de ese id), que es siempre de quien importa.
- El servidor nunca acepta datos ya convertidos: al analizar y al guardar recibe el archivo, o la ruta de la colección, y convierte él.
- Solo se descarga de `https://raw.githubusercontent.com/TheGiddyLimit/{homebrew,unearthed-arcana}/master/`, y solo rutas que estén en sus índices. No se envía ningún dato del usuario.
- Límites: 8 MB de JSON, también descomprimido; 6000 elementos; 80 niveles de anidamiento; 64 millones de caracteres copiados al resolver `_copy` y `_versions`; 50 libros; 3000 entradas por libro. Nombre de 120 caracteres, clave de 200, descripción de 50 000.
- Un libro con algo importado es siempre `private`; lo impone el servidor.
- `_meta.edition`: `one` → 2024, `classic` → 2014; si falta, se propone 2014.
- Solo D&D 5.5 (`dnd-2024`). El texto importado queda en su idioma (`nameEs` vacío).
- `ImportBase` se llena en la base de datos del autor **solo con su permiso**, después de una simulación.
- Aspecto de Roll2Go: `PageHeader`, `formStyles.ts`, sin bandas ni marrones.
- En cada tarea, sus pruebas. Al final, a la vez: `npx vitest run --shard=1/2`, `npx vitest run --shard=2/2`, `npx tsc --noEmit` y `npx eslint app lib tests scripts`.

## Review Focus

1. Un archivo preparado para hacer daño (bomba gzip, anidamiento enorme, miles de copias de un elemento grande): error claro, sin tumbar el servidor (tareas 2 y 5).
2. El guardado se corta a la mitad o se pulsa dos veces: el libro sigue privado, y repetir lo completa sin duplicar (tarea 6).
3. Se reimporta un archivo cuando un personaje usa algo que ya no viene o que el usuario editó: la ficha sigue igual (tarea 6).
4. Una clase importada con lista propia: sus conjuros oficiales salen en el creador, al subir de nivel, en las dotes y en las páginas, pero solo a quien puede usar ese libro (tarea 4).
5. Un archivo que solo trae una subclase de una clase oficial: se importa y se puede elegir con esa clase (tareas 2 y 3).

## Ajustes respecto al diseño

- **La etapa 3 (lista pública) se hace junto con la 2**, a petición del autor: explorar la colección pasa a ser la forma principal y subir un archivo queda como alternativa. Se añaden los Unearthed Arcana (107 archivos), que Plutonium también ofrece.
- **Los libros oficiales también salen en la lista**, a petición del autor, porque los libros por defecto se retirarán más adelante y solo quedará el SRD 5.2. Ninguna pieza del importador depende de ellos: las copias y los libros oficiales salen de `ImportBase`.
- **El origen se guarda antes que las entradas**, marcado como incompleto, y se completa al final. El diseño lo ponía después, pero entonces el libro podría hacerse público a mitad de una importación.
- **Las copias se buscan también por clase, nivel y subclase.** Hoy se busca solo por nombre y fuente, y en los datos de 5etools 582 rasgos y subclases repiten los de otro: se podría copiar el equivocado.
- **Los cambios de una copia que el conversor no aplica** (sustituir texto, plantillas de monstruo…) se avisan en la revisión; el elemento entra con el texto de su base.

---

### Task 1: Pendientes de la etapa 1

**Files:**
- Modify: `lib/rules/catalog/types.ts`, `lib/rules/dnd2024/optionFilters.ts`, `lib/rules/catalog/{backgroundRows,featRows,itemRows}.ts`, `lib/server/catalog/catalog.ts`, `app/components/characters/creator/{CharacterCreator,OptionCards,RuleSelect}.tsx`, `lib/server/books/bookUsage.ts`, `app/components/systems/{BookForm,DeleteBook}.tsx`, `app/(main)/systems/[system]/books/[book]/page.tsx`
- Test: `tests/rules/{backgroundRows,featRows}.test.ts`, `tests/server/{catalog,bookUsage}.test.ts`

**Interfaces:**
- Produces: `EntryOption.edition?: BookEdition`, puesta por `catalog.ts` solo en entradas de libros con `edition`; `entryIs2024(e: { ref: Ref; edition?: BookEdition }): boolean`, que usa `edition` y, si falta, la clave. Sustituye a `isEdition2024(e.ref.key)` en filas y tarjetas.
- Produces: `removeBook` y `removeBookEntry` devuelven también `dependents: number` (entradas de otros libros cuyo `parent.book` es este).

- [ ] **Step 1: Pruebas que fallan**

```ts
it("la edición de una entrada propia es la de su libro", () => {
  const ref = { book: "b", key: "feat:x|casa" };
  expect(entryIs2024({ ref, edition: "2024" })).toBe(true);
  expect(entryIs2024({ ref, edition: "2014" })).toBe(false);
  expect(entryIs2024({ ref: { book: "p", key: "feat:alert|xphb" } })).toBe(true);
});
```

En `bookUsage.test.ts`:
  - «borrar un rasgo de una clase en uso cuenta a quien usa la clase»: con `character("class:a")`, borrar `classFeature:r` (padre `class:a`) devuelve `{ superseded: true, characters: 1 }`.
  - «si otro libro depende de la entrada, no se borra»: `BookEntry.countDocuments` con `{ "parent.book": BOOK, "parent.key": { $in: keys }, book: { $ne: BOOK } }` da 1 → `superseded: true, characters: 0, dependents: 1`.
  - «si otro libro depende del libro, se archiva»: `dependents: 1` → `archived: true`.

En `catalog.test.ts`: «los resúmenes recortan la descripción a 300 caracteres y se piden de 100 en 100 libros»: con 150 ids hay dos consultas `Book.find`, y ninguna descripción pasa de 300.

- [ ] **Step 2:** `npx vitest run tests/rules/backgroundRows.test.ts tests/rules/featRows.test.ts tests/server/catalog.test.ts tests/server/bookUsage.test.ts`. Expected: FAIL en las nuevas.
- [ ] **Step 3: Implementar.** Para contar el uso de una entrada se suman las claves de sus antecesores (`parent` hacia arriba, en el mismo libro); lo que se borra sigue siendo ella y lo que cuelga de ella. La página del libro lee la descripción entera del propio `Book`, no del resumen. `GET /usage` devuelve también `dependents`, y la ventana dice «Otro de tus libros depende de él: se archivará».
- [ ] **Step 4:** `BookForm` con contenido y sin edición no marca ninguna y muestra «Elige la edición; después no se podrá cambiar.».
- [ ] **Step 5:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit`: sin errores.
- [ ] **Step 6: Commit** `fix(libros): edición por libro y borrado que cuenta lo que depende de cada entrada`

### Task 2: Conversión compartida

**Files:**
- Create: `lib/rules/import/brew.ts`, `lib/rules/import/bases.ts`, `lib/rules/import/limits.ts`
- Modify: `lib/rules/import/homebrew.ts` (`itemGroup`, `backgroundFluff`), `lib/rules/import/normalize.ts` (`resolveCopy`, `skillNames`, `extraSpells`), `lib/rules/types.ts` y `lib/rules/schemas.ts` (`ClassData.extraSpells?: Ref[]`)
- Test: `tests/rules/importBrew.test.ts`, `tests/rules/normalize.test.ts`

**Interfaces:**
- Produces, en `limits.ts`: `IMPORT_LIMITS` y `checkBrewShape(value: unknown): string | null` (mensaje en español o `null`), con un recorrido iterativo que no desborda la pila.
- Produces, en `bases.ts`: `type BaseProp` (`race`, `subrace`, `background`, `feat`, `item`, `itemGroup`, `baseitem`, `spell`, `class`, `subclass`, `classFeature`, `subclassFeature`, `optionalfeature`, `monster`, `action`, `condition`, `disease`, `language`); `baseLookup(raw): string` (`nombre|fuente` en minúsculas); `baseKey(prop, raw): string` (con clase, nivel y subclase si los tiene); `neededBases(items: { prop: BaseProp; raw: unknown }[]): { prop: BaseProp; lookup: string }[]`, sin repetir; `rawFilesFrom(bases: { prop: BaseProp; data: unknown }[]): RawFiles`.
- Produces, en `brew.ts`:

```ts
export type BrewSourceInfo = { id: string; name: string; authors: string[]; url: string };
export type ImportUnit = {
  key: string; kind: EntryKind; name: string; source: string;
  /** Rasgos, legados… que entran con ella. */
  children: string[];
  /** Clase, subclase o especie que necesita y que no está en ella misma. */
  requires: string | null;
  notes: string[];
};
export type ConvertedBrew = {
  sources: BrewSourceInfo[]; edition: BookEdition | null;
  units: ImportUnit[]; entries: Map<string, NormalizedEntry>;
  problems: { name: string; kind: string; reason: string }[];
  ignored: { label: string; count: number }[];
};
export function convertBrew(brew: Homebrew, bases: RawFiles): ConvertedBrew;
```

- [ ] **Step 1: Pruebas que fallan**, con un archivo pequeño escrito en la prueba (una clase con dos rasgos y `classSpells`, una subclase del Guerrero oficial, una especie con legado, una dote, un monstruo con `_copy` y una aventura):
  - Una unidad por clase, subclase, especie, dote y monstruo; los rasgos y legados van en `children` y no son unidades.
  - La subclase del Guerrero tiene `requires: "class:fighter|phb"`; la de la clase del archivo, la clave de esa clase.
  - Un rasgo suelto de una clase oficial va a `problems` con «Añade un rasgo a una clase que ya existe, y eso no se puede importar.».
  - `ignored` contiene `{ label: "Aventuras", count: 1 }`; una propiedad desconocida se cuenta en «Otros».
  - Dos fuentes en un archivo: las unidades llevan su `source` y los enlaces entre ambas funcionan. Las fuentes no declaradas en `_meta` salen de los propios elementos.
  - `_meta.edition` `one`, `classic` y ausente dan `"2024"`, `"2014"` y `null`.
  - Una copia sin base da «Es una copia de Goblin (MM), que no está en Roll2Go.»; con base se convierte.
  - `_mod` con `replaceTxt`, o `_templates`, añade la nota «Copia con cambios que Roll2Go no aplica: revisa su texto.».
  - La clase lleva en `data.extraSpells` sus `classSpells`, y `skills.from` tiene las 18 habilidades si su bloque es `any`.
  - Nombre, clave o descripción por encima del límite: `problems`, no se recortan.

```ts
it("una copia toma el rasgo de su clase y nivel, no el primero con ese nombre", () => {
  const f = (className: string, level: number, text: string) => ({ name: "Spellcasting", source: "PHB", className, classSource: "PHB", level, entries: [text] });
  const copy = { name: "Mine", source: "X", _copy: { name: "Spellcasting", source: "PHB", className: "Cleric", classSource: "PHB", level: 1 } };
  expect(resolveCopy(copy, [f("Bard", 1, "bardo"), f("Cleric", 1, "clérigo")])).toMatchObject({ entries: ["clérigo"] });
});
it("un archivo desmedido se rechaza sin desbordar", () => {
  let deep: unknown = "x";
  for (let i = 0; i < 100_000; i++) deep = [deep];
  expect(checkBrewShape({ feat: [{ entries: deep }] })).toMatch(/anidado/);
  expect(checkBrewShape({ feat: Array(6001).fill({}) })).toMatch(/6000/);
  expect(checkBrewShape([])).toMatch(/5etools/);
});
```

  - «El presupuesto de copias»: mil copias de una base de 100 000 caracteres terminan en error «El archivo es demasiado complejo.» y no en mil copias.

- [ ] **Step 2:** `npx vitest run tests/rules/importBrew.test.ts tests/rules/normalize.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** `resolveCopy` compara cada campo de identidad que traiga `_copy` (`className`, `classSource`, `level`, `shortName`, `subclassShortName`, `subclassSource`, `raceName`, `raceSource`). `convertBrew` llama a `normalizeAll` una vez por fuente y junta los resultados. El presupuesto se calcula antes de convertir, sumando el tamaño de cada base por las copias y versiones que la usan.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. Comparar la conversión oficial antes y después con `npm run import:5etools -- --data <carpeta> --source <sigla> --dry-run` para `XPHB`, `PHB` y `TCE`: mismos totales y errores, o menos errores.
- [ ] **Step 5: Commit** `feat(importar): conversión de archivos de 5etools compartida entre consola y web`

### Task 3: Bases y enlaces

**Files:**
- Create: `lib/models/ImportBase.ts`, `lib/server/books/importBases.ts`, `lib/server/books/importLinks.ts`, `scripts/load-import-bases.ts`
- Modify: `package.json` (`load:import-bases`), `scripts/import-5etools.ts` (usa `convertBrew` para `--homebrew` y `extraSpells` como la web, sin tocar conjuros de otros libros)
- Test: `tests/server/importBases.test.ts`, `tests/server/importLinks.test.ts`

**Interfaces:**
- Consumes: `neededBases`, `baseLookup`, `baseKey`, `rawFilesFrom` (tarea 2).
- Produces: `ImportBase` `{ prop, lookup, key, source, data }`, con índice único `{ prop, key }` e índices `{ prop, lookup }` y `{ source }`. Guarda también las presentaciones de clases y trasfondos y, en cada conjuro, sus clases (de `spells/sources.json`). `loadBases(brew: Homebrew): Promise<RawFiles>`.
- Produces: `ImportSource` `{ source, name, published, edition, kinds }`, un documento por libro oficial con algo que importar (nombre y fecha de `books.json` y `adventures.json`; sin nombre, la sigla; edición con `isBook2024`), y `loadOfficial(source: string): Promise<Homebrew | null>`.
- Produces: `linkTargets(userId: string, bookId: string | null, keys: string[]): Promise<Map<string, Ref>>`, que busca en el libro de destino, después en los oficiales de D&D 5.5 y después en los demás libros propios no archivados. `linkEntry(e: NormalizedEntry, opts: { bookId: string; own: Set<string>; targets: Map<string, Ref> }): { data: unknown; parent: Ref | null }`.

- [ ] **Step 1: Pruebas que fallan**
  - `loadOfficial`: reúne todo lo de esa fuente y nada de otra; una sigla desconocida da `null`. Convertir el resultado da las mismas claves que `normalizeAll` con los archivos de los que salió.
  - `loadBases`: pide solo lo que nombra el archivo; si la base es otra copia, pide también la suya; se detiene a las 10 vueltas y no repite consultas; un objeto se busca en `item`, `itemGroup` y `baseitem`.
  - `linkTargets`: el libro de destino gana al oficial y este a otro propio; nunca busca en libros ajenos (el filtro lleva `owner: null` o `owner: userId`).
  - Un conjuro sin fuente se enlaza por nombre y, a igual nombre, al de 2024; se pide con las siglas oficiales, sin leer todo el catálogo.
  - `linkEntry`: el padre de una subclase del Guerrero apunta al libro oficial; el de un rasgo, al de destino.
- [ ] **Step 2:** `npx vitest run tests/server/importBases.test.ts tests/server/importLinks.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** El script lee `--data`, admite `--dry-run` y no escribe con él; informa de cuántos elementos hay de cada tipo, el tamaño y qué crea, cambia o quita. Escribe en lotes de 500 y se puede repetir.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. Después `npm run load:import-bases -- --data <carpeta> --dry-run`. Expected: unos 13 000 elementos de menos de 185 fuentes, por debajo de 25 MB, sin escribir nada.
- [ ] **Step 5: Commit** `feat(importar): bases oficiales para las copias y enlaces entre libros`

### Task 4: Listas de conjuros que viajan con la clase

**Files:**
- Create: `lib/rules/catalog/classSpellLists.ts`
- Modify: `lib/server/catalog/catalog.ts`, `lib/server/characters/{characterAccess,creation,levels,sheetEdits,foundryPush}.ts`, `lib/server/chat/assistantContext.ts`, y las rutas de entradas y de conjuros que muestran las clases de un conjuro
- Test: `tests/rules/classSpellLists.test.ts`, `tests/server/catalog.test.ts`

**Interfaces:**
- Produces: `extraListsOf(classes: { identifier: string; data: ClassData }[]): Map<string, string[]>` (conjuro `libro:clave` → identificadores de clase) y `withExtraLists<T extends { ref: Ref; data: unknown }>(entries: T[], lists: Map<string, string[]>): T[]`, que añade esos identificadores a `data.classes` sin repetir y sin modificar el original.
- Produces, en `catalog.ts`: `getEntriesIn(refs: Ref[], books: string[]): Promise<CatalogEntry[]>`; `listSpells` y `resolveRef` ya devuelven las listas unidas.

- [ ] **Step 1: Pruebas que fallan**

```ts
it("la clase importada añade su lista a los conjuros, sin tocarlos", () => {
  const spell = { ref: { book: "phb", key: "spell:light|xphb" }, data: { classes: ["wizard"] } };
  const lists = extraListsOf([{ identifier: "blood-hunter", data: { extraSpells: [spell.ref] } as ClassData }]);
  expect(withExtraLists([spell], lists)[0].data).toEqual({ classes: ["wizard", "blood-hunter"] });
  expect(spell.data.classes).toEqual(["wizard"]);
});
```

  En `catalog.test.ts`: `listSpells(["phb", "mio"])` incluye la lista nueva y `listSpells(["phb"])` no; `resolveRef` igual.

- [ ] **Step 2:** `npx vitest run tests/rules/classSpellLists.test.ts tests/server/catalog.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Las listas de un conjunto de libros se guardan en caché con `cachedList`, así que se renuevan al cambiar el libro. Quien valida elecciones (crear, subir de nivel, editar conjuros) usa `resolveRef` o `getEntriesIn` con los libros del personaje.
- [ ] **Step 4:** Repetir el paso 2 y `npx vitest run tests/api tests/dnd2024/levels tests/dnd2024/spells`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(conjuros): la lista de una clase importada se une al leer`

### Task 5: Analizar un archivo

**Files:**
- Create: `lib/shared/bookImport.ts` (tipos de la revisión), `lib/rules/import/userPlan.ts`, `lib/server/books/importInput.ts`, `lib/server/books/bookImport.ts`, `app/api/books/import/analyze/route.ts`
- Test: `tests/rules/userPlan.test.ts`, `tests/server/importInput.test.ts`, `tests/server/bookImport.test.ts`

**Interfaces:**
- Consumes: `convertBrew`, `loadBases`, `linkTargets`.
- Produces: `readBrewFile(form: FormData): Promise<Result<{ brew: Homebrew; fileName: string }>>`; acepta el archivo tal cual o en gzip (`gunzip` con `maxOutputLength`).
- Produces, en `userPlan.ts`: `entryHash(e: NormalizedEntry): string` (SHA-256 del contenido con las propiedades ordenadas, antes de enlazar) y

```ts
export type UnitState = "new" | "changed" | "conflict" | "same" | "blocked";
export type StoredEntry = { key: string; superseded: boolean; origin?: { source: string; hash: string; edited?: boolean; replaced?: boolean } };
export function planUserImport(o: {
  converted: ConvertedBrew; stored: StoredEntry[]; available: (key: string) => boolean;
  selected: ReadonlySet<string> | null; useNew: ReadonlySet<string>;
}): { states: Map<string, UnitState>; write: NormalizedEntry[]; replace: string[]; skipped: string[] };
```

- Produces: `ImportPreview` `{ fileName, sources, edition, books: { id, name, edition, visibility }[], officialSource: string | null, units: (ImportUnit & { state: UnitState; checked: boolean; reason?: string })[], problems, ignored, missing: number }` y `analyzeImport(userId, form): Promise<Result<{ preview: ImportPreview }>>`. El formulario lleva `file` y `bookId` (vacío si es nuevo).

- [ ] **Step 1: Pruebas que fallan**
  - `userPlan.test.ts`, una por fila de la tabla «Volver a importar» del diseño: nueva → se escribe; cambia sin editar → se escribe; cambia y editada → `conflict`, y solo se escribe si está en `useNew`; igual → nada; ya no viene → `replace`, nunca se borra; vuelve a venir → se escribe y deja de estar sustituida.
  - Una clase se compara con sus rasgos: si solo cambia un rasgo, la unidad es `changed`.
  - Lo desmarcado va a `skipped`; si ya estaba en el libro, no se toca ni se marca como sustituido.
  - Un elemento cuya clave ya está en un libro por defecto lleva la nota «Ya está en Roll2Go» y sale sin marcar, pero se puede marcar. Lo que depende de él se enlaza a ese libro y no queda bloqueado.
  - Una subclase cuya clase no está en el archivo ni disponible es `blocked`. Si su clase está en el archivo sin marcar, `planUserImport` no la escribe.
  - Las entradas de otra fuente o hechas a mano en el mismo libro no se tocan nunca. Una clave que ya usa otra fuente queda `blocked`.
  - `importInput.test.ts`: JSON normal y gzip; no es JSON; más de 8 MB; gzip pequeño que descomprime más de 8 MB; archivo vacío. Cada uno con su mensaje.
  - `bookImport.test.ts`: analizar no llama a ninguna escritura; un `bookId` ajeno, archivado o de otro sistema da 404; un libro de otra edición da error; un archivo sin nada importable lo dice; una fuente oficial llena `officialSource`; lo que se dejó sin marcar la vez anterior sale con `checked: false`.
- [ ] **Step 2:** `npx vitest run tests/rules/userPlan.test.ts tests/server/importInput.test.ts tests/server/bookImport.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** La ruta exige sesión y limita a 40 análisis por hora (`book_import_analyze`). Un fallo al convertir responde 400 con «No se ha podido leer este archivo.», sin detalles internos.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit`: sin errores.
- [ ] **Step 5: Commit** `feat(importar): analizar un archivo de 5etools sin guardar nada`

### Task 6: Guardar y volver a importar

**Files:**
- Create: `app/api/books/import/route.ts`
- Modify: `lib/models/BookEntry.ts` (`origin: { source, hash, edited, replaced }`), `lib/models/Book.ts` (`importing: Date`), `lib/server/books/{bookImport,books}.ts`
- Test: `tests/server/bookImport.test.ts`, `tests/server/books.test.ts`

**Interfaces:**
- Consumes: `planUserImport`, `linkEntry`.
- Produces: `saveImport(userId, form): Promise<Result<{ id: string; written: number; replaced: number }>>`. El formulario lleva `file`, `bookId`, `name`, `edition`, `selected` y `useNew` (listas JSON de claves). `Book.imports[]`: `{ source, name, authors, url, fileName, date, skipped, complete }`, una por fuente.

- [ ] **Step 1: Pruebas que fallan**
  - Libro nuevo: privado, con su edición, autores en `license.attribution` y enlace solo si es `http` o `https`. Nombre propuesto, el de la fuente. Con 50 libros, error.
  - **«Nada se escribe fuera del libro de destino»:** todas las escrituras de `BookEntry` llevan `book` igual al destino, y las de `Book`, su `_id` y `owner`.
  - El orden es: libro privado con `complete: false`, entradas, `complete: true`. Si fallan las entradas, el libro queda privado e incompleto, y repetir da el mismo resultado sin duplicar.
  - Un libro público pasa a privado antes de escribir la primera entrada.
  - Con `importing` de hace menos de 2 minutos responde 409 «Ya hay una importación en marcha en este libro.»; pasado ese tiempo, sigue. Al acabar o fallar se quita.
  - Más de 3000 entradas entre las que hay y las nuevas: error antes de escribir.
  - Claves de `selected` que no están en el archivo se ignoran; sin ninguna válida, error.
  - Lo que ya no viene queda `superseded: true` y `origin.replaced: true`, con sus datos intactos.
  - En `books.test.ts`: cambiar una entrada con `origin` la marca `edited`; una hecha a mano no gana `origin`.
- [ ] **Step 2:** `npx vitest run tests/server/bookImport.test.ts tests/server/books.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Escritura por lotes de 500 con `updateOne` y `upsert`, filtrando por `{ book, key }`. Límite de 20 por hora (`book_import`). Al terminar, también si falla a medias, `revalidateTag("book:<id>", { expire: 0 })`.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS.
- [ ] **Step 5: Commit** `feat(importar): guardar en un libro propio y volver a importar sin perder cambios`

### Task 7: Pantalla de importación

**Files:**
- Create: `app/(main)/systems/[system]/books/import/page.tsx`, `app/components/systems/import/{ImportWizard,ImportReview}.tsx`, `lib/shared/importSelection.ts`, `content/help/importar-5etools.md`
- Modify: `app/(main)/systems/[system]/books/page.tsx`, `app/(main)/systems/[system]/books/[book]/page.tsx`, `app/components/systems/BookForm.tsx`, `docs/explorar-y-biblioteca.md`, `content/help/libros-propios.md`
- Test: `tests/shared/importSelection.test.ts`, `tests/shared/help.test.ts`

**Interfaces:**
- Consumes: `ImportPreview` y las dos rutas.
- Produces, en `importSelection.ts` (puro): `toggleUnit(units, selected, key): Set<string>`, `filterUnits(units, q, kind)` y `selectionSummary(units, selected): { units: number; entries: number }`.

- [ ] **Step 1: Pruebas que fallan**
  - Marcar una subclase marca también su clase si viene en el archivo; desmarcar la clase desmarca sus subclases; lo `blocked` no se marca.
  - «Todos» actúa solo sobre lo filtrado; el buscador ignora tildes y mayúsculas.
  - El total cuenta rasgos y legados.
  - Ayuda: «¿Cómo importo un libro de 5etools?» → `importar-5etools`.
- [ ] **Step 2:** `npx vitest run tests/shared/importSelection.test.ts tests/shared/help.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar la página** (solo `dnd-2024` y con sesión; en otro sistema, 404).
  - Paso 1: archivo (botón o arrastrar) y destino, «Libro nuevo» o uno propio no archivado. El navegador lo comprime con `CompressionStream` y, si no existe, lo envía sin comprimir.
  - Paso 2: nombre y edición si el libro es nuevo; casillas por tipo con buscador; estado de cada elemento («Nuevo», «Cambia», «Lo has editado» con «Usar la nueva», «Igual»); «N elementos no se pueden importar» con sus motivos desplegables; lo ignorado en una línea.
  - Avisos cuando toque: fuente oficial, libro que pasará a privado, clave de otra fuente y «Los rasgos con mecánicas que la ficha no conoce llegan solo como texto.».
  - Botón «Importar N elementos», sin permitir un segundo envío; al acabar, la página del libro. Cambiar el destino vuelve a analizar.
  - Foco y lectores: el resultado del análisis se anuncia y el foco va a su título; los errores, con `role="alert"`.
- [ ] **Step 4:** Botón «Importar» junto a «Crear libro» en la lista, y en la página de un libro propio. La página muestra «Importado de NOMBRE, de AUTORES» con su enlace y, si quedó a medias, «La importación no terminó: vuelve a importar el mismo archivo.».
- [ ] **Step 5:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit` y `npx eslint app/components/systems "app/(main)/systems" lib/shared`: sin errores.
- [ ] **Step 6: Commit** `feat(importar): pantalla para subir, revisar e importar un archivo de 5etools`

### Task 8: Explorar la colección de 5etools

**Files:**
- Create: `lib/rules/import/collection.ts`, `lib/server/books/collection.ts`, `app/api/books/import/collection/route.ts`, `app/components/systems/import/CollectionBrowser.tsx`
- Modify: `lib/server/books/{importInput,bookImport}.ts`, `lib/models/Book.ts` (comentario de `imports[]`), `lib/shared/bookImport.ts`, `app/components/systems/import/ImportWizard.tsx`, `app/(main)/systems/[system]/books/[book]/page.tsx`, `content/help/importar-5etools.md`
- Test: `tests/rules/collection.test.ts`, `tests/server/collection.test.ts`, `tests/server/bookImport.test.ts`

**Interfaces:**
- Consumes: `analyzeImport`, `saveImport`, `ImportWizard`.
- Produces, en `lib/rules/import/collection.ts` (puro):

```ts
export type CollectionRepo = "official" | "homebrew" | "unearthed-arcana";
/** `path`: `official:XPHB` o `repo:carpeta/Autor; Título.json`, su identificador en toda la web. */
export type CollectionItem = { path: string; name: string; authors: string; sources: string[]; edition: BookEdition; kinds: EntryKind[]; updatedAt: number | null };
export function joinIndexes(repo: Exclude<CollectionRepo, "official">, ix: { sources: unknown; props: unknown; meta: unknown; timestamps: unknown }): CollectionItem[];
export function filterCollection(items: CollectionItem[], f: { q: string; kind: EntryKind | ""; edition: BookEdition | ""; repo: CollectionRepo | "" }): CollectionItem[];
```

- Produces, en `lib/server/books/collection.ts`: `listCollection(): Promise<{ items: CollectionItem[]; communityDown: boolean }>` y `openBrew(path: string): Promise<Result<{ brew: Homebrew; fileName: string; hash: string }>>`.
- El formulario de analizar y guardar admite `path` en lugar de `file`; `ImportPreview` gana `hash: string` y al guardar se devuelve. `Book.imports[]` gana `path` y `updatedAt`.

- [ ] **Step 1: Pruebas que fallan**
  - `joinIndexes`: «Autor; Título.json» se separa en autor y nombre; sin «;», el autor queda vacío; `e: 1` es 2024 y lo demás, 2014. Solo salen los archivos con algún tipo que Roll2Go importa: uno que solo trae una aventura no sale. Un índice con otra forma no rompe la lista: esa parte se omite.
  - `filterCollection`: busca por nombre, autor o sigla, sin tildes ni mayúsculas, y combina los filtros.
  - `openBrew("official:XPHB")` lee `ImportBase` y no hace ninguna petición; una sigla que no existe da 404.
  - `openBrew` de los otros dos repositorios: rechaza sin descargar una ruta que no está en el índice, `../`, una dirección completa y otro repositorio; codifica espacios, `;`, `#` y `&`; no sigue redirecciones; corta a los 8 MB aunque la cabecera no diga el tamaño, y a los 15 segundos. Cada caso con su mensaje.
  - La petición a GitHub no lleva cookies, ni usuario, ni ninguna cabecera con datos de Roll2Go.
  - `_meta.dependencies`: las fuentes que están en la colección se descargan como bases, con 5 como máximo y dentro de los mismos límites de tamaño en total; sus elementos no aparecen como unidades.
  - Guardar con un `hash` distinto responde 409 «Este libro ha cambiado desde que lo revisaste: revísalo otra vez.», sin escribir nada.
  - Si GitHub no responde, `listCollection` devuelve los oficiales con `communityDown: true`, y ese fallo no se guarda en caché.
- [ ] **Step 2:** `npx vitest run tests/rules/collection.test.ts tests/server/collection.test.ts tests/server/bookImport.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Los índices de los dos repositorios se piden a la vez y la lista ya unida se guarda en caché un día. La ruta exige sesión y responde la lista entera sin lo que no se usa; el navegador filtra. Las descargas cuentan en los límites por hora de las tareas 5 y 6.
- [ ] **Step 4: Pantalla.** Dos pestañas: «Explorar la colección», abierta por defecto, y «Subir un archivo».
  - Buscador y filtros de tipo de contenido, edición y colección («Oficiales», «Comunidad» o «Unearthed Arcana»); 30 por página con `Pagination`. Los filtros quedan en la dirección.
  - Cada fila: nombre, autor, tipos que trae, edición y fecha; «Ya lo tienes» si está en un libro propio. Al elegirla se analiza y sigue la misma revisión.
  - Aviso fijo: «El contenido se importa en su idioma, casi siempre inglés.». Un oficial que ya está por defecto lleva la etiqueta «Ya está en Roll2Go», pero se puede elegir.
  - Con `communityDown`: «Ahora mismo solo se pueden ver los libros oficiales. Puedes subir un archivo.».
  - En la página de un libro importado de la colección, solo para su autor: «Hay una versión nueva» con «Revisar cambios», que lleva a la revisión con ese libro como destino. Nunca se actualiza solo.
- [ ] **Step 5:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit`: sin errores.
- [ ] **Step 6: Commit** `feat(importar): explorar la colección de 5etools sin descargar archivos`

### Task 9: Comprobación completa

- [ ] **Step 1:** Las cuatro comprobaciones de «Global Constraints», a la vez. Expected: todo en verde.
- [ ] **Step 2: Muestra real en local.** Convertir unos 60 archivos públicos descargados fuera del repositorio, con las bases leídas de la carpeta de 5etools. Expected: no más de 53 errores entre unos 6800 elementos, ninguno sin motivo legible y ningún archivo por encima de 1 segundo. Borrar la muestra.
- [ ] **Step 3: Pedir permiso al autor** y cargar `ImportBase` con `npm run load:import-bases -- --data <carpeta>`. Repetirlo con `--dry-run`: 0 cambios.
- [ ] **Step 4: En el navegador**, con la sesión que abra el autor y su permiso para crear un libro y un personaje de prueba:
  - Importar una clase con subclases y lista propia, y una subclase de una clase oficial.
  - Crear un personaje con esa clase, elegir sus conjuros, subirlo de nivel y exportarlo.
  - Elegir un libro oficial, uno de la comunidad y un Unearthed Arcana en «Explorar la colección», con buscador y filtros.
  - Reimportar el mismo archivo (todo «Igual») y uno modificado.
  - Compartir el libro en «prueba»; archivarlo y recuperarlo con el personaje usándolo.
  - Ordenador y móvil. Al final se borra todo lo creado.
- [ ] **Step 5:** Revisión final independiente con «Review Focus» y las decisiones tomadas; corregir lo importante con prueba previa. Preguntar antes de unir.
