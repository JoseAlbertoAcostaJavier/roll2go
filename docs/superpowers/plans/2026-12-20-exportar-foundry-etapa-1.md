# Exportar a FoundryVTT, etapa 1: exportar desde Roll2Go — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:subagent-driven-development o superpowers:executing-plans para
> ejecutar este plan tarea a tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** que un personaje de D&D 2024 se pueda sacar de Roll2Go, con un enlace revocable o un archivo, en un formato
propio y completo que el módulo de Foundry (etapa 2) sepa reconstruir.

**Arquitectura:** un módulo puro (`lib/rules/dnd2024/export/`) convierte la hoja y sus entradas del catálogo en
`FoundryExport`, apoyado en `derive()`. Un servicio carga los datos y gestiona la clave. Tres rutas lo sirven: descarga con
sesión, claves del dueño y consulta pública con clave. Un diálogo en la cabecera de la ficha lo enseña.

**Tecnología:** Next.js 16.3.7 (App Router), React 19, TypeScript, Mongoose 9, Vitest 4. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-20-exportar-foundry-design.md`. Este plan cubre los §4 «En Roll2Go», 5.1, 5.2 y
8, y la etapa 1 del §9. Las etapas 2 a 4 tendrán su propio plan.

## Condiciones globales

- **Antes de la tarea 1**, los cambios pendientes del usuario deben estar en un commit: `SheetHeader.tsx`, `Character.ts` y
  `page.tsx` de la ficha, que este plan toca, tienen cambios suyos. Si no lo están, parar y pedirlo.
- Rama `feat/exportar-foundry`. No se une a `main` hasta la etapa 2: sin el módulo, el botón ofrecería algo que nadie puede
  usar. Por lo mismo, la ayuda (`content/help`, `knowledge/`) y el README se actualizan en la etapa 2.
- Antes de escribir una ruta, leer `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md`
  (`AGENTS.md`). `params` es una promesa.
- `lib/rules` y `lib/shared` son puros: ni `next`, ni `mongoose`, ni `lib/server`. Las rutas no importan modelos.
- Textos de interfaz y comentarios en español; botones en minúscula normal («Crear enlace»), no en mayúsculas.
- Estilo del diálogo: `DESIGN.md`, familia pizarra, con los componentes que ya existen.
- El texto oficial que no es SRD **sí** se exporta, pero solo el de las entradas que usa el personaje.
- Respuestas con datos del personaje: `Cache-Control: private, no-store`.
- Commits solo con las rutas de la tarea: `git add -- <rutas> && git commit -m "…" -- <rutas>`.
- Punto de partida: `npx vitest run` da 1946 de 1947. Falla a veces `tests/server/auth.test.ts` («recuperar la contraseña
  cierra todas las sesiones…») por una comparación de milisegundos, ajena a este plan.

## Casos que conviene vigilar

1. **Furia o Escudo encendidos al exportar:** no deben quedar sumados para siempre en la ficha de Foundry. (Tarea 2)
2. **Guanteletes de fuerza de ogro equipados:** la Fuerza 19 la pondrá el objeto en Foundry; si va también en la
   característica, al quitárselos no baja. (Tarea 2)
3. **La misma dote dos veces en el nivel 1** (Iniciado en la magia por trasfondo y por especie): cada una necesita su
   identificador. (Tarea 2)
4. **Descripción de un libro propio con HTML o un enlace `javascript:`:** debe salir como texto. (Tarea 1)
5. **Ficha antigua (v1) que abre el director:** sus objetos reciben ids nuevos en cada lectura; exportarla rompería las
   reimportaciones. Se rechaza con un aviso, no se exporta con ids inestables. (Tarea 5)

## Archivos

| Archivo | Responsabilidad |
| --- | --- |
| `lib/utils/bbcodeHtml.ts` (nuevo) | BBCode a HTML seguro |
| `lib/shared/foundryExport.ts` (nuevo) | Tipos del contenido exportado; lo usará también el módulo |
| `lib/rules/dnd2024/export/ids.ts` (nuevo) | Identificadores estables |
| `lib/rules/dnd2024/export/entries.ts` (nuevo) | Clases, especie, trasfondo, rasgos y dotes |
| `lib/rules/dnd2024/export/spells.ts` (nuevo) | Conjuros |
| `lib/rules/dnd2024/export/index.ts` (nuevo) | `buildFoundryExport`: reúne todo |
| `lib/server/characters/foundryExport.ts` (nuevo) | Carga, clave y retrato |
| `lib/server/foundryCors.ts` (nuevo) | Cabeceras para otro origen |
| `app/api/characters/[id]/foundry/route.ts` (nuevo) | Descarga con sesión |
| `app/api/characters/[id]/foundry/keys/route.ts` (nuevo) | Ver, crear y anular la clave |
| `app/api/v1/foundry/character/route.ts`, `…/portrait/route.ts` (nuevos) | Consulta con la clave |
| `app/components/characters/sheet/FoundryExportDialog.tsx` (nuevo) | Diálogo |
| `lib/models/Character.ts`, `SheetHeader.tsx`, `next.config.ts` (cambios) | Campo, botón y retratos en el despliegue |

---

### Tarea 1: BBCode a HTML

**Archivos:** crear `lib/utils/bbcodeHtml.ts`; prueba `tests/utils/bbcodeHtml.test.ts`.

**Interfaces**
- Usa: `parseBbcode`, `safeUrl`, `BbNode` de `@/lib/utils/bbcode`.
- Produce: `bbcodeToHtml(src: string): string`. Cadena vacía si no hay texto.

- [ ] **Paso 1: prueba que falla**

```ts
import { describe, expect, it } from "vitest";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";

