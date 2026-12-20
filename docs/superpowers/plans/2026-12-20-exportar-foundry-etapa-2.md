# Exportar a FoundryVTT, etapa 2: primera importación — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:subagent-driven-development o superpowers:executing-plans para
> ejecutar este plan tarea a tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** un módulo de Foundry, Roll2Go Importer, que desde la ficha de un personaje lee el enlace o el archivo de Roll2Go
y crea el personaje con sus mecánicas, eligiendo qué importar.

**Arquitectura:** el módulo separa lo que decide de lo que escribe. `read`, `match`, `convert` y `plan` son funciones puras,
con pruebas en Vitest; `library`, `apply`, `check` y `ui` hablan con Foundry y son finas. Todo lo que conoce la forma de
dnd5e 6.1 vive en `convert/` y `match`. Nada se escribe hasta tener el plan completo.

**Tecnología:** TypeScript empaquetado con esbuild en un solo archivo ESM; Foundry 14 (ApplicationV2) y dnd5e 6.1.

**Diseño:** `docs/superpowers/specs/2026-12-20-exportar-foundry-design.md`, §4 «En Foundry», 5.4, 6 y 8, y la etapa 2 del §9.

## Condiciones globales

- Rama `feat/exportar-foundry`. Al terminar la etapa se puede proponer unirla a `main`; antes, no.
- Versiones: Foundry 14, dnd5e 6.1. Con otra versión menor de dnd5e 6 se avisa; con otra principal no se importa.
- El archivo y la respuesta del servidor **no son de fiar**: se validan, el HTML se limpia en Foundry y no se ejecuta nada.
- El enlace (con su clave) se guarda solo en el navegador (`localStorage`), nunca en el actor, en ajustes de mundo ni en la
  consola.
- Nada se adivina: sin coincidencia exacta se crea desde Roll2Go. Una entrada de un libro propio (`license: "own"`) no se
  empareja nunca.
- «Completo» solo si todo se ha convertido; si falta algo, «a mano» con el motivo.
- Textos del módulo en `lang/es.json` y `lang/en.json`, con las mismas claves.
- La única dependencia nueva es `esbuild` como `devDependency`; ya está instalada (0.28.2) a través de otras.
- **Foundry real:** las pruebas van en un mundo nuevo llamado «Roll2Go Pruebas». Nunca se abre ni se toca «Renacidos». Crear
  el mundo y enlazar el módulo en `D:\FoundryVTT\Archivos\Data\modules` lo hace el usuario, o se hace con su permiso.
- Commits solo con las rutas de la tarea.

## Lo medido antes de escribir este plan

Con el Manual 2024 completo y los compendios de dnd5e 6.1.2:

| | Compendio | Datos convertibles | Solo texto |
| --- | --- | --- | --- |
| Rasgos de clase | 148 | 16 | 119 |
| Rasgos de subclase | 58 | 128 | 123 |
| Dotes | 19 | 34 | 27 |
| Conjuros | 323 | 57 | 11 |
| Objetos | 160 | 3 | 60 |

- Lo de «solo texto» es, sobre todo, introducciones («Circle of the Moon»), marcadores («Barbarian Subclass», «Epic Boon») y
  rasgos que solo dan conjuros. No son mecánicas perdidas.
- Los datos abreviados usan `utility` 140, `save` 69, `heal` 39, `damage` 30, `summon` 15, `attack` 11, `enchant` 5, `cast` 4,
  `check` 1 y `transform` 1. Todos menos `summon`, `enchant`, `cast` y
  `transform` suman el 92 %.
- dnd5e redirige las claves antiguas de efectos (`ActiveEffect5e.SHIM_FIELDS`), así que se aceptan; `ac.calc` no, y pasa a
  `ac.calcs`.
- La velocidad y los sentidos los calcula dnd5e a partir de la especie y de los efectos de los rasgos: **el módulo no los
  escribe**.
- dnd5e trae los linajes como rasgos («Drow», «Black Dragon Ancestor», «Abyssal»).

## Casos que conviene vigilar

1. **Enano con Dureza enana, o la dote Duro:** los PG extra llegan por el rasgo de la especie en el compendio. Si no se añaden
   los rasgos que concede la especie, faltan PG; si además se escriben, se cuentan dos veces. (Tareas 4 y 6)
2. **Dos «Ataque adicional» o «Defensa sin armadura» de clases distintas:** cada uno tiene que salir de su clase. (Tarea 3)
3. **La ficha de Foundry ya tiene clase, o ya se importó antes:** no se mezcla ni se duplica; en esta etapa se rechaza con
   un aviso. (Tarea 6)
