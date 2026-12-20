# Exportar a FoundryVTT, etapa 3: reimportar — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:subagent-driven-development o superpowers:executing-plans para
> ejecutar este plan tarea a tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** volver a importar un personaje en la misma ficha de FoundryVTT, al subir de nivel o tras cualquier cambio en
Roll2Go, sin duplicar nada ni perder lo ocurrido en la mesa.

**Arquitectura:** igual que en la etapa 2: lo que decide es puro y lo que escribe es fino. Se añade una foto de la ficha
actual (`snapshot`), una huella por objeto (`fingerprint`) y una comparación (`diff`) que convierte el plan de siempre en
operaciones: crear, actualizar, quitar y conservar. `apply` aprende a deshacer las tres.

**Tecnología:** la de la etapa 2 (TypeScript, esbuild, FoundryVTT 14, dnd5e 6.1). Nada nuevo.

**Diseño:** `docs/superpowers/specs/2026-12-20-exportar-foundry-design.md`, §4 (casillas y opciones de las siguientes
importaciones), §7.1 completo, pruebas 3 a 6 y 11 del §10, y la etapa 3 del §9.

## Condiciones globales

- Rama nueva `feat/foundry-reimportar` desde `main`. Al terminar se puede proponer unirla a `main`; antes, no.
- Todo lo de la etapa 2 sigue en pie: archivo no fiable, HTML limpiado en Foundry, clave solo en el navegador, nada se adivina.
- **Lo que no tiene la marca del módulo no se toca nunca**: ni objetos, ni token, ni permisos, ni carpetas.
- Los ids de Foundry de lo ya importado se conservan: un acceso directo o una macro siguen funcionando.
- Reimportar el mismo archivo dos veces seguidas no cambia nada (ni un `update` vacío).
- Pruebas en Foundry solo en «Roll2Go Pruebas». Un personaje de Roll2Go que haya que subir de nivel para probar se crea para
  ello, con permiso del usuario; no se tocan los suyos.
- Commits solo con las rutas de la tarea, en español, con `Co-Authored-By`.

## Lo que ya hay y se aprovecha

- `instanceId` es estable: depende de la entrada y de quién la da (`ref@origen`), y en el inventario es el id de la línea.
  Solo los repetidos llevan `#2`, `#3` según el orden.
- Cada objeto importado lleva `flags.roll2go-importer.instanceId`; el actor, `flags.roll2go-importer` con personaje, dirección
  sin clave y fecha (`Origin`).
- `buildPlan` reserva un id por `instanceId` antes de convertir: basta con reservar el que ya existe.

## Decisiones de quien construye (§12 del diseño), para revisar

1. **Huella:** se calcula de lo que Foundry guardó, no de lo que se envió (Foundry rellena valores por defecto). Tras crear o
   actualizar, se lee el objeto y se guarda la huella en una segunda escritura. Cubre nombre, descripción, actividades,
   efectos y el resto de `system`, **sin** lo que cambia jugando: usos gastados, cantidad, equipado, sintonizado,
   contenedor, preparado, orden y carpeta.
2. **Editado a mano:** huella actual distinta de la guardada. Con «Mantener lo editado» (por defecto) el objeto no se toca y
   el informe lo dice. **Clases y subclases se actualizan siempre**, porque de ellas dependen el nivel, los PG y los rasgos.
3. **Otro personaje de Roll2Go en la ficha:** se bloquea, como ahora «ya importado». Mezclar dos personajes no tiene arreglo.
4. **Clase u objetos puestos a mano:** pasa de bloqueo a aviso. Lo que no es del módulo no se borra; si la ficha ya tiene una
   clase que no puso el módulo y se marcan clases, sí se bloquea (dos clases iguales romperían el nivel).
5. **Importación cortada** (se recarga la página a mitad): antes de escribir se marca el actor como «en curso». Si al abrir
   la ventana sigue la marca, se avisa y la siguiente importación lo completa; como todo va por `instanceId`, no duplica.
   Resuelve el menor diferido de la etapa 2.
6. **Retrato:** se sube después de que todo lo demás haya ido bien (otro menor diferido).
7. **`Origin.url`:** solo `http:` o `https:`; si no, se guarda vacía (otro menor diferido).

## Casos que conviene vigilar