describe("bbcodeToHtml", () => {
  it("párrafos, saltos, negrita y cursiva", () => {
    expect(bbcodeToHtml("Uno [b]dos[/b]\ntres\n\n[i]Cuatro[/i]")).toBe("<p>Uno <strong>dos</strong><br>tres</p><p><em>Cuatro</em></p>");
  });
  it("títulos y listas, fuera de los párrafos", () => {
    expect(bbcodeToHtml("[h]Furia[/h]\nTexto\n[list][*]Uno[*]Dos[/list]"))
      .toBe("<h3>Furia</h3><p>Texto</p><ul><li>Uno</li><li>Dos</li></ul>");
  });
  it("las referencias a reglas quedan como texto", () => {
    expect(bbcodeToHtml("Lanza [ref=spell:shield|xphb]Escudo[/ref].")).toBe("<p>Lanza Escudo.</p>");
  });
  it("escapa el HTML escrito por un usuario", () => {
    expect(bbcodeToHtml('<img src=x onerror="a()">')).toBe("<p>&lt;img src=x onerror=&quot;a()&quot;&gt;</p>");
  });
  it("solo enlaza http(s) y descarta imágenes y vídeos", () => {
    expect(bbcodeToHtml("[url=javascript:a()]x[/url]")).toBe("<p>x</p>");
    expect(bbcodeToHtml("[url=https://a.es/?b=1&c=2]x[/url]")).toBe('<p><a href="https://a.es/?b=1&amp;c=2" rel="noopener">x</a></p>');
    expect(bbcodeToHtml("[img]https://a.es/x.png[/img]")).toBe("");
  });
  it("vacío", () => expect(bbcodeToHtml("  \n ")).toBe(""));
});
```

- [ ] **Paso 2:** `npx vitest run tests/utils/bbcodeHtml.test.ts` → falla: no existe el módulo.
- [ ] **Paso 3: implementar.** Recorrer el árbol de `parseBbcode`. Escapar `& < > " '` en todo texto y atributo. `[h]` y
  `[list]` son bloques: cierran el párrafo abierto. En el resto, `\n\n` separa párrafos y `\n` es `<br>`; se descartan los
  saltos pegados a un bloque y los párrafos vacíos. `[url]` sin argumento usa su texto como dirección. Si `safeUrl` da
  `null`, queda el texto.
- [ ] **Paso 4:** misma orden → pasan las 6.
- [ ] **Paso 5: commit** `feat(export): convertir BBCode a HTML seguro`.

---

### Tarea 2: Tipos, identidad, clases, rasgos y dotes

**Archivos:** crear `lib/shared/foundryExport.ts`, `lib/rules/dnd2024/export/ids.ts`, `lib/rules/dnd2024/export/entries.ts`,
`lib/rules/dnd2024/export/index.ts`; prueba `tests/dnd2024/export/export.test.ts` y datos en `tests/dnd2024/export/sample.ts`.

**Interfaces**
- Usa: `derive`, `Derived` (`lib/rules/dnd2024/derive`), `summarizeClasses`, `customOf`, `statusOf`, `currentMasteries`, `fixedLanguages`,
  `chosenLanguageRefs`, `languageName`, `FIXED_LANGUAGE_NAMES_ES`, `refKey`, `bareName`, `bbcodeToHtml`.
- Produce los tipos de abajo, `instanceIds()`, `exportEntries()` y `buildFoundryExport()`. Las tareas 3 y 4 completan
  `spells`, `inventory`, `coins`, `custom`, `state` y `expected`; hasta entonces devuelven valores vacíos.

`lib/shared/foundryExport.ts`, completo (fija el contrato con el módulo):