4. **Un jugador sin permiso, o que cierra la ventana a mitad:** el actor queda entero o como estaba. (Tarea 7)
5. **El enlace apunta a `localhost` y lo pega otra persona:** el error dice que no llega a Roll2Go y ofrece el archivo, no
   «Error de red». (Tareas 2 y 8)

## Archivos

```text
foundry-module/
  module.json            manifiesto (la versión sale de package.json al construir)
  src/main.ts            registro: ajustes, icono en la ficha
  src/globals.d.ts       tipos mínimos de los globales de Foundry que se usan
  src/types.ts           ItemSource, Matched, ImportPlan, Report…
  src/read/link.ts       enlace → { origin, characterId, key }
  src/read/validate.ts   comprobación del contenido
  src/read/client.ts     peticiones a Roll2Go
  src/memory.ts          enlace y casillas recordados en el navegador
  src/library.ts         índice y lectura de compendios (Foundry)
  src/match/match.ts     qué documento del compendio es cada entrada (puro)
  src/match/aliases.ts   nombres distintos en el SRD
  src/convert/ids.ts     habilidades, armas, herramientas, idiomas, estados → claves de dnd5e
  src/convert/activities.ts, effects.ts, uses.ts     datos abreviados → dnd5e
  src/convert/items.ts   una entrada, conjuro u objeto → ItemSource
  src/convert/actor.ts   datos del actor
  src/plan.ts            buildPlan (puro)
  src/apply.ts, src/check.ts
  src/ui/importer.ts, templates/*.hbs, styles/importer.css, lang/*.json
scripts/build-foundry-module.ts     esbuild, manifiesto y zip
app/foundry/module.json/route.ts    manifiesto con la dirección de Roll2Go, para instalar desde Foundry
tests/foundry-module/               pruebas puras, con el Vitest de la raíz
```

El diseño daba al módulo su propio `package.json`. Se usa el de la raíz: mismas versiones de TypeScript, Vitest y ESLint, y el
tipo compartido se importa directamente.

---

### Task 1: Cerrar el formato en Roll2Go

**Archivos:** cambiar `lib/shared/foundryExport.ts`, `lib/rules/dnd2024/export/{index,entries}.ts`; pruebas en
`tests/dnd2024/export/`.

**Interfaces** — cambios en `FoundryExport` (sigue en la versión 1: nadie lo consume todavía):

```ts
proficiencies.masteries: { key: string; bookId: string }[];
proficiencies.languages: { key: string | null; bookId: string | null; name: string }[];
ExportItem.uses?: { max: number; used: number; kind: "uses" | "charges" };   // sustituye a `used`
ExportEntry.from?: { instanceId: string | null; level: number };             // deja de ser null en opciones y dote de origen
```

- `uses` sale de `itemUses(entry)` (`lib/rules/dnd2024/sheet/itemUse.ts`); si no declara usos pero hay gastados, se omite.
- `from` de una opción (`progression:eldritch invocations|warlock|xphb`): la clase o subclase de esa progresión, a través de
  `heldOptionalFeatures(...).source`. El de la dote del trasfondo: el trasfondo. Las demás dotes siguen con `null`.
- Comentarios en el tipo: qué campos son **texto plano** (todos los de `details` salvo `backstory`, `notes` de objetos,
  `details` y `notes` de lo personalizado, `description` de los estados) y cuáles HTML (`text`, `backstory`); que `data` puede
  llevar BBCode; que `speed` y `darkvision` incluyen rasgos de clase y son solo para comprobar; que el legado sustituye la
  velocidad y las defensas de su especie.

- [ ] **Paso 1: pruebas que fallan:** una invocación tiene `from.instanceId` de la clase de Brujo; la dote del Acólito, el del
  trasfondo; una varita con «tiene 7 cargas» y `used: 3` da `{ max: 7, used: 3, kind: "charges" }`; un objeto sin usos no lleva
  el campo; `masteries` e idiomas llevan su `bookId`.
- [ ] **Paso 2:** `npx vitest run tests/dnd2024/export` → fallan esas cinco. **Paso 3:** implementar. **Paso 4:** pasan todas.
- [ ] **Paso 5: commit** `feat(export): cerrar el formato antes del módulo`.

---

### Task 2: Leer enlace, archivo y respuesta

**Archivos:** crear `foundry-module/src/read/{link,validate,client}.ts`, `src/memory.ts`, `src/types.ts`, `src/globals.d.ts`;
pruebas `tests/foundry-module/read.test.ts`.

**Interfaces (produce)**

