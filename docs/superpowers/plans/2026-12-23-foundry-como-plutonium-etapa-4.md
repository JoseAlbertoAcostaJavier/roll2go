# Exportar a FoundryVTT como Plutonium, etapa 4: animaciones — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIA: usar superpowers:executing-plans para ejecutar este plan tarea a tarea. Los pasos usan
> casillas (`- [ ]`).

**Objetivo:** que las armas, los conjuros y los rasgos importados tengan en FoundryVTT la animación que tendrían en inglés, con la ficha en
español y sin que se vea nada en inglés.

**Arquitectura:** Automated Animations (A-A) busca cada animación por el nombre del objeto y, justo antes de lanzarla, avisa a los demás
módulos con `AutomatedAnimations-WorkflowStart`. Roll2Go responde a ese aviso con el nombre en inglés, que ya guarda en la marca de cada
objeto (`source5e.name`), y A-A vuelve a buscar. No se escribe nada en la ficha.

**Tecnología:** TypeScript, Vitest 4, FoundryVTT 14.371, dnd5e 6.1.2, Automated Animations 8.0.7, D&D5e Animations 3.3.0. Sin dependencias nuevas.

**Diseño:** `docs/superpowers/specs/2026-12-23-foundry-como-plutonium-design.md`, §4, §7, §8 y §10.10. Este plan **cambia el §7**: ver abajo.

## Condiciones globales

- Rama `feat/foundry-animaciones`. Commits en español, solo con los archivos de la tarea.
- El módulo no depende de A-A: lo recomienda en su manifiesto. Sin él no cambia nada.
- Todo lo que conoce A-A vive en `automate/animations.ts`, y todo lo que conoce CAT, en `automate/cat.ts`.
- No se copia código de A-A ni de otros módulos. No se activan módulos ni se cambian sus ajustes o su tabla.
- Un error nuestro nunca deja al jugador sin la animación que ya tendría.
- FoundryVTT, solo en «Roll2Go Pruebas» (`game.world.id === "roll2go-pruebas"`); nunca en «Renacidos». La base de datos no se toca.

## Lo que cambia respecto al diseño

El §7 decía: copiar en cada objeto la animación de la tabla, con una casilla en «Opciones». Al leer A-A 8.0.7 aparece una forma mejor, prevista
por ese módulo para cambiar el objeto a mitad de camino (`recheckAnimation`).

| | Copiar la animación (diseño) | Responder al aviso (este plan) |
| --- | --- | --- |
| Lo que se guarda | Unos 4 KB por objeto | Nada |
| Si cambia la tabla de A-A | Hay que reimportar | Se nota al momento |
| Fichas ya importadas | Hay que reimportar | Funcionan, si su marca tiene `source5e` |
| Animación puesta a mano | Hay que recordar cuál es de quién | Manda siempre: A-A la mira antes que el nombre |
| CAT | La borra: hay que ponerla después | No le afecta |
| Efectos y concentración | No los cubría | Los cubre |
| Contra | — | El módulo tiene que estar activo al jugar, no solo al importar |

**Sin casilla en «Opciones»:** no hay nada que preparar al importar. Quien no quiera animaciones las quita en A-A, en general o en un objeto.

## Lo medido antes de escribir el plan

FoundryVTT estaba cerrado. Se ha ejecutado aparte el código real de búsqueda de A-A 8.0.7 con la tabla de D&D5e Animations y este aviso:

| Caso | Sin Roll2Go | Con Roll2Go |
| --- | --- | --- |
| «Espada larga» | Nada | Longsword |
| «Rayo de escarcha» | «Ray», genérica | Ray of Frost |
| «Telaraña» y «Crecimiento vegetal», al colocar la plantilla | Nada | Web y Plant Growth |
| Efecto «Concentrándose: Detectar magia» | Nada | Concentrating: Detect Magic |
| Objeto con animación puesta a mano o con las animaciones apagadas | Se respeta | Igual |
| Objeto de un libro propio | Lo que diga su nombre | Igual |

**Cobertura del catálogo oficial** (entradas cuyo nombre en inglés da con algo en la tabla): 909 de 1088 conjuros, 788 de 2539 objetos, 190 de 711
rasgos de clase y 471 de 1755 de subclase. Muchas de las demás son pasivas y no se animan nunca.

