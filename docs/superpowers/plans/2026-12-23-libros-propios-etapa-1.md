# Libros propios, etapa 1 (base): plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear, editar, compartir, usar en campañas, archivar y borrar libros propios desde la web.

**Architecture:** Las reglas de acceso y edición son funciones puras; `lib/server/books` las aplica y las rutas solo validan la entrada. La campaña guarda aparte los libros que comparte el director, y `usableBooks` los suma para sus miembros. Las fichas conservan los libros propios que ya usan aunque dejen de ofrecerse.

**Tech Stack:** Next.js 16.3, React 19, TypeScript, Mongoose 9, Vitest 4.

**Spec:** `docs/superpowers/specs/2026-12-23-libros-propios-design.md` (sección «Etapa 1. Base»)

## Global Constraints

- Leer la guía de `node_modules/next/dist/docs/` antes de tocar rutas, páginas o caché.
- Rama `feat/libros-propios`. Commits en español, solo con los archivos de la tarea, terminados en `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Nunca se añaden al commit `public/assets/icons/sheet/UI/level-up.svg`, `.impeccable/review/` ni `.playwright-mcp/`.
- Acceso: `private` (por defecto), `link`, `friends`, `public`. Un libro que no se puede ver responde 404.
- Un libro con importaciones (`imports` no vacío) es siempre `private`; lo impone el servidor.
- Imagen: PNG, JPEG o WebP, 2 MB, con el tipo comprobado por contenido (`readImage`, `storeImage`).
- Máximos actuales: 50 libros por usuario, nombre de 120 caracteres, descripción de 20000.
- Aspecto de Roll2Go: cabeceras estándar, sin bandas ni marrones; clases de `formStyles.ts` y componentes de `app/components/ui`.
- No se escribe en la base de datos del autor fuera de lo que él haga o permita en las pruebas del navegador.
- En las tareas se ejecutan solo las pruebas afectadas. Al final, a la vez: `npx vitest run --shard=1/2`, `npx vitest run --shard=2/2`, `npx tsc --noEmit` y `npx eslint`.

## Review Focus

1. Un jugador sale de la campaña, o el director deja de compartir el libro: su ficha se abre y sube de nivel igual que antes (tarea 5).
2. Alguien envía a mano el id de un libro ajeno como libro compartido o como libro del personaje: no se acepta (tarea 4).
3. Un libro pasa de público a privado: el resto deja de verlo al momento, sin esperar a la caché (tareas 2 y 3).
4. Falla el guardado después de subir la imagen: no queda una imagen huérfana ni se pierde la anterior (tarea 3).
5. Dos amigos dejan de serlo o uno bloquea al otro: el libro «solo amigos» deja de salir en su lista (tarea 2).

## Ajuste respecto al diseño

El diseño dice que un jugador que sale de la campaña no puede elegir más contenido del libro del director. La ficha usa una sola lista de libros para leer y para elegir, y separarlas obliga a tocar la subida de nivel, los conjuros, el inventario y Foundry. En este plan, **un personaje que ya usa un libro propio lo sigue teniendo disponible**; los personajes que no lo usan, no.

---

### Task 1: Edición de los libros propios

**Files:**
- Modify: `lib/models/Book.ts`, `lib/rules/catalog/types.ts`, `lib/rules/catalog/bookGroups.ts`, `lib/rules/catalog/editionBooks.ts`, `lib/server/catalog/books.ts`, `lib/server/characters/foundryExport.ts`, `lib/shared/foundryExport.ts`, `lib/rules/dnd2024/export/index.ts`
- Test: `tests/rules/bookGroups.test.ts`, `tests/rules/editionBooks.test.ts`, `tests/dnd2024/export/export.test.ts`

**Interfaces:**
- Produces: `BookOption.edition?: "2024" | "2014" | null` y `bookEdition(b: Pick<BookOption, "key" | "license" | "edition">): "2024" | "2014" | null`. `BookInfo` gana `edition`. `Book.edition` (`enum ["2024", "2014"]`, sin valor en los oficiales y en otros sistemas).

- [ ] **Step 1: Pruebas que fallan**

```ts
it("un libro propio usa la edición que declara", () => {
  expect(bookEdition({ key: "", license: "own", edition: "2014" })).toBe("2014");
  expect(bookEdition({ key: "", license: "own", edition: null })).toBeNull();
  expect(bookEdition({ key: "XPHB", license: "official" })).toBe("2024");
});
it("un libro propio de 2014 solo entra si está activado", () => {
  const own: BookInfo[] = [{ id: "viejo", key: "", license: "own", edition: "2014" }];
  expect(booksForEdition2024(["viejo"], own, [])).toEqual([]);
  expect(booksForEdition2024(["viejo"], own, ["viejo"])).toEqual(["viejo"]);
});
```

En la exportación: un libro propio con `edition: "2014"` sale con `rules: "2014"`, y uno sin edición, con `"2024"` como hoy.

- [ ] **Step 2:** `npx vitest run tests/rules/bookGroups.test.ts tests/rules/editionBooks.test.ts tests/dnd2024/export/export.test.ts`. Expected: FAIL en los casos nuevos.
- [ ] **Step 3:** Implementar. `booksForEdition2024` y la exportación usan `bookEdition`; un propio sin edición cuenta como de 2024. El campo `edition` no se añade al JSON exportado, que solo lleva `rules`.
- [ ] **Step 4:** Repetir las pruebas y `npx tsc --noEmit`. Expected: PASS y 0 errores.
- [ ] **Step 5:** Commit `feat(libros): cada libro propio guarda su edición de reglas`.

### Task 2: Acceso a los libros

**Files:**
- Create: `lib/shared/bookAccess.ts`
- Modify: `lib/models/Book.ts`, `lib/server/books/bookAccess.ts`, `lib/server/catalog/books.ts`
- Test: `tests/shared/bookAccess.test.ts`, `tests/server/bookAccess.test.ts`

**Interfaces:**
- Produces, en `lib/shared/bookAccess.ts`:
  - `BOOK_ACCESS = ["private", "link", "friends", "public"] as const` y `type BookAccess`.
  - `ACCESS_LABEL: Record<BookAccess, { label: string; hint: string }>` con «Privado», «Solo con enlace», «Amigos o enlace» y «Público».
  - `canReadBook(b: { access: BookAccess; ownerId: string | null }, viewer: { id: string | null; sharedWithMe: boolean }): boolean`. `link`, `friends` y `public` se leen con la dirección; `private`, solo el autor o un miembro de una campaña que lo comparte.
- Produces, en servidor:
  - `loadBook(bookId, userId)` conserva su forma (`{ book, canEdit } | null`).
  - `listedBookIds(userId: string | null, systemId: string): Promise<string[]>`: oficiales listados, todos los propios (también archivados), los públicos y los `friends` de los amigos. Los ajenos archivados no salen.
  - `visibleBooksFilter` sigue significando «los que puedo usar»: oficiales y propios, ahora sin archivados.
- `Book` gana `archived: Boolean` (falso), `imageId`, `imports: []` y los cuatro valores de `visibility`. El modelo se vuelve a compilar en desarrollo si le falta `archived`, como hace `Campaign`.

- [ ] **Step 1: Pruebas que fallan.** Tabla completa de `canReadBook` (4 accesos × autor, ajeno, visitante, miembro). En servidor, con `fakeDb`:

```ts
it("un libro privado ajeno no existe, salvo si lo comparte una campaña mía", async () => {
  db.results["Book.findById"] = { _id: BOOK, owner: DM, visibility: "private" };
  db.results["Campaign.exists"] = null;
  expect(await loadBook(BOOK, PLAYER)).toBeNull();
  db.results["Campaign.exists"] = { _id: CAMPAIGN };
  expect(await loadBook(BOOK, PLAYER)).toMatchObject({ canEdit: false });
  expect(db.callsOf("Campaign", "exists")[0][0]).toEqual({ members: PLAYER, owner: DM, sharedBooks: BOOK });
});
```

Y `listedBookIds`: sin sesión no pide amigos; con ella, el filtro lleva `friendIdsOf`; un amigo bloqueado no cuenta (`blockedIdsOf`).

- [ ] **Step 2:** Ejecutar las dos pruebas. Expected: FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Repetir, con `tests/server/books.test.ts` y `tests/server/catalog.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(libros): acceso privado, con enlace, amigos o público`.

### Task 3: Crear y editar con imagen

**Files:**
- Create: `lib/server/books/bookInput.ts`
- Modify: `lib/server/books/books.ts`, `app/api/books/route.ts`, `app/api/books/[id]/route.ts`
- Test: `tests/server/bookInput.test.ts`, `tests/server/books.test.ts`

**Interfaces:**
- Consumes: `BOOK_ACCESS` (tarea 2), `readImage`, `storeImage`, `MAX_IMAGE`.
- Produces:
  - `parseBookForm(form: FormData, opts: { systemId?: string; imported: boolean; hasEntries: boolean; current?: { edition?: string } }): Promise<{ errors: Record<string, string>; value: { name; systemId; description; visibility; edition? }; image?: NewImage; removeImage: boolean }>`
  - `createBook(userId, form: FormData): Promise<Result<{ id: string }>>` y `updateBook(userId, bookId, form: FormData): Promise<Result>`.
- `POST /api/books` y `PUT /api/books/[id]` reciben `FormData` (`name`, `systemId`, `description`, `visibility`, `edition`, `image`, `removeImage`) y responden `{ errors }` por campo, como las campañas. Ninguna pantalla usa hoy el formato antiguo.

- [ ] **Step 1: Pruebas que fallan**
  - Nombre vacío o de 121 caracteres: `errors.name`.
  - `visibility: "otra"`: `errors.visibility`.
  - `imported: true` con `visibility: "public"`: `errors.visibility` = «Un libro con contenido importado tiene que ser privado.»
  - `edition` obligatoria en `dnd-2024`; en otro sistema se ignora.
  - Cambiar la edición con entradas: `errors.edition` = «No se puede cambiar la edición de un libro con contenido.»
  - Si `Book.create` falla, se borra la imagen recién guardada. Al cambiar de imagen, la anterior se borra solo después de guardar.
- [ ] **Step 2:** `npx vitest run tests/server/bookInput.test.ts tests/server/books.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar. Tras guardar: `revalidateTag(`book:${id}`, { expire: 0 })`; con `"max"` la primera visita enseñaría la versión anterior. También en las rutas de entradas y en el borrado.
- [ ] **Step 4:** Repetir. Expected: PASS.
- [ ] **Step 5:** Commit `feat(libros): crear y editar un libro con imagen, acceso y edición`.