1. **Subir de nivel con un rasgo repetido** (`#2`): el que ya estaba sigue siendo el mismo objeto.
2. **Daño:** con «PG» sin marcar, 30/42 que sube a 50 de máximo queda en 38/50. Con PG temporales, se conservan.
3. **Usos:** sin «Usos gastados», un rasgo con 2 de 3 gastados que pasa a máximo 2 queda con 2 gastados, no 3.
4. **Objeto borrado en Foundry:** no vuelve, salvo con «Volver a añadir lo borrado».
5. **Conjuro olvidado en Roll2Go:** se quita. **Objeto vendido en Roll2Go:** se conserva, salvo con «Quitar lo que ya no está».

---

### Task 1: Foto de la ficha y huella

**Archivos:** crear `foundry-module/src/snapshot.ts`, `foundry-module/src/fingerprint.ts`; pruebas
`tests/foundry-module/snapshot.test.ts`.

**Interfaces (produce)**

```ts
export type ImportedItem = { id: string; type: string; instanceId: string; hash: string | null; edited: boolean; state: ItemState };
export type ItemState = { spent: number | null; quantity: number; equipped: boolean; attuned: boolean; container: string | null; prepared: number | null };
export type ActorSnapshot = {
  origin: Origin | null; pending: boolean;
  items: Map<string, ImportedItem>;          // por instanceId
  handMadeClass: string[];                    // identificadores de clases sin marca
  importedLines: string[];                    // líneas de inventario importadas alguna vez
  hp: { value: number; max: number; temp: number };
};
export function fingerprint(item: { name: string; system: Rec; effects?: unknown[] }): string;
export function snapshotOf(actor: { flags: Rec; system: Rec; items: Iterable<{ id: string; type: string; name: string; flags: Rec; system: Rec; effects?: unknown[] }> }): ActorSnapshot;
```

- `fingerprint`: JSON estable (claves ordenadas) de `name`, `system` y `effects` sin los campos de `ItemState`, `sort`,
  `folder` ni `_stats`; resumido con un hash corto (FNV-1a de 32 bits en hexadecimal basta: no es seguridad, es detectar
  cambios).
- `importedLines` vive en `flags.roll2go-importer.lines` del actor.

- [ ] **Paso 1: pruebas que fallan:** la huella no cambia con usos gastados, cantidad, equipado, orden ni claves en otro
  orden; sí con el nombre o la descripción. `snapshotOf` separa lo del módulo de lo demás, marca `edited` cuando la huella
  difiere, lee `pending`, el daño y la lista de líneas.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): foto de la ficha y huella`.

### Task 2: El plan sobre una ficha ya importada

**Archivos:** cambiar `foundry-module/src/plan.ts`, crear `foundry-module/src/diff.ts`; pruebas `tests/foundry-module/diff.test.ts`
y las de `plan.test.ts` que cambien.

**Interfaces**

```ts
// plan.ts: ActorState pasa a ser la foto
export type PlanInput = { …; actor: ActorSnapshot; options: ImportOptions };
export type ImportOptions = { spanish: boolean; compendiumIcons: boolean; keepEdited: boolean; usePrepared: boolean; removeMissing: boolean; restoreDeleted: boolean };
export type Change = { kind: "create" | "update" | "remove" | "keepEdited" | "keepMissing" | "skipDeleted"; section: Section; name: string };
export type ImportPlan = { …; create: ItemSource[]; update: ItemSource[]; remove: string[]; changes: Change[]; keepDamage: number | null; lines: string[] };
export type Blocked = { blocked: "otherCharacter" | "hasClass" };
// diff.ts, puro
export function diffItems(wanted: ItemSource[], snapshot: ActorSnapshot, sections: ReadonlySet<Section>, options: ImportOptions): Pick<ImportPlan, "create" | "update" | "remove" | "changes">;
```

- `reserve(instanceId)` usa el id del objeto que ya existe.
- Reglas del §7.1, por casilla marcada:
  - existe y no editado → `update` si su contenido cambió (huella del deseado frente a la guardada); si no, nada;
  - existe, editado y `keepEdited` → `keepEdited` (clases y subclases: `update` siempre, decisión 2);
  - no existe y su línea está en `importedLines` → `skipDeleted`, salvo `restoreDeleted`;
  - inventario que ya no viene → `keepMissing`, salvo `removeMissing`; rasgo, dote o conjuro que ya no viene → `remove`;
  - en un `update` de inventario, cantidad, equipado, sintonizado y contenedor son los de Foundry;
  - sin «Usos gastados», los usos gastados son los de Foundry, sin pasar del nuevo máximo cuando es un número;
  - sin «Espacios gastados» ni «Dados de golpe», el actor no los toca; sin «PG», `keepDamage` = máximo − actual de la foto;
  - `usePrepared: false` → el estado de preparado de cada conjuro es el de Foundry.
- Bloqueos: `origin` de otro personaje → `otherCharacter`; `handMadeClass` y se marcan clases → `hasClass`. Lo demás, aviso
  `handMade` si hay objetos sin marca.

- [ ] **Paso 1: pruebas que fallan** con `build()`, una foto en memoria y la biblioteca de prueba:
  - mismo archivo dos veces → sin `create`, `update` ni `remove`;
  - mago 1 → 3 (añadir niveles a `build()`): la clase en `update` con el mismo id, los rasgos nuevos en `create`, los viejos sin tocar;
  - un rasgo repetido (`#2`) conserva su id;
  - cada fila de la tabla del §7.1 y los cinco «casos que conviene vigilar» de arriba;
  - cada opción con su valor por defecto y el contrario;
  - otro personaje → bloqueo; objeto sin marca → aviso, y nunca en `remove`.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): plan para reimportar`.

### Task 3: Escribir y deshacer

**Archivos:** cambiar `foundry-module/src/apply.ts`, `foundry-module/src/read/validate.ts`; pruebas
`tests/foundry-module/apply.test.ts`, `validate` en `read.test.ts`.

```ts
export function applyPlan(actor: FoundryActor, plan: ImportPlan, origin: Origin, portrait: Blob | null): Promise<ApplyResult>;
```

- Orden: marca «en curso» → `update` de objetos → `create` (`keepId`) → `remove` → actor (con `lines` y el origen) →
  PG con `keepDamage` sobre el máximo que ya calcula dnd5e → huellas de lo creado y actualizado (leídas de Foundry) → quitar
  la marca → retrato.
- Si algo falla: borrar lo creado, volver a crear lo quitado con su id, devolver lo actualizado a su copia y el actor a la
  suya. Si eso también falla, se dice y la marca «en curso» se queda.
- `validate`: `character.url` solo `http(s)`.

- [ ] **Paso 1: pruebas que fallan** con el actor falso de la etapa 2, ampliado con `updateEmbeddedDocuments`: el orden de
  arriba; daño conservado; fallo en cada paso → todo como estaba; fallo al restaurar → `restored: false` y marca puesta;
  retrato que falla → aviso, sin deshacer; `javascript:` en la URL → rechazado.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): reimportar con vuelta atrás`.

