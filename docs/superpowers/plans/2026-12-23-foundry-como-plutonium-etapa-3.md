# Exportar a FoundryVTT como Plutonium, etapa 3: automatización — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea a tarea. Los pasos usan
> casillas (`- [ ]`).

**Objetivo:** que, con CAT instalado, lo importado de libros oficiales quede automatizado solo, sin perder nada de la ficha y diciendo qué
se ha automatizado y con qué módulo.

**Arquitectura:** un paso aparte, después de una importación correcta. `automate/plan.ts` decide qué se automatiza y qué se devuelve al
objeto (funciones puras); `automate/cat.ts` es lo único que conoce CAT; `automate/run.ts` los une objeto a objeto. Si CAT no está, no se
puede usar o falla, queda la importación de hoy.

**Tecnología:** TypeScript, Vitest 4, FoundryVTT 14.371, dnd5e 6.1.2, CAT 0.1.11, CPR 2.1.11. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-23-foundry-como-plutonium-design.md`, §4, §6, §8, §10.5–9 y §11.

## Condiciones globales

- Rama `feat/foundry-automatizacion`. Commits en español, solo con los archivos de la tarea.
- El módulo no depende de CAT: lo recomienda en su manifiesto. Sin CAT, los 48 personajes de prueba salen igual que hoy.
- Nada fuera de `automate/` nombra `cat`, `chris-premades`, `midi-qol` ni `gambits-premades`, salvo `module.json` y los textos.
- No se copia código de CAT, CPR ni Plutonium. Solo se llama a CAT por `globalThis.cat.utils.automationUtils`.
- El módulo no activa otros módulos ni cambia sus ajustes.
- FoundryVTT, solo en «Roll2Go Pruebas» (`game.world.id === "roll2go-pruebas"`); nunca en «Renacidos». La base de datos no se toca.
- Las animaciones son de la etapa 4.

## Lo medido antes de escribir el plan

Ensayo en «Roll2Go Pruebas» con cuatro personajes (Zelote, Maestro de batalla, Guerrero psiónico con Puñal del alma, y Mago): 37
automatizaciones aplicadas sin errores ni ventanas, unos 45 ms cada una. No crea objetos ni efectos de más.

| Qué hace CAT 0.1.11 | Consecuencia |
| --- | --- |
| Borra marcas de otros módulos, usos gastados, `ability`, `requirements` y `prerequisites.level`; cambia `type.value` y `folder` | Se devuelven (tarea 2) |
| Solo conserva los valores «verdaderos»: un `prepared: 0` sale como 1 si su versión lo trae preparado | Devolver también los ceros y los `false` (tarea 2) |
| **Añade escalas a la clase o la subclase** (`warrior-of-the-gods`, `energy-die`) | Recalcular también su huella; y si al subir de nivel se sustituye la clase, volver a ponerlas con `updateScales` (tarea 4) |
| Busca la subclase por identificador. «Warrior of the Gods» lleva escrita la fórmula `@scale.path-zealot…` | Nuestra subclase debe llamarse `path-zealot`, como hace dnd5e con las suyas (tarea 1) |
| «Psionic Power» se aplica también al Guerrero psiónico, con los dados del Puñal del alma, aunque el personaje tenga las dos subclases | Comparar con la clase **del propio rasgo**, no con las del personaje (tarea 2) |
| `getMassApplyAutomations(objeto)` respeta las fuentes que el usuario ha excluido y la marca de «no tocar» | Se usa esa, y no `getAvailableAutomations` |
| `updateItem` puede lanzar los avisos de cada automatización; con `massApply: true` sabe que son muchas | Se pasa siempre |

## Lo que cambia respecto al diseño

1. **Candidatos.** No solo lo recién creado o cambiado: también lo ya importado que siga sin automatizar y sin editar. Si no, quien ya tenga
   su ficha importada no conseguiría automatizarla nunca. Lo que se automatizó y después se quitó en CAT no se vuelve a poner.
2. **Los dos identificadores** (`superiority-dice` y `path-zealot`) se escriben al convertir y no al automatizar: así las clases, las escalas
   y las fórmulas coinciden desde el principio.
3. **Al sustituir un objeto automatizado** se quitan las marcas que trajo la automatización. Hoy se conservarían y CAT creería que el objeto
   nuevo sigue automatizado.
4. **Corte a mitad.** Entre que CAT escribe y se devuelven las marcas, el objeto no tiene la de Roll2Go. Se apuntan antes en el personaje,
   para que cerrar la página en ese momento no duplique objetos en la siguiente importación.

## Puntos de revisión

1. **La página se cierra a mitad de la automatización:** al volver a importar no se duplica nada (tarea 4).
2. **Subir de nivel una ficha ya automatizada:** la clase se sustituye y las escalas de CPR vuelven; ninguna fórmula queda sin valor (tarea 4).
3. **Desactivar la opción y reimportar:** lo que cambia llega sin automatizar y sin marcas de CAT sueltas; lo demás sigue como estaba (tarea 3).
4. **Libro propio con un rasgo llamado como uno oficial:** no se automatiza (tarea 2).
5. **CAT falla, no hace nada o borra el objeto:** el objeto queda como estaba y se dice (tarea 4).
6. **Un jugador sin permiso en CAT:** se importa todo y se le explica por qué no se automatiza (tarea 5).

## Archivos

```text
foundry-module/src/convert/base.ts       identificadores que usa dnd5e
foundry-module/src/automate/plan.ts      (nuevo, puro) candidatos, elegir fuente, devolver lo quitado, informe
foundry-module/src/automate/cat.ts       (nuevo) hablar con CAT
foundry-module/src/automate/run.ts       (nuevo) aplicar, comprobar, restaurar, huellas
foundry-module/src/{diff,snapshot,plan}.ts   marcas de una automatización, corte a mitad, línea ↔ objeto en el informe
foundry-module/src/ui/importer.ts, templates/importer.hbs, styles/importer.css, lang/*.json, module.json, globals.d.ts
tests/foundry-module/automate.test.ts    (nuevo) las tres piezas, con un CAT falso
```

---

### Tarea 1: Los identificadores que esperan dnd5e y CPR

**Archivos:** `foundry-module/src/convert/base.ts`. Pruebas: `tests/foundry-module/{convert,plan}.test.ts`.

**Produce:** `ownIdentifier(source)` devuelve `superiority-dice` para `combat-superiority` y `path-zealot` para `path-of-the-zealot`. El orden
sigue siendo: compendio, 5etools, tabla, Roll2Go. Todo lo que ya usa `ownIdentifier` (clases, escalas, `sources`) queda de acuerdo.

- [x] **Paso 1: pruebas que fallan:**
  - `ownIdentifier({ name: "Combat Superiority", identifier: "combat-superiority", foundry: null })` → `"superiority-dice"`.
  - `buildPlan` con la subclase `Path of the Zealot`: `system.identifier` es `path-zealot` y una fórmula `@scale.path-zealot.x` con esa escala
    no sale como «a mano».
  - Un libro propio (`books[].own`) con «Combat Superiority» conserva `combat-superiority`. Para eso `ownIdentifier` recibe también `ctx`.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/convert.test.ts tests/foundry-module/plan.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: escribirlo.** Una tabla `CANONICAL: Record<string, string>` en `base.ts`, con un comentario que diga de dónde sale cada nombre.
- [x] **Paso 4:** repetir. Esperado: pasan todas.
- [x] **Paso 5: commit** `feat(foundry): identificadores de dnd5e para el zelote y la superioridad en combate`.

### Tarea 2: Decidir qué se automatiza y qué se devuelve (puro)

**Archivos:** crear `foundry-module/src/automate/plan.ts`. Pruebas: crear `tests/foundry-module/automate.test.ts`.

**Consume:** `ActorSnapshot` e `ImportedItem` (`snapshot.ts`), `ReportLine` (`plan.ts`), `MODULE_ID`, `isRec`.

**Produce:**

```ts
export type Automation = {
  source: string; rules?: string; version?: string; uuid?: string;
  config?: Record<string, unknown>; scales?: { classIdentifier?: string }[];
};
/** Lo que se apunta en la marca de Roll2Go. `flags`: marcas que no tenía el objeto y trajo la automatización. */
export type AutomationMark = { source: string; version: string; flags: string[] };