```ts
// Contenido exportado a FoundryVTT. Sin dependencias en ejecución: lo comparten la web y el módulo de Foundry.
import type { Ability, EntryKind } from "@/lib/rules/types";

export const FOUNDRY_FORMAT = "roll2go-character";
export const FOUNDRY_FORMAT_VERSION = 1;

export type ExportBook = { id: string; key: string; name: string; license: "own" | "srd" | "official"; attribution: string };

/** Contador de usos. Una especie puede tener varios. `short`: lo que vuelve con un descanso corto. */
export type ExportUse = { key: string; name: string; max: number; used: number; short: "all" | "none" | number };

/** Datos de una entrada del catálogo. Si ya no existe, `data` es null y no hay texto. */
export type ExportCatalog = {
  kind: EntryKind; key: string; bookId: string; identifier: string;
  name: string; nameEs: string | null; srd: boolean;
  /** HTML seguro, en español si existe. */
  text?: string;
  data: unknown;
  /** Datos de Foundry en la forma abreviada de 5etools. */
  foundry?: unknown;
};

export type ExportEntry = ExportCatalog & {
  /** Estable entre exportaciones del mismo personaje. */
  instanceId: string;
  /** Quién lo concede y a qué nivel (de clase en los rasgos; de personaje en dotes y opciones). */
  from?: { instanceId: string | null; level: number };
  uses?: ExportUse[];
  /** Opciones elegidas del rasgo («Taumaturgo»…). */
  chosen?: string[];
};

export type ExportClass = {
  instanceId: string; subclass: string | null; level: number;
  /** PG de cada nivel de esta clase, sin Constitución. */
  hp: ("max" | number)[];
};

export type ExportSpell = ExportCatalog & {
  instanceId: string;
  /** `instanceId` de la clase o subclase lanzadora; null si viene de especie, dote o rasgo. */
  caster: string | null;
  origin: string;
  ability: Ability | null;
  /** `spell` y `pact` gastan espacios; `atwill`, nada; `innate`, solo sus usos. */
  method: "spell" | "pact" | "innate" | "atwill";
  prepared: "always" | "prepared" | "unprepared";
  /** Lanzamientos sin espacio por descanso largo. */
  uses?: { max: number; used: number };
};

export type ExportItem = {
  /** Id de la línea del inventario. */
  instanceId: string;
  /** null en los objetos personalizados. */
  entry: ExportCatalog | null;
  name: string; quantity: number; equipped: boolean; attuned: boolean;
  container: string | null; used: number; notes: string;
  /** Solo en los personalizados. */
  weight?: number;
};

export type ExportCustom =
  | { instanceId: string; kind: "attack"; name: string; range: string; hit: string; damage: string; notes: string }
  | { instanceId: string; kind: "action"; group: "action" | "bonus" | "reaction" | "other"; name: string; details: string }
  | { instanceId: string; kind: "feature"; section: "clase" | "especie" | "dotes" | "otros"; name: string; source: string; text: string };

export type FoundryExport = {
  format: typeof FOUNDRY_FORMAT;
  formatVersion: typeof FOUNDRY_FORMAT_VERSION;
  exportedAt: string;
  system: { id: "dnd-2024" };
  character: {
    id: string; name: string; updatedAt: string; url: string; hasPortrait: boolean;
    details: {
      pronouns: string[]; alignment: string; size: "S" | "M" | "L" | null;
      age: string; gender: string; eyes: string; hair: string; skin: string; height: string; weight: string; faith: string;
      appearance: string; personality: string; ideals: string; bonds: string; flaws: string;
      organizations: string; allies: string; enemies: string; notes: string;
      /** HTML seguro. */
      backstory: string;
      extraNotes: { title: string; text: string }[];
    };
  };
  books: ExportBook[];
  /** Sin objetos mágicos ni efectos encendidos: los aplica Foundry. */
  abilities: Record<Ability, number>;
  proficiencies: {
    saves: Ability[];
    /** 0,5 = media competencia; 2 = pericia. Solo las que no son 0. */
    skills: Record<string, 0.5 | 1 | 2>;
    armor: string[]; weapons: string[]; tools: string[];
    /** `key` es null en los escritos a mano. */
    languages: { key: string | null; name: string }[];
    /** Claves de las armas con maestría. */
    masteries: string[];
  };
  /** Sin las de objetos y efectos. `type` null: elección sin hacer. */
  defenses: { kind: "resist" | "immune" | "vulnerable" | "conditionImmune"; type: string | null }[];
  darkvision: number;
  speed: number;
  classes: ExportClass[];
  entries: ExportEntry[];
  spells: ExportSpell[];
  inventory: ExportItem[];
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  otherPossessions: string;
  custom: ExportCustom[];
  state: {
    xp: number;
    hp: { current: number; temp: number };
    /** Como `sheet.slotsUsed`: nivel del espacio o `pact`. */
    slotsUsed: Record<string, number>;
    /** Por `instanceId` de la clase. */
    hitDiceUsed: Record<string, number>;
    exhaustion: number; inspiration: boolean; conditions: string[];
  };
  /** Con los objetos equipados y sin efectos encendidos. */
  expected: {
    level: number; hpMax: number; ac: number; initiative: number; speed: number;
    abilities: Record<Ability, number>; saves: Record<Ability, number>; skills: Record<string, number>;
    /** Por `instanceId` de la clase o subclase lanzadora. */
    spellDc: Record<string, number>;
    slots: { levels: Record<string, number>; pact: { count: number; level: number } | null };
  };
};
```

`ids.ts`:

```ts
/** Identificador de una entrada según lo que la da: «libro:clave@origen». */
export const instanceId = (ref: Ref, origin: string): string => `${refKey(ref)}@${origin}`;
/** Da un sufijo («#2», «#3»…) a los repetidos, en orden. */
export function uniqueIds(): (id: string) => string;
```

Orígenes: `class`, `subclass`, `species`, `lineage`, `background`; rasgo de clase o subclase, `<refKey de quien lo da>:<nivel>`;
opción, `option:<nivel>`; dote, `feat:<nivel>`.

`entries.ts`:

```ts
export function exportCatalog(ref: Ref, entry: CatalogEntry | undefined, fallbackName: string): ExportCatalog;
export function exportEntries(sheet: Dnd2024SheetV2, d: Derived, entries: Map<string, CatalogEntry>): ExportEntry[];
```

`index.ts`:

```ts
export type ExportInput = {
  character: { id: string; name: string; pronouns: string[]; backstory: string; updatedAt: Date; hasPortrait: boolean; url: string };
  sheet: Dnd2024SheetV2;
  entries: Map<string, CatalogEntry>;   // las de la hoja y las de sus conjuros
  books: ExportBook[];
  now: Date;
};
export function buildFoundryExport(input: ExportInput): FoundryExport;
/** La hoja sin efectos encendidos; con `items: false`, tampoco objetos equipados ni sintonizados. */
export function neutralSheet(sheet: Dnd2024SheetV2, opts: { items: boolean }): Dnd2024SheetV2;
```

**Idea central:** no se recalcula ninguna regla. Se llama dos veces a `derive`: con `neutralSheet(sheet, { items: false })`
salen `abilities`, `proficiencies`, `defenses`, `darkvision` y `speed`; con `{ items: true }`, `expected` y el resto.
`neutralSheet` pone `custom.activeEffects` a `[]` y `active: false` en cada `custom.effects`; conserva las defensas y las
habilidades puestas a mano.