```ts
export type Link = { origin: string; characterId: string; key: string };
export type LinkError = "empty" | "format" | "noKey";
export function parseLink(text: string): Link | LinkError;
export type ReadError = "notJson" | "tooBig" | "notRoll2Go" | "newerFormat" | "otherSystem" | "invalid";
export function validateExport(value: unknown): { ok: true; data: FoundryExport } | { ok: false; error: ReadError; detail?: string };
export function parseFile(text: string): ReturnType<typeof validateExport>;      // máximo 5 MB
export type FetchError = "unreachable" | "mixedContent" | "badLink" | "tooMany" | "server";
export function fetchCharacter(link: Link, doFetch?: typeof fetch): Promise<{ ok: true; data: FoundryExport } | { ok: false; error: FetchError | ReadError }>;
export function fetchPortrait(link: Link, doFetch?: typeof fetch): Promise<Blob | null>;
```

- `parseLink` admite `http(s)`, espacios alrededor y cualquier puerto. La clave es `#foundry=` y 22 caracteres. La dirección
  de la ficha sin clave da `noKey`.
- `validateExport` comprueba la forma de todo lo que el módulo lee, con pequeños validadores propios en el estilo de
  `lib/rules/schemas.ts`; además, que los `instanceId` no se repiten. `formatVersion` mayor → `newerFormat`.
- `mixedContent`: la página es HTTPS y el enlace HTTP a algo que no es `localhost` ni `127.0.0.1`. Se detecta antes de pedir.
- `memory.ts` guarda `roll2go-importer.<mundo>.<actor>` con `{ link, sections }`. Si `localStorage` falla, no pasa nada.

- [ ] **Paso 1: pruebas que fallan**

```ts
it.each([
  ["http://localhost:3000/characters/6adb02ef2fc06b6407554d06#foundry=" + K, { origin: "http://localhost:3000", characterId: ID, key: K }],
  ["  https://r2g.es/characters/" + ID + "?x=1#foundry=" + K + " ", { origin: "https://r2g.es", characterId: ID, key: K }],
  ["http://localhost:3000/characters/" + ID, "noKey"],
  ["javascript:alert(1)#foundry=" + K, "format"], ["", "empty"], ["hola", "format"],
])("enlace %s", (text, expected) => expect(parseLink(text)).toEqual(expected));
```

  Más: el contenido real de `build()` (`tests/dnd2024/export/sample.ts`) pasado por JSON es válido; sin `entries`, con un
  `instanceId` repetido, con `level: "5"` o con `hp: [null]` es `invalid` y `detail` nombra el campo; `formatVersion: 2` da
  `newerFormat`; un JSON cualquiera, `notRoll2Go`; 404 → `badLink`, 429 → `tooMany`, 500 → `server`, fallo de red →
  `unreachable`; desde una página HTTPS, `http://10.0.0.2` → `mixedContent` **sin llamar** a `fetch`; la petición lleva
  `credentials: "omit"` y la clave solo en el cuerpo.
- [ ] **Paso 2:** `npx vitest run tests/foundry-module` → falla. **Paso 3:** implementar. **Paso 4:** pasa. `npx tsc --noEmit` limpio.
- [ ] **Paso 5: commit** `feat(foundry): leer el personaje de Roll2Go`.

---

### Task 3: Emparejar con los compendios

**Archivos:** crear `src/match/{match,aliases}.ts`, `src/library.ts`; pruebas `tests/foundry-module/match.test.ts` y
`tests/foundry-module/library.ts` (compendio de prueba en memoria).

**Interfaces**
- Produce:

```ts
export type ItemSource = { _id?: string; name: string; type: string; img?: string | null; system: Record<string, unknown>; effects?: unknown[]; flags?: Record<string, unknown> };
export type CompendiumDoc = { uuid: string; source: ItemSource };
/** Lo que el emparejador necesita de los compendios marcados en «Fuentes», ya en su orden. */
export interface Library {
  find(types: readonly string[], name: string): Promise<CompendiumDoc | null>;        // nombre normalizado, rules "2024"
  findSubclass(classIdentifier: string, name: string): Promise<CompendiumDoc | null>;
  get(uuid: string): Promise<CompendiumDoc | null>;
}
export type Matches = Map<string /* instanceId */, CompendiumDoc>;
export type Granted = { instanceId: string; from: string; doc: CompendiumDoc; level: number };
export function matchAll(data: FoundryExport, library: Library): Promise<{ matches: Matches; granted: Granted[] }>;
export function foundryLibrary(packIds: string[]): Library;                            // library.ts
```