### Task 4: Libros del director en la campaña

**Files:**
- Modify: `lib/models/Campaign.ts`, `lib/rules/catalog/pickBooks.ts`, `lib/server/catalog/catalog.ts`, `lib/server/campaigns/campaignInput.ts`, `lib/server/campaigns/manageCampaign.ts`, `lib/server/campaigns/campaignEligibility.ts`, `lib/server/campaigns/campaignContext.ts`, `lib/server/campaigns/queries.ts`, `lib/server/characters/campaignMembership.ts`, `lib/server/characters/queries.ts`, `lib/server/chat/catalogContext.ts`, `lib/server/chat/panelData.ts`
- Test: `tests/rules/books.test.ts`, `tests/server/catalog.test.ts`, `tests/server/campaigns.test.ts`, `tests/api/campaignEligibility.test.ts`, `tests/server/panelData.test.ts`

**Interfaces:**
- Produces:
  - `Campaign.sharedBooks: string[]` (por defecto vacía). La comprobación de recarga en caliente del modelo pasa a mirar `sharedBooks`.
  - `pickBooks({ visible, campaign, chosen, core, shared })`: `shared` está siempre disponible, igual que `core`, haya o no límite de libros o filtro del personaje.
  - `sharedBooksOf(campaign: { owner: unknown; systemId: string; sharedBooks?: unknown[] }): Promise<BookOption[]>` en `lib/server/catalog/books.ts`: solo libros **del dueño de la campaña**, de su sistema y sin archivar.
  - `parseCampaignForm` acepta `ownBooks: BookOption[]` y devuelve `value.sharedBooks`.
  - `campaignForEdit` devuelve además `sharedBooks`.

