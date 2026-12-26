# Libros propios, etapa 4 (formularios sencillos): plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear, editar y borrar a mano conjuros, equipo, criaturas y trasfondos en un libro propio, también los importados, y que la ficha los use como los de cualquier libro.

**Architecture:** Cada tipo tiene un módulo puro con dos funciones: de los datos guardados a los campos del formulario, y de los campos a los datos. El navegador usa la primera para rellenar el formulario; el servidor usa la segunda, así que nunca acepta datos ya montados. Una sola página, una sola API y una sola carcasa de formulario sirven a los cuatro tipos. Las etapas 5 y 6 añadirán los suyos al mismo registro.

**Tech Stack:** Next.js 16.3, React 19, TypeScript, Mongoose 9, Vitest 4. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-23-libros-propios-design.md` (sección «Etapas 4 a 6. Formularios»). Campos de referencia: capturas del PDF `Libreria.pdf` del autor (criatura, hechizo, trasfondo y equipo).

## Global Constraints

- Leer la guía de `node_modules/next/dist/docs/` antes de tocar rutas, páginas o caché.
- Rama `feat/libros-formularios`. Commits en español, solo con los archivos de la tarea, terminados en `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Nunca se añaden al commit `public/assets/icons/sheet/UI/level-up.svg`, `.impeccable/review/`, `.playwright-mcp/` ni datos de 5etools.
- Solo D&D 5.5 (`dnd-2024`), y solo en libros propios sin archivar.
- El servidor convierte los campos y valida el resultado con `validateEntryData`. Los errores vuelven por campo (`{ errors }`, 400).
- **Ida y vuelta:** para cualquier dato válido `d`, convertirlo a campos y de vuelta sin tocar nada da exactamente `d`. Lo que el formulario no enseña se conserva, y un valor que no ha cambiado nunca da error.
- Una clave (`key`) no cambia nunca, tampoco al cambiar el nombre: los personajes siguen enlazados.
- Límites: nombre 120; descripción 50 000 (BBCode, sin HTML); textos cortos 300; 60 bloques por criatura; 6 opciones de equipo con 30 elementos; 100 sugerencias por lista; 3000 entradas por libro; 300 escrituras por hora; imágenes de 2 MB en PNG, JPEG o WebP.
- Distancias en pies o metros según el ajuste del usuario, nunca las dos; se guardan como hoy.
- Listas cerradas para lo que la ficha entiende; texto libre para lo demás.
- Aspecto de Roll2Go: `PageHeader`, `formStyles.ts`, sin bandas ni marrones. Todo manejable con teclado y sin desbordar a 375 px.
- Escribir en la base de datos del autor para probar, solo con su permiso; lo creado se borra al terminar.
- En cada tarea, sus pruebas. Al final, a la vez y con `--maxWorkers=50%`: las dos mitades de `npx vitest run --shard`, `npx tsc --noEmit` y `npx eslint app lib tests scripts`.

## Review Focus

1. Se abre y se guarda sin cambios un elemento importado con datos raros (alcance «Personal (muro de 18 metros)», CA especial, dados «1d8 + 1d6»): nada se pierde ni se bloquea (tareas 1, 4, 5 y 6).
2. Dos pestañas editan lo mismo, o se reimporta mientras se edita: la segunda recibe un aviso y no pisa a la primera (tarea 2).
3. Un trasfondo cita un objeto o una dote de otro libro privado del autor: los jugadores de la campaña no podrían verlo, así que no se ofrece ni se acepta (tarea 6).
4. Se escribe en español un objeto que se lleva puesto («Capa del zorro»): se puede equipar, aunque la ficha hoy reconozca la ropa por su nombre en inglés (tarea 4).
5. Se cambia el nombre o se borra un conjuro que un personaje tiene preparado: la ficha sigue funcionando (tareas 2 y 3).

## Ajustes respecto al diseño

- **Las sugerencias del trasfondo se eligen o se tiran en la pestaña Trasfondo de la ficha**, no en el creador. Es donde ya se escriben personalidad, ideales, vínculos y defectos, y donde lo enseña el PDF. El creador no pide hoy esos campos.
- **Conjuros, equipo y trasfondos estrenan página propia dentro del libro.** Las criaturas usan la suya del Bestiario, con «Editar» y «Borrar» para su autor.
- **No se crean** los campos del PDF que la ficha no usa: «Prerrequisito» y «Descripción corta» del conjuro (el resumen sale de la descripción), «Efecto con éxito en la salvación», y «Objetivo» y «Etiquetas» del equipo. Se escriben en la descripción.
- **La «Ranura de equipo» del PDF** se reduce a «Se lleva puesto»: Roll2Go no limita por ranuras.
- **«Categoría» de la criatura** no se pregunta: ya se deduce de su tipo. El «Subtipo» se guarda en `tags`.
- Lo escrito a mano se guarda como texto en español (`nameEs`, `descriptionEs`), para que no lleve la marca de «sin traducir». Al editar algo importado se conserva el original en inglés.