export function candidates(snapshot: ActorSnapshot): ImportedItem[];
export function ownersOf(item: Rec, items: Rec[]): string[] | null;
export function pickAutomation(list: Automation[], owners: string[] | null, classes: string[]): Automation | null;
export function giveBack(before: Rec, after: Rec, maxUses: number | null): Rec;
export function withAutomation(report: ReportLine[], marks: Map<string, AutomationMark>, failed: ReadonlySet<string>): ReportLine[];
```

- **`candidates`:** los que tienen `flags["roll2go-importer"].source5e`, no son `pushed`, no están `edited`, no son de tipo `class` ni
  `subclass`, y no tienen `automation` en su marca. Lo personalizado y lo de libros propios no lleva `source5e` desde la etapa 2.
- **`ownersOf`:** identificadores de la clase o subclase que da el rasgo, por `flags.dnd5e.advancementOrigin` (`"<id del objeto>.<avance>"`). Si la
  da una subclase, también el de su clase (`system.classIdentifier`). `null` si no viene de ninguna (conjuros, dotes, maniobras).
- **`pickAutomation`:** la primera de la lista cuyos identificadores (`config.subclassIdentifier`, `config.classIdentifier`,
  `scales[].classIdentifier`) estén todos en `owners` o, si es `null`, en `classes`, las del personaje. Un valor de `config` puede ser texto o un objeto con
  `default`; lo que no se entienda no descarta.
- **`giveBack`:** los datos completos para escribir el objeto entero: parte de `after` y devuelve de `before`
  - `system`: `requirements`, `prerequisites`, `ability`, `prepared`, `equipped`, `attuned`, `quantity`, `container` y `type.value`, siempre que `before`
    tenga la clave, aunque valga `0`, `false` o `null`; `type.subtype` solo si no estaba vacío;
  - `system.uses.spent`: el de `before`, sin pasar de `maxUses` si se conoce, y solo si `after` tiene `uses.max`;
  - `system.description.value`: el de `before`, salvo que el de `after` lo contenga (CAT añade debajo sus notas);
  - `name`, `folder`; `img` solo si el de `before` no es genérico (`isGenericIcon`);
  - `flags`: las de `before` y encima las de `after`, menos `roll2go-importer`, que es la de `before` con `automation: AutomationMark`.
- **`withAutomation`:** las líneas de objetos automatizados pasan a `status: "automated"`, `by: source` y sin motivos; las de `failed` ganan el
  motivo `automationFailed` y conservan su estado.

- [x] **Paso 1: pruebas que fallan**, una por cada frase de arriba. Imprescindibles:
  - `candidates` deja fuera, uno a uno: sin `source5e`, `pushed`, `edited`, clase, ya automatizado. Prueba con nombre «un libro propio con un rasgo
    llamado como uno oficial no se automatiza».
  - `pickAutomation` con `subclassIdentifier: "soulknife"`: `null` para `owners: ["psi-warrior", "fighter"]` aunque `classes` incluya `soulknife`; la
    elige para `["soulknife", "rogue"]`; y si la segunda de la lista sí vale, devuelve la segunda.
  - `giveBack` con `before.system.prepared = 0` y `after.system.prepared = 1` → `0`; `equipped: false` → `false`; gastado 5 con máximo 3 → 3.
  - `giveBack` conserva una marca de otro módulo (`"mi-modulo": { a: 1 }`) y apunta en `automation.flags` solo las que `before` no tenía.
  - `giveBack` no cambia sus argumentos.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/automate.test.ts`. Esperado: falla porque el archivo no existe.