### Task 4: La ventana para reimportar

**Archivos:** cambiar `foundry-module/src/ui/importer.ts`, `foundry-module/src/main.ts`, `templates/importer.hbs`,
`lang/{es,en}.json`, `foundry-module/src/memory.ts`; pruebas `memory` en `read.test.ts`, `lang.test.ts`, `template.test.ts`.

- Opciones nuevas en «Opciones», con los valores por defecto del §4: mantener lo editado (sí), conjuros preparados de Roll2Go
  (sí), quitar lo que ya no está (no), volver a añadir lo borrado (no). Se guardan por navegador.
- Casillas: la primera vez, todas menos «Imagen»; en un personaje ya importado sin casillas recordadas, sin «PG», «Dados de
  golpe», «Espacios», «Usos gastados» ni «Monedas».
- El botón dice «Actualizar personaje» si la ficha ya es de ese personaje. «Ver cambios» agrupa por nuevo, actualizado,
  quitado y conservado (editado a mano, borrado en Foundry, ya no está en Roll2Go), con el daño conservado si lo hay.
- Avisos: importación cortada, objetos puestos a mano, ficha de otro personaje.

- [ ] **Paso 1: pruebas que fallan:** casillas por defecto de la segunda vez (`memory`); claves nuevas en los dos idiomas y
  usadas; acciones nuevas declaradas y con id.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): ventana para reimportar`.

### Task 5: Comprobación en Foundry y cierre

- [ ] **Paso 1:** construir e instalar sobre el módulo de «Roll2Go Pruebas».
- [ ] **Paso 2:** pedir al usuario un personaje de prueba en Roll2Go para subir de nivel (o permiso para crearlo).
- [ ] **Paso 3:** en Foundry, con ese personaje: importar; gastar PG, un uso y un espacio; añadir un objeto a mano y una
  nota; borrar un objeto importado; editar la descripción de un rasgo. Subir de nivel en Roll2Go y reimportar. Se acepta si
  se cumplen las pruebas 3, 4, 5 y 6 del §10 (la 6 provocando un fallo a mitad) y la 11 con cada casilla.
- [ ] **Paso 4:** revisión final con un revisor nuevo; corregir lo importante con prueba que falle antes; diferir lo menor.
- [ ] **Paso 5:** marcar la etapa 3 como hecha en el §9 del diseño. Commit `docs: etapa 3 de la exportación a FoundryVTT hecha`.