---

### Task 1: Contrato de los formularios y conjuros

**Files:**
- Create: `lib/rules/entries/{form,spellForm}.ts`
- Test: `tests/rules/entryForms.test.ts`, `tests/rules/spellForm.test.ts`

**Interfaces:**
- Produces, en `form.ts`:

```ts
export type FormErrors = Record<string, string>; // clave: nombre del campo, o "traits.2.name" en las listas
export type EntryForm<K extends EntryKind, F> = {
  fields(data: EntryData[K] | null, ctx: { edition: BookEdition }): F;   // null: elemento nuevo
  data(fields: unknown, prev: EntryData[K] | null, ctx: { edition: BookEdition }): { ok: true; data: EntryData[K] } | { ok: false; errors: FormErrors };
};
export const FORM_KINDS = ["spell"] as const; // las tareas 4 a 6 añaden "item", "monster" y "background"
export type FormKind = (typeof FORM_KINDS)[number];
export const isFormKind: (k: string) => k is FormKind;
export const ENTRY_FORMS: { [K in FormKind]: EntryForm<K, unknown> };
export const DICE: RegExp; // «8d6», «2d8+4», «1d10 + 2d6»
```

- Produces, en `spellForm.ts`: `spellForm: EntryForm<"spell", SpellFields>` y

```ts
export type SpellFields = {
  level: number; school: string; ritual: boolean;
  time: { unit: "action" | "bonus" | "reaction" | "minute" | "hour" | "text"; amount: number; text: string }; // text: condición de la reacción, o el texto libre
  range: { kind: "self" | "touch" | "feet" | "miles" | "sight" | "unlimited" | "special" | "text"; amount: number; text: string; area: { shape: SpellAreaShape; feet: number } | null };
  verbal: boolean; somatic: boolean; material: string | null; // "": material sin detallar
  duration: { kind: "instant" | "timed" | "permanent" | "trigger" | "special" | "text"; amount: number; unit: "round" | "minute" | "hour" | "day"; text: string };
  concentration: boolean; attack: boolean; save: Ability | ""; damageTypes: string[]; damage: string; healing: string;
  scaling: { level: number; dice: string }[]; // solo trucos
  higherLevels: string; classes: string[]; tags: string[];
};
```

- [ ] **Step 1: Pruebas que fallan** en `spellForm.test.ts`

```ts
const make = (over: object) => spellForm.data({ ...spellForm.fields(null, ctx), school: "V", ...over }, null, ctx);

it("bola de fuego queda como la importada", () => {
  const r = make({ level: 3, range: { kind: "feet", amount: 150, text: "", area: { shape: "sphere", feet: 20 } }, verbal: true, somatic: true, material: "azufre", save: "dex", damageTypes: ["fire"], damage: "8d6" });
  expect(r).toMatchObject({ ok: true, data: {
    time: "1 acción", range: "45 metros (150 pies) (esfera de 6 metros)", components: "V, S, M (azufre)", duration: "Instantáneo",
    tags: ["Daño de fuego", "Salvación de Destreza", "Área: esfera"], damage: { dice: "8d6" },
  } });
  if (r.ok) expect(spellRangeParts(r.data.range)).toEqual({ range: "45 metros (150 pies)", area: { shape: "sphere", size: "6 m", name: "esfera" } });
});
it("reacción con condición y concentración", () => {
  expect(make({ time: { unit: "reaction", amount: 1, text: "cuando te impactan" }, duration: { kind: "timed", amount: 1, unit: "minute", text: "" }, concentration: true }))
    .toMatchObject({ data: { time: "1 reacción, cuando te impactan", duration: "Concentración, hasta 1 minuto", concentration: true, tags: ["Concentración"] } });
});
it("dice qué campo está mal", () => {
  expect(make({ level: 12, damage: "mucho" })).toEqual({ ok: false, errors: { level: expect.any(String), damage: expect.any(String) } });
  expect(make({ school: "Z", classes: ["x".repeat(81)] })).toMatchObject({ ok: false, errors: { school: expect.any(String), classes: expect.any(String) } });
});
it("solo los trucos escalan por nivel de personaje", () => {
  const scaling = [{ level: 5, dice: "2d10" }, { level: 11, dice: "3d10" }];
  expect(make({ level: 0, damageTypes: ["fire"], damage: "1d10", scaling })).toMatchObject({ data: { damage: { dice: "1d10", scaling } } });
  const r = make({ level: 1, damageTypes: ["fire"], damage: "1d10", scaling });
  expect(r.ok && r.data.damage).toEqual({ dice: "1d10" });
});
it("quitar el daño quita su dado y su etiqueta, y deja el resto en su orden", () => {
  const first = make({ level: 1, damageTypes: ["fire"], damage: "1d10", save: "dex", tags: ["Luz"] });
  if (!first.ok) throw new Error("datos no válidos");
  const prev = { ...first.data, tags: ["Luz", "Daño de fuego", "Salvación de Destreza"] };
  const r = spellForm.data({ ...spellForm.fields(prev, ctx), damageTypes: [], damage: "" }, prev, ctx);
  expect(r.ok && [r.data.tags, r.data.damage]).toEqual([["Luz", "Salvación de Destreza"], undefined]);
});
```

