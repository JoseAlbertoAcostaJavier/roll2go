import { describe, expect, it } from "vitest";
import { BOOK_CONTENTS } from "@/lib/rules/catalog/bookCatalog";
import { entryHref, entrySlug, findBySlug } from "@/lib/rules/catalog/slugs";
import { casterOptions } from "@/lib/rules/catalog/spellCatalog";
import { withHigherLevels } from "@/lib/rules/dnd2024/spells/spellText";
import { fromFeet, toFeetInput } from "@/lib/rules/entries/distanceField";
import { FORM_KINDS } from "@/lib/rules/entries/form";
import { KIND_LABELS } from "@/lib/rules/entries/labels";

describe("páginas para escribir contenido", () => {
  it("metros y pies van y vuelven sin perder", () => {
    for (const ft of [0, 5, 10, 15, 30, 60, 90, 120, 150, 300]) for (const u of ["ft", "m"] as const) expect(toFeetInput(fromFeet(ft, u), u)).toBe(ft);
    expect([toFeetInput("4,5", "m"), toFeetInput("4.5", "m"), toFeetInput(" 30 ", "ft")]).toEqual([15, 15, 30]);
    expect([toFeetInput("", "ft"), toFeetInput("-3", "ft"), toFeetInput("x", "m"), toFeetInput("Infinity", "m"), toFeetInput("1e3", "ft")]).toEqual([null, null, null, null, null]);
    expect(fromFeet(NaN, "ft")).toBe("");
  });

  it("cada tipo con formulario tiene sus textos y su sitio en la lista del libro", () => {
    for (const k of FORM_KINDS) {
      expect(KIND_LABELS[k].add).toBeTruthy();
      expect(BOOK_CONTENTS.some(([kind]) => kind === k)).toBe(true);
    }
  });

  it("la dirección de un elemento va por sus ids", () => {
    expect(entryHref("dnd-2024", "b1", "e1")).toBe("/systems/dnd-2024/books/b1/entries/e1");
  });

  it("clases que lanzan conjuros: las de siempre y las propias, sin repetir", () => {
    const c = (key: string, name: string, caster: boolean, nameEs: string | null = null) => ({ ref: { book: "b", key }, name, nameEs, data: { spellcasting: caster ? {} : null } });
    expect(casterOptions([c("class:wizard|xphb", "Wizard", true, "Mago"), c("class:wizard|phb", "Wizard", true), c("class:demon hunter|wow", "Demon Hunter", true), c("class:barbarian|xphb", "Barbarian", false)]))
      .toEqual([{ id: "demon-hunter", label: "Demon Hunter" }, { id: "wizard", label: "Mago" }]);
  });

  it("la mejora de un conjuro propio va al final de su texto", () => {
    expect(withHigherLevels("Texto.", "+1d6.", 1)).toBe("Texto.\n\n[b]Con un espacio de nivel superior.[/b] +1d6.");
    expect(withHigherLevels("", "+1d6.", 0)).toBe("[b]Mejora del truco.[/b] +1d6.");
    expect(withHigherLevels("Texto.", undefined, 1)).toBe("Texto.");
  });

  it("dos criaturas escritas con el mismo nombre tienen cada una su dirección, y cambiar el nombre no rompe la de antes", () => {
    const orc = (id: string, name = "Orco") => ({ ref: { book: "b1", key: `monster:orco|${id}` }, name, nameEs: name, srd52: false });
    const [a, b] = [orc("6900000000000000000000aa"), orc("6900000000000000000000bb")];
    const keys = new Map([["b1", ""]]);
    expect(entrySlug(a, keys)).toBe("b1-orco-0000aa");
    expect(findBySlug([a, b], entrySlug(b, keys), keys, [])).toEqual({ entry: b, canonical: true });
    const renamed = orc("6900000000000000000000bb", "Orco viejo");
    expect(findBySlug([a, renamed], entrySlug(b, keys), keys, [])).toEqual({ entry: renamed, canonical: false });
    // Lo importado sigue igual
    expect(entrySlug({ ...a, ref: { book: "b1", key: "monster:orco|mm" } }, keys)).toBe("b1-orco");
  });
});