- [x] **Paso 3: escribirlo.** `ReportLine` gana `status: "automated"`, `by?: string` e `id?: string` (el `instanceId`), que rellena `push` en `plan.ts`.
- [x] **Paso 4:** repetir, y `npx tsc --noEmit`. Esperado: todo pasa.
- [x] **Paso 5: commit** `feat(foundry): qué se automatiza y qué se le devuelve a cada objeto`.

### Tarea 3: Reimportar sobre lo automatizado y cortes a mitad (puro)

**Archivos:** `foundry-module/src/{diff,snapshot}.ts`. Pruebas: `tests/foundry-module/{diff,snapshot}.test.ts`.

**Produce:**
- `keepForeign` (`diff.ts`): si `had.flags["roll2go-importer"].automation` existe, no conserva las marcas de `automation.flags`; de `flags.cat` se quedan
  solo `config` y `genericConfig`, que son del jugador.
- `snapshotOf` lee `flags["roll2go-importer"].automating: Record<string, Rec>` del personaje (id del objeto → su marca) y la usa en los objetos que
  no tengan la suya. Esos objetos cuentan como `edited: false` y `sent: null`: la siguiente importación los sustituye por limpios.

- [x] **Paso 1: pruebas que fallan:**
  - Un objeto automatizado que cambia en Roll2Go sale en `update` sin `flags.cat.automation` ni `midi-qol` (traído por la automatización), pero con
    `flags.cat.config` y con la marca de otro módulo que ya estaba.
  - Un objeto automatizado que no cambia no sale en `create`, `update`, `remove` ni `play`.
  - Una ficha con `automating: { id: marca }` y ese objeto sin marca: el plan lo actualiza con su mismo id y no crea otro.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/diff.test.ts tests/foundry-module/snapshot.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: escribirlo.** El nombre `cat` no aparece aquí: `automate/plan.ts` exporta `cleanFlags(flags: Rec, mark: AutomationMark): Rec`.