En `entryForms.test.ts`, la ida y vuelta, para cada `FormKind`:
  - con todas las entradas de ese tipo de `buildCatalog()`: `expect(form.data(form.fields(d, ctx), d, ctx)).toEqual({ ok: true, data: d })`, también tras pasar los campos por `JSON.parse(JSON.stringify())`;
  - con una entrada inventada de textos raros por tipo; en conjuros: `time: "1 acción o 1 minuto"`, `range: "Personal (muro de 18 metros)"`, `duration: "8 horas o 24 horas"`, `damage.dice: "1d8 + 1d6"`, `tags: ["Algo nuevo"]`;
  - `form.data(null | [] | "x" | {}, null, ctx)` devuelve errores y no lanza;
  - el resultado de `form.data` pasa `validateEntryData`.

- [ ] **Step 2:** `npx vitest run tests/rules/entryForms.test.ts tests/rules/spellForm.test.ts`. Expected: FAIL, no existen los módulos.
- [ ] **Step 3: Implementar.** Los textos se montan con `spellTime`, `spellRange`, `spellComponents` y `spellDuration` de `spellTextClient.ts`, para que salgan idénticos a los importados. Al leer, un texto se reconoce si al volver a montarlo da lo mismo; si no, va a «Otro» (`text`). Las etiquetas se calculan partiendo de las anteriores: se quitan las que ya no tocan y se añaden las nuevas al final. `DAMAGE_TAGS`, `AREA_TAGS` y `MISC_TAGS` pasan de `spellText.ts` a `spellTextClient.ts` (el formulario no puede cargar `es.json`).
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit`: sin errores.
- [ ] **Step 5: Commit** `feat(libros): datos de un conjuro a partir de los campos de un formulario`

### Task 2: Guardar, editar y borrar en el servidor

**Files:**
- Create: `lib/server/books/entryInput.ts`
- Modify: `lib/server/books/{books,bookUsage}.ts`, `lib/models/BookEntry.ts`, `app/api/books/[id]/entries/route.ts`, `app/api/books/[id]/entries/[entryId]/route.ts`
- Create: `app/api/books/[id]/entries/[entryId]/usage/route.ts`
- Test: `tests/server/bookEntries.test.ts`, `tests/server/bookUsage.test.ts`, `tests/server/books.test.ts` (sus casos de `createBookEntry` y `updateBookEntry` pasan a `bookEntries.test.ts`)

**Interfaces:**
- Consumes: `ENTRY_FORMS`, `isFormKind`.
- Produces: `createEntry(userId: string, bookId: string, form: FormData): Promise<Result<{ id: string; key: string }>>`, `updateEntry(userId, bookId, entryId, form): Promise<Result>` y `entryForEdit(userId, bookId, entryId): Promise<EntryForEdit | null>`, con `EntryForEdit = { id: string; key: string; kind: FormKind; name: string; description: string; lore: string; fields: unknown; version: number; imported: boolean; edition: BookEdition; images: { portrait: string | null; image: string | null } }`.
- `FormData`: `entry` (JSON `{ kind, name, description, lore, fields, version? }`), y `portrait`, `image`, `removePortrait`, `removeImage` donde el tipo los tenga. `version` es `updatedAt` en milisegundos.
- `BookEntry` gana `portraitId` e `imageId` (ObjectId, opcionales).
- `entryUsage(bookId, entryId): Promise<{ characters: number; dependents: number } | null>`, que comparte con `removeBookEntry` la cuenta de antecesores.
- Sustituyen a `createBookEntry` y `updateBookEntry`, que guardaban sin datos y no usa ninguna pantalla.

- [ ] **Step 1: Pruebas que fallan** en `bookEntries.test.ts` (con `fakeDb`):
  - «un conjuro nuevo se guarda en español y con sus datos»: `BookEntry.create` recibe `{ book, kind: "spell", name: "Chispa", nameEs: "Chispa", nameLower: "chispa", identifier: "chispa", description: "", descriptionEs: "Texto", srd52: false, data: {…} }`, sin `origin`; `key` cumple `/^spell:chispa\|[0-9a-f]{24}$/`. Un nombre con «|» o «:» no rompe la clave.
  - «solo en un libro propio, sin archivar y de D&D 5.5»: ajeno → 404; archivado → 400; otro sistema → 400; con 3000 entradas → 400. No se escribe nada.
  - «los errores de los campos y del nombre llegan juntos»: `{ ok: false, status: 400, errors: { name, level } }`.
  - «editar conserva la clave»: el filtro es `{ _id, book, updatedAt }` y `$set` no lleva `key` ni `kind`.
  - «si ha cambiado mientras tanto, 409»: `matchedCount: 0` → «Este elemento ha cambiado mientras lo editabas. Recarga la página.».
  - «editar algo importado»: `$set["origin.edited"] === true`; el nombre y el texto nuevos van a `nameEs` y `descriptionEs`, y `name` y `description` no se tocan. Guardar sin ningún cambio no escribe ni marca como editado.
  - «una entrada sin datos válidos (de la API antigua) se abre con el formulario vacío».
  - «si falla el guardado no quedan imágenes huérfanas; al cambiar o quitar una se borra la anterior».
  - Rutas: sin sesión, 401; tipo sin formulario, 400; cuerpo que no es JSON, 400.

  En `bookUsage.test.ts`: `entryUsage` no escribe nada y cuenta lo mismo que `removeBookEntry`; al borrar una entrada o un libro se borran `portraitId` e `imageId`; si queda como sustituida, se conservan.

- [ ] **Step 2:** `npx vitest run tests/server/bookEntries.test.ts tests/server/bookUsage.test.ts tests/server/books.test.ts`. Expected: FAIL en las nuevas.
- [ ] **Step 3: Implementar.** `entryInput.ts` lee y limpia el `FormData`; `books.ts` escribe. Tras escribir, `revalidateTag("book:<id>", { expire: 0 })`. `GET /entries` y `GET /entries/[id]` siguen igual. La recarga en caliente del modelo mira ahora `portraitId`.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. `npx tsc --noEmit`: sin errores.
- [ ] **Step 5: Commit** `feat(libros): guardar y editar elementos validados, sin pisar cambios de otra pestaña`

### Task 3: Páginas, carcasa del formulario y formulario de conjuro

**Files:**
- Create: `app/(main)/systems/[system]/books/[book]/add/[kind]/page.tsx`, `app/(main)/systems/[system]/books/[book]/entries/[entry]/page.tsx`, `app/(main)/systems/[system]/books/[book]/entries/[entry]/edit/page.tsx`
- Create: `app/components/systems/entries/{EntryForm,FormParts,SpellFields,DeleteEntry,EntryView}.tsx`, `lib/rules/entries/{labels,distanceField}.ts`
- Modify: `app/(main)/systems/[system]/books/[book]/page.tsx`, `app/components/systems/DeleteBook.tsx` (extraer la ventana común), `lib/rules/catalog/slugs.ts`
- Test: `tests/rules/entryPages.test.ts`

**Interfaces:**
- Consumes: `createEntry`, `updateEntry`, `entryForEdit`, `spellForm`.
- Produces: `entryHref(system: string, bookId: string, entryId: string): string` y `entryListItem` en la página del libro con el id de la entrada (`listBookContents` devuelve también `id`).
- Produces: `FormParts.tsx` exporta `TextField`, `NumberField`, `SelectField`, `CheckField`, `ChipsField` (varias opciones de una lista cerrada, casillas), `DistanceField` (valor siempre en pies), `RowsField<T>` (añadir, quitar y mover filas, con el foco en la fila nueva o en la anterior) y `FieldError`. Todas reciben `name` y `errors`; el `id` del control es `entry-<name>`.
- Produces: `distanceField.ts`: `toFeetInput(value: string, unit: DistanceUnit): number | null` y `fromFeet(feet: number, unit: DistanceUnit): string`.
- `KIND_LABELS: Record<FormKind, { one: string; add: string; edit: string; created: string }>` («Conjuro», «Añadir conjuro», «Editar conjuro»…).

- [ ] **Step 1: Pruebas que fallan**

```ts
it("metros y pies van y vuelven sin perder", () => {
  for (const ft of [0, 5, 10, 15, 30, 60, 90, 120, 150, 300]) for (const u of ["ft", "m"] as const) expect(toFeetInput(fromFeet(ft, u), u)).toBe(ft);
  expect([toFeetInput("4,5", "m"), toFeetInput("4.5", "m"), toFeetInput("", "ft"), toFeetInput("-3", "ft")]).toEqual([15, 15, null, null]);
});
it("cada tipo con formulario tiene sus textos y su sitio en la lista del libro", () => {
  for (const k of FORM_KINDS) { expect(KIND_LABELS[k].add).toBeTruthy(); expect(BOOK_CONTENTS.some(([kind]) => kind === k)).toBe(true); }
});
```

- [ ] **Step 2:** `npx vitest run tests/rules/entryPages.test.ts`. Expected: FAIL.
- [ ] **Step 3: Página del libro.** Para su autor, en D&D 5.5 y sin archivar: «Añadir» en cada sección con formulario y, encima de la lista, un botón por tipo que aún no tenga contenido. Los nombres de conjuros, objetos y trasfondos enlazan a su página si el libro es usable, como hoy los demás. Un libro oficial no cambia.
- [ ] **Step 4: Carcasa.** `EntryForm` lleva libro de destino (al crear, entre los propios sin archivar; al editar, fijo), nombre, los campos del tipo, la descripción con `BbcodeEditor` y los botones. Aviso al salir sin guardar, foco en el primer error y botón desactivado mientras guarda, como en `BookForm`. Al terminar abre la página del elemento. Con un 409 no se pierde lo escrito. En algo importado avisa: «Viene de una importación. Si la repites, se conservará lo tuyo.».
- [ ] **Step 5: Conjuro.** Cuatro bloques: «Lo básico» (nivel, escuela, ritual, clases), «Lanzamiento» (tiempo, alcance y área, componentes, duración, concentración), «Efecto» (ataque o salvación, tipos de daño, dados, curación, escalado de trucos, mejora por nivel) y «Etiquetas». Cada campo que no aplica se oculta: el material sin «M», el escalado si no es truco. Clases: las de los libros que puede usar.
- [ ] **Step 6: Vista.** `EntryView` enseña un conjuro con los mismos datos que `SpellDialog`, y la mejora por nivel como último párrafo: «**Con un espacio de nivel superior.** …». `SpellDialog` enseña también ese párrafo si la descripción no lo contiene ya. «Editar» y «Borrar» solo para el autor; `DeleteEntry` cuenta antes el uso y dice si se borrará o dejará de ofrecerse.
- [ ] **Step 7: Permisos de las páginas.** Añadir y editar: `requireUser` y dueño, o `notFound()`. Ver: `loadBook` y libro usable, o `notFound()`; una entrada sustituida la ve solo su autor. `robots: { index: false }` si el libro no es público.
- [ ] **Step 8:** Repetir el paso 2 y `npx tsc --noEmit`, `npx eslint app lib tests`. Expected: PASS y sin errores.
- [ ] **Step 9: Commit** `feat(libros): crear, editar y borrar conjuros a mano`

### Task 4: Equipo

**Files:**
- Create: `lib/rules/entries/itemForm.ts`, `app/components/systems/entries/ItemFields.tsx`
- Modify: `lib/rules/{types,schemas}.ts`, `lib/rules/entries/{form,labels}.ts`, `lib/rules/dnd2024/sheet/itemUse.ts`, `app/components/systems/entries/EntryView.tsx`
- Test: `tests/rules/itemForm.test.ts`, `tests/dnd2024/sheet/itemUse.test.ts`

**Interfaces:**
- Produces: `itemForm: EntryForm<"item", ItemFields>`; `ItemData` gana `wearable?: true`, y `canEquip` lo respeta.

```ts
export type ItemFields = {
  shape: "weapon" | "armor" | "gear"; type: string; // código de 5etools: M, R, LA, MA, HA, S, G, T…
  price: { amount: string; coin: "pc" | "pp" | "pe" | "po" | "ppt" }; weight: string; // libras; admite coma
  rarity: string; attunement: boolean; wearable: boolean;
  weapon: { category: "simple" | "martial" | ""; damage: string; damageType: string; properties: string[]; mastery: string; normal: number | null; long: number | null } | null;
  armor: { ac: number; dex: "full" | "max2" | "none"; stealth: boolean } | null;
  bonuses: Record<"ac" | "saves" | "attack" | "damage" | "spellAttack" | "spellDc", number>;
  setScores: Partial<Record<Ability, number>>; addScores: Partial<Record<Ability, number>>; walk: number | null;
  defenses: { resist: string[]; immune: string[]; vulnerable: string[]; conditionImmune: string[] };
};
```

- [ ] **Step 1: Pruebas que fallan**
  - «una espada larga» (`1d8`, cortante, Versátil, Debilitar, 15 po, 3 lb) da `{ type: "M", weight: 3, value: 1500, weapon: { damage: "1d8", damageType: "S", properties: ["V"], mastery: "sap", category: "martial" } }`, y `weaponAttack` con FUE +3 y competencia +2 da `+5`, `1d8+3` y a dos manos `1d10+3`.
  - «un escudo +1»: `{ type: "S", armor: { ac: 2, dexCap: null, category: "shield" }, bonuses: { ac: 1 }, rarity: "uncommon" }`.
  - «una capa escrita en español se puede equipar»: con `wearable`, `canEquip(data, "item:capa-del-zorro|…")` es `true`; sin él, `false`.
  - «precio en cualquier moneda y con coma»: 2 pp → 20; 0,5 po → 50; 1 ppt → 1000. Al volver a abrir, la moneda mayor que da un número entero.
  - «errores»: arma sin daño ni propiedades; alcance largo menor que el normal; bonificador fuera de −10 a 10; puntuación fuera de 1 a 30; peso negativo.
  - Ida y vuelta (`entryForms.test.ts`): un paquete con `contents`, una mochila con `container`, `damageType` vacío y `defenses` con una elección (`{ choose }`) no pierden nada.
- [ ] **Step 2:** `npx vitest run tests/rules/itemForm.test.ts tests/rules/entryForms.test.ts tests/dnd2024/sheet/itemUse.test.ts`. Expected: FAIL en las nuevas.
- [ ] **Step 3: Implementar.** Pestañas del PDF «Arma», «Armadura» y «Equipo» como elección; cambiar de una a otra no borra lo escrito hasta guardar. Un escudo puede atacar, como en el PDF: un arma con «También protege» lleva los dos bloques. Ayuda en la descripción: «Si escribes “tiene 3 cargas”, la ficha las cuenta.». Un objeto con algún bonificador sin rareza recibe `rarity: "common"`, para que la ficha lo trate como mágico.
- [ ] **Step 4:** Repetir el paso 2 y las pruebas de `tests/dnd2024/{sheet,derive}`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(libros): crear y editar equipo a mano`