- [ ] **Paso 1: personaje de prueba** en `sample.ts`: `wizard(extra?: Partial<Dnd2024SheetV2>): Dnd2024SheetV2`, con `B` y `ref`
  de `../fixtureCatalog`. Mago 2, elfo drow, trasfondo Acólito (`{ int: 2, wis: 1 }`), base `str 8, dex 14, con 13, int 15,
  wis 12, cha 10`, `speciesChoices.skills: ["perception"]`, PG por nivel `{ method: "max", value: 6 }` y
  `{ method: "average", value: 4 }`, `hp.current: 5`, `slotsUsed: { "1": 2 }`. En el nivel 1, una elección `spells` con el
  truco `spell:fire bolt|xphb` y los conjuros `spell:magic missile|xphb` y `spell:shield|xphb`;
  `prepared: { "class:wizard|xphb": [ref("spell:shield|xphb")] }`. Catálogo: `buildCatalog(["class-wizard.json"])`.

- [ ] **Paso 2: pruebas que fallan**

```ts
const entries = buildCatalog(["class-wizard.json"]);
const build = (sheet = wizard(), cat = entries) => buildFoundryExport({
  character: { id: "p1", name: "Gromar", pronouns: ["he"], backstory: "[b]Hola[/b]", updatedAt: new Date("2026-12-20T10:00:00Z"), hasPortrait: false, url: "http://localhost:3000/characters/p1" },
  sheet, entries: cat, books: [{ id: B, key: "XPHB", name: "Manual", license: "official", attribution: "" }], now: new Date("2026-12-20T11:00:00Z"),
});
const CLASS = `${B}:class:wizard|xphb@class`;

it("identidad y versión del formato", () => {
  const x = build();
  expect(x).toMatchObject({ format: "roll2go-character", formatVersion: 1, system: { id: "dnd-2024" }, exportedAt: "2026-12-20T11:00:00.000Z" });
  expect(x.character.details.backstory).toBe("<p><strong>Hola</strong></p>");
});
it("características con trasfondo y competencias", () => {
  const x = build();
  expect(x.abilities).toEqual({ str: 8, dex: 14, con: 13, int: 17, wis: 13, cha: 10 });
  expect(x.proficiencies.saves).toEqual(["int", "wis"]);
  expect(x.proficiencies.skills).toEqual({ insight: 1, perception: 1, religion: 1 });
  expect(x.proficiencies.languages).toEqual([{ key: "language:common|xphb", name: "Común" }]);
  expect(x.darkvision).toBe(120);
});
it("clase con los PG de cada nivel", () => {
  expect(build().classes).toEqual([{ instanceId: CLASS, subclass: null, level: 2, hp: ["max", 4] }]);
});
it("rasgos con quien los da, y usos", () => {
  const f = build().entries.find((e) => e.key === "classFeature:arcane recovery|wizard|xphb|1")!;
  expect(f.from).toEqual({ instanceId: CLASS, level: 1 });
  expect(f.uses).toEqual([{ key: `${B}:classFeature:arcane recovery|wizard|xphb|1`, name: "Arcane recovery", max: 1, used: 0, short: "none" }]);
});
it("el texto va en español si existe y, si no, en inglés", () => {
  const k = refKey(ref("background:acolyte|xphb"));
  const text = (extra: object) => build(wizard(), new Map(entries).set(k, { ...entries.get(k)!, ...extra })).entries.find((e) => e.kind === "background")!.text;
  expect(text({ description: "English", descriptionEs: "Español" })).toBe("<p>Español</p>");
  expect(text({ description: "English", descriptionEs: "" })).toBe("<p>English</p>");
});
it("los identificadores no cambian entre exportaciones y no se repiten", () => {
  const ids = build().entries.map((e) => e.instanceId);
  expect(build().entries.map((e) => e.instanceId)).toEqual(ids);
  expect(new Set(ids).size).toBe(ids.length);
});
it("la misma dote dos veces en el nivel 1 lleva dos identificadores", () => {
  const feat = { ref: ref("feat:magic initiate; cleric|xphb"), name: "Iniciado" };
  const s = wizard();
  s.levels[0].choices.push({ type: "feat", source: "species", value: [feat] });
  const feats = build(s).entries.filter((e) => e.key === feat.ref.key).map((e) => e.instanceId);
  expect(feats).toEqual([`${refKey(feat.ref)}@feat:1`, `${refKey(feat.ref)}@feat:1#2`]);
});
it("un objeto que fija la Fuerza no cambia la característica, pero sí lo esperado", () => {
  const key = "item:gauntlets of ogre power|xdmg";
  const cat = new Map(entries).set(refKey(ref(key)), {
    ...entries.get(refKey(ref("item:greataxe|xphb")))!, ref: ref(key), name: "Gauntlets",
    data: { type: "", weight: 0, value: 0, attunement: true, bonuses: { setScores: { str: 19 } } },
  });
  const s = wizard();
  s.inventory.items.push({ id: "g", ref: ref(key), name: "Guanteletes", quantity: 1, equipped: true, attuned: true, notes: "" });
  const x = build(s, cat);
  expect(x.abilities.str).toBe(8);
  expect(x.expected.abilities.str).toBe(19);
});
it("un efecto encendido no se exporta", () => {
  const custom = { ...customOf(wizard()), effects: [{ id: "e", name: "Bendición", mod: 5, affects: ["ac" as const], active: true }] };
  expect(build(wizard({ custom })).expected.ac).toBe(12);
});
it("una entrada borrada del catálogo conserva su nombre", () => {
  const cat = new Map(entries);
  cat.delete(refKey(ref("species:elf|xphb")));
  const e = build(wizard(), cat).entries.find((x) => x.kind === "species")!;
  expect(e).toMatchObject({ name: "Elfo", data: null });
  expect(e.text).toBeUndefined();
});
```

- [ ] **Paso 3:** `npx vitest run tests/dnd2024/export` → falla: no existe el módulo.
- [ ] **Paso 4: implementar.** Los rasgos salen de `d.features` (`FeatureGroup`), que ya aplica sustituciones y Ataque
  adicional. `uses` se toma de `d.featureUses` cuando `key` u `owner` es el `refKey` de la entrada. Especie, legado,
  trasfondo, clases y subclases van siempre; el trasfondo no está en `d.features`. Los idiomas: claves fijas, elegidas y, al
  final, el texto antiguo de `sheet.languages` separado por comas, puntos y comas o saltos, con `key: null`.
  `expected.abilities` y `expected.ac` se rellenan ya en esta tarea.
- [ ] **Paso 5:** misma orden → pasan las 10. `npx tsc --noEmit` → sin errores.
- [ ] **Paso 6: commit** `feat(export): formato de exportación, rasgos y competencias`.

---

### Tarea 3: Conjuros

**Archivos:** crear `lib/rules/dnd2024/export/spells.ts`; cambiar `export/index.ts`; prueba `tests/dnd2024/export/spells.test.ts`.

**Interfaces**
- Usa: `d.spells` (`SpellsSummary`), `innateKey`, `innateMax`, `DEFAULT_SPELL_ABILITY` de `derive/spells`; `exportCatalog`,
  `instanceId`, `uniqueIds`.
- Produce: `exportSpells(d: Derived, entries: Map<string, CatalogEntry>): ExportSpell[]` y
  `spellRefs(d: Derived): Ref[]` (todas las que hay que cargar, sin repetir; la usa la tarea 5).

Un conjuro por bloque lanzador (`caster:<instanceId>` como origen del identificador), aunque salga en varias listas:

| Lista del bloque | `prepared` | `uses` |
| --- | --- | --- |
| `cantrips`, `always` | `always` | — |
| `prepared` (en modo `levelUp`, los aprendidos) | `prepared` | — |
| `spellbook` sin preparar | `unprepared` | — |
| `limited` que también está en `always` (Conjuros distintivos) | `always` | `{ max, used }` |
| `limited` que no está en ninguna otra (Arcano místico) | `always`, con `method: "innate"` | `{ max, used }` |

Si está en varias gana la de más arriba. `method` es `pact` cuando `spellcasting.progression` de la clase o subclase del
bloque es `pact`; si no, `spell`.

Los de `d.spells.other` llevan `caster: null`, `prepared: "always"` y, como origen del identificador, `other:<origin>`:

| Caso | `method` | `uses` |
| --- | --- | --- |
| Truco | `spell` | — |
| `innate` de nivel 1+, con espacios de conjuro | `spell` (2024 permite gastar un espacio) | `innateMax(…)` y `limitedUsed[innateKey]` |
| `innate` de nivel 1+, sin espacios | `innate` | igual |
| No `innate` de nivel 1+ (invocaciones) | `atwill` | — |

El nivel sale de `SpellData.level`. Si falta la entrada, se trata como de nivel 1.

- [ ] **Paso 1: pruebas que fallan.** El fixture solo trae *Fireball*; un ayudante `withSpells(cat, { "spell:shield|xphb": 1, … })`
  en `sample.ts` añade entradas `spell` copiando la suya y cambiando `ref`, `name` y `data.level`. En este archivo `entries` es
  `withSpells(buildCatalog(["class-wizard.json"]), { "spell:fire bolt|xphb": 0, "spell:dancing lights|xphb": 0,
  "spell:shield|xphb": 1, "spell:magic missile|xphb": 1, "spell:faerie fire|xphb": 1 })`.

```ts
const find = (x: FoundryExport, key: string) => x.spells.filter((s) => s.key === key);