- [ ] **Step 1: Pruebas que fallan**

```ts
it("los libros que comparte el director están siempre, aunque haya límite y filtro", () => {
  expect(pickBooks({
    visible: ["core", "a", "b"], core: ["core"], shared: ["dm"],
    campaign: { restrictBooks: true, allowedBooks: ["a"] }, chosen: ["a"],
  })).toEqual(["core", "a", "dm"]);
});
```

  - `usableBooks` con campaña incluye el libro del director para un jugador, y no lo incluye sin campaña.
  - Un id de `sharedBooks` que no es del dueño no llega a nadie, aunque esté guardado.
  - El formulario rechaza un libro ajeno: `errors.sharedBooks`.
  - `joinReasons`: un personaje que usa el libro compartido puede unirse a una campaña con límite.
  - El Asistente de Rol trata los compartidos como activados.
- [ ] **Step 2:** Ejecutar las cinco pruebas. Expected: FAIL en los casos nuevos.
- [ ] **Step 3:** Implementar. Donde se seleccionan `restrictBooks allowedBooks` para decidir libros se añaden `owner systemId sharedBooks`.
- [ ] **Step 4:** Repetir, con `tests/shared/campaignRules.test.ts` y `tests/server/campaignContext.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(campañas): el director comparte sus libros con la mesa`.