Reglas:
- `normalize`: minúsculas, apóstrofos rectos y sin espacios dobles. `aliases.ts` traduce antes de buscar: los 17 conjuros con
  nombre propio de mago que el SRD renombra («bigby's hand» → «arcane hand», «melf's acid arrow» → «acid arrow»…), «magic initiate;
  cleric|druid|wizard» → «magic initiate», los dragones («dragonborn (black)» → «black dragon ancestor»), los linajes de gigante
  («cloud giant ancestry» → «cloud's jaunt (cloud giant)») y de tiefling («abyssal legacy» → «abyssal»). La lista completa se
  saca comparando las entradas `srd52` sin pareja con los nombres de los compendios.
- Rasgos de clase y subclase: solo entre los que concede (`ItemGrant`) su clase o subclase **a ese nivel**. Si la subclase no
  está en el compendio, sus rasgos no se buscan por nombre suelto.
- Opciones (`optionalFeature`) y opciones elegidas (`chosen`): como `feat`, por nombre.
- `granted`: los rasgos que concede la **especie** del compendio hasta el nivel del personaje («Dwarven Toughness»…). No los de
  clases ni trasfondos, que Roll2Go ya exporta. `instanceId`: `<id de la especie>/<id del documento>`.
- `library.ts` usa `pack.getIndex({ fields: ["system.identifier", "system.classIdentifier", "system.source.rules"] })` y
  `fromUuid`; guarda en memoria lo ya leído. Un compendio sin permiso de lectura se salta.

- [ ] **Paso 1: pruebas que fallan**, con un compendio en memoria que tenga Guerrero y Bárbaro (los dos con «Extra Attack»),
  Monje y Bárbaro (los dos con «Unarmored Defense»), Enano con sus tres rasgos, «Arcane Hand» y una «Fireball» de 2014:
  - «Extra Attack» de un Bárbaro/Guerrero sale de la clase correcta, comparando el `uuid`;
  - un rasgo homónimo de un libro `own` no se empareja;
  - *Bigby's Hand* encuentra «Arcane Hand»; *Fireball* de 2014 no vale;
  - el Enano trae «Dwarven Toughness» en `granted`, y a nivel 4 el Goliat no trae «Large Form» (nivel 5);
  - si dos compendios tienen el objeto, gana el primero del orden.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** `npx vitest run tests/foundry-module` pasa.
- [ ] **Paso 5: commit** `feat(foundry): emparejar con los compendios`.

---

### Task 4: Convertir rasgos, conjuros y objetos

**Archivos:** crear `src/convert/{ids,activities,effects,uses,items}.ts`; pruebas `tests/foundry-module/convert.test.ts`.

**Interfaces (produce)**

```ts
export type Converted<T> = { value: T; missing: string[] };        // `missing`: claves de idioma de lo que no se ha podido
export type Ctx = { makeId: () => string; useSpanish: boolean; idOf: (instanceId: string) => string | undefined; scales: ReadonlySet<string>; resources: ReadonlyMap<string, string> };
export function convertActivities(list: unknown, ctx: Ctx): Converted<Record<string, object>>;
export function convertEffects(list: unknown, ctx: Ctx): Converted<object[]>;
export function convertUses(entry: { foundry?: unknown; uses?: ExportUse[] }): Converted<object | null>;
export function entryItem(entry: ExportEntry, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource>;
export function spellItem(spell: ExportSpell, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource>;
export function inventoryItem(item: ExportItem, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource>;
export function customItem(item: ExportCustom, ctx: Ctx): Converted<ItemSource>;
```

**Con pareja en el compendio:** se copia el documento y solo cambian `_id`, el nombre (si está en español), la descripción (si
hay `text`), los usos gastados, lo propio de cada tipo (abajo) y las marcas. `_stats.compendiumSource` = su `uuid`.

**Sin pareja:**

| Tipo | Documento |
| --- | --- |
| Rasgo, opción, dote, legado | `feat`, con `system.type.value` `class`, `class`, `feat` o `race` |
| Especie, trasfondo, clase, subclase | `race`, `background`, `class`, `subclass` |
| Conjuro | `spell`, con escuela, nivel, componentes, tiempo, alcance y duración de `SpellData`; si hay `damage` o `healing`, una acción con sus dados |
| Objeto | `weapon` con una acción de ataque, `equipment` para armaduras, `tool`, `container`, `consumable` o `loot` según `ItemData` |
| Añadido a mano | `feat` con su texto escapado; un ataque, además, como `weapon` sin acción si su daño no es una fórmula de dados |

- **Acciones** admitidas: `attack`, `save`, `damage`, `heal`, `utility`, `check`. Las otras cuatro van a `missing`
  («Invocación», «Encantamiento», «Conjuro vinculado», «Transformación») y el rasgo queda a mano. La lista pasa a objeto con
  `_id` de 16 caracteres; los campos se copian por **lista de permitidos** de cada tipo, no tal cual.
- **Consumo:** `target.prop/uid` → el rasgo con esa clave (`ctx.idOf`); `consumes.name` («Focus Point») → `ctx.resources`. Si no
  se encuentra, `missing` «Coste».
- **Efectos:** `mode` → `type` (`ADD` → `add`, `OVERRIDE` → `override`, `UPGRADE` → `upgrade`, `DOWNGRADE` → `downgrade`,
  `MULTIPLY` → `multiply`); los cambios van en `system.changes`. `ac.calc` con `OVERRIDE` pasa a `ac.calcs` con `add`. Claves
  admitidas: las que empiezan por `system.traits.`, `system.attributes.`, `system.bonuses.`, `system.abilities.`,
  `system.skills.`, `system.damage.`, `system.attack.` y `system.properties`, más `name`. Cualquier otra (incluidas `flags.` y
  `activities[`) → `missing` «Efecto». Un efecto que no sea permanente se crea apagado.
- **Fórmulas:** una `@scale.x.y` que no esté en `ctx.scales` → `missing` «Escala de clase». Las fórmulas solo admiten dígitos,
  dados, `@rutas`, `+ - * / ( ) ,` y las funciones `min max floor ceil round clamp ternary`; otra cosa → `missing` «Fórmula».
- **Usos:** los de la exportación mandan. El máximo conserva la fórmula de `foundry` si la hay (para que suba de nivel con la
  ficha) y, si no, el número. Recuperación: `lr` completa y, según `short`, `sr` completa o con fórmula. En una especie con
  varios contadores, cada uno va al rasgo concedido con ese identificador (`#breath-weapon`) o a un `feat` propio.
- **Conjuros:** `method` y `prepared` (0, 1, 2) salen de la exportación; `special` → `innate`, sin usos, y `missing` «Cómo se
  lanza». `sourceItem`: `class:<identificador>` o `subclass:<identificador>`. `uses` → usos del conjuro con recuperación larga
  (y corta con `short`).
- **Objetos:** cantidad, equipado, sintonizado, contenedor (`ctx.idOf`) y usos.
- **Opciones elegidas:** con `entry`, un `feat` más, con la misma procedencia. Sin él, se añade el nombre a la descripción.
- **Identificador:** siempre en inglés, de `identifier` o del nombre.
- **Marcas:** `flags["roll2go-importer"] = { instanceId, key, bookId }` en todo.

- [ ] **Paso 1: pruebas que fallan**, con datos reales abreviados de 5etools copiados en la prueba (son los citados aquí):
  - *Psionic Strike*: acción `damage` con `@scale.psi-warrior.die.die`; sin esa escala, `missing` contiene «Escala de clase» y
    la acción **no** se crea a medias;
  - *Healing Light*: `uses.max` es `1 + @classes.warlock.levels`, acción `heal` y recuperación `lr`;
  - *Draconic Resilience*: `ac.calc OVERRIDE unarmoredBard` → `{ key: "system.attributes.ac.calcs", type: "add", value: "unarmoredBard" }`;
  - una acción `summon` → `missing` y `value` vacío;
  - un efecto con clave `flags.dnd5e.x` se descarta y se anota;
  - fórmula `1d6; alert(1)` → `missing`;
  - un conjuro `special` no sale nunca como `atwill`;
  - un objeto con pareja conserva las acciones del compendio y cambia nombre, cantidad y `_stats.compendiumSource`;
  - nombre con `<b>` en un objeto a mano: sale escapado en la descripción;
  - `useSpanish: false` deja el nombre en inglés.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa; `tsc` y `eslint foundry-module` limpios.
- [ ] **Paso 5: commit** `feat(foundry): convertir rasgos, conjuros y objetos a dnd5e`.

---

### Task 5: Datos del actor y clases

**Archivos:** crear `src/convert/actor.ts`; ampliar `convert/items.ts`; pruebas `tests/foundry-module/actor.test.ts`.

**Interfaces (produce)**

```ts
export type Section = "name" | "abilities" | "classes" | "origin" | "features" | "hp" | "hitDice" | "slots" | "uses" | "xp"
  | "languages" | "weapons" | "gear" | "coins" | "spells" | "biography" | "image";
export function actorData(data: FoundryExport, sections: ReadonlySet<Section>): Converted<Record<string, unknown>>;  // claves «system.abilities.str.value»…
export function classItem(cls: ExportClass, entry: ExportEntry, match: CompendiumDoc | undefined, children: GrantedChild[], ctx: Ctx): Converted<ItemSource>;
export type GrantedChild = { id: string; uuid: string | null; level: number };
```

- **Actor:** puntuaciones; salvaciones `proficient: 1`; habilidades `value` 0,5/1/2 (`acrobatics` → `acr`, las 18); armaduras
  `lgt med hvy shl`; armas `sim mar` y las sueltas por su clave; herramientas; idiomas (`thieves' cant` → `cant`) y los que no
  se reconocen a `custom`; maestrías; defensas a `dr`, `di`, `dv`, `ci`; tamaño `sm med lg`; monedas; PX; PG actuales y
  temporales; inspiración y agotamiento (con `hp`); espacios `system.spells.spell1.value` = máximo menos gastados, y `pact`;
  biografía y detalles, con el texto plano escapado. Una clave sin equivalente va a `custom`, no se pierde.
- **No escribe** velocidad, visión, CA ni PG máximos.
- **Clase:** `system.levels`; en su avance `HitPoints`, `value = { "1": "max", "2": 7, … }` con los niveles de esa clase;
  `hd.spent`; en cada `ItemGrant` hasta su nivel, `value.added = { <id>: <uuid> }` de los rasgos que sí se crean, y en
  `Subclass`, el suyo. A esos rasgos, `flags.dnd5e.advancementOrigin = "<id clase>.<id avance>"`.
- **Clase sin pareja:** dado de golpe, salvaciones, lanzamiento (`full half third pact`) y un avance `HitPoints`; cada columna
  de su tabla con números, un `ScaleValue` con ese `id`, para que funcionen sus `@scale`.

- [ ] **Paso 1: pruebas que fallan:** con `build()` (mago 2), `system.skills.prc.value` es 1, `system.abilities.int.value` es 17,
  `system.spells.spell1.value` es 1 (3 menos 2), no existe ninguna clave que contenga `movement`, `senses`, `ac` ni `hp.max`; con
  solo `name`, el resultado tiene una única clave; `classItem` da `{ "1": "max", "2": 4 }`; un idioma «Élfico» escrito a mano va
  a `custom`; una apariencia `<b>` sale escapada; multiclase: la segunda clase no tiene `"max"`.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): datos del actor y clases`.

---

### Task 6: El plan de importación

**Archivos:** crear `src/plan.ts`; pruebas `tests/foundry-module/plan.test.ts`.

**Interfaces (produce)**

```ts
export type Status = "complete" | "manual" | "skipped";
export type ReportLine = { section: Section; name: string; status: Status; reasons: string[]; source: "compendium" | "roll2go" };
export type ImportPlan = { actorUpdate: Record<string, unknown>; items: ItemSource[]; report: ReportLine[]; warnings: string[] };
export type ActorState = { hasRoll2GoItems: boolean; hasClass: boolean; otherCharacter: boolean };
export function buildPlan(input: { data: FoundryExport; matched: Awaited<ReturnType<typeof matchAll>>; sections: ReadonlySet<Section>; options: { spanish: boolean; compendiumIcons: boolean }; actor: ActorState; makeId: () => string }): ImportPlan | { blocked: "alreadyImported" | "hasClass" };
export function hiddenEntry(entry: ExportEntry): boolean;
```

- **Orden de los ids:** primero se asigna un `_id` a cada `instanceId`; después se convierte todo, para que consumos y
  contenedores se resuelvan en cualquier orden.
- **Reparto por casilla:** `origin` (especie, legado, trasfondo y lo concedido por la especie), `classes` (clases, subclases),
  `features` (rasgos, opciones, dotes, añadidos), `weapons`, `gear`, `spells`.
- `hiddenEntry`: marcadores que no son rasgos y no se crean: los que dan la subclase (nombre `… Subclass` o `Subclass Feature`),
  «Ability Score Improvement» y «Epic Boon» (la elección ya está exportada), y la introducción de la subclase (mismo nombre
  que ella). No salen en el informe.
- **Completo:** viene del compendio; o se ha convertido sin nada en `missing`; o lo único que hace es dar conjuros (`data.spells`),
  que ya van aparte. Especie, legado, trasfondo, clase y subclase lo son siempre: sus reglas están en sus rasgos.
- **A mano:** algo en `missing`, o un rasgo del que solo hay texto («Solo texto: aplica sus reglas a mano»). Francotirador
  (Sharpshooter) no se puede dar por completo solo porque el libro no traiga datos.
- **Bloqueos:** con objetos de Roll2Go o con una clase ya puesta no se importa («Actualizar llegará en la siguiente versión.
  Usa un personaje nuevo.»).
- **Avisos:** conjuros marcados sin su clase; ficha con agotamiento o estados que no viajan.

- [ ] **Paso 1: pruebas que fallan**, con `build()` y la biblioteca en memoria:
  - todas las casillas: un `class`, los `_id` son únicos y de 16 caracteres, y todo lleva su marca;
  - con solo `spells`, los objetos son todos `spell` y `actorUpdate` está vacío;
  - por **cada** sección: marcar solo esa no crea ni cambia nada de las demás (tabla `it.each`);
  - Enano: «Dwarven Toughness» aparece una vez, y `actorUpdate` no toca los PG máximos;
  - «Barbarian Subclass» no se crea ni sale en el informe;
  - una dote sin pareja ni datos sale «a mano», con el motivo «Solo texto»; una que solo da conjuros, completa;
  - un contenedor y su contenido quedan enlazados aunque el contenido vaya antes;
  - actor con clase → `{ blocked: "hasClass" }`.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): plan de importación`.