### Task 5: Criaturas

**Files:**
- Create: `lib/rules/entries/monsterForm.ts`, `app/components/systems/entries/MonsterFields.tsx`
- Modify: `lib/rules/schemas.ts` (comprobar `speed`, `saves` y `skills`), `lib/rules/entries/{form,labels}.ts`, `lib/server/catalog/catalog.ts`, `lib/rules/catalog/{types,monsterRows}.ts`, `app/components/systems/MonsterBrowser.tsx`, `app/(main)/systems/[system]/bestiary/[monster]/page.tsx`
- Test: `tests/rules/monsterForm.test.ts`, `tests/rules/monsters.test.ts`, `tests/server/catalog.test.ts`

**Interfaces:**
- Consumes: imágenes de `createEntry` y `updateEntry` (tarea 2).
- Produces: `monsterForm: EntryForm<"monster", MonsterFields>`; `CatalogEntry.portraitUrl` e `imageUrl` (`string | null`), y `MonsterRow.portraitUrl`.
- `monsterBlocks(sections, opts?: { spanish?: boolean })`: con `spanish`, ningún bloque lleva la marca «sin traducir».
- `MonsterFields`: los campos de `MonsterData`, con `size`, `type`, `alignment`, `cr`, `speed` (caminar, excavar, trepar, volar y nadar, en pies), `saves` y `skills` como filas `{ id, bonus }`, y sentidos con distancia (`darkvision`, `blindsight`, `tremorsense`, `truesight`) más texto libre. `passive` e `initiative` admiten «Calcular».

