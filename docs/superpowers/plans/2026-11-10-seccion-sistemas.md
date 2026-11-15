# Sección «Sistemas» — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir el desplegable «Sistemas», la página de D&D 5.5 con accesos rápidos, las páginas de Especies y Clases (con detalle de clase) y los listados de personajes y campañas filtrados por sistema.

**Architecture:** Páginas de servidor en `app/(main)/systems/...` que leen el catálogo con los libros del usuario (`usableBooks`) en el servidor. La lógica (agrupar por libro, filas de la tabla de clase, nombres de rasgos, filtros por sistema, textos propios) va en módulos puros con pruebas; los componentes solo pintan. Los textos de presentación son originales y viven en un JSON.

**Tech Stack:** Next.js 16 (App Router; leer antes `node_modules/next/dist/docs/` lo que toque: `params`/`searchParams` son promesas), React 19, Tailwind 4, Mongoose, Vitest, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-11-10-seccion-sistemas-design.md`

## Global Constraints

- UI y textos en español de España; código y comentarios como el resto del proyecto (comentarios en español).
- Rutas: `/systems/[system]`, `/systems/[system]/species`, `/systems/[system]/classes`, `/systems/[system]/classes/[class]` (`?book=<id>`, `?tab=tabla|rasgos|subclases`); filtros `?system=<id>` en `/characters` y `/campaigns`.
- Todas las páginas nuevas exigen sesión (`requireUser`). Sin escrituras en la base de datos.
- Especies y clases: todas, agrupadas por libro, **solo de los libros del usuario** (`usableBooks({ userId, systemId })`); el Manual del Jugador 2024 (`CORE_BOOK_KEY`) primero.
- Textos propios: originales, nunca traducidos ni parafraseados de Manual, D&D Beyond o Nivel20. Tarjeta ≤ 200 caracteres; introducción de clase ≤ 700.
- Retratos con `portraitSrc(kind, id)`; degradado del color del panel (izquierda) a transparente (derecha) sobre la imagen.
- Sin commits: el usuario los hace. Los pasos «Commit» se sustituyen por «Comprobar»: `npx vitest run`, `npx tsc --noEmit` (ignorar `.next/types`) y `npx eslint app lib tests scripts`.
- Accesible por teclado (menús y pestañas como los de la ficha) y usable a 375 px de ancho.

## Review Focus

1. Un sistema no disponible o inexistente en la URL (`/systems/pf2/classes`, `/systems/xyz`): «en desarrollo» o 404, nunca un error 500. → Prueba en la Tarea 1 (`systemPageKind`).
2. Una clase que existe en dos libros (PHB 2014 y XPHB): el detalle elige la del Manual 2024 sin `?book=` y la pedida con él. → Prueba en la Tarea 3 (`pickClassEntry`).
3. Un `?system=` con un id desconocido o repetido (`?system=a&system=b`): se ignora y no deja la lista vacía. → Prueba en la Tarea 2.
4. Una especie o clase sin retrato propio, sin texto propio o sin descripción en español: se pinta con `sin-imagen`, sin frase y con «Sin traducir». → Prueba en la Tarea 3 (`traitNames`) y en la Tarea 5 (`blurbFor`).
5. Un libro propio del usuario con especies cuyo `data` está incompleto: no rompe la página (se omiten como en `listEntries`). → Prueba en la Tarea 3.

---

### Task 1: Datos de los sistemas

**Files:**
- Modify: `lib/utils/systems.ts`
- Test: `tests/systems.test.ts`

**Interfaces:**
- Produces: `System.about?: string[]` (párrafos propios; solo `dnd-2024` por ahora); `systemById(id: string): System | null`; `systemPageKind(id: string): "available" | "inDevelopment" | "missing"`; `systemParam(value: string | string[] | undefined): string | null` (id válido o null; con varios valores, null); `SYSTEM_QUICK_LINKS(systemId: string): { label: string; href: string | null; icon: string }[]` con los 11 accesos del spec en este orden: Especies, Clases, Trasfondos, Dotes, Conjuros, Bestiario, Estados, Libros de reglas, Mis personajes, Campañas, Crear personaje (los 6 no construidos con `href: null`; `icon` es el nombre del icono de lucide).

- [ ] **Step 1: Pruebas**
```ts
expect(systemPageKind("dnd-2024")).toBe("available");
expect(systemPageKind("pf2")).toBe("inDevelopment");
expect(systemPageKind("xyz")).toBe("missing");
expect(systemParam("dnd-2024")).toBe("dnd-2024");
expect(systemParam("xyz")).toBeNull();
expect(systemParam(["dnd-2024", "pf2"])).toBeNull();
expect(SYSTEM_QUICK_LINKS("dnd-2024").map((l) => l.label)).toEqual(["Especies", "Clases", "Trasfondos", "Dotes", "Conjuros", "Bestiario", "Estados", "Libros de reglas", "Mis personajes", "Campañas", "Crear personaje"]);
expect(SYSTEM_QUICK_LINKS("dnd-2024").filter((l) => l.href).map((l) => l.href)).toEqual(["/systems/dnd-2024/species", "/systems/dnd-2024/classes", "/characters?system=dnd-2024", "/campaigns?system=dnd-2024", "/characters/new?system=dnd-2024"]);
expect(systemById("dnd-2024")?.about?.length).toBeGreaterThan(0);
```
- [ ] **Step 2:** `npx vitest run tests/systems.test.ts` → falla.
- [ ] **Step 3:** Implementar. `about` de D&D: 2–3 párrafos originales sobre qué es el juego (mesa, máster, dados, personajes); el aviso «Contenido en desarrollo» lo pinta la página, no va aquí.
- [ ] **Step 4:** La prueba pasa. **Comprobar.**

### Task 2: Filtro por sistema en personajes y campañas

**Files:**
- Modify: `lib/server/characters/queries.ts` (`CharacterFilters`, `listMyCharacters`), `lib/server/campaigns/queries.ts` (`CampaignFilters`, `listMyCampaigns`), `app/(main)/characters/page.tsx`, `app/(main)/campaigns/page.tsx`
- Test: `tests/server/characters.test.ts`, `tests/server/campaigns.test.ts` (con `fakeDb.ts`, como las existentes)

**Interfaces:**
- Consumes: `systemParam` (Tarea 1).
- Produces: `CharacterFilters.system?: string | null`, `CampaignFilters.system?: string | null`; con valor, el filtro de Mongo lleva `systemId`. Las cuentas de pestañas de personajes también lo respetan.

- [ ] **Step 1: Pruebas** — con un personaje `dnd-2024` y otro `dnd-5`: `listMyCharacters(u, { …, system: "dnd-2024" })` devuelve solo el primero y `counts.all === 1`; sin `system`, los dos. Igual con dos campañas en `listMyCampaigns`.
- [ ] **Step 2:** Fallan.
- [ ] **Step 3:** Implementar. Las páginas leen `systemParam(sp.system)`, lo pasan y, si hay filtro, muestran «Mostrando solo <nombre del sistema>» con un enlace «Quitar filtro» a la misma ruta sin `system` (conservando los demás parámetros). Los enlaces de filtros y orden existentes conservan `system`.
- [ ] **Step 4:** Pasan. **Comprobar.**

### Task 3: Catálogo para las páginas de Especies y Clases

**Files:**
- Create: `lib/rules/catalog/catalogPages.ts` (puro)
- Modify: `lib/server/catalog/catalog.ts`
- Test: `tests/rules/catalogPages.test.ts`

**Interfaces:**
- Produces (puro):
  - `type BookGroup<T> = { bookId: string; bookName: string; entries: T[] }`
  - `groupByBook<T extends { ref: { book: string }; bookName: string }>(entries: T[], books: string[], firstBooks: string[]): BookGroup<T>[]` — un grupo por libro con entradas, en el orden de `books` pero con los de `firstBooks` delante; entradas de libros fuera de `books` se descartan; cada grupo ordenado por nombre en español (`nameEs ?? name`, `localeCompare(…, "es")`).
  - `traitNames(description: string): string[]` — los títulos en negrita de primer nivel (`[b]Nombre.[/b]` al inicio de párrafo), sin el punto, sin repetir, en orden.
  - `pickClassEntry(entries: CatalogEntry[], classId: string, book: string | null, firstBooks: string[]): CatalogEntry | null` — la de `classId` (clave `class:<id>|…`) del libro pedido; sin `book`, la de un libro de `firstBooks` y si no la primera.
- Produces (servidor): `listFullEntries(books: string[], kind: "species" | "class" | "subclass"): Promise<CatalogEntry[]>` — como `listActions` (caché `"rules-full-v1"` con `kind` en los argumentos), con descripción, filtrando las de `data` no válido.

- [ ] **Step 1: Pruebas**
```ts
// groupByBook: libros [a, core, b], core primero; b sin entradas no sale; una de "ajeno" se descarta
expect(groupByBook(list, ["a", "core", "b"], ["core"]).map((g) => g.bookId)).toEqual(["core", "a"]);
expect(traitNames("[b]Visión en la oscuridad.[/b] Ves…\n\n[b]Trance.[/b] No necesitas…\n\n[b]Linajes élficos[/b]\n[b]Linaje · Nivel 1[/b]")).toEqual(["Visión en la oscuridad", "Trance"]);
expect(traitNames("")).toEqual([]);
expect(pickClassEntry([phbBarbarian, xphbBarbarian], "barbarian", null, [xphbId])?.ref.book).toBe(xphbId);
expect(pickClassEntry([phbBarbarian, xphbBarbarian], "barbarian", phbId, [xphbId])?.ref.book).toBe(phbId);
expect(pickClassEntry([phbBarbarian], "wizard", null, [])).toBeNull();
```
- [ ] **Step 2:** Fallan.
- [ ] **Step 3:** Implementar los puros y `listFullEntries`.
- [ ] **Step 4:** Pasan. **Comprobar.**

### Task 4: Tabla de clase compartida

**Files:**
- Create: `lib/rules/dnd2024/catalog/classTable.ts` (puro), `app/components/catalog/ClassTable.tsx`
- Modify: `app/components/characters/levelup/ClassCard.tsx` (usa el componente nuevo; sin cambio visible)
- Test: `tests/dnd2024/catalog/classTable.test.ts`

**Interfaces:**
- Produces: `type ClassTableRow = { level: number; proficiency: number; features: string[]; columns: string[] }`; `classTableRows(data: ClassData, featureName: (ref: Ref) => string): ClassTableRow[]` (20 filas; `proficiency = ceil(level/4) + 1`; `columns[i]` = `data.table.columns[i].values[level-1] ?? "—"`); `ClassTable({ data, featureName, currentLevel? })` pinta la tabla con cabeceras «Nivel», «Bon. comp.», «Rasgos» y las de `data.table.columns`.

- [ ] **Step 1: Pruebas** — con una clase de prueba de 2 rasgos a nivel 1 y una columna «Furia» de 20 valores: 20 filas; fila 1 `proficiency 2`, rasgos con los nombres dados; fila 5 `proficiency 3`; fila 17 `proficiency 6`; columna presente; sin `table` → `columns: []`.
- [ ] **Step 2:** Fallan. **Step 3:** Implementar y pasar `ClassCard` al componente. **Step 4:** Pasan; abrir la subida de nivel de un personaje y ver la tabla igual que antes. **Comprobar.**

### Task 5: Textos propios

**Files:**
- Create: `lib/rules/i18n/es-blurbs.json`, `lib/rules/catalog/blurbs.ts`
- Test: `tests/rules/blurbs.test.ts`

**Interfaces:**
- Produces: `blurbFor(kind: "species" | "class", name: string): { card: string; intro?: string } | null` — busca por nombre inglés en minúsculas (`entry.name.toLowerCase()`); null si no hay.

- [ ] **Step 1: Pruebas** — `blurbFor("class", "Barbarian")?.intro` existe; `blurbFor("species", "zzz")` es null; para todas las claves: tarjeta ≤ 200 e introducción ≤ 700 caracteres; contienen alguna palabra española frecuente (` de `, ` la `, ` que `) y ninguna de las inglesas ` the `, ` and `; cada clave de especie es el nombre de alguna `species:<nombre>|…` de `lib/rules/i18n/es.json` y cada clave de clase el de alguna `class:<nombre>|…`.
- [ ] **Step 2:** Fallan.
- [ ] **Step 3:** Escribir los textos: las 9 especies y 12 clases del Manual 2024 primero, luego el resto de especies y clases del catálogo oficial (nombres de `es.json`). Originales: el concepto con palabras propias, sin seguir frases ni estructura de ningún texto publicado.
- [ ] **Step 4:** Pasan. **Comprobar.**

### Task 6: Desplegable «Sistemas» en la navegación

**Files:**
- Create: `app/components/layout/SystemsMenu.tsx`
- Modify: `app/components/layout/Navbar.tsx`

**Interfaces:**
- Consumes: `system` y `systemPageKind` (Tarea 1).
- Produces: `SystemsMenu({ mobile?: boolean, onNavigate?: () => void })`.

- [ ] **Step 1:** Implementar. Escritorio: botón «Sistemas» (icono `Library`) tras «Inicio», `aria-haspopup="menu"`, `aria-expanded`; menú `role="menu"` con un `role="menuitem"` por sistema (logo o título y edición; los no disponibles con «En desarrollo»), flechas para moverse, Escape y clic fuera cierran y devuelven el foco al botón. Activo en `/systems/…`. Móvil: lista plegable (`<details>`) en el panel lateral.
- [ ] **Step 2:** Comprobar en la web con teclado y a 375 px. **Comprobar.**

### Task 7: Página del sistema y «en desarrollo»

**Files:**
- Create: `app/(main)/systems/[system]/page.tsx`, `app/(main)/systems/[system]/layout.tsx` (título del sistema y «Volver»), `app/components/systems/QuickLinks.tsx`, `app/components/systems/InDevelopment.tsx`

**Interfaces:**
- Consumes: `systemById`, `systemPageKind`, `SYSTEM_QUICK_LINKS` (Tarea 1).

- [ ] **Step 1:** Implementar. `missing` → `notFound()`; `inDevelopment` → `InDevelopment` (nombre, ilustración, «Este sistema aún está en desarrollo, espera próximas actualizaciones.», enlace a Inicio); `available` → rejilla `lg:grid-cols-[1fr_22rem]`: ilustración, `about` y el aviso «Contenido en desarrollo» (lista: Trasfondos, Dotes, Conjuros, Bestiario, Estados y Libros de reglas), y `QuickLinks` a la derecha (debajo en móvil); los sin `href` con «Próximamente» y `aria-disabled`. Las subrutas de un sistema no disponible muestran `InDevelopment` desde el layout.
- [ ] **Step 2:** Comprobar `/systems/dnd-2024`, `/systems/pf2`, `/systems/xyz` (404) y los cinco enlaces. **Comprobar.**

### Task 8: Página de Especies

**Files:**
- Create: `app/(main)/systems/[system]/species/page.tsx`, `app/components/systems/CatalogCard.tsx` (tarjeta con retrato y degradado, reutilizada por clases), `app/components/systems/BookGroups.tsx` (cliente: grupos plegables y buscador), `app/components/systems/SpeciesDialog.tsx`

**Interfaces:**
- Consumes: `usableBooks`, `listFullEntries`, `groupByBook`, `traitNames` (Tarea 3), `blurbFor` (Tarea 5), `portraitSrc`, `coreBookIds`.
- Produces: `CatalogCard({ title, book, blurb, portrait, icon?, children, action })`; `BookGroups({ groups, searchLabel })` con `groups: { bookId, bookName, items: { key, search, node }[] }[]`.

- [ ] **Step 1:** Implementar. Página de servidor: libros del usuario, `listFullEntries(books, "species")`, `groupByBook` con el Manual 2024 primero; cada tarjeta: nombre, libro, frase propia (si hay), «Rasgos de <especie>: …» (`traitNames(descriptionEs || description)`) y «Ver detalles», que abre `SpeciesDialog` con la descripción (`Bbcode`) y `UntranslatedTag` si no hay español. Buscador en el cliente por nombre en español o inglés y libro; el primer grupo abierto.
- [ ] **Step 2:** Comprobar en la web: grupos, búsqueda, diálogo con teclado, retratos y degradado, 375 px. **Comprobar.**

### Task 9: Clases y detalle de clase

**Files:**
- Create: `app/(main)/systems/[system]/classes/page.tsx`, `app/(main)/systems/[system]/classes/[class]/page.tsx`, `app/components/systems/ClassDetailTabs.tsx`, `app/components/systems/ShareButton.tsx`

**Interfaces:**
- Consumes: Tareas 3, 4 y 5; `getEntries`; `ABILITY_NAMES` y nombres de equipo de `labels.ts`.

- [ ] **Step 1:** Listado como Especies, con `CatalogCard`: icono de clase, frase propia, característica principal, dado de golpe y salvaciones; «Ver detalles» → `/systems/<s>/classes/<id>?book=<libro>`.
- [ ] **Step 2:** Detalle: `pickClassEntry` (sin entrada → `notFound()`); cabecera con introducción propia, equipo inicial (opciones A/B/C como en el creador), origen, dado de golpe, requisito de multiclase («Fuerza 13»; con varias, «y» u «o» según `any`), «Crear personaje <clase>» y `ShareButton` (copia la URL, con aviso «Enlace copiado»); retrato. Pestañas (`?tab=`, por defecto `tabla`): `ClassTable`; «Rasgos de clase» (cada rasgo con nivel y descripción, `UntranslatedTag` si es inglesa); «Subclases» (`listFullEntries(books, "subclass")` filtradas por `parent.key` de la clase, cada una con sus rasgos por nivel desde `data.features` y `getEntries`).
- [ ] **Step 3:** Comprobar en la web: Bárbaro del Manual 2024, una clase solo en otro libro, `?book=` del PHB 2014, pestañas con teclado, «Compartir», 375 px. **Comprobar.**

### Task 10: Revisión final

- [ ] **Step 1:** `npx vitest run`, `npx tsc --noEmit`, `npx eslint app lib tests scripts` y `npx next build` sin errores.
- [ ] **Step 2:** Recorrido en la web con la sesión del usuario, solo lectura: desplegable, página del sistema, cada acceso, Especies, Clases, detalle, filtros de personajes y campañas, sin errores en consola.