**Coincidencias falsas:** A-A busca trozos de palabra, y en español acierta mal 80 veces: «Imagen múltiple» da «Image» y «Herramientas de ladrón»,
«Ram». Con el nombre en inglés se corrigen las que tienen animación propia. Las que en inglés no tienen ninguna siguen como hoy: A-A conserva lo
que encontró primero y no hay forma de decirle que lo olvide.

## Puntos de revisión

1. **El jugador cambia el nombre del objeto a uno de la tabla, o añade a la tabla «Espada larga»:** manda su nombre (tarea 1).
2. **Efectos lanzados sobre otro personaje:** el efecto está en el objetivo, pero su origen es el conjuro de quien lo lanza (tarea 1).
3. **CAT en «On & Defer»:** solo cede si A-A reconoce el nombre que ve en la ficha. Si le diéramos otro a A-A, se lanzarían las dos (tarea 1).
4. **El origen de un efecto ya no existe o está en un compendio:** se queda la animación de siempre, sin errores (tarea 1).
5. **A-A cambia la forma de su aviso:** sin `item`, no se hace nada (tarea 1).

## Archivos

| Archivo | Qué |
| --- | --- |
| `foundry-module/src/automate/animations.ts` | Nuevo: el nombre en inglés y la respuesta al aviso |
| `foundry-module/src/automate/cat.ts` | `defersAnimation` |
| `foundry-module/src/main.ts`, `globals.d.ts` | Escuchar el aviso; `fromUuidSync` |
| `foundry-module/module.json`, `lang/*.json`, `templates/importer.hbs` | Módulos recomendados y ayuda |
| `tests/foundry-module/animations.test.ts` | Nuevo |

---

### Tarea 1: Dar a A-A el nombre en inglés

**Interfaces**

- Usa: `MODULE_ID` e `isRec` de `convert/context.ts`; `liveSource(flags)` de `automate/plan.ts`.
- Produce:

```ts
// automate/cat.ts: CAT cede su animación a la de A-A, y el objeto está automatizado
export function defersAnimation(item: { flags: Rec }): boolean;

// automate/animations.ts
type Doc = { name: string; flags: Rec; uuid?: string };
export type AnimationWorkflow = { item?: Doc; activeEffect?: boolean; recheckAnimation?: boolean };
/** Nombre en 5etools de un objeto importado de un libro oficial. */
export function englishName(item: unknown): string | null;
/** Escucha «AutomatedAnimations-WorkflowStart». `found`: la animación que ya ha encontrado, o `false`. */
export function animateInEnglish(data: AnimationWorkflow, found: unknown): void;
```

**Reglas de `animateInEnglish`,** en este orden:

1. No hace nada si no hay `data.item` o si `found.isCustomized`.
2. **Objeto:** el nombre es `englishName(data.item)`. No hace nada si `defersAnimation(data.item)`.
3. **Efecto** (`data.activeEffect`): se busca el objeto del que sale. Es `effect.parent` si es un `Item`; si no, `fromUuidSync(uuid, { strict: false })` con
   `flags.dnd5e.item.uuid` o, si falta, `origin`; de lo que salga, él mismo si es un `Item`, su `.item` (actividad) o su `.parent` (efecto). Con él:
   - si `effect.statuses` tiene `concentrating`: `Concentrating: ${inglés}`, que es como lo llama la tabla;
   - si no, el nombre del efecto con el del objeto cambiado por el inglés. Si no lo contiene, se queda igual: los del compendio ya están en inglés.
4. No hace nada si el nombre no cambia, o si `found.label` es el nombre que se ve, sin contar espacios ni mayúsculas: lo ha elegido el jugador.
5. `data.item` pasa a ser un sustituto que solo cambia `name`, y `data.recheckAnimation = true`.

Todo va en un `try`: si algo falla, `console.error("Roll2Go Importer | …")` y `data` queda sin tocar.

**El sustituto** es un `Proxy` sobre un objeto vacío, no sobre el documento: así vale aunque FoundryVTT defina `name` como fijo. Lee del documento con el
propio documento como receptor, porque tiene campos privados:

```ts
const renamed = (doc: Doc, name: string): Doc => new Proxy({} as Doc, {
  get: (_, key) => {
    if (key === "name") return name;
    const value = Reflect.get(doc, key, doc);
    return typeof value === "function" ? value.bind(doc) : value;
  },
  has: (_, key) => key in doc,
  getPrototypeOf: () => Object.getPrototypeOf(doc),
});
```

- [ ] **Paso 1: escribir las pruebas que fallan** en `tests/foundry-module/animations.test.ts`. `game` y `fromUuidSync` se ponen con `vi.stubGlobal`. `Doc` es
  una clase con un campo privado y un método que lo lee. `start(data, found)` llama a `animateInEnglish` y devuelve `data`.

```ts
it("un objeto oficial en español se busca por su nombre en inglés", () => {
  const data = start({ item: sword }, false);
  expect([data.item.name, data.recheckAnimation]).toEqual(["Longsword", true]);
  expect(sword.name).toBe("Espada larga");
});
it("el sustituto conserva lo demás del documento, también sus métodos y su clase", () => {
  const { item } = start({ item: sword }, false);
  expect([item.uuid, item.flags, item.secret()]).toEqual([sword.uuid, sword.flags, "ok"]);
  expect(item).toBeInstanceOf(Doc);
});
it("una animación parecida no impide buscar la buena", () => // «Rayo de escarcha» encuentra «Ray»
  expect(start({ item: frost }, { label: "Ray" }).item.name).toBe("Ray of Frost"));
it.each([
  ["puesta a mano", sword, { isCustomized: true, label: "X" }],
  ["con el nombre que se ve", renamedByPlayer, { label: "mi  arma" }], // el objeto se llama «Mi arma»
  ["de un libro propio", homebrew, false],
  ["que ya está en inglés", english, false],
])("no toca un objeto %s", (_, item, found) => {
  const data = start({ item }, found);
  expect(data.item).toBe(item);
  expect(data.recheckAnimation).toBeUndefined();
});
it("si CAT cede ante A-A, no se toca lo automatizado: se lanzarían las dos", () => {
  setting("module");
  expect(start({ item: automated }, false).item).toBe(automated);
  expect(start({ item: sword }, false).item.name).toBe("Longsword");
  setting("cat");
  expect(start({ item: automated }, false).item.name).toBe("Fireball");
});
it.each([
  ["la concentración", "Concentrándose: Detectar magia", ["concentrating"], detectMagic, "Concentrating: Detect Magic"],
  ["el que se llama como su objeto", "Escudo", [], shield, "Shield"],
  ["el que lo lleva dentro", "Enredar: Apresado", [], entangle, "Entangle: Apresado"],
])("efectos: %s", (_, name, statuses, from, expected) =>
  expect(start({ activeEffect: true, item: effect(name, statuses, from) }, false).item.name).toBe(expected));
it("el efecto se busca por su objeto, su actividad u otro efecto, y desde el objeto que lo lleva", …); // cuatro orígenes, mismo resultado: «Shield»
it("un efecto que ya está en inglés, sin origen o con uno que no existe se queda igual", …); // `data.item` es el mismo
it("un fallo al buscar el origen se apunta y no rompe la animación", …); // `fromUuidSync` lanza: `data` igual y un `console.error`
it("un aviso sin objeto no hace nada", () => expect(start({}, false)).toEqual({}));
```

- [ ] **Paso 2:** `npx vitest run tests/foundry-module/animations.test.ts`. Esperado: falla porque no existe `automate/animations`.
- [ ] **Paso 3: escribirlo,** con `defersAnimation`: `liveSource(item.flags)` y el ajuste `animationPriority` de CAT en `module`. Si el ajuste no existe, `false`.
- [ ] **Paso 4: engancharlo** en `main.ts`: `Hooks.on("AutomatedAnimations-WorkflowStart", animateInEnglish);`
- [ ] **Paso 5:** `npx vitest run tests/foundry-module`, `npx tsc --noEmit` y `npx eslint foundry-module tests/foundry-module`, a la vez. Esperado: sin fallos.
- [ ] **Paso 6: commit** `feat(foundry): las animaciones se buscan por el nombre en inglés`.

