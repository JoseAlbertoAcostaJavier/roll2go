import { describe, expect, it } from "vitest";
import { spellForm } from "@/lib/rules/entries/spellForm";
import { spellRangeParts } from "@/lib/rules/dnd2024/spells/spellArea";

const ctx = { edition: "2024" } as const;
const make = (over: object) => spellForm.data({ ...(spellForm.fields(null, ctx) as object), school: "V", ...over }, null, ctx);
const msg = expect.any(String);

describe("conjuro desde el formulario", () => {
  it("bola de fuego queda como la importada", () => {
    const r = make({
      level: 3, range: { kind: "feet", amount: 150, text: "", area: { shape: "sphere", feet: 20 } }, verbal: true, somatic: true, material: "azufre",
      save: "dex", damageTypes: ["fire"], damage: "8d6",
    });
    expect(r).toMatchObject({ ok: true, data: {
      level: 3, school: "V", time: "1 acción", range: "45 metros (150 pies) (esfera de 6 metros)", components: "V, S, M (azufre)",
      duration: "Instantáneo", concentration: false, tags: ["Daño de fuego", "Salvación de Destreza", "Área: esfera"], damage: { dice: "8d6" },
    } });
    if (r.ok) expect(spellRangeParts(r.data.range)).toEqual({ range: "45 metros (150 pies)", area: { shape: "sphere", size: "6 m", name: "esfera" } });
  });

  it("reacción con condición y concentración", () => {
    expect(make({
      time: { unit: "reaction", amount: 1, text: "cuando te impactan" }, duration: { kind: "timed", amount: 1, unit: "minute", text: "" }, concentration: true,
    })).toMatchObject({ data: { time: "1 reacción, cuando te impactan", duration: "Concentración, hasta 1 minuto", concentration: true, tags: ["Concentración"] } });
  });

  it("personal con área, toque, millas y material sin detallar", () => {
    const range = (r: object) => { const x = make({ range: { kind: "feet", amount: 0, text: "", area: null, ...r }, verbal: false, somatic: false, material: "" }); return x.ok && [x.data.range, x.data.components]; };
    expect(range({ kind: "self", area: { shape: "cone", feet: 15 } })).toEqual(["Personal (cono de 4,5 metros)", "M"]);
    expect(range({ kind: "touch" })).toEqual(["Toque", "M"]);
    expect(range({ kind: "miles", amount: 1 })).toEqual(["1,5 kilómetros (1 milla)", "M"]);
  });

  it("dice qué campo está mal", () => {
    expect(make({ level: 12, damage: "mucho" })).toEqual({ ok: false, errors: { level: msg, damage: msg } });
    expect(make({ school: "Z", classes: ["x".repeat(81)] })).toEqual({ ok: false, errors: { school: msg, classes: msg } });
    expect(make({ range: { kind: "feet", amount: 0, text: "", area: { shape: "cone", feet: -5 } } })).toEqual({ ok: false, errors: { "range.amount": msg, "range.feet": msg } });
    expect(make({ time: { unit: "text", amount: 1, text: "" }, duration: { kind: "timed", amount: 0, unit: "hour", text: "" } }))
      .toEqual({ ok: false, errors: { "time.text": msg, "duration.amount": msg } });
  });

  it("los dados son los que la ficha sabe tirar, sin espacios", () => {
    const damage = (v: string) => { const r = make({ level: 1, damage: v }); return r.ok ? r.data.damage?.dice : Object.keys(r.errors); };
    expect(damage("2d8 + 4")).toBe("2d8+4");
    expect(damage("70")).toBe("70");
    for (const v of ["1d10 + 2d6", "100d6", "0d6", "1d8+1d6"]) expect(damage(v), v).toEqual(["damage"]);
    expect(make({ level: 1, healing: "2d8+1d4" })).toMatchObject({ errors: { healing: msg } });
  });

  it("unos dados importados que no se saben tirar no impiden cambiar otra cosa", () => {
    const first = make({ level: 0 });
    if (!first.ok) throw new Error("datos no válidos");
    const prev = { ...first.data, damage: { dice: "1d8 + {{spellcasting_mod}}", scaling: [{ level: 5, dice: "2d8 + 1d6" }] } };
    const edit = (over: object) => spellForm.data({ ...(spellForm.fields(prev, ctx) as object), ...over }, prev, ctx);
    expect(edit({ level: 2 })).toMatchObject({ ok: true, data: { level: 2, damage: { dice: "1d8 + {{spellcasting_mod}}" } } });
    expect(edit({ scaling: [...prev.damage.scaling, { level: 11, dice: "3d8" }] })).toMatchObject({ ok: true, data: { damage: { scaling: [{ dice: "2d8 + 1d6" }, { dice: "3d8" }] } } });
    expect(edit({ damage: "1d8 + 1d4" })).toMatchObject({ errors: { damage: msg } });
  });

  it("cambiar un componente conserva el que el formulario no enseña", () => {
    const first = make({ level: 1 });
    if (!first.ok) throw new Error("datos no válidos");
    const prev = { ...first.data, components: "V, S, M (oro), R" };
    const r = spellForm.data({ ...(spellForm.fields(prev, ctx) as object), verbal: false }, prev, ctx);
    expect(r.ok && r.data.components).toBe("S, M (oro), R");
  });

  it("solo los trucos escalan por nivel de personaje", () => {
    const scaling = [{ level: 5, dice: "2d10" }, { level: 11, dice: "3d10" }];
    expect(make({ level: 0, damageTypes: ["fire"], damage: "1d10", scaling })).toMatchObject({ data: { damage: { dice: "1d10", scaling } } });
    const r = make({ level: 1, damageTypes: ["fire"], damage: "1d10", scaling });
    expect(r.ok && r.data.damage).toEqual({ dice: "1d10" });
    expect(make({ level: 0, damage: "1d10", scaling: [{ level: 30, dice: "x" }] })).toEqual({ ok: false, errors: { "scaling.0.level": msg, "scaling.0.dice": msg } });
  });

  it("quitar el daño quita su dado y su etiqueta, y deja el resto en su orden", () => {
    const first = make({ level: 1, damageTypes: ["fire"], damage: "1d10", save: "dex", tags: ["Luz"] });
    if (!first.ok) throw new Error("datos no válidos");
    const prev = { ...first.data, tags: ["Luz", "Daño de fuego", "Salvación de Destreza"] };
    const r = spellForm.data({ ...(spellForm.fields(prev, ctx) as object), damageTypes: [], damage: "" }, prev, ctx);
    expect(r.ok && [r.data.tags, r.data.damage]).toEqual([["Luz", "Salvación de Destreza"], undefined]);
  });

  it("cambiar una cosa de uno importado no toca las etiquetas que no dependen de ella", () => {
    // El área de los importados está en el texto en inglés, no en el alcance
    const first = make({ level: 3, damageTypes: ["fire"], damage: "8d6" });
    if (!first.ok) throw new Error("datos no válidos");
    const prev = { ...first.data, tags: ["Daño de fuego", "Salvación de Destreza", "Salvación de Fuerza", "Área: esfera", "Quema objetos"] };
    const r = spellForm.data({ ...(spellForm.fields(prev, ctx) as object), save: "con" }, prev, ctx);
    expect(r.ok && r.data.tags).toEqual(["Daño de fuego", "Salvación de Constitución", "Salvación de Fuerza", "Área: esfera", "Quema objetos"]);
  });
});