- [x] **Paso 4:** repetir. Esperado: pasan todas.
- [x] **Paso 5: commit** `feat(foundry): reimportar sobre objetos automatizados`.

### Tarea 4: Hablar con CAT y aplicar

**Archivos:** crear `foundry-module/src/automate/{cat,run}.ts`; `globals.d.ts`. Pruebas: `tests/foundry-module/automate.test.ts`.

**Consume:** todo lo de la tarea 2, `fingerprint` y `snapshotOf`.

**Produce:**

```ts
// cat.ts
export type Unavailable = "missing" | "noSources" | "permission" | "version";
export type Automator = {
  list(item: FoundryItem): Automation[];                          // ya ordenada por preferencia
  apply(item: FoundryItem, a: Automation): Promise<void>;
  addScales(item: FoundryItem): Promise<void>;
};
export function automator(): Automator | Unavailable;
export function sourceLabel(source: string): string;              // «CPR», «Gambit's», «Midi-QoL» o el título del módulo

// run.ts
export type AutomateResult = { applied: number; failed: string[] };  // `failed`: instanceId
export async function automate(actor: FoundryActor, cat: Automator): Promise<AutomateResult>;
```

`automator()` devuelve, por este orden: `missing` si el módulo `cat` no está activo; `version` si falta alguna de `updateItem`, `updateScales`,
`getMassApplyAutomations`, `sortByPriority`, `getAutomationSources`, o si al leer sus ajustes hay un error; `noSources` si no hay fuentes; `permission` si
`game.user.role` es menor que su ajuste `permissionsAutomation`.

`automate()`, en este orden:

1. `candidates(snapshot)` y, para cada uno, `pickAutomation`. Sin fuente, no cuenta ni como fallo.
2. Escribe en el personaje `automating` con las marcas de todos los elegidos.
3. De uno en uno: copia con `toObject()`, `apply`, lee el objeto otra vez y comprueba que existe, tiene el mismo `type` y que
   `flags.cat.automation.source` es la elegida. Si vale, escribe `giveBack(...)` con `{ recursive: false, diff: false }`. Si no, o si algo lanza
   un error, restaura la copia (la crea con `keepId` si el objeto ya no está) y apunta el fallo. Sigue con el siguiente.
