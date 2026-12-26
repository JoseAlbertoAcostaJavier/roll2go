import { describe, expect, it } from "vitest";
import { backgroundForm, type BackgroundFields, type PackField } from "@/lib/rules/entries/backgroundForm";
import type { BookEdition } from "@/lib/rules/catalog/types";
import { ABILITIES, type BackgroundData } from "@/lib/rules/types";

const blank = backgroundForm.fields(null, { edition: "2024" });
const make = (f: object, edition: BookEdition = "2024", prev: BackgroundData | null = null) =>
  backgroundForm.data({ ...(prev ? backgroundForm.fields(prev, { edition }) : blank), ...f }, prev, { edition });
const ok = (...args: Parameters<typeof make>) => {
  const r = make(...args);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.data;
};
const errorsOf = (...args: Parameters<typeof make>) => {
  const r = make(...args);
  return r.ok ? {} : r.errors;
};
const ref = (key: string) => ({ book: "b", key });
const pack = (over: Partial<PackField>): PackField => ({ kind: "item", ref: null, quantity: 1, price: { amount: "", coin: "po" }, text: "", choose: [], ...over });
const coins = (amount: string, coin = "po") => pack({ kind: "coins", price: { amount, coin } });
const sage: Partial<BackgroundFields> = {
  abilities: ["wis", "con", "int"], feat: ref("feat:alert|xphb"), skills: ["arcana", "history"], tools: ["calligrapher's supplies"],
  equipment: [{ packs: [pack({ ref: ref("item:book|xphb") }), coins("8")] }, { packs: [coins("50")] }],
};