### Task 5: La ficha conserva los libros propios que usa

**Files:**
- Modify: `lib/rules/dnd2024/creation/booksUsed.ts`, `lib/server/characters/characterAccess.ts`, `app/api/rules/entries/[bookId]/[key]/route.ts`, `app/api/rules/items/route.ts`, `app/components/characters/sheet/AddItemsDialog.tsx`, `app/components/characters/spells/SpellDialog.tsx`, `app/components/characters/hooks/useCatalogEntries.ts`, `app/components/characters/levelup/LevelUpWizard.tsx`
- Test: `tests/dnd2024/creation/booksUsed.test.ts`, `tests/api/characterAccess.test.ts`, `tests/api/ruleEntry.test.ts`

**Interfaces:**
- Produces: `sheetRefs(sheet: unknown): Ref[]`, todas las referencias al catálogo de una hoja de cualquier versión, sin repetir. `booksUsedBy` no cambia.
- `loadCharacterFor` añade a `books` los que usa la hoja, no están ya y **no son oficiales**.
- `GET /api/rules/entries/[bookId]/[key]` y `GET /api/rules/items` aceptan `character=<id>`: si la sesión puede leer ese personaje (`loadCharacterFor`, modo `read`), los libros son los suyos. Hoy la ventana de añadir objetos no envía la campaña, así que un jugador no vería los objetos del libro del director.