---

### Task 7: Construir el módulo, escribir en Foundry y banco de conversión

**Archivos:** crear `foundry-module/module.json`, `src/{main,apply,check}.ts`, `scripts/build-foundry-module.ts`,
`foundry-module/bench/bench.ts`; cambiar `package.json` (`build:foundry`, `esbuild`), `.gitignore`; prueba
`tests/foundry-module/check.test.ts`.

**Interfaces (produce)**

```ts
export function applyPlan(actor: Actor5e, plan: ImportPlan, portrait: Blob | null): Promise<{ ok: true } | { ok: false; restored: boolean; error: string }>;
export type Difference = { label: string; foundry: number; roll2go: number };
export function compare(expected: FoundryExport["expected"], actual: ActualValues, sections: ReadonlySet<Section>): Difference[];   // pura
export function readActual(actor: Actor5e, data: FoundryExport): ActualValues;
```

- **`applyPlan`:** un `Set` de actores en curso impide dos a la vez. Guarda `actor.toObject()`; crea los objetos con
  `createEmbeddedDocuments("Item", items, { keepId: true })` **antes** de actualizar el actor (los PG dependen de la clase);
  después, `actor.update` con clase original, especie y trasfondo. Si falla, borra los objetos creados y restaura `name`,
  `img` y `system` de la copia; si eso también falla, lo dice. El HTML pasa por `foundry.applications.ux.TextEditor.cleanHTML`.
