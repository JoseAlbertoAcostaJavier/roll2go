# Exportar a FoundryVTT como Plutonium, etapa 2: todos los datos de 5etools — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea a tarea. Los pasos usan
> casillas (`- [ ]`).

**Objetivo:** que maniobras, invocaciones, metamagias y rasgos de especie lleguen a FoundryVTT con las acciones que les da 5etools, y
que cada objeto lleve su libro, sus reglas y un icono propio.

**Arquitectura:** el importador de libros empareja dos listas de 5etools que hoy ignora y guarda los nombres de los rasgos de cada
especie. La exportación separa el texto por esos nombres. El módulo crea un objeto por rasgo y, donde 5etools lo pide, pone sus
acciones en lugar de las del compendio.

**Tecnología:** TypeScript, Vitest 4, Mongoose 9, FoundryVTT 14.371, dnd5e 6.1.2. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-23-foundry-como-plutonium-design.md`, §5, §9.2, §10.1–4 y §11.

## Condiciones globales

- Rama `feat/foundry-5etools`. Commits en español, solo con los archivos de la tarea.
- Los campos nuevos de lo exportado son opcionales; `FOUNDRY_FORMAT_VERSION` sigue en 1. Un archivo de antes se importa como hoy.
- Del código de Plutonium no se copia nada. Los datos se leen de `G:/TFG/Foundry Modules (Inspiracion)/plutonium/data`, y ninguna prueba
  del repositorio depende de esa carpeta: usan `tests/fixtures/5etools` o datos escritos en la propia prueba.
- **Nada se escribe en la base de datos sin permiso** (tarea 6). FoundryVTT, solo en «Roll2Go Pruebas»; nunca en «Renacidos».
- Automatización y animaciones quedan para las etapas 3 y 4. Tampoco se convierten aquí `summon`, `enchant`, `cast` ni `transform`.

## Lo medido antes de escribir el plan

| Qué | Resultado |
| --- | --- |
| Rasgos con nombre en las 176 especies de 5etools | 946; todos aparecen una sola vez como `[b]Nombre.[/b]` en el texto ya importado |
| Opciones de XPHB, PHB y TCE con datos | 97: 74 se convierten enteras; 23 no (19 encantan, 2 invocan, 1 efecto y 1 ambas cosas) |
| Rasgos de especie con datos | 117: 50 van a una especie, 13 a un legado y 54 no tienen pareja (casi todos, alientos de dracónidos antiguos) |
| Objetos de XPHB y XDMG con `ignoreSrd*` | 276: 172 se convierten enteros; los otros 104 conservan los datos del compendio |
| Conjuros a los que se inventa una tirada | 3: Booming Blade, Green-Flame Blade y Elemental Weapon |

Los dos primeros fallan solo por un comentario dentro de la fórmula: `…d8[on hit]`.

## Puntos de revisión

1. **Reimportar una ficha hecha con la versión anterior:** los usos gastados del contador suelto pasan al rasgo; no se duplica ni se pierde
   nada (tarea 4).
2. **Archivo exportado antes de esta etapa:** sin `traits` ni `rules`, el resultado es el de hoy (tarea 4).
3. **Datos de 5etools que no se convierten enteros sobre un objeto del compendio:** se queda el del compendio, sin mezclar (tarea 3).
4. **Rasgo que repite el legado** («Elven Lineage» y «Elven Lineage (Drow)»): sale una vez (tarea 4).
5. **Icono puesto a mano en FoundryVTT:** no se pisa; el genérico que puso Roll2Go, sí se cambia (tarea 5).

## Archivos

```text
lib/rules/import/foundry.ts            emparejar opciones y rasgos de especie
lib/rules/import/normalize.ts          nombres de los rasgos de cada especie
lib/rules/{types,schemas}.ts           SpeciesData.traits
lib/rules/dnd2024/export/traits.ts     (nuevo) separar el texto por rasgos
lib/rules/i18n/es-species-traits.json  (nuevo) nombre en español de los rasgos del Manual
lib/rules/dnd2024/export/{index,entries}.ts, lib/shared/foundryExport.ts   rasgos y reglas en lo exportado
foundry-module/src/convert/{base,entries,spells,gear,formula,context}.ts    origen, prioridad, rasgos
foundry-module/src/convert/icons.ts    (nuevo) icono según qué es
foundry-module/src/{plan,diff}.ts, read/validate.ts, lang/*.json
scripts/import-5etools.ts              --foundry-only
```

---

### Tarea 1: Emparejar opciones y rasgos de especie al importar libros

**Archivos:** `lib/rules/import/foundry.ts`, `lib/rules/import/normalize.ts`, `lib/rules/types.ts`, `lib/rules/schemas.ts`,
`scripts/import-5etools.ts`. Pruebas: `tests/rules/importPlan.test.ts`, `tests/rules/normalize.test.ts`, `tests/rules/schemas.test.ts`.

**Produce:**
- `FoundryFiles.optionalFeatures?: { optionalfeature?: unknown[] }` y `FoundryFiles.races?: { race?: unknown[]; raceFeature?: unknown[] }`.
- `SpeciesData.traits?: string[]`: nombres en inglés de los rasgos, en el orden del libro.
- En especies y legados, `foundry.traits: ({ name: string } & Rec)[]`, sin `source`, `raceName` ni `raceSource`. Es una lista y no un objeto
  porque un nombre puede llevar puntos, que MongoDB no admite bien en las claves.

- [x] **Paso 1: pruebas que fallan** en `importPlan.test.ts`:

```ts
test("las opciones se emparejan por nombre y libro", () => {
  const m = matchFoundry([mk("optionalFeature:trip attack|xphb", false, "optionalFeature")],
    { optionalFeatures: { optionalfeature: [{ name: "Trip Attack", source: "XPHB", activities: [{ type: "save" }] }] } });
  expect(m.get("optionalFeature:trip attack|xphb")).toEqual({ activities: [{ type: "save" }] });
});
test("los rasgos de especie van a su especie o a su legado", () => {
  const f = (name: string, raceName: string) => ({ name, source: "XPHB", raceName, raceSource: "XPHB", effects: [] });
  const m = matchFoundry([mk("species:aasimar|xphb", false, "species"), mk("lineage:dragonborn (black)|xphb", true, "lineage"), mk("lineage:drow|xphb", true, "lineage")],
    { races: { raceFeature: [f("Healing Hands", "Aasimar"), f("Breath Weapon", "Dragonborn (Black)"), f("Drow Magic", "Elf; Drow Lineage")] } });
  expect(m.get("species:aasimar|xphb")).toEqual({ traits: [{ name: "Healing Hands", effects: [] }] });
  expect(m.get("lineage:dragonborn (black)|xphb")).toEqual({ traits: [{ name: "Breath Weapon", effects: [] }] });
  expect(m.get("lineage:drow|xphb")).toEqual({ traits: [{ name: "Drow Magic", effects: [] }] });
});
```

  En `normalize.test.ts`: `traits` de la especie de prueba es la lista de `name` de sus `entries`; los párrafos sin nombre no cuentan; si no hay
  ninguno, el campo no está. En `schemas.test.ts`: una especie con `traits: ["Trance"]` es válida y con `traits: [1]` no.
- [x] **Paso 2:** `npx vitest run tests/rules/importPlan.test.ts tests/rules/normalize.test.ts tests/rules/schemas.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: implementar.** `optionalFeature` entra en `listsByKind`. Los `raceFeature` se agrupan por especie: se busca `species:`, luego
  `lineage:` con `raceName` tal cual y luego con `lineageName(raceName)` (se exporta de `normalize.ts`). Si la entrada ya tenía datos propios, `traits`
  se añade a ellos. En `schemas.ts`, `"traits?": strings`. En `loadFoundry`, `optionalFeatures: j("foundry-optionalfeatures.json")`.
- [x] **Paso 4:** el mismo comando. Esperado: pasan todas.
- [x] **Paso 5: commit** `feat(catálogo): datos de FoundryVTT de opciones y rasgos de especie`.

### Tarea 2: Rasgos de especie y reglas en lo exportado

**Archivos:** crear `lib/rules/dnd2024/export/traits.ts` y `lib/rules/i18n/es-species-traits.json`; modificar `lib/shared/foundryExport.ts`,
`lib/rules/dnd2024/export/{entries,index}.ts`, `foundry-module/src/read/validate.ts`. Pruebas: crear `tests/dnd2024/export/traits.test.ts`; ampliar
`export.test.ts` y `tests/foundry-module/read.test.ts`.

**Consume:** `SpeciesData.traits` y `foundry.traits` (tarea 1).

**Produce:**

```ts
// lib/shared/foundryExport.ts
export type ExportTrait = { name: string; nameEs: string | null; text: string; foundry?: unknown };
// ExportEntry.traits?: ExportTrait[]        solo en especies y legados
// ExportBook.rules?: "2014" | "2024"
// lib/rules/dnd2024/export/traits.ts
export function splitTraits(bbcode: string, names: string[]): Map<string, string>;
export function exportTraits(entry: CatalogEntry, level: number): ExportTrait[];
```

Reglas de `exportTraits`:
- No salen los que solo describen a la especie: `Age`, `Alignment`, `Size`, `Speed`, `Creature Type`, `Language`, `Languages` y `Ability Score Increase`. Su
  texto sigue en la descripción de la especie, que no cambia.
- No sale el que aún no se tiene: su texto en inglés **empieza** por «When you reach», «Starting at» o «Once you reach», seguido de `character level N` o
  de `Nth level`, y `N` es mayor que el nivel del personaje.
- El texto sale en español si la especie está traducida y se encuentra el título de su traducción; si no, en inglés y con `nameEs: null`.
- En un legado solo salen los de `foundry.traits` (nombre y datos, con `text: ""`): su texto ya va en el propio legado.

- [x] **Paso 1: escribir la tabla** `es-species-traits.json`, de nombre inglés a título en español tal como aparece en `es-descriptions.json`, para los
  38 rasgos de las diez especies del Manual. Ejemplos: `"Healing Hands": "Manos sanadoras"`, `"Stonecunning": "Afinidad con la piedra"`,
  `"Dwarven Toughness": "Aguante enano"`, `"Dwarven Resilience": "Resistencia enana"`, `"Fey Ancestry": "Linaje feérico"`, `"Trance": "Trance"`.
- [x] **Paso 2: pruebas que fallan** en `traits.test.ts`:

```ts
it("separa por los nombres conocidos y deja dentro las negritas que no lo son", () => {
  const t = splitTraits("Intro.\n\n[b]Lineage.[/b] Uno.\n\n[b]Rock.[/b] Dos.\n\n[b]Trance.[/b] Tres.", ["Lineage", "Trance"]);
  expect([...t]).toEqual([["Lineage", "Uno.\n\n[b]Rock.[/b] Dos."], ["Trance", "Tres."]]);
});
it("los 38 rasgos del Manual tienen su título en la traducción", …);      // recorre la tabla y es-descriptions.json
it("Celestial Revelation no sale a nivel 2 y sí a nivel 3", …);
it("un aliento que mejora «when you reach character levels 5» sale desde el nivel 1", …);
it("Size y Languages no salen", …);
it("si falta el título en español, el rasgo va en inglés con nameEs null", …);
```

  En `export.test.ts`: la especie exportada lleva `traits`; el libro `XPHB` lleva `rules: "2024"` y `XGE`, `"2014"`; un libro propio, `"2024"`. En
  `read.test.ts`: vale con y sin los campos nuevos; `traits: [{ name: 1 }]` y `rules: "2030"` se rechazan.
- [x] **Paso 3:** `npx vitest run tests/dnd2024/export tests/foundry-module/read.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 4: implementar.** El HTML, con `bbcodeToHtml`. Las reglas del libro, con `isBook2024(key)` o `license === "own"`.
- [x] **Paso 5:** el mismo comando. Esperado: pasan. **Commit** `feat(exportar): rasgos de especie por separado y reglas de cada libro`.

### Tarea 3: Origen, prioridad de 5etools y acciones que no se inventan

**Archivos:** `foundry-module/src/convert/{context,base,formula,mechanics,entries,spells,gear}.ts`, `foundry-module/src/plan.ts`. Prueba:
`tests/foundry-module/convert.test.ts`, `plan.test.ts`.

**Consume:** `ExportBook.rules`.

**Produce:**
- `Ctx.books: ReadonlyMap<string, { key: string; rules: "2014" | "2024"; own: boolean }>`, por id de libro.
- `sourceOf(source: { bookId: string }, ctx: Ctx): Rec` en `base.ts`: `{ book: key, rules }`; en un libro propio, `{ custom: nombre del libro, rules }`; si
  el libro no se conoce, `{ rules: "2024" }`. Para eso `Ctx.books` lleva también `name: string`.
- `bookMechanics(item: ItemSource, foundry: unknown, ctx: Ctx): void` en `mechanics.ts`.
- `importFlags` añade `source5e: { name, source, kind }` si el libro no es propio. Es lo que usarán las etapas 3 y 4.

Regla de `bookMechanics`, solo sobre objetos **con** pareja en el compendio: si `foundry.ignoreSrdActivities` o `foundry.ignoreSrdEffects`, se convierte con
`convertMechanics`. Si `missing` está vacío, sus acciones sustituyen a las del compendio y sus efectos a los efectos, cada lista solo si trae algo, y
`system["uses.max"]` y `["uses.recovery"]` a los usos, conservando lo gastado. Si `missing` no está vacío, no se toca nada.

- [x] **Paso 1: pruebas que fallan:**
  - Un rasgo de `XGE` sin pareja lleva `source: { book: "XGE", rules: "2014" }`; uno de libro propio, `custom` y ninguna marca `source5e`; uno con pareja
    conserva el `source` del compendio.
  - Con `ignoreSrdActivities` y una acción `heal`, un rasgo emparejado queda con esa acción y sin la del compendio; con una acción `summon`, igual que
    el compendio; sin la marca, igual que el compendio.
  - Las tres vías lo aplican: rasgo (`entryItem`), conjuro (`spellItem`) y objeto (`inventoryItem`).
  - `formulaProblem("(floor((@details.level + 1) / 6))d8[on hit]", new Set())` es `null`; con `[<b>x</b>]` o un corchete sin cerrar, `"formula"`.
  - Booming Blade (datos reales copiados en la prueba) sale con una acción `damage` de trueno y ningún `attack`, y con reglas 2014.
  - Un conjuro con datos de 5etools que no se convierten (`enchant`) y etiqueta de daño queda sin acciones y con `missing: ["enchant"]`. Sin datos de
    5etools, las etiquetas se siguen usando.
  - En `plan.test.ts`: Trip Attack de un Maestro de batalla sale con su salvación de Fuerza y gasta 1 uso de Combat Superiority.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/convert.test.ts tests/foundry-module/plan.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: implementar.** En `formula.ts`, un comentario es `\[[\w ,'-]{1,40}\]`. En `plan.ts`, `RESOURCES` gana `"combat superiority": "superiority die"`,
  `"psionic power": "psionic energy die"`, `"innate sorcery": "innate sorcery"` y `"bardic inspiration": "bardic inspiration"`.
- [x] **Paso 4:** el mismo comando. Esperado: pasan. **Commit** `feat(foundry): mandan los datos de 5etools, con su libro y sus reglas`.

### Tarea 4: Un objeto por rasgo de especie

**Archivos:** `foundry-module/src/convert/entries.ts`, `foundry-module/src/plan.ts`, `foundry-module/lang/{es,en}.json`. Pruebas:
`tests/foundry-module/{convert,plan,apply}.test.ts`.

**Consume:** `ExportEntry.traits` (tarea 2) y `bookMechanics` (tarea 3).

**Produce:** `traitItem(species: ExportEntry, trait: ExportTrait, use: ExportUse | undefined, ctx: Ctx): Converted<ItemSource>`, con
`instanceId` igual a `` `${species.instanceId}/${slug(trait.name)}` ``, `type.value: "race"` y los usos de Roll2Go.

- [x] **Paso 1: pruebas que fallan** en `plan.test.ts`:
  - Aasimar de nivel 3 (sin pareja): cinco rasgos. «Manos sanadoras» lleva su curación y el contador `#healing-hands`; no queda ningún contador suelto.
    «Visión en la oscuridad» no sale «a mano»: ya la aplica la especie.
  - Enano (con pareja): los rasgos son los del compendio, con el nombre y el texto en español si `options.spanish`, y en inglés si no.
  - Dracónido negro: el `foundry.traits` del legado se aplica al rasgo «Breath Weapon» y no al objeto del legado. Si ningún rasgo se llama así, se
    aplica al legado.
  - Elfo drow de un libro sin pareja: «Elven Lineage» no sale además de «Elven Lineage (Drow)».
  - Especie sin `traits` (archivo anterior): resultado idéntico al de hoy, contadores incluidos.
  - Ficha importada antes, con el contador `…/species:aasimar|xphb#healing-hands` gastado: al reimportar es una actualización con el mismo id de
    FoundryVTT, sin quitar ni crear otro. Con la casilla de usos quitada conserva lo gastado; con ella puesta manda Roll2Go.
  - Un rasgo con `nameEs: null` en una especie traducida añade el aviso `traitsNotTranslated`: «Algún rasgo de la especie va en inglés: no se ha
    encontrado su traducción.» / «Some species traits are in English: their translation was not found.»
- [x] **Paso 2:** `npx vitest run tests/foundry-module`. Esperado: fallan solo las nuevas.
- [x] **Paso 3: implementar.** Para conservar el id, antes de repartirlos se cambia en `actor.items` la clave del contador antiguo por la del rasgo, si la
  nueva no existe ya. Un rasgo del legado se omite en la especie si `traitName` es igual o empieza por su nombre y « (».
- [x] **Paso 4:** el mismo comando. Esperado: pasan. **Commit** `feat(foundry): un objeto por cada rasgo de especie`.

### Tarea 5: Icono según qué es

**Archivos:** crear `foundry-module/src/convert/icons.ts`; modificar `base.ts`, `gear.ts`, `spells.ts`, `classes.ts`, `diff.ts`. Pruebas: crear
`tests/foundry-module/icons.test.ts`; ampliar `diff.test.ts`.

**Produce:** `iconFor(item: { type: string; system: Rec }, hint?: { classId?: string }): string` e `isGenericIcon(img: string | null): boolean`.

Todos salen de `systems/dnd5e/icons/`, que ya está en cualquier mundo de dnd5e:

| Qué | Icono |
| --- | --- |
| Conjuro | `svg/schools/<escuela>.svg` |
| Clase y subclase | `classes/<clase>.webp` si es una de las doce; si no, `svg/items/class.svg` o `subclass.svg` |
| Arma, equipo, consumible, herramienta, contenedor, botín | `svg/items/{weapon,equipment,consumable,tool,container,loot}.svg` |
| Especie, trasfondo, rasgo o dote | `svg/items/{race,background,feature}.svg` |

- [x] **Paso 1: pruebas que fallan:** un caso por fila; tipo desconocido, `svg/items/loot.svg`. En `diff.test.ts`: al actualizar, un icono genérico (los de `icons/svg/` que
  usaba Roll2Go o los de `iconFor`) se cambia por el nuevo y cualquier otro se conserva. Un cambio que solo es de icono no cuenta como edición.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/icons.test.ts tests/foundry-module/diff.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: implementar** y quitar `DEFAULT_ICONS`. El icono se calcula al final, cuando ya se sabe el tipo. Los del compendio siguen mandando.
- [x] **Paso 4:** el mismo comando. Esperado: pasan. **Commit** `feat(foundry): iconos según el tipo de objeto`.

### Tarea 6: Llevar los datos a la base de datos, con permiso

**Archivos:** `scripts/import-5etools.ts`, `lib/rules/import/plan.ts`. Prueba: `tests/rules/importPlan.test.ts`.

Reimportar los libros enteros cambiaría también textos y podría borrar entradas si la copia de Plutonium es de otra versión. En su lugar, `--foundry-only`
**solo escribe `foundry` y `data.traits` en entradas que ya existen**: no crea, no borra y no toca nada más.

**Produce:** `planFoundry(existing: string[], entries: NormalizedEntry[], foundry: Map<string, Rec>): { key: string; foundry: Rec | null; traits?: string[] }[]`.
Una entrada sin datos de FoundryVTT ni rasgos no sale en la lista: conserva lo que tenga.

- [x] **Paso 1: prueba que falla** para `planFoundry`: solo claves existentes; nunca `foundry: null` si la entrada sale solo por sus rasgos (el campo se
  omite al escribir). **Paso 2:** `npx vitest run tests/rules/importPlan.test.ts`. Esperado: falla. **Paso 3:** implementar y repetir. Esperado: pasa.
- [x] **Paso 4: simulación.** Leer qué libros oficiales hay y ejecutar para cada uno
  `npm run import:5etools -- --data "G:/TFG/Foundry Modules (Inspiracion)/plutonium/data" --source <LIBRO> --foundry-only --dry-run`. Esperado: 0 creadas y 0 borradas;
  se listan las entradas que cambian y los datos de 5etools que se quedan sin pareja.
- [x] **Paso 5: parar y pedir permiso** con esos números. En la misma pregunta: si se importa también el libro de Astral Elf (`AAG`), que hoy no está y sería un
  libro nuevo en el catálogo.
- [x] **Paso 6, con el sí:** guardar en la carpeta temporal una copia de `key`, `foundry` y `data.traits` de lo que va a cambiar, ejecutar sin `--dry-run` y repetir la
  simulación. Esperado: 0 cambios pendientes.
- [x] **Paso 7: commit** `feat(catálogo): actualizar solo los datos de FoundryVTT de los libros`.

### Tarea 7: Comprobar y entregar

- [x] **Paso 1: los 48 personajes,** con los scripts de la etapa 1: convertir con `main` y con la rama. Esperado: 0 objetos no válidos; ningún objeto que estaba completo pasa
  a «a mano», salvo los 3 conjuros a los que se inventaba la tirada. Apuntar cuántos dejan de estar «a mano».
- [x] **Paso 2: todo a la vez,** en una sola llamada: `npx vitest run --shard=1/2`, `npx vitest run --shard=2/2`, `npx tsc --noEmit` y `npx eslint .`. Esperado: sin fallos.
- [x] **Paso 3: instalar** (`npm run build:foundry` y copiar `foundry-module/dist/` al módulo) y pedir al usuario que entre en «Roll2Go Pruebas».
- [x] **Paso 4: en FoundryVTT,** con personajes de prueba que se borran al terminar: Maestro de batalla (una maniobra gasta su dado y pide salvación), hechicero con metamagia,
  aasimar de nivel 3 (Manos sanadoras cura y gasta), dracónido (un solo aliento) y, si se importó, Astral Elf. Reimportar cada uno: 0 cambios. Reimportar sobre una ficha hecha con
  la versión anterior: los usos gastados siguen. Todos los iconos cargan (respuesta 200) y no hay errores en la consola.
- [x] **Paso 5:** repetir las filas de la lista de comparación que fallaban y apuntar el resultado en `docs/audits/2026-12-foundry-plutonium.md`.
- [x] **Paso 6: revisión final** de la rama por un revisor nuevo, con los puntos de revisión de arriba; corregir lo importante con su prueba.
- [x] **Paso 7:** marcar la etapa 2 como hecha en el diseño, commit `docs: etapa 2 de FoundryVTT como Plutonium hecha` y preguntar antes de unir a `main` o subir.

## Lo que queda fuera

- **Invocaciones y encantamientos** (Summon Fey, Pact of the Blade, infusiones): siguen «a mano» hasta la etapa 3, donde CAT cubre parte.
- **Alientos de dracónidos de libros antiguos:** 5etools los nombra de una forma que Roll2Go no tiene. Salen en la simulación como «sin pareja».
- **Armas y armaduras «+1», «+2» y «+3»:** afectan al catálogo, al inventario y a la CA, no solo a la exportación. Van en un plan propio si el usuario las quiere.