- [ ] **Step 1: Pruebas que fallan.** Con un libro propio ajeno que ya no se comparte, y con uno archivado, `books` lo contiene y sus entradas se cargan. Un libro oficial que la campaña no permite sigue fuera, como hoy. Si no falta ninguno, no se hace la consulta extra a `Book`. En las rutas: con `character` se obtiene una entrada del libro compartido; con un personaje que no se puede leer, 404.
- [ ] **Step 2:** `npx vitest run tests/dnd2024/creation/booksUsed.test.ts tests/api/characterAccess.test.ts tests/api/ruleEntry.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar. Las ventanas de la ficha envían el `character`; el creador sigue enviando la campaña.
- [ ] **Step 4:** Repetir, con `tests/api/levelUpWrites.test.ts` y `tests/server/characters.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(ficha): un personaje conserva los libros propios que ya usa`.

### Task 6: Borrar o archivar

**Files:**
- Create: `lib/server/books/bookUsage.ts`
- Modify: `lib/server/books/books.ts`, `app/api/books/[id]/route.ts`, `app/api/books/[id]/entries/[entryId]/route.ts`
- Test: `tests/server/bookUsage.test.ts`, `tests/server/books.test.ts`

**Interfaces:**
- Consumes: `sheetRefs` (tarea 5).
- Produces:
  - `charactersUsing(bookId: string, keys?: string[]): Promise<number>`: recorre las hojas con cursor. Con `keys`, solo cuentan esas entradas.
  - `removeBook(bookId): Promise<{ ok: true; archived: boolean; characters: number }>` y `removeBookEntry(bookId, entryId): Promise<{ ok: true; superseded: boolean; characters: number }>`.
  - `POST /api/books/[id]/restore`: recupera un libro archivado, solo su dueño. Create: `app/api/books/[id]/restore/route.ts`.

- [ ] **Step 1: Pruebas que fallan**
  - Sin uso: se borran entradas, libro e imagen, y se quita de `sharedBooks` y `allowedBooks` de las campañas.
  - Con uso: `archived: true`, deja de estar en `sharedBooks` y no se borra nada.
  - Entrada con uso, o clase, subclase o especie con hijos en uso: `superseded: true`. Si no se usa, se borran ella y sus hijas (`parent`).
- [ ] **Step 2:** `npx vitest run tests/server/bookUsage.test.ts tests/server/books.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementar, con `rateLimit("book_delete", userId, 30, 3600)` porque recorre todas las hojas.
- [ ] **Step 4:** Repetir. Expected: PASS.
- [ ] **Step 5:** Commit `feat(libros): lo que usa un personaje se archiva en vez de borrarse`.

### Task 7: Pantallas de los libros

**Files:**
- Create: `app/(main)/systems/[system]/books/new/page.tsx`, `app/(main)/systems/[system]/books/[book]/edit/page.tsx`, `app/components/systems/BookForm.tsx`
- Modify: `app/(main)/systems/[system]/books/page.tsx`, `app/(main)/systems/[system]/books/[book]/page.tsx`, `app/components/systems/BooksBrowser.tsx`, `app/components/systems/BookBadges.tsx`, `lib/rules/catalog/bookCatalog.ts`, `lib/rules/catalog/bookGroups.ts`, `lib/server/catalog/catalog.ts`
- Test: `tests/rules/bookCatalog.test.ts`, `tests/server/catalog.test.ts`

**Interfaces:**
- Consumes: `listedBookIds`, `loadBook`, `ACCESS_LABEL`, `POST`/`PUT /api/books`.
- Produces: `BookSummary` gana `imageUrl: string | null`, `archived: boolean`, `imported: boolean`; `visibility` pasa a `BookAccess`. La caché pasa a `rules-book-summaries-v3`.