4. `addScales` en todos los objetos importados con `automation` en su marca, también los de importaciones anteriores.
5. Recalcula `hash` en los automatizados y en las clases y subclases cuya huella era correcta antes de empezar. Las editadas a mano siguen editadas.
6. Quita `automating`, también si algo falló (`finally`).

- [x] **Paso 1: pruebas que fallan** con un personaje en memoria y un CAT falso que hace lo que hace el de verdad: sustituye el objeto, borra marcas,
  `ability`, `requirements` y gastado, pone `prepared: 1`, escribe `flags.cat.automation` y añade una escala a la subclase.
  - Tras `automate`, `snapshotOf(actor)` no da ningún objeto `edited`, y `diffItems` con los mismos datos no da cambios.
  - Con tres objetos y un CAT que en el segundo lanza un error, no hace nada o lo borra (tres pruebas): los otros dos quedan automatizados y el segundo,
    idéntico a su copia y en `failed`.
  - Una clase editada a mano antes de automatizar sigue `edited`.
  - Una clase sustituida (sin la escala) y un rasgo automatizado de antes: después, la escala vuelve a estar.
  - `automating` no queda en el personaje al terminar, ni bien ni con fallos; mientras CAT trabaja, sí está.
  - `automator()` devuelve cada uno de los cuatro motivos.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/automate.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: escribirlo.** `apply` llama a `updateItem(item, { source, rules, massApply: true })`. En `globals.d.ts`: `game.modules.get(id)`,
  `game.user.role` y `var cat: unknown`.
- [x] **Paso 4:** repetir, y `npx tsc --noEmit`. Esperado: todo pasa.
- [x] **Paso 5: commit** `feat(foundry): automatizar con CAT lo importado`.

### Tarea 5: La opción, el informe y los avisos

**Archivos:** `foundry-module/src/ui/importer.ts`, `templates/importer.hbs`, `styles/importer.css`, `lang/{es,en}.json`, `module.json`, `src/plan.ts`. Pruebas:
`tests/foundry-module/{lang,template,automate}.test.ts`.

**Consume:** `automator`, `automate`, `sourceLabel`, `withAutomation`.

- **Opción** «Automatizar rasgos, conjuros y objetos», activada de fábrica, en `ImportOptions.automate`. Si `automator()` da un motivo, la casilla sale
  desactivada y sin marcar, y debajo se explica:

  | Motivo | Texto |
  | --- | --- |
  | `missing` | Hace falta el módulo «Coven's Automation Toolkit» (CAT) y una fuente, como «Cauldron of Plentiful Resources». |
  | `noSources` | CAT está activo, pero sin ninguna fuente. Instala «Cauldron of Plentiful Resources». |
  | `permission` | En esta mesa solo puede automatizar el director de juego. Se cambia en los permisos de CAT. |
  | `version` | Esta versión de CAT no es compatible. Tu personaje se importa sin automatizar. |

- **Al importar:** `automate` va después de `applyPlan` y antes de comparar los valores y de `#saveSynced`, porque cambia usos y efectos. Un error suyo no
  cuenta como importación fallida.
- **Informe:** el estado *Automatizado* con el nombre de la fuente («Automatizado (CPR)») y su icono. El resumen pasa a «{automated} automatizados,
  {complete} completos y {manual} que tendrás que aplicar a mano»; sin automatizados, el de hoy. En una ficha ya importada, antes de importar, lo ya
  automatizado también sale así.
- **Fallos:** «{count} no se han podido automatizar: se quedan como los envía Roll2Go.» y el motivo `automationFailed` en su línea.
- **Sin cambios:** si no hay nada que importar pero sí candidatos, el aviso dice «No hay cambios en Roll2Go. Al actualizar se automatizarán {count}.»
- **Manifiesto:** `relationships.recommends` con `cat` y `chris-premades`.
- **Ayuda:** una frase en «Qué significa "a mano"» sobre lo automatizado, y que Midi-QoL se configura en su propio menú.