- [ ] **Step 1: Pruebas que fallan**
  - «el orco del PDF»: humanoide Mediano, caótico malvado, CA 13 (cuero), 38 PG (7d8+7), VD 3, 20 pies y volar 40, FUE 16 y DES 11, salvación de CON +4, resistencia a cortante. Da los datos esperados (`alignment: ["C", "E"]`, `saves: { con: "+4" }`, `speed: { walk: 20, fly: 40 }`), y `speedLabel` lo muestra como «20 pies, volar 40 pies».
  - «Calcular» usa Percepción si la tiene: 10 + SAB o 10 + su bonificador; iniciativa, el modificador de DES.
  - Errores: característica fuera de 1 a 30, CA o PG negativos, más de 60 bloques, bloque sin nombre (`"actions.0.name"`), VD que no está en `CHALLENGE_RATINGS`.
  - Ida y vuelta: criatura sin CA fija (`ac: 0` con nota), tipo `"celestial/fiend"`, alineamiento `["L","NX","C","E"]`, `cr: ""`, sin `initiative` ni `gear`, y una resistencia escrita («bludgeoning from nonmagical attacks»).
  - En `monsters.test.ts`: un bloque escrito en español no lleva la marca «sin traducir». Hoy la lleva todo lo que no se traduce por fórmula.
  - En `catalog.test.ts`: `listMonsters` devuelve el retrato y sigue sin traer el perfil.