describe("trasfondos escritos a mano", () => {
  it("de 2024: tres características, dote, habilidades, herramienta y equipo A y B", () => {
    expect(ok(sage)).toEqual({
      abilities: ["con", "int", "wis"], feat: ref("feat:alert|xphb"), skills: ["arcana", "history"], tools: ["calligrapher's supplies"],
      equipment: { A: [{ ref: ref("item:book|xphb"), quantity: 1 }, { value: 800 }], B: [{ value: 5000 }] },
    });
    expect(errorsOf({ ...sage, abilities: ["con", "int"] })).toEqual({ abilities: "Elige tres características." });
    expect(Object.keys(errorsOf({ ...sage, skills: ["volar"], feat: ref("spell:x") }))).toEqual(["feat", "skills"]);
  });

  it("de 2014: las seis características, sin dote y con su rasgo; lo de 2024 que llegue se ignora", () => {
    const feature = { name: " Refugio de los fieles ", text: "Te dan cobijo." };
    expect(ok({ ...sage, feature }, "2014")).toMatchObject({ abilities: [...ABILITIES], feat: null, feature: { name: "Refugio de los fieles", text: "Te dan cobijo." } });
    expect(ok({ ...sage, abilities: ["con"] }, "2014").abilities).toEqual([...ABILITIES]);
    expect(ok({ ...sage, feature })).not.toHaveProperty("feature");
    expect(ok(sage, "2014")).not.toHaveProperty("feature");
    expect(Object.keys(errorsOf({ ...sage, feature: { name: "", text: "x" } }, "2014"))).toEqual(["feature.name"]);
  });

  it("una sugerencia por línea, sin vacías y con un máximo de 100", () => {
    const suggestions = { ...blank.suggestions, ideals: [" Uno ", "", "Dos", ""], specialty: { name: "", text: "", options: [] } };
    expect(ok({ ...sage, suggestions }).suggestions).toEqual({ ideals: ["Uno", "Dos"] });
    expect(ok(sage)).not.toHaveProperty("suggestions");
    const specialty = { name: "Especialidad", text: "Tira o elige.", options: ["Herrero", ""] };
    expect(ok({ ...sage, suggestions: { ...blank.suggestions, text: "Ideas", specialty } }).suggestions).toEqual({ text: "Ideas", specialty: { ...specialty, options: ["Herrero"] } });
    expect(Object.keys(errorsOf({ ...sage, suggestions: { ...suggestions, flaws: Array.from({ length: 101 }, (_, i) => `n${i}`) } }))).toEqual(["suggestions.flaws"]);
    expect(Object.keys(errorsOf({ ...sage, suggestions: { ...suggestions, specialty: { name: "", text: "", options: ["Herrero"] } } }))).toEqual(["suggestions.specialty.name"]);
  });

  it("equipo: texto y «a elegir», opciones vacías fuera y sin ninguna, cero monedas", () => {
    const equipment = [
      { packs: [] }, { packs: [pack({ kind: "text", text: " Un recuerdo " }), pack({ kind: "choose", choose: ["gaming"] })] }, { packs: [] }, { packs: [coins("2,5", "pp")] },
    ];
    const d = ok({ ...sage, equipment });
    expect(d.equipment).toEqual({
      A: [{ displayName: "Un recuerdo" }, { displayName: "Un juego (a elegir)", choose: { kinds: ["gaming"], label: "Un juego (a elegir)" } }],
      B: [{ value: 25 }],
    });
    expect(backgroundForm.fields(d, { edition: "2024" }).equipment).toEqual([equipment[1], { packs: [coins("25", "pc")] }].map((o) => ({
      packs: o.packs.map((p) => (p.kind === "text" ? { ...p, text: "Un recuerdo" } : p)),
    })));
    expect(ok({ ...sage, equipment: [{ packs: [] }] }).equipment).toEqual({ A: [{ value: 0 }] });
    expect(backgroundForm.fields(ok({ ...sage, equipment: [] }), { edition: "2024" }).equipment).toEqual([]);
  });

  it("equipo: errores en su fila y límites", () => {
    const equipment = [{ packs: [pack({}), coins(""), pack({ kind: "text" }), pack({ kind: "choose", choose: ["espada"] }), pack({ ref: ref("item:a"), quantity: 0 })] }];
    expect(Object.keys(errorsOf({ ...sage, equipment }))).toEqual([0, 1, 2, 3, 4].map((i) => `equipment.0.packs.${i}.${["ref", "price", "text", "choose", "quantity"][i]}`));
    expect(Object.keys(errorsOf({ ...sage, equipment: Array.from({ length: 7 }, () => ({ packs: [coins("1")] })) }))).toEqual(["equipment"]);
    expect(Object.keys(errorsOf({ ...sage, equipment: [{ packs: Array.from({ length: 31 }, () => coins("1")) }] }))).toEqual(["equipment.0.packs"]);
  });

  it("cambiar una fila del equipo importado conserva las demás tal cual", () => {
    const odd: BackgroundData = {
      ...ok(sage), equipment: { A: [{ ref: ref("item:book|xphb"), displayName: "libro (oraciones)" }, { displayName: "ropa de viaje", value: 200 }, { choose: { kinds: ["gaming", "instrument"], label: "Un juego o un instrumento" }, displayName: "x" }], C: [{ value: 5000 }] },
    };
    const f = backgroundForm.fields(odd, { edition: "2024" });
    const equipment = f.equipment.map((o, i) => (i === 1 ? { packs: [coins("60")] } : o));
    expect(ok({ equipment }, "2024", odd).equipment).toEqual({ A: odd.equipment.A, B: [{ value: 6000 }] });
  });

  it("dice qué entradas cita, con el campo de cada una", () => {
    expect(backgroundForm.refs!({ ...blank, ...sage }, { edition: "2024" })).toEqual([["feat", ref("feat:alert|xphb")], ["equipment.0.packs.0.ref", ref("item:book|xphb")]]);
    // La dote de un libro de 2014 no se guarda
    expect(backgroundForm.refs!({ ...blank, ...sage }, { edition: "2014" }).map(([f]) => f)).toEqual(["equipment.0.packs.0.ref"]);
    expect(backgroundForm.refs!(null, { edition: "2024" })).toEqual([]);
  });
});
