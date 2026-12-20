# Exportar a FoundryVTT, etapa 4: actualizar Roll2Go y detalles menores — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:subagent-driven-development o superpowers:executing-plans para
> ejecutar este plan tarea a tarea. Los pasos usan casillas (`- [ ]`).

**Objetivo:** devolver a Roll2Go lo que cambia en la mesa de FoundryVTT (PG, usos, espacios, estados, monedas, PX, conjuros
preparados y equipo) y cerrar los detalles menores que dejaron pendientes las etapas 2 y 3.

**Arquitectura:** es la primera ruta de Roll2Go que **escribe** en una ficha sin sesión. La autoriza una clave de
actualización propia, distinta del enlace, guardada solo como hash. El servidor no inventa nada: traduce cada cambio a las
operaciones que ya usa la ficha (`applyHp`, `applyInventoryOp`, `applyStatus`, `applySpellOp`), las aplica sobre la hoja
leída y guarda todo junto, solo si el personaje no ha cambiado desde que el módulo lo leyó. En el módulo, una función pura
compara la ficha de Foundry con lo exportado y propone los cambios; la ventana los enseña con casillas.

**Tecnología:** la de siempre. Next 16 (leer `node_modules/next/dist/docs/` antes de la ruta nueva), Mongoose, Vitest,
FoundryVTT 14 y dnd5e 6.1.

**Diseño:** `docs/superpowers/specs/2026-12-20-exportar-foundry-design.md`, §4 (diálogo y pestaña), §5.3, §7.2 y pruebas 14 a
16 del §10.

## Condiciones globales

- Rama nueva `feat/foundry-actualizar` desde `main`. Al terminar se puede proponer unirla a `main`; antes, no.
- **La clave de actualización** se muestra una sola vez, se guarda como hash SHA-256 (`select: false`) y se compara en tiempo
  constante. Nunca va en el actor, en ajustes de mundo, en registros ni en la consola. Anularla es inmediato.
- Con la clave del **enlace** no se puede escribir nada; con la de **actualización** solo lo del §7.2 de ese personaje: nada
  de nivel, clase, rasgos ni conjuros conocidos. Otro personaje responde el mismo 404 que una clave mala.
- **Todo o nada:** si una operación no vale, no se guarda ninguna. Si el personaje cambió desde la lectura del módulo
  (`updatedAt` distinto), 409 y no se escribe nada.
- Límite de peticiones por IP y por personaje, como las demás rutas `/api/v1/foundry/*`, y las mismas cabeceras de otro
  origen.
- Pruebas en Foundry solo en «Roll2Go Pruebas». Para escribir en un personaje de la web hace falta permiso del usuario.
- Commits solo con las rutas de la tarea, en español, con `Co-Authored-By`.

## Decisiones de quien construye, para revisar

1. **Formato de lo que se envía:** una lista de cambios con nombre propio (`hp`, `hitDice`, `slot`, `featureUse`,
   `inspiration`, `condition`, `exhaustion`, `coins`, `xp`, `prepare`, `itemUpdate`, `itemAdd`, `itemRemove`), no las operaciones
   internas de la ficha. El servidor las traduce. Así el módulo no depende de cómo guarda Roll2Go cada cosa.
2. **Objeto añadido en Foundry:** se busca por nombre exacto entre los objetos de los libros del personaje (`listNameIndex`). Si
   hay uno solo, se añade ese; si no hay o hay varios, se añade como personalizado con nombre, cantidad y peso.
3. **Objeto quitado en Foundry:** sale en la lista **sin marcar**. Solo se quita si se marca.
4. **Estados:** los catorce de 2024 se llaman igual en las dos fichas. El agotamiento va aparte, por niveles. Los demás
   efectos de Foundry no viajan y se indican.
5. **PX:** solo hacia arriba: subir PX en Foundry se envía, bajarlos no (evita deshacer un reparto del director por error).
6. **Tras enviar**, el módulo apunta en cada objeto nuevo de Foundry el id de línea que devuelve Roll2Go, con su marca, para que
   la siguiente importación lo reconozca. Y guarda en el actor la nueva fecha de Roll2Go.

---

### Task 1: Clave de actualización en Roll2Go

**Archivos:** cambiar `lib/models/Character.ts` (`updateKeyHash`, `select: false`),
`lib/server/characters/foundryExport.ts` (crear, consultar si existe y anular); crear
`app/api/characters/[id]/foundry/update-key/route.ts` (`POST` crea y devuelve la clave una vez, `DELETE` anula, `GET` dice si
hay); cambiar `app/components/characters/sheet/FoundryExportDialog.tsx`; pruebas `tests/server/foundryUpdateKey.test.ts`.