- **Retrato:** con permiso `FILES_UPLOAD`, a `worlds/<mundo>/roll2go/<actor>.<ext>`. Si falla, es un aviso, no un error.
- **`compare`:** nivel, PG, CA, iniciativa, velocidad, características, salvaciones, habilidades, CD y espacios; solo lo que
  depende de las casillas marcadas.
- **Construcción:** `npm run build:foundry` deja en `foundry-module/dist/` el módulo y en `public/foundry/roll2go-importer.zip` su
  zip (escrito sin compresión por el propio script, para no depender de herramientas del sistema). Los dos, fuera de git.
  `npm run build` lo llama antes (`prebuild`).

- [ ] **Paso 1: prueba de `compare` que falla**, implementar y pasar: iguales → `[]`; PG 42 y 44 → una diferencia; sin la casilla
  `abilities` no se comparan.
- [ ] **Paso 2:** `npm run build:foundry` → existe el zip, con `module.json` dentro de la raíz, y `main.js` no contiene `eval(`
  ni `new Function`.
- [ ] **Paso 3: pedir al usuario** el mundo «Roll2Go Pruebas» (dnd5e, sin contraseña para el GM, con Roll2Go Importer como único
  módulo activo) y permiso para enlazar `foundry-module/dist` en la carpeta de módulos.