- [ ] **Step 2:** `npx vitest run tests/rules/monsterForm.test.ts tests/rules/monsters.test.ts tests/rules/entryForms.test.ts tests/server/catalog.test.ts`. Expected: FAIL en las nuevas.
- [ ] **Step 3: Implementar.** La entrada propia sin importar, o importada y editada, da por traducidos sus bloques (`spanish: true`). Retrato (cuadrado, en la lista del Bestiario) e imagen (en su página), con `ImagePicker`. Los cinco grupos de bloques usan `RowsField` con nombre y `BbcodeEditor` de 5 filas. Sube la versión de las claves de caché que cambian de forma.
- [ ] **Step 4:** En la página del Bestiario, «Editar» y «Borrar» para su autor, y la descripción si la tiene. Tras guardar una criatura se abre esa página.
- [ ] **Step 5:** Repetir el paso 2. Expected: PASS.
- [ ] **Step 6: Commit** `feat(libros): crear y editar criaturas a mano, con retrato e imagen`

### Task 6: Trasfondos

**Files:**
- Create: `lib/rules/entries/backgroundForm.ts`, `app/components/systems/entries/{BackgroundFields,EquipmentField}.tsx`, `lib/server/books/entryRefs.ts`, `app/api/books/[id]/options/route.ts`
- Modify: `lib/rules/{types,schemas}.ts`, `lib/rules/entries/{form,labels}.ts`, `lib/server/books/books.ts`, `lib/rules/catalog/backgroundRows.ts`, `app/components/systems/BackgroundBrowser.tsx`, `app/components/systems/entries/EntryView.tsx`
- Test: `tests/rules/backgroundForm.test.ts`, `tests/rules/backgroundRows.test.ts`, `tests/server/entryRefs.test.ts`