- Solo el dueño. La clave: 16 bytes al azar en base64url. Se guarda `sha256(clave)`.
- Diálogo: casilla «Permitir actualizar esta ficha desde Foundry». Al marcarla muestra la clave con «Copiar» y el aviso «No
  se volverá a mostrar». Desmarcarla la anula (con confirmación). Accesible con teclado, como el resto del diálogo.

- [ ] **Paso 1: pruebas que fallan:** crear devuelve la clave y guarda solo su hash; otro usuario o el director reciben 404;
  `GET` no devuelve nunca la clave; anular borra el hash; crear otra anula la anterior.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa; mirar el diálogo en el navegador. **Paso 5: commit**
  `feat(export): clave para actualizar desde Foundry`.

### Task 2: Traducir los cambios de Foundry a la ficha

**Archivos:** crear `lib/rules/dnd2024/export/push.ts` (puro) y el tipo `FoundryPush` en `lib/shared/foundryExport.ts`;
pruebas `tests/dnd2024/export/push.test.ts`.

```ts
export type PushChange =
  | { kind: "hp"; current: number; temp: number } | { kind: "hitDice"; classKey: string; used: number }
  | { kind: "slot"; level: string; used: number } | { kind: "featureUse"; key: string; used: number }
  | { kind: "inspiration"; value: boolean } | { kind: "condition"; key: string; active: boolean } | { kind: "exhaustion"; level: number }
  | { kind: "coins"; coins: Coins } | { kind: "xp"; value: number } | { kind: "prepare"; caster: string; spell: Ref; prepared: boolean }
  | { kind: "itemUpdate"; line: string; quantity?: number; equipped?: boolean; attuned?: boolean }
  | { kind: "itemAdd"; temp: string; name: string; quantity: number; weight: number; ref: Ref | null }
  | { kind: "itemRemove"; line: string };
export type FoundryPush = { characterId: string; key: string; base: string; changes: PushChange[] };
export function applyPush(sheet: Dnd2024SheetV2, changes: unknown, ctx: PushCtx): { ok: true; sheet: Dnd2024SheetV2; added: Record<string, string> } | { ok: false; error: string };
```

- `PushCtx`: lo que necesitan las funciones de la ficha (PG máximos, usos máximos, dados de golpe, resolver objetos, `newId`,
  límite de espacios). Cada cambio se valida con su función de siempre; el primero que falla para todo.
- `added`: `temp` (id que pone el módulo) → id de línea nuevo.
- Como mucho 200 cambios por envío.

- [ ] **Paso 1: pruebas que fallan:** cada tipo aplicado; un cambio fuera de rango (PG por encima del máximo, uso que no
  existe, objeto de otra línea) rechaza todo; PX hacia abajo se rechaza; `itemAdd` con y sin `ref`; tipos desconocidos o de
  más rechazados.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(export): cambios desde Foundry`.

### Task 3: La ruta que escribe

**Archivos:** crear `app/api/v1/foundry/state/route.ts`; cambiar `lib/server/characters/foundryExport.ts` (`pushByKey`),
`lib/server/foundryCors.ts` si hace falta; pruebas `tests/api/foundryState.test.ts`, `tests/server/foundryPush.test.ts`.

- `POST {characterId, key, base, changes}`: comprueba la clave contra el hash; carga la hoja; si `updatedAt` ≠ `base`, 409
  «changed» con nada escrito; aplica `applyPush`; guarda con filtro `{ _id, updatedAt: base, "sheet.version": 2 }` para que
  dos envíos a la vez no se pisen; devuelve `{ updatedAt, added }`.
- Errores con las cabeceras de otro origen, sin el mensaje interno (puede llevar la clave).

- [ ] **Paso 1: pruebas que fallan:** sin clave de actualización, con la del enlace, con la de otro personaje o anulada → 404
  igual; `base` antigua → 409 sin escribir; un cambio malo → 400 sin escribir; bien → guardado y nueva fecha; límite de
  peticiones; preflight.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(export): ruta para actualizar desde Foundry`.

### Task 4: Qué ha cambiado en Foundry

**Archivos:** crear `foundry-module/src/push.ts` (puro); pruebas `tests/foundry-module/push.test.ts`.

```ts
export type PushSection = "hp" | "hitDice" | "slots" | "uses" | "inspiration" | "conditions" | "coins" | "xp" | "prepared" | "gear";
export type PushLine = { section: PushSection; label: string; from: string; to: string; change: PushChange; checked: boolean };
export function pushLines(actor: { system: Rec; items: SnapshotItem[] }, data: FoundryExport, snapshot: ActorSnapshot): PushLine[];
```