- [x] **Paso 1: pruebas que fallan:** claves nuevas en los dos idiomas (se añaden a la lista `dynamic` de `lang.test.ts`: `automation.missing`, `automation.noSources`,
  `automation.permission`, `automation.version`, `options.automate`, `reasons.automationFailed`) y la casilla desactivada con su `id` en la plantilla.
- [x] **Paso 2:** `npx vitest run tests/foundry-module/lang.test.ts tests/foundry-module/template.test.ts`. Esperado: fallan las nuevas.
- [x] **Paso 3: escribirlo.**
- [x] **Paso 4:** `npx vitest run tests/foundry-module`, `npx tsc --noEmit` y `npx eslint foundry-module tests/foundry-module`, a la vez. Esperado: sin fallos.
- [x] **Paso 5: commit** `feat(foundry): opción de automatizar y su informe`.

### Tarea 6: Comprobar y entregar

- [x] **Paso 1: sin CAT.** Los 48 personajes, `main` contra la rama. Esperado: 0 objetos no válidos y ninguna diferencia, salvo los dos identificadores.
- [x] **Paso 2: todo a la vez,** en una sola llamada: `npx vitest run --shard=1/2`, `npx vitest run --shard=2/2`, `npx tsc --noEmit` y `npx eslint .`. Esperado: sin fallos.
- [x] **Paso 3: instalar** (`npm run build:foundry` y copiar `foundry-module/dist/` al módulo) y recargar «Roll2Go Pruebas».
- [x] **Paso 4: en FoundryVTT,** con personajes de prueba propios, que se borran al terminar:
  - Maestro de batalla, Mago, Zelote y Guerrero psiónico con Puñal del alma llegan automatizados. «Poder psiónico» del Guerrero psiónico se queda como lo envía Roll2Go.
  - Todas las fórmulas de usos tienen valor: ningún `uses.max` con `@scale` da 0 si la clase tiene ese nivel.
  - Reimportar: 0 cambios. Gastar usos y dejar un conjuro sin preparar, subir de nivel y reimportar: se conservan y las escalas de CPR siguen.
  - Desactivar la opción y reimportar con un cambio: ese objeto llega sin marcas de CAT.
  - En combate: una maniobra al acertar gasta su dado, y un conjuro con salvación aplica su efecto. Midi-QoL se configura para la prueba y se deja como estaba.
  - Un fallo provocado (una fuente que lanza un error) deja el objeto como estaba y sale en el informe.
  - «Actualizar Roll2Go» propone los usos gastados de un rasgo automatizado. Solo se mira la propuesta; no se envía.
  - La ventana, a 720 px y estrecha, en español y en inglés. Sin errores del módulo en la consola.
- [ ] **Paso 5: como jugador.** Lo tiene que hacer el usuario, porque pide entrar con otra cuenta: la casilla sale desactivada con el motivo. Si no quiere, se dice que no
  se ha comprobado.
- [x] **Paso 6: escribir** los resultados en `docs/audits/2026-12-foundry-plutonium.md` y los cuatro cambios de arriba en el §6 del diseño.
- [ ] **Paso 7: revisión final** de la rama por un revisor nuevo, con los puntos de revisión de arriba; corregir lo importante con su prueba.
- [ ] **Paso 8:** marcar la etapa 3 como hecha en el diseño, commit `docs: etapa 3 de FoundryVTT como Plutonium hecha` y preguntar antes de unir a `main` o subir.

## Lo que queda fuera

- **Lo que CAT no cubre** (más de la mitad de los rasgos y ninguna arma): sigue como lo dejó la etapa 2.
- **Quitar una automatización:** es cosa de CAT. Desactivar la opción no la quita de lo que ya la tiene.
- **Actualizar automatizaciones viejas** cuando salga otra versión de CPR: CAT ya avisa en cada objeto.
- **Configurar Midi-QoL:** lo decide cada mesa.