**Interfaces:**
- Produces: `backgroundForm: EntryForm<"background", BackgroundFields>`. `BackgroundData` gana:

```ts
/** Rasgo de los trasfondos de 2014. */
feature?: { name: string; text: string };
/** Ideas para la ficha: se eligen o se tiran en la pestaña Trasfondo. */
suggestions?: { text?: string; specialty?: { name: string; text: string; options: string[] }; personality?: string[]; ideals?: string[]; bonds?: string[]; flaws?: string[] };
```

- Produces: `entryRefs.ts`: `linkableBooks(bookId: string): Promise<string[]>` (los oficiales del sistema y ese mismo libro) y `unknownRefs(refs: Ref[], bookId: string): Promise<Ref[]>`. `updateEntry` y `createEntry` rechazan las referencias nuevas que salgan ahí; las que ya estaban se respetan.
- Produces: `GET /api/books/[id]/options` → `{ feats: { ref, name }[]; items: ItemRow[] }`, solo para el dueño, de `linkableBooks`.

- [ ] **Step 1: Pruebas que fallan**
  - «de 2024»: tres características distintas, dote de origen, dos habilidades, una herramienta y equipo A y B (`{ A: [{ ref, quantity: 1 }, { value: 800 }], B: [{ value: 5000 }] }`). Con dos características, error en `abilities`.
  - «de 2014»: `abilities` son las seis, `feat: null`, y guarda `feature`; los campos de 2024 que lleguen se ignoran.
  - «una sugerencia por línea»: `" Uno \n\nDos\n"` → `["Uno", "Dos"]`; vacías no se guardan; más de 100, error.
  - «equipo»: objeto del catálogo, monedas, texto libre y «a elegir» (`choose`) van y vuelven; una opción vacía se quita y las demás pasan a ser A, B, C…; sin ninguna opción queda `{ A: [{ value: 0 }] }`.
  - `entryRefs.test.ts`: una dote de otro libro propio → `{ ok: false, errors: { feat } }` con «No es de este libro ni de los oficiales»; la misma, ya guardada antes por la importación, se acepta.
  - `backgroundRows.test.ts`: las filas llevan `feature` y `suggestions`.