- [ ] **Step 1: Pruebas que fallan.** `filterBooks`: un propio vacío sale; un archivado solo sale en «Creados por mí»; un público ajeno vacío no sale. `listBookSummaries` devuelve los campos nuevos.
- [ ] **Step 2:** Ejecutarlas. Expected: FAIL.
- [ ] **Step 3:** Implementar los datos y repetir. Expected: PASS.
- [ ] **Step 4: Lista.** Botón «Crear libro» con sesión iniciada; imagen del libro en su fila; etiqueta «Archivado». «Importar» no aparece hasta la etapa 2.
- [ ] **Step 5: Formulario** con Nombre, Reglas («Reglas de 2024» / «Reglas de 2014», solo en `dnd-2024`), Acceso con la explicación de `ACCESS_LABEL`, Imagen (`ImagePicker`) y Descripción (`BbcodeEditor`). Los errores salen junto a su campo y reciben el foco. Botones «Crear libro» o «Guardar cambios» y «Cancelar». Aviso al salir con cambios sin guardar.
- [ ] **Step 6: Página del libro.** Se carga con `loadBook`, no con `usableBooks`; imagen, y «Editar», «Borrar» o «Recuperar» para su dueño. La confirmación de borrado dice qué pasará: «Lo usan 2 personajes: se archivará y sus fichas seguirán funcionando.» o «Se borrará para siempre.» Si el visitante no puede usar el libro, sus elementos salen sin enlace. Los libros no públicos llevan `robots: { index: false }`.
- [ ] **Step 7:** En `BOOK_ORIGIN_LABEL`, `own` pasa de «Tus libros» a «Caseros», porque un jugador verá también los del director. Actualizar `tests/rules/bookGroups.test.ts`.
- [ ] **Step 8:** `npx tsc --noEmit` y `npx eslint app lib`. Expected: 0 errores.
- [ ] **Step 9:** Commit `feat(libros): pantallas para crear, editar y ver tus libros`.

### Task 8: Pantalla de la campaña

**Files:**
- Modify: `app/components/campaigns/CampaignForm.tsx`, `app/(main)/campaigns/new/page.tsx`, `app/(main)/campaigns/[id]/edit/page.tsx`, `app/(main)/campaigns/[id]/(view)/page.tsx`, `app/components/campaigns/BookPicker.tsx`, `lib/server/campaigns/queries.ts`, `app/components/characters/creator/NewCharacterDialog.tsx`, `lib/server/characters/queries.ts`, `lib/shared/home.ts`
- Test: `tests/server/campaigns.test.ts`

**Interfaces:**
- Consumes: `value.sharedBooks`, `sharedBooksOf` (tarea 4).
- Produces: las campañas del diálogo de nuevo personaje llevan `sharedBooks: { id: string; name: string }[]`.

- [ ] **Step 1:** Prueba que falla: el resumen de la campaña devuelve los nombres de los libros compartidos a cualquier miembro.
- [ ] **Step 2:** Ejecutarla (FAIL), implementar los datos y repetir (PASS).
- [ ] **Step 3:** En «Reglas de mesa», bloque «Tus libros en esta campaña», con una casilla por libro propio del sistema y el texto «Tus jugadores podrán verlos y usarlos en los personajes de esta campaña, aunque sean privados.» Sin libros, enlace a «Crear libro». El selector de libros aprobados deja de ofrecer los propios.
- [ ] **Step 4:** Resumen de la campaña: «Libros del director», con enlace a cada uno. Diálogo de nuevo personaje: «Esta campaña añade: …».
- [ ] **Step 5:** `npx tsc --noEmit` y `npx eslint app lib`. Expected: 0 errores. Commit `feat(campañas): elegir y ver los libros que comparte el director`.

### Task 9: Comprobación y documentación

- [ ] **Step 1:** Las cuatro comprobaciones completas, a la vez. Expected: todo en verde.
- [ ] **Step 2:** En el navegador, con la sesión que abra el autor y su permiso para crear un libro de prueba: crear con imagen, editar y ver el cambio al momento, probar los cuatro accesos (también sin sesión), compartir en una campaña, borrar. Ordenador y móvil. Se borra lo creado.
- [ ] **Step 3:** Actualizar `docs/explorar-y-biblioteca.md` y la ayuda (`content/help/campanas-crear.md` y `personajes-crear.md`). Commit `docs: libros propios, etapa 1`.
- [ ] **Step 4:** Revisión final independiente de la rama con la sección Review Focus.

## Para la etapa 2

- `isEdition2024(key)` deduce la edición de la clave de cada elemento; en los libros propios tendrá que venir del libro. En la etapa 1 no hay elementos que lo necesiten.
- La validación de `data` en las entradas a mano llega con los formularios (etapa 4).