it("mago: truco, preparado y sin preparar", () => {
  const x = build();
  expect(find(x, "spell:fire bolt|xphb")).toMatchObject([{ prepared: "always", method: "spell", caster: CLASS, ability: "int" }]);
  expect(find(x, "spell:shield|xphb")).toMatchObject([{ prepared: "prepared" }]);
  expect(find(x, "spell:magic missile|xphb")).toMatchObject([{ prepared: "unprepared" }]);
});
it("el truco del legado no es de la clase", () => {
  expect(find(build(), "spell:dancing lights|xphb")).toMatchObject([{ caster: null, origin: "Legado: Drow", method: "spell" }]);
  expect(find(build(), "spell:dancing lights|xphb")[0].uses).toBeUndefined();
});
it("conjuro innato de nivel 1 o más: un uso gratis, con lo gastado", () => {
  // Legado al nivel 3: spell:faerie fire|xphb
  const s = wizard({ limitedUsed: { [innateKey(ref("spell:faerie fire|xphb"))]: 1 } });
  s.levels.push({ n: 3, class: s.levels[0].class, classLevel: 3, hp: { method: "average", value: 4 }, choices: [] });
  expect(find(build(s), "spell:faerie fire|xphb")).toMatchObject([{ method: "spell", prepared: "always", uses: { max: 1, used: 1 } }]);
});
it("brujo: magia de pacto", () => {
  expect(build(warlock(), warlockEntries).spells.filter((s) => s.caster).every((s) => s.method === "pact")).toBe(true);
});
it("spellRefs: cada conjuro una vez", () => {
  const keys = spellRefs(derive(wizard(), entries)).map((r) => r.key);
  expect(keys).toEqual([...new Set(keys)]);
  expect(keys).toContain("spell:shield|xphb");
});
```

  `warlock()` en `sample.ts`: Brujo 1, sin legado, con una elección `spells` de un truco y dos conjuros; catálogo
  `buildCatalog(["class-warlock.json"])`.

- [ ] **Paso 2:** `npx vitest run tests/dnd2024/export/spells.test.ts` → falla.
- [ ] **Paso 3: implementar** según las tablas y enlazarlo en `buildFoundryExport`.
- [ ] **Paso 4:** misma orden → pasan las 5; `npx vitest run tests/dnd2024/export` → todo pasa.
- [ ] **Paso 5: commit** `feat(export): conjuros con su origen, preparación y usos`.

---

### Tarea 4: Inventario, estado y valores esperados

**Archivos:** cambiar `lib/rules/dnd2024/export/index.ts`; prueba `tests/dnd2024/export/state.test.ts`.

**Interfaces**
- Usa: `exportCatalog`, `instanceId`, `statusOf`, `customOf`.
- Produce: `buildFoundryExport` completo; ningún campo de `FoundryExport` queda vacío por falta de implementación.

- [ ] **Paso 1: pruebas que fallan**

```ts
it("inventario: id de línea, estado y objetos personalizados", () => {
  const s = wizard();
  s.inventory = {
    items: [
      { id: "a", ref: ref("item:greataxe|xphb"), name: "Gran hacha", quantity: 1, equipped: true, notes: "" },
      { id: "b", ref: null, name: "Llave", quantity: 2, equipped: false, notes: "De la torre", container: "c", weight: 0.5 },
    ],
    coins: { cp: 1, sp: 2, ep: 0, gp: 30, pp: 0 }, other: "Un barco",
  };
  const x = build(s);
  expect(x.inventory[0]).toMatchObject({ instanceId: "a", name: "Gran hacha", equipped: true, attuned: false, container: null, used: 0, entry: { key: "item:greataxe|xphb" } });
  expect(x.inventory[1]).toEqual({ instanceId: "b", entry: null, name: "Llave", quantity: 2, equipped: false, attuned: false, container: "c", used: 0, notes: "De la torre", weight: 0.5 });
  expect(x.coins.gp).toBe(30);
  expect(x.otherPossessions).toBe("Un barco");
});
it("estado de juego", () => {
  const s = wizard({ hitDiceUsed: { [`${B}:class:wizard|xphb`]: 1 }, exhaustion: 2, heroicInspiration: true, conditions: ["poisoned"], xp: 300 });
  expect(build(s).state).toEqual({
    xp: 300, hp: { current: 5, temp: 0 }, slotsUsed: { "1": 2 }, hitDiceUsed: { [CLASS]: 1 },
    exhaustion: 2, inspiration: true, conditions: ["poisoned"],
  });
});
it("valores esperados", () => {
  expect(build().expected).toMatchObject({
    level: 2, hpMax: 12, ac: 12, initiative: 2, spellDc: { [CLASS]: 13 }, slots: { levels: { "1": 3 }, pact: null },
  });
});
it("lo añadido a mano sale con su id y su texto seguro", () => {
  const custom = { ...customOf(wizard()), items: [{ id: "x", kind: "feature" as const, section: "otros" as const, name: "Don", source: "DM", description: "<b>a</b>" }] };
  expect(build(wizard({ custom })).custom).toEqual([{ instanceId: "x", kind: "feature", section: "otros", name: "Don", source: "DM", text: "<p>&lt;b&gt;a&lt;/b&gt;</p>" }]);
});
it("se puede guardar como JSON sin perder nada", () => {
  const x = build();
  expect(JSON.parse(JSON.stringify(x))).toEqual(x);
});
it("solo salen los libros que se usan", () => {
  expect(build().books.map((b) => b.id)).toEqual([B]);
});
```

- [ ] **Paso 2:** `npx vitest run tests/dnd2024/export/state.test.ts` → falla.
- [ ] **Paso 3: implementar.** Omitir los campos sin valor en lugar de escribir `undefined`. `books` se filtra a los que
  aparecen en `entries`, `spells` e `inventory`.
- [ ] **Paso 4:** `npx vitest run tests/dnd2024/export` → todo pasa; `npx tsc --noEmit` sin errores.
- [ ] **Paso 5: commit** `feat(export): inventario, estado de juego y valores esperados`.

---

### Tarea 5: Servicio y descarga

**Archivos:** crear `lib/server/characters/foundryExport.ts`, `app/api/characters/[id]/foundry/route.ts`; prueba
`tests/server/foundryExport.test.ts`.

**Interfaces**
- Usa: `loadCharacterFor`, `OUTDATED_SHEET_ERROR`, `getEntries`, `booksByIds`, `bookKeysOf` (o el `key` de `BookOption`),
  `characterPortraitUrl`, `fail`, `Result`, `buildFoundryExport`, `spellRefs`.
- Produce: `exportCharacter(userId: string, id: string, origin: string): Promise<Result<{ data: FoundryExport }>>`.

Carga: primero `loadCharacterFor(userId, id, "write")`, que al dueño le deja la hoja v2 guardada; si da `null`, `"read"`.
Con `outdated` en el primero, 409 con `OUTDATED_SHEET_ERROR`; en el segundo, 409 con «Esta ficha es de una versión anterior.
Su dueño tiene que abrir «Exportar a FoundryVTT» una vez para actualizarla.». Las entradas de los conjuros no vienen en
`found.entries`: se piden con `getEntries(spellRefs(derive(sheet, entries)))` y se suman a una copia del mapa.

- [ ] **Paso 1: pruebas que fallan**, con `createFakeDb` y los `vi.mock` de `tests/server/rest.test.ts`:
  - dueño → `ok`, y `data.spells` contiene `spell:shield|xphb` con `text` (entrada servida por `getEntries`);
  - alguien sin acceso (las dos cargas dan `null`) → `{ ok: false, status: 404, error: "Personaje no encontrado." }`;
  - director con la hoja `outdated` → `status: 409` y el texto de arriba;
  - `character.url` es `http://localhost:3000/characters/<id>` con `origin: "http://localhost:3000"`;
  - el resultado no contiene `exportKey` ni `owner`: `expect(JSON.stringify(data)).not.toMatch(/exportKey|"owner"/)`.