- [ ] **Step 2:** `npx vitest run tests/rules/backgroundForm.test.ts tests/rules/backgroundRows.test.ts tests/rules/entryForms.test.ts tests/server/entryRefs.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Los campos de edición salen de la del libro; cambiar el libro de destino entre 2024 y 2014 cambia el formulario sin perder lo escrito. `EquipmentField`: opciones A, B…, y en cada una filas de objeto (buscador sobre `items`), monedas, texto o «A elegir». Herramientas: las de `TOOL_NAMES`, las tres «a elegir» y texto libre. Los datos en la ficha y en el trasfondo del catálogo usan `feature` como un rasgo más de la descripción.
- [ ] **Step 4:** Repetir el paso 2. Expected: PASS. En el creador, un trasfondo propio de cada edición llega hasta el final (prueba en `tests/dnd2024/creation` con `validateSheet`).
- [ ] **Step 5: Commit** `feat(libros): crear y editar trasfondos a mano`

### Task 7: Sugerencias del trasfondo en la ficha

**Files:**
- Create: `lib/rules/dnd2024/sheet/backgroundSuggestions.ts`, `app/components/characters/sheet/SuggestionsDialog.tsx`
- Modify: `lib/rules/dnd2024/sheet/{sheet,textFields}.ts`, `app/components/characters/sheet/{BackgroundTab,InlineText}.tsx`
- Test: `tests/dnd2024/sheet/backgroundSuggestions.test.ts`

**Interfaces:**
- Consumes: `BackgroundData.suggestions` y `feature` (tarea 6).
- Produces: `suggestionsFor(data: BackgroundData | undefined, field: SheetTextField): { title: string; hint: string; options: string[] } | null`; `rollSuggestion(options: string[], random?: () => number): number`; `withSuggestion(current: string, option: string, max: number): string`. Campo de ficha nuevo `specialty` (300 caracteres).

- [ ] **Step 1: Pruebas que fallan**
  - `suggestionsFor` da las opciones de `personality`, `ideals`, `bonds`, `flaws` y `specialty` (con su nombre propio, p. ej. «Tipo de acólito»); `null` si no hay o el trasfondo no está disponible.
  - `rollSuggestion(["a","b","c","d"], () => 0.99)` → 3 y con `() => 0` → 0.
  - `withSuggestion("", "Uno", 2000)` → `"Uno"`; con `"Ya"` → `"Ya\nUno"`; si ya está, no se repite; nunca pasa de `max`.
- [ ] **Step 2:** `npx vitest run tests/dnd2024/sheet/backgroundSuggestions.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Junto a cada campo con ideas, y solo para el dueño, el botón «Sugerencias»: ventana con la lista numerada, «Tirar 1d4» (según cuántas haya) y «Usar esta». Guarda con el mismo `saveField` que el resto. «Especialización» solo sale si el trasfondo la trae o el campo tiene texto. El rasgo de 2014 se lee bajo la descripción.
- [ ] **Step 4:** Repetir el paso 2 y `npx vitest run tests/dnd2024 tests/server/characters.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ficha): elegir o tirar las sugerencias del trasfondo`

### Task 8: Ayuda y comprobación completa

**Files:**
- Modify: `content/help/{libros-propios,importar-5etools}.md`
- Test: `tests/shared/help.test.ts`

- [ ] **Step 1:** Reescribir «todavía no se puede escribir a mano» con los cuatro tipos, cómo se editan los importados y qué pasa al borrar algo en uso. `npx vitest run tests/shared/help.test.ts tests/rules/knowledgeGuides.test.ts`. Expected: PASS.
- [ ] **Step 2: Ida y vuelta con datos reales, sin guardar nada.** Con un script temporal, convertir en local los libros oficiales de 5etools y pasar cada conjuro, objeto, criatura y trasfondo por `fields` y `data`. Expected: 0 diferencias y 0 errores.
- [ ] **Step 3:** A la vez: `npx vitest run --shard=1/2 --maxWorkers=50%`, `npx vitest run --shard=2/2 --maxWorkers=50%`, `npx tsc --noEmit`, `npx eslint app lib tests scripts`. Después, `npm run build`. Expected: todo en verde.
- [ ] **Step 4: En el navegador, con permiso del autor y en un libro de prueba.** Crear uno de cada tipo; editar uno importado y reimportar (se conserva); equipar el arma y la capa, preparar y lanzar el conjuro, crear un personaje con el trasfondo y tirar una sugerencia; exportar a Foundry (200) y PDF (200); compartir el libro en una campaña; borrar algo en uso y algo sin usar. Escritorio y 375 px, solo con teclado, en pies y en metros, sin errores en consola. Borrar todo lo creado y comprobar la cuenta.
- [ ] **Step 5: Commit** `docs(ayuda): crear contenido a mano en tus libros`
