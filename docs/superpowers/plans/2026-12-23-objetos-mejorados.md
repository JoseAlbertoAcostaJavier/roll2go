# Armas, armaduras, escudos y munición «+1», «+2» y «+3» — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea a tarea. Los pasos usan
> casillas (`- [ ]`).

**Objetivo:** poder mejorar un arma, armadura, escudo o munición del inventario a +1, +2 o +3, con sus números en la ficha y en FoundryVTT.

**Arquitectura:** la mejora es un campo de la línea del inventario (`bonus`). Un módulo puro, `itemBonus.ts`, dice qué se puede mejorar y da los
datos del objeto ya mejorado; los cálculos y las vistas los leen de ahí. El módulo de Foundry parte del objeto base y le pone el bonificador.

**Tecnología:** TypeScript, React 19, Next.js 16.3.7, Vitest 4, FoundryVTT 14.371, dnd5e 6.1.2. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-23-objetos-mejorados-design.md`.

## Condiciones globales

- Rama `feat/objetos-mejorados`. Commits en español, solo con los archivos de la tarea.
- Solo se mejora lo que **no tiene rareza** en el catálogo y es arma, armadura, escudo o munición (tipos `A` y `AF`). Mejora: 1, 2 o 3.
- Rareza de +1/+2/+3: `uncommon`/`rare`/`very rare`; en armaduras de cuerpo, `rare`/`very rare`/`legendary`. Sin sintonización.
- Sin `bonus` nada cambia: ni las fichas de hoy, ni lo que se exporta de ellas.
- La base de datos no se toca. FoundryVTT, solo en «Roll2Go Pruebas»; nunca en «Renacidos».

## Lo que aparece al leer el código

1. **CAT borra el bonificador.** Al automatizar sustituye el objeto y `giveBack` solo devuelve una lista fija, sin `magicalBonus`. Se apunta la
   mejora en la marca del módulo y se vuelve a poner después (tarea 4).
2. **La munición no lleva `bonuses`.** `canEquip` da por equipable todo lo que los tenga, y las flechas saldrían en «Equipamiento». Solo cambia su rareza.
3. **La rareza ya no dice si se puede mejorar.** Una espada +1 tiene rareza y debe poder volver a normal: se mira el dato del catálogo, no el mejorado.
4. **El nombre** se rehace a partir del que tiene la línea, quitando y poniendo « +N», y no del catálogo como dice el diseño (§5): así la ventana y el
   servidor usan la misma función. El resultado es el mismo.

## Foco de la revisión

- Una línea que se quedó sin entrada en el catálogo (libro retirado) y tiene mejora: la ficha se abre y no falla.
- Pasar de +1 a +3 da «Espada larga +3», no «Espada larga +1 +3».
- Un nombre en el límite de caracteres: se recorta el nombre, nunca el « +N».
- Un objeto personalizado llamado «Espada +1», sin `bonus`: no se toca.
- Reimportar tras quitar la mejora en Roll2Go: en FoundryVTT desaparecen el bonificador, la rareza y la propiedad «mágico».

---

### Tarea 1: reglas y cálculos

**Archivos:**
- Crear: `lib/rules/dnd2024/sheet/itemBonus.ts`, `tests/dnd2024/sheet/itemBonus.test.ts`
- Modificar: `lib/rules/dnd2024/sheet/sheet.ts` (`InventoryItem.bonus?: ItemBonus`), `lib/rules/dnd2024/derive/index.ts` (las dos lecturas de `ItemData` del
  inventario), `lib/rules/dnd2024/sheet/itemDetails.ts`, `lib/rules/dnd2024/sheet/pdfValues.ts` (`dataOf`)
- Pruebas: además, `tests/dnd2024/derive/itemEffects.test.ts`, `tests/dnd2024/sheet/itemDetails.test.ts`

**Interfaces — produce:**

```ts
export type ItemBonus = 1 | 2 | 3;
export const isItemBonus: (v: unknown) => v is ItemBonus;
/** Con los datos del catálogo, sin mejorar. */
export function canImprove(data: ItemData | undefined): boolean;
/** Los datos con la mejora: `bonuses` y `rarity`. Sin mejora, o si no se puede mejorar, los mismos. */
export function withBonus(data: ItemData, bonus: ItemBonus | undefined): ItemData;
/** «Espada larga +1», de 1 a 3 → «Espada larga +3»; a `undefined` → «Espada larga». */
export function improvedName(name: string, from: ItemBonus | undefined, to: ItemBonus | undefined): string;
```

- [x] **Paso 1: pruebas que fallan** de `itemBonus`:
  - `canImprove`: sí en Longsword, Chain Mail, Shield y Arrows (`type: "A"`); no con `rarity`, en una poción, en una mochila ni con `undefined`.
  - `withBonus(longsword, 1)` → `bonuses: { attack: 1, damage: 1 }`, `rarity: "uncommon"`; un arma sin daño (la red de 2014), solo `attack`.
  - `withBonus(chainMail, 3)` → `bonuses: { ac: 3 }`, `rarity: "legendary"`; `withBonus(shield, 3)` → `ac: 3`, `"very rare"`.
  - `withBonus(arrows, 2)` → `rarity: "rare"` y sin `bonuses`; `withBonus(ringMagico, 1)` devuelve el mismo objeto; no cambia el original.
  - `improvedName`: los tres casos de arriba; `("Espada +1", undefined, undefined)` no cambia; con `MAX_ITEM_NAME` caracteres termina en « +2» y no pasa del límite.
- [x] **Paso 2:** `npx vitest run tests/dnd2024/sheet/itemBonus.test.ts` → falla: no existe el módulo.
- [x] **Paso 3:** escribir `itemBonus.ts`.
- [x] **Paso 4: pruebas que fallan** de los cálculos, con `derive` y el catálogo de pruebas:
  - un arma equipada con `bonus: 1` ataca y daña con 1 más que la misma sin él, y las dos a la vez en el inventario dan cada una lo suyo; `weaponCards` también, sin equipar;
  - armadura `bonus: 2` y escudo `bonus: 1` equipados: CA +3, con una parte del desglose por cada uno; sin equipar, nada;
  - `bonus: 1` con una `ref` que no está en el catálogo: `derive` no lanza y la da por perdida, como hoy;
  - `itemDetails`: fila «Mejora» con «+1 al ataque y al daño», «+1 a la CA» o, en munición, «+1 al ataque y al daño con ella», y subtítulo con la rareza nueva.
- [x] **Paso 5:** ejecutarlas → fallan. Aplicar `withBonus` en `derive`, `itemDetails` (`pdfValues` no: solo mira si hay escudo). Repetir → pasan.
- [x] **Paso 6:** commit `feat(ficha): reglas de las armas, armaduras y munición mejoradas`.

### Tarea 2: guardar la mejora

**Archivos:**
- Modificar: `lib/rules/dnd2024/sheet/edits.ts`, `itemUse.ts` (`stackTarget`), `inventoryDraft.ts`
- Pruebas: `tests/dnd2024/sheet/edits.test.ts`, `inventoryDraft.test.ts`

**Interfaces:**
- Consume: `canImprove`, `isItemBonus`, `improvedName`.
- Produce: `{ op: "update"; id; bonus?: 0 | ItemBonus }` (0 la quita) y `draftUpdate(inv, id, { bonus?: ItemBonus | undefined, … })`, que también cambia `name`.

- [x] **Paso 1: pruebas que fallan:**
  - `update` con `bonus: 1` guarda `bonus` y el nombre « +1»; con 3 después, « +3»; con 0, ni campo ni sufijo;
  - rechaza 4, -1, 1.5 y "1" con «La mejora va de +1 a +3.»; y en una poción, un objeto con rareza, uno personalizado o uno que ya no está en el catálogo, con
    «Solo se pueden mejorar armas, armaduras, escudos y munición que no sean mágicos.»; quitarla (0) se admite siempre;
  - añadir una jabalina normal teniendo una línea +1 crea otra línea; teniendo una normal, se suma a la normal;
  - `inventoryDiff` manda `{ op: "update", id, bonus: 2 }`, junto con cantidad y notas si cambian; volver a la mejora que tenía no manda nada; quitarla manda `bonus: 0`.
- [x] **Paso 2:** ejecutarlas → fallan. Implementar. Repetir → pasan.
- [x] **Paso 3:** commit `feat(ficha): la mejora de un objeto se guarda en su línea del inventario`.

### Tarea 3: elegirla en «Gestionar inventario»

**Archivos:**
- Modificar: `lib/rules/dnd2024/sheet/inventoryTable.ts` (`ItemInfo.improvable: boolean`), `app/(main)/characters/[id]/page.tsx` (`itemInfo`: `improvable` con el dato del
  catálogo; `rarity` con el mejorado), `app/components/characters/sheet/ManageInventory.tsx`

Antes de editar la página, leer la guía que toque de `node_modules/next/dist/docs/` (lo pide `AGENTS.md`).

- [x] **Paso 1:** en la fila desplegada, entre «Cantidad» y «Notas», un `<select>` «Mejora» con «Ninguna», «+1», «+2» y «+3», con los estilos de `formStyles` y
  `aria-label` «Mejora de {nombre}». Sale si `improvable` o si la línea ya tiene `bonus`. Añadir `select` a los elementos que atrapa el foco de la ventana.
- [x] **Paso 2:** `npx tsc --noEmit` y `npx eslint .` → 0 errores.
- [x] **Paso 3: en el navegador,** con datos inventados en una página temporal (falta la ficha real, que pide sesión) y **sin pulsar «Guardar»** salvo que el usuario lo permita: el nombre cambia al elegir; no sale en una poción;
  se maneja con el teclado; se ve bien a 375 px.
- [x] **Paso 4:** commit `feat(ficha): elegir la mejora en «Gestionar inventario»`.

### Tarea 4: FoundryVTT

**Archivos:**
- Modificar: `lib/shared/foundryExport.ts` (`ExportItem.bonus?: 1 | 2 | 3`), `lib/rules/dnd2024/export/index.ts`
- Crear: `foundry-module/src/convert/bonus.ts`
- Modificar: `foundry-module/src/convert/gear.ts`, `foundry-module/src/automate/plan.ts` (`giveBack`)
- Pruebas: `tests/dnd2024/export/export.test.ts`, `tests/foundry-module/convert.test.ts`, `automate.test.ts`, `diff.test.ts`

**Interfaces — produce:** `applyBonus(type: string, system: Rec, bonus: 1 | 2 | 3): Rec`, que devuelve `system` con el bonificador, `mgc` en `properties` (sin repetirlo) y
`rarities` (`uncommon`, `rare`, `veryRare` o `legendary`; dnd5e 6 la guarda en una lista). La marca del módulo gana `bonus`.

| `type` | Dónde va |
| --- | --- |
| `weapon`, `consumable` | `system.magicalBonus: "1"` |
| `equipment` con `armor` | `system.armor.magicalBonus: "1"`; rareza de armadura si `system.type.value` no es `shield` |

- [x] **Paso 1: pruebas que fallan:**
  - `buildFoundryExport`: la línea mejorada lleva `bonus`; las demás no tienen el campo;
  - `inventoryItem` con pareja y `bonus: 1`: nombre «Gran hacha +1» (en inglés, «Greataxe +1»), `magicalBonus`, `mgc`, `uncommon`, los ataques del compendio, y `source5e.name` igual a «Greataxe»;
  - sin pareja: arma, armadura, escudo y flechas, cada uno con su sitio y su rareza;
  - sin `bonus`, el resultado es idéntico al de hoy;
  - `giveBack` de un arma con `bonus` en la marca, tras una automatización que no trae `magicalBonus`: vuelve a tenerlo, con `mgc` y rareza;
  - `diff`: cambiar o quitar la mejora da un `update` de ese objeto; dejarla igual, ningún cambio.
- [x] **Paso 2:** ejecutarlas → fallan. Implementar. Repetir → pasan.
- [x] **Paso 3:** commit `feat(foundry): las mejoras +1, +2 y +3 llegan a FoundryVTT`.

### Tarea 5: comprobar y documentar

- [x] **Paso 1: a la vez,** `npx vitest run --shard=1/2`, `--shard=2/2`, `npx tsc --noEmit` y `npx eslint .` → todo pasa. Después, `npm run build:foundry` e instalar.
- [x] **Paso 2: en «Roll2Go Pruebas»,** como Gamemaster y con un archivo exportado al que se le pone la mejora (sin tocar la web):
  - importar con espada +1, armadura +1 y flechas +1: la tirada suma 1 más que sin mejora, la CA sube 1 y la espada tiene su animación;
  - con CAT, un arma automatizada conserva el +1 (solo en las pruebas automáticas: hoy nadie automatiza armas normales); reimportar → 0 cambios; importar sin la mejora → vuelve a ser normal.
  - Dejar el mundo como estaba.
- [x] **Paso 3:** revisión independiente de la rama con el modelo más capaz; arreglar lo crítico e importante, con prueba previa.
- [x] **Paso 4:** `docs/audits/2026-12-foundry-plutonium.md` (+1 Longsword ya funciona) y marcar este plan. Commit `docs: objetos «+1», «+2» y «+3» hechos`.
- [ ] **Paso 5:** preguntar antes de unir a `main` o subir.