### Tarea 2: Que se sepa que existe

- **Manifiesto:** `relationships.recommends` añade `autoanimations` (mínimo `8.0.7`) y `dnd5e-animations`.
- **Ayuda,** después de «Qué significa "a mano"»: `help.animationsTitle` y `help.animations`.
  - es: «Animaciones» / «Con los módulos «Automated Animations» y «D&D5e Animations», las armas, los conjuros y los rasgos de libros oficiales se
    animan aunque tu ficha esté en español. No hay que marcar nada, pero este módulo tiene que seguir activo al jugar.»
  - en: “Animations” / “With the “Automated Animations” and “D&D5e Animations” modules, weapons, spells and features from official books are animated
    even if your sheet is in Spanish. There is nothing to turn on, but this module must stay active while you play.”

- [ ] **Paso 1: pruebas que fallan:** en `template.test.ts`, la pestaña de ayuda enseña las dos claves; en `lang.test.ts`, que `module.json` recomienda
  `["cat", "chris-premades", "autoanimations", "dnd5e-animations"]`.
- [ ] **Paso 2:** `npx vitest run tests/foundry-module/lang.test.ts tests/foundry-module/template.test.ts`. Esperado: fallan las nuevas.
- [ ] **Paso 3: escribirlo** y repetir el paso 2. Esperado: sin fallos.
- [ ] **Paso 4: commit** `feat(foundry): ayuda sobre las animaciones`.

### Tarea 3: Comprobar y entregar

- [ ] **Paso 1: todo a la vez,** en una sola llamada: `npx vitest run --shard=1/2`, `npx vitest run --shard=2/2`, `npx tsc --noEmit` y `npx eslint .`. Esperado: sin fallos.
- [ ] **Paso 2: instalar** (`npm run build:foundry` y copiar `foundry-module/dist/` al módulo). El usuario abre FoundryVTT y entra en «Roll2Go Pruebas».
- [ ] **Paso 3: en FoundryVTT,** con un personaje de prueba propio en español, que se borra al terminar. Se mira qué animación lanza Sequencer y se hace una captura:
  - «Espada larga» al atacar, «Bola de fuego» y «Telaraña» al colocar la plantilla, y «Rayo de escarcha» con su animación y no la genérica.
  - Lanzar «Detectar magia»: se anima la concentración y, al terminarla, desaparece.
  - Un rasgo y un conjuro automatizados con CAT en «On & Override» y en «On & Defer»: una sola animación en cada caso. El ajuste se deja como estaba.
  - Una animación puesta a mano en la espada manda. Al quitarla, vuelve la de la tabla.
  - Un personaje importado antes de esta etapa se anima sin reimportarlo, y su ficha no cambia: mismas huellas y 0 cambios al importar.
  - Sin A-A activo: importar y atacar funcionan igual que hoy. Sin errores del módulo en la consola.
- [ ] **Paso 4: con la versión gratuita de JB2A,** solo si el usuario quiere activarla en ese mundo en vez de la de Patreon: las mismas cuatro animaciones del
  primer punto. Si no, se dice que no se ha comprobado.
- [ ] **Paso 5: documentar.** En el diseño: §4 (sin casilla de animaciones), §7 (la forma nueva y por qué), §8 y la etapa 4 hecha en el §9. Los resultados, en
  `docs/audits/2026-12-foundry-plutonium.md`, §4.
- [ ] **Paso 6: revisión final** de la rama por un revisor nuevo, con los puntos de revisión de arriba; corregir lo importante con su prueba.
- [ ] **Paso 7:** commit `docs: etapa 4 de FoundryVTT como Plutonium hecha` y preguntar antes de unir a `main` o subir.

## Lo que queda fuera

- **Animaciones propias** para lo que no está en la tabla.
- **La munición:** la tabla no tiene flechas ni virotes corrientes, así que se anima el arco.
- **Las coincidencias falsas en español de lo que en inglés no tiene animación** (las herramientas y poco más).
- **Objetos creados a mano en FoundryVTT o de libros propios:** A-A los busca por el nombre que se ve.