- [ ] **Paso 4: banco de conversión dentro de Foundry.** `bench.ts` recorre el Manual completo exportado a un JSON local (no se
  sube a git), convierte cada entrada y la valida con `new Item.implementation(source, { strict: true })`. Da, por tipo, cuántas
  son completas, a mano o no válidas, y por qué. **Se acepta con 0 no válidas.** Anotar el resultado en el §11 del diseño.
  Si los rasgos a mano pasan del 25 % de los que tienen mecánica, parar y decidir con el usuario antes de seguir.
- [ ] **Paso 5: commit** `feat(foundry): escribir el personaje y comprobarlo`.

---

### Task 8: La ventana y el icono

**Archivos:** crear `src/ui/importer.ts`, `templates/{header,import,options,sources,advanced,help,details}.hbs`,
`styles/importer.css`, `lang/{es,en}.json`, `assets/roll2go.svg`; cambiar `main.ts`; prueba `tests/foundry-module/lang.test.ts`.

- **Icono:** `Hooks.on("renderActorSheetV2", …)` añade un botón en `.window-header`, antes de cerrar, si el actor es un
  personaje, se tiene como dueño y no está ya. `getHeaderControlsActorSheetV2` lo añade también al menú «⋮». `aria-label` y
  globo «Importar desde Roll2Go».