- [ ] **Paso 2:** `npx vitest run tests/server/foundryExport.test.ts` → falla.
- [ ] **Paso 3: implementar el servicio** y pasar las pruebas.
- [ ] **Paso 4: la ruta** `GET`, igual que la del PDF: sesión (401 «Inicia sesión.»), `rateLimit("character_foundry", session.id, 60, 3600)`,
  servicio y `failureResponse`. Respuesta: `application/json`, `Cache-Control: private, no-store` y
  `Content-Disposition: attachment; filename*=UTF-8''<nombre>.roll2go.json`. Origen: `req.nextUrl.origin`.
- [ ] **Paso 5:** `npx vitest run tests/server/foundryExport.test.ts && npx tsc --noEmit && npx eslint lib app/api` → sin errores.
- [ ] **Paso 6: commit** `feat(export): descargar el personaje para FoundryVTT`.

---

### Tarea 6: Clave del enlace y consulta desde Foundry

**Archivos:** cambiar `lib/models/Character.ts`, `lib/server/characters/foundryExport.ts`, `next.config.ts`; crear
`lib/server/foundryCors.ts`, `app/api/characters/[id]/foundry/keys/route.ts`, `app/api/v1/foundry/character/route.ts`,
`app/api/v1/foundry/portrait/route.ts`; pruebas `tests/server/foundryKeys.test.ts` y `tests/api/foundryPublic.test.ts`.