- Compara lo que hay en Foundry con lo exportado (`data.state`, `data.inventory`, `data.spells`) y propone solo lo distinto:
  «PG 42 → 30», «Poción ×3 → ×1», «+ Espada rúnica», «− Cuerda» (sin marcar).
- Usos: por la clave del rasgo (`flags.roll2go-importer.key`). Dados de golpe: por la clase. Espacios: gastados =
  máximo − actuales. Preparados: solo de conjuros con lanzador.
- Objetos sin marca de tipo inventario: `itemAdd` con el id de Foundry como `temp`.

- [ ] **Paso 1: pruebas que fallan:** ficha igual que lo exportado → ninguna línea; cada sección con un cambio; objeto quitado
  sin marcar; objeto nuevo; estados de Foundry sin equivalente fuera y señalados.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): qué devolver a Roll2Go`.

### Task 5: La pestaña «Actualizar Roll2Go»

**Archivos:** cambiar `foundry-module/src/ui/importer.ts`, `templates/importer.hbs`, `lang/{es,en}.json`, `src/memory.ts`
(clave de actualización por personaje, solo en el navegador), `src/read/client.ts` (`pushChanges`); pruebas en `read.test.ts`,
`lang.test.ts`, `template.test.ts`.

- Pestaña nueva entre Importar y Avanzado. Sin clave: explica cómo conseguirla y dónde pegarla (Avanzado). Con clave: casillas
  por sección y la lista de cambios con su casilla, y «Actualizar Roll2Go».
- 409 «changed»: vuelve a leer la ficha y enseña las diferencias otra vez, sin enviar nada.
- Tras enviar: apunta los ids de línea en los objetos nuevos y la nueva fecha en el actor; las dos fichas quedan iguales.

- [ ] **Paso 1: pruebas que fallan:** `pushChanges` con la clave en el cuerpo, sin cookies, y cada error con su texto; la clave
  de actualización recordada y olvidada aparte del enlace; textos en los dos idiomas.
- [ ] **Paso 2:** falla. **Paso 3:** implementar. **Paso 4:** pasa. **Paso 5: commit** `feat(foundry): actualizar Roll2Go`.

### Task 6: Detalles menores de las etapas 2 y 3

Uno por uno, cada uno con su prueba que falle antes cuando cambia comportamiento:

1. Fichas importadas en la etapa 2 sin lista de líneas: se toma del inventario importado que ya hay, para que lo borrado antes
   no vuelva.
2. Tope de usos con fórmula: lo gastado no pasa del máximo que calcula dnd5e (se recorta en `apply`, tras actualizar).
3. «No hay cambios»: si al reimportar no hay nada que escribir, la ventana lo dice antes de pulsar.
4. Pruebas que faltaban: idempotencia con ids al azar, rasgo repetido (`#2`) al subir de nivel, fallo al escribir el daño y al
   poner la marca «en curso».
5. Objeto que cambia de tipo entre importaciones (personalizado que luego coincide con el compendio): se quita y se crea con el
   mismo id, en vez de actualizarlo en su sitio.
6. Plan recalculado en cada repintado: se guarda mientras no cambien datos, casillas, opciones ni ficha.
7. Diálogo de Roll2Go: el comentario de `FoundryExportDialog` en su sitio, y un aviso en «Cómo instalar el módulo» si la
   dirección es `localhost` (solo sirve en ese ordenador).

- [ ] **Paso 1–4 por cada punto. Paso 5: commit** `fix(foundry): detalles menores`.

### Task 7: Comprobación y cierre

- [ ] **Paso 1:** construir, instalar en «Roll2Go Pruebas» y arrancar Roll2Go.
- [ ] **Paso 2:** pedir permiso al usuario para usar un personaje de prueba de la web (o crear uno) y activar su clave.
- [ ] **Paso 3:** en Foundry: gastar PG, un uso, un espacio y monedas; marcar un estado; preparar otro conjuro; usar una poción,
  añadir y quitar un objeto. «Actualizar Roll2Go» y comprobar en la ficha web. Reimportar a continuación: no cambia nada
  (prueba 15). Cambiar algo en Roll2Go entre leer y enviar: no se escribe y se avisa (prueba 16). Con la clave del enlace no se
  puede escribir (prueba 14).
- [ ] **Paso 3b:** anular la clave de actualización y el enlace al terminar.
- [ ] **Paso 4:** revisión final con un revisor nuevo; arreglar lo importante con prueba que falle antes; diferir lo menor.
- [ ] **Paso 5:** marcar la etapa 4 como hecha en el §9 del diseño. Commit `docs: etapa 4 de la exportación a FoundryVTT hecha`.