- **Ventana:** `HandlebarsApplicationMixin(ApplicationV2)`, una por actor, como la del diseño §4: cabecera con enlace, marca,
  retrato e id; pestañas Importar (Importar, Opciones, Fuentes), Avanzado y Ayuda; detalles abajo. **No** se muestra
  «Actualizar Roll2Go» (etapa 4) ni las opciones que solo sirven al reimportar (etapa 3).
- Pegar el enlace lo lee solo; la primera vez con una dirección nueva pide confirmación y la muestra.
- Casillas de la primera vez: todas salvo «Imagen», que sale bloqueada sin permiso para subir archivos.
- **Fuentes:** compendios de objetos visibles, con casilla y botones subir y bajar. Por defecto, `dnd-players-handbook` si está y
  los `dnd5e.*24`. Se guarda por mundo en un ajuste de cliente.
  «No usar compendios» crea todo desde Roll2Go.
- «Ver cambios» enseña el informe por secciones, con el motivo de cada «a mano». Tras importar, las diferencias de `compare`.
- Cada error de las tareas 2 y 7 tiene su texto. `unreachable`: «No se llega a Roll2Go en {origen}. Si la dirección es localhost, solo funciona
  en el ordenador donde está abierto. Puedes pedir el archivo e importarlo en Avanzado.».
- El HTML de Roll2Go no se inserta nunca en la ventana; los nombres van escapados por Handlebars.

- [ ] **Paso 1: prueba que falla:** `es.json` y `en.json` tienen las mismas claves, y toda clave usada en `src/` y `templates/`
  existe. Implementar y pasar.
- [ ] **Paso 2: probar en «Roll2Go Pruebas»:** icono en la hoja de dnd5e y, activándola después, en Tidy5e; enlace bueno, anulado, sin clave
  y con Roll2Go apagado; importar desde archivo; todo con teclado.
- [ ] **Paso 3: commit** `feat(foundry): ventana de importación`.

---

### Task 9: Instalación y ayuda

**Archivos:** crear `app/foundry/module.json/route.ts`, `content/help/personajes-foundry.md`; cambiar `FoundryExportDialog.tsx`,
`knowledge/roll2go/uso-de-la-web.md`, `README.md`, `scripts/eval-assistant.ts`, `lib/shared/help/` si hace falta; prueba
`tests/api/foundryManifest.test.ts`.

- `GET /foundry/module.json` sirve el manifiesto con `manifest` y `download` absolutos (`requestOrigin`), sin caché, para pegarlo en
  Foundry en «Instalar módulo». Si el zip no está construido, 404 con un mensaje claro.
- El diálogo de la ficha añade «Cómo instalar el módulo», que abre el artículo de ayuda, y la dirección del manifiesto con botón
  de copiar.
- `eval-assistant.ts` comprobaba que el asistente **no** inventara esta función: ahora debe explicarla.

- [ ] **Paso 1: prueba del manifiesto que falla**, implementar y pasar: direcciones con el host de la petición; versión igual a la
  de `package.json`.
- [ ] **Paso 2:** instalar desde Foundry con esa dirección en una copia limpia del mundo de pruebas.
- [ ] **Paso 3: commit** `feat(foundry): instalar el módulo desde Roll2Go`.

---

### Task 10: Comprobación de la etapa

- [ ] **Paso 1:** `npx vitest run && npx tsc --noEmit && npm run lint && npm run build` → limpio (la prueba de `auth.test.ts` de la
  contraseña puede fallar por milisegundos: repetirla sola).
- [ ] **Paso 2: los cuatro personajes del §10 del diseño**, creados en Roll2Go con una cuenta de pruebas del usuario, importados en
  fichas vacías. Se anota cada diferencia de `compare` con su explicación; una sin explicar es un fallo.
- [ ] **Paso 3: jugar un turno con cada uno:** atacar, lanzar un conjuro con salvación, gastar un uso y un espacio, descanso largo.
- [ ] **Paso 4: fallo provocado** a mitad (un objeto no válido en el plan): la ficha queda como estaba.
- [ ] **Paso 5: cada casilla sola**, en una ficha vacía: no cambia nada de las demás.
- [ ] **Paso 6:** repetir con el archivo en lugar del enlace: mismo resultado.
- [ ] **Paso 7:** marcar la etapa 2 como hecha en el §9 del diseño. Commit.

## Qué queda fuera de esta etapa

Reimportar (etapa 3), devolver cambios a Roll2Go (etapa 4), invocaciones, encantamientos, conjuros vinculados y
transformaciones (quedan a mano), y automatizaciones de otros módulos.