**Interfaces**
- Usa: `exportCharacter` (tarea 5), `loadForWrite`, `isValidId`, `getClientIp`, `loadImage`, `isPortraitPath`,
  `defaultPortraitSrc`, `detectImageType`.
- Produce, en `foundryExport.ts`:

```ts
export const EXPORT_KEY_REGEX = /^[A-Za-z0-9_-]{22}$/;
export function getExportKey(userId: string, id: string): Promise<Result<{ key: string | null }>>;   // solo el dueño
export function createExportKey(userId: string, id: string): Promise<Result<{ key: string }>>;        // la anterior deja de valer
export function clearExportKey(userId: string, id: string): Promise<Result>;
export function exportByKey(id: unknown, key: unknown, origin: string): Promise<Result<{ data: FoundryExport }>>;
export function portraitByKey(id: unknown, key: unknown): Promise<Result<{ body: Uint8Array; contentType: string }>>;
```

  y en `foundryCors.ts`: `withCors<T extends Response>(res: T): T` y `preflight(): Response` (204).

Campo del modelo: `exportKey: { type: String, select: false }`, con el comentario «Clave del enlace para importar en
FoundryVTT: quien la tiene puede leer la ficha. Solo la ve el dueño.». Se genera con
`crypto.randomBytes(16).toString("base64url")`.

`exportByKey` comprueba primero que los dos son texto y tienen la forma correcta (evita filtros inyectados en Mongo), busca
`Character.findOne({ _id: id, exportKey: key }).select("owner")` y llama a `exportCharacter` con ese dueño. Todo fallo de
identidad es el mismo `fail(404, "Enlace no válido o anulado.")`.

- [ ] **Paso 1: pruebas de las claves que fallan:**
  - crear devuelve 22 caracteres válidos y escribe `exportKey` en el personaje del dueño;
  - crear dos veces da claves distintas;
  - quien no es dueño recibe 404 en ver, crear y anular, sin ninguna llamada `updateOne`;
  - anular hace `$unset` de `exportKey`;
  - `exportByKey` con `{ $ne: null }` como clave → 404 y **ninguna** llamada a `Character.findOne`;
  - clave errónea y personaje inexistente → el mismo resultado exacto;
  - `portraitByKey` sin retrato → 404 «Este personaje no tiene retrato.»; con `presetPortrait: "../../.env"` → 404.
- [ ] **Paso 2:** `npx vitest run tests/server/foundryKeys.test.ts` → falla. **Paso 3:** implementar. **Paso 4:** pasa.
- [ ] **Paso 5: pruebas de las rutas públicas que fallan** (`tests/api/foundryPublic.test.ts`), llamando a `POST` y `OPTIONS`:
  - `OPTIONS` → 204 con `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST, OPTIONS` y
    `Access-Control-Allow-Headers: Content-Type`;
  - `POST` correcto → 200, con `Access-Control-Allow-Origin: *`, `private, no-store` y **sin** `Access-Control-Allow-Credentials`;
  - 400 (cuerpo que no es un objeto), 404, 429 y 500 llevan también `Access-Control-Allow-Origin`: sin ella, el navegador
    oculta el motivo al módulo;
  - un error inesperado del servicio → 500 «No se pudo exportar el personaje.», sin la clave en `console.error`.
- [ ] **Paso 6: implementar las rutas.** Cuerpo `{ characterId, key }`. Orden: `rateLimit("foundry_ip", getClientIp(req), 120, 3600)`,
  servicio y, solo con la clave ya aceptada, `rateLimit("foundry_character", characterId, 120, 3600)`. Ese segundo límite va
  después a propósito: si contara los intentos fallidos, cualquiera podría bloquear la importación de otro. `keys/route.ts`
  ofrece `GET`, `POST` (límite 20 por hora) y `DELETE` con sesión y `failureResponse`, y responde con `private, no-store`.
- [ ] **Paso 7:** en `next.config.ts`, añadir a `outputFileTracingIncludes`
  `"/api/v1/foundry/portrait": ["./public/assets/default-portraits/**/*"]`: el retrato del catálogo se lee del disco.
- [ ] **Paso 8:** `npx vitest run tests/server/foundryKeys.test.ts tests/api/foundryPublic.test.ts && npx tsc --noEmit && npx eslint lib app/api`
  → sin errores.
- [ ] **Paso 9: commit** `feat(export): enlace revocable para importar en FoundryVTT`.

---

### Tarea 7: Diálogo en la ficha

**Archivos:** crear `app/components/characters/sheet/FoundryExportDialog.tsx`; cambiar
`app/components/characters/sheet/SheetHeader.tsx`.

**Interfaces**
- Usa: las rutas de las tareas 5 y 6; `Dialog` de `app/components/ui/Dialog`; como modelo de peticiones, copia y estados,
  `app/components/campaigns/InviteLink.tsx`.
- Produce: `<FoundryExportDialog characterId name isOwner opener onClose />`.

Comportamiento:

- Botón en la cabecera junto a «Imprimir», con `iconButton`, icono `Upload` de lucide y `aria-label` y `title`
  «Exportar a FoundryVTT». Lo ven el dueño y el director (`p.campaign?.isDm`). Hoy la fila de iconos solo existe para el
  dueño: para el director se muestra únicamente este botón.
- Al abrir, si es el dueño, `GET …/keys`. Mientras carga, el hueco del enlace dice «Cargando…».
- **Sin enlace:** «Crea un enlace para importar a {name} en FoundryVTT.» y botón «Crear enlace».
- **Con enlace:** campo de solo lectura con `<origen>/characters/<id>#foundry=<clave>`, «Copiar» (pasa a «Copiado» 2 s y lo
  anuncia con `role="status"`), «Generar otro» y «Anular». Los dos últimos piden confirmación en el propio diálogo:
  «El enlace actual dejará de funcionar.» con «Sí, generar otro» o «Sí, anular» y «Cancelar».
- Texto fijo: «Quien tenga este enlace puede leer esta ficha, con el texto de sus rasgos y conjuros. Úsalo en tu mesa y no
  lo publiques.»
- Separado por una línea, para los dos: «¿Foundry no puede conectar con Roll2Go?» y «Descargar archivo». La descarga se hace
  con `fetch` y un blob, no con un enlace directo, para poder enseñar el error del servidor en lugar de guardarlo como archivo.
- El director ve solo la parte del archivo.
- Errores en `role="alert"`; sin conexión, «No se pudo conectar con el servidor.».
- No se muestran todavía «Permitir actualizar» (etapa 4) ni «Cómo instalar el módulo» (etapa 2).

- [ ] **Paso 1:** implementar el diálogo y el botón.
- [ ] **Paso 2:** `npx tsc --noEmit && npx eslint app/components/characters/sheet` → sin errores.
- [ ] **Paso 3: comprobar en el navegador**, a 1440 y 390 px, con un personaje propio: crear, copiar, recargar (el enlace
  sigue), generar otro (cambia), anular y descargar. Con teclado: Tab no sale del diálogo, Escape lo cierra y el foco vuelve
  al botón. El botón no sale al imprimir.
- [ ] **Paso 4: commit** `feat(ficha): exportar a FoundryVTT desde la cabecera`.

---

### Tarea 8: Comprobación de la etapa

- [ ] **Paso 1:** `npx vitest run` → solo puede fallar la prueba de `auth.test.ts` de las condiciones globales.
- [ ] **Paso 2:** `npx tsc --noEmit && npm run lint && npm run build` → sin errores.
- [ ] **Paso 3: enlace y archivo dan lo mismo.** Con el servidor en marcha y un personaje real, comparar el archivo descargado
  con `POST /api/v1/foundry/character`: iguales salvo `exportedAt`.
- [ ] **Paso 4: desde otro origen.** En la consola de una página de otro puerto, `fetch` a la ruta pública con la clave → 200;
  tras anular el enlace → 404 legible.
- [ ] **Paso 5: ojear el contenido** de un personaje no SRD (subclase que no esté en los compendios): que cada rasgo, dote y
  conjuro que muestra la ficha esté en el archivo con su texto, y que no haya entradas que la ficha no muestra. Anotar lo que
  falte como entrada de la etapa 2.
- [ ] **Paso 6:** anotar en el §9 del diseño que la etapa 1 está hecha, con la fecha. Commit `docs: etapa 1 de la exportación a Foundry`.

## Ajustes sobre el diseño

Decisiones tomadas al bajar al código; ninguna cambia lo aprobado:

- `uses` es una lista, porque una especie puede tener varios contadores (Dracónido, Goliat).
- El contenido lleva también defensas, visión en la oscuridad, velocidad y la lista de libros con su licencia.
- El límite por personaje se aplica después de aceptar la clave, para que nadie pueda bloquear a otro con intentos fallidos.
- El botón no llega a `main` hasta que exista el módulo.
