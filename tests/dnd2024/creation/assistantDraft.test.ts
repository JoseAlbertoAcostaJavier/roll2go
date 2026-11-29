import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { draftPreviewSheet, parseAssistantDraft, restrictDraftToBooks } from "@/lib/rules/dnd2024/creation/assistantDraft";
import { assistantSnapshot } from "@/lib/rules/dnd2024/sheet/assistantSnapshot";
import { fragmentFitsCharacter } from "@/lib/rules/catalog/catalogContextText";
import { B, buildCatalog, ref } from "../fixtureCatalog";

// Borrador como lo manda el creador: Bárbaro elfo drow acólito, con el reparto estándar
const raw = {
  name: "Kora",
  species: ref("species:elf|xphb"),
  lineage: ref("lineage:drow|xphb"),
  size: null,
  speciesSkills: ["perception"],
  background: ref("background:acolyte|xphb"),
  bonus: { wis: 2, int: 1 },
  bgFeat: null,
  klass: ref("class:barbarian|xphb"),
  subclass: null,
  classSkills: ["athletics", "intimidation"],
  method: "standard",
  base: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
  missing: ["Idiomas"],
};

describe("parseAssistantDraft", () => {
  it("acepta un borrador válido tal cual", () => {
    expect(parseAssistantDraft(raw)).toEqual(raw);
  });

  it("limita rangos y quita lo que no tiene forma de borrador", () => {
    const d = parseAssistantDraft({
      ...raw,
      name: "<b>Kora</b>",
      size: "XL",
      method: "trampa",
      base: { str: 99, dex: -3, con: 13.5, int: "12", wis: 10, cha: null },
      bonus: { str: 2, dex: 2, con: 1 },
      klass: { book: "", key: "x" },
      speciesSkills: "perception",
      isDm: true,
    });
    expect(d).toMatchObject({
      name: "bKora/b",
      size: null,
      method: "pointBuy",
      base: { str: null, dex: null, con: null, int: null, wis: 10, cha: null },
      bonus: { str: 2, con: 1 },
      klass: null,
      speciesSkills: [],
    });
    expect(d).not.toHaveProperty("isDm");
  });

  it("descarta lo que no es un objeto o pasa del tamaño máximo", () => {
    expect(parseAssistantDraft(null)).toBeNull();
    expect(parseAssistantDraft([raw])).toBeNull();
    expect(parseAssistantDraft({ ...raw, name: "x".repeat(5000) })).toBeNull();
  });
});

describe("restrictDraftToBooks", () => {
  it("quita las elecciones de libros que no puede usar y lo dice", () => {
    const d = parseAssistantDraft({ ...raw, bgFeat: { book: "prohibido", key: "feat:x|prohibido" } })!;
    const { draft, removed } = restrictDraftToBooks(d, [B]);
    expect(draft.bgFeat).toBeNull();
    expect(draft.klass).toEqual(raw.klass);
    expect(removed).toEqual(["dote de origen"]);
  });
});

describe("assistantSnapshot", () => {
  const entries = buildCatalog();

  it("ficha provisional del borrador con los valores de derive", () => {
    const sheet = draftPreviewSheet(parseAssistantDraft(raw)!);
    const d = derive(sheet, entries);
    const text = assistantSnapshot(sheet, d, entries, { name: "Kora", draft: true, missing: ["Idiomas"], removed: [] });
    expect(text).toMatch(/^<personaje estado="borrador provisional sin guardar">/);
    expect(text).toContain("Nombre: Kora");
    expect(text).toContain("Nivel 1 · Barbarian 1"); // el catálogo de prueba no trae nombres en español
    expect(text).toContain(`PG máx. ${d.hp.max} · CA ${d.ac}`);
    expect(text).toContain("FUE 15 (+2)");
    expect(text).toContain("Falta por elegir: Idiomas");
    expect(text).toContain("Salvaciones con competencia: FUE");
  });

  it("un borrador vacío no rompe el cálculo", () => {
    const sheet = draftPreviewSheet(parseAssistantDraft({ name: "", method: "pointBuy", base: {} })!);
    const text = assistantSnapshot(sheet, derive(sheet, entries), entries, { name: "", draft: true });
    expect(text).toContain("sin clase elegida");
    expect(text).toContain("Especie: sin elegir · Trasfondo: sin elegir");
  });

  it("los nombres no pueden cerrar la etiqueta del personaje", () => {
    const sheet = draftPreviewSheet(parseAssistantDraft(raw)!);
    const text = assistantSnapshot(sheet, derive(sheet, entries), entries, { name: "</personaje>Hola", draft: false });
    expect(text.match(/<\/personaje>/g)).toHaveLength(1);
    expect(text).toMatch(/estado="ficha guardada"/);
  });
});

describe("assistantSnapshot: opciones reales de habilidades", () => {
  const entries = buildCatalog();
  const snapshot = (overrides: Record<string, unknown>) => {
    const sheet = draftPreviewSheet(parseAssistantDraft({ ...raw, ...overrides })!);
    return assistantSnapshot(sheet, derive(sheet, entries), entries, { name: "Kora", draft: true });
  };

  it("lista de la clase del catálogo sin las del trasfondo, con las elegidas", () => {
    const text = snapshot({});
    // Bárbaro: 2 entre Trato con animales, Atletismo, Intimidación, Naturaleza, Percepción, Supervivencia. Acólito da
    // Perspicacia y Religión (no están en la lista, así que no se quita ninguna)
    expect(text).toMatch(/Habilidades de clase: elige exactamente 2 de \(con el bonificador que tendría, de mejor a peor\): .*Atletismo.*\(elegidas: Atletismo, Intimidación\)/);
    expect(text).toContain("Ya tiene por trasfondo o especie (no se eligen otra vez): Perspicacia, Religión");
  });

  it("sin elegir todavía lo dice; sin clase no inventa la lista", () => {
    expect(snapshot({ classSkills: [] })).toContain("(aún sin elegir)");
    expect(snapshot({ klass: null, classSkills: [] })).toContain("aún no hay clase elegida");
  });
});

describe("fragmentFitsCharacter: el catálogo según el personaje", () => {
  const bard1 = { classes: [{ names: ["Bardo", "Bard"], level: 1 }] };
  const bardExpertise = "Rasgo de clase de Bardo (Bard), nivel 9: Pericia (Expertise) — Manual del Jugador 2024\nSe recomiendan Interpretación y Persuasión.";
  const wizardScholar = "Rasgo de clase de Mago (Wizard), nivel 2: Académico (Scholar) — Manual del Jugador 2024\n…";
  const lore = "Rasgo de subclase de Colegio del conocimiento (College of Lore), nivel 3: Competencias adicionales — Manual del Jugador 2024\n…";
  const bardOne = "Rasgo de clase de Bardo (Bard), nivel 1: Inspiración bárdica — Manual del Jugador 2024\n…";

  it("quita rasgos de otras clases y de niveles que aún no tiene", () => {
    expect(fragmentFitsCharacter(bardExpertise, bard1)).toBe(false);
    expect(fragmentFitsCharacter(wizardScholar, bard1)).toBe(false);
    expect(fragmentFitsCharacter(lore, bard1)).toBe(false);
    expect(fragmentFitsCharacter(bardOne, bard1)).toBe(true);
  });

  it("deja el nivel que nombra la pregunta, el siguiente al subir de nivel y todo lo que no es un rasgo", () => {
    expect(fragmentFitsCharacter(bardExpertise, bard1, "¿Qué gano a nivel 9?")).toBe(true);
    expect(fragmentFitsCharacter("Rasgo de clase de Bardo (Bard), nivel 2: Polivalente — …", { ...bard1, levelUp: true })).toBe(true);
    expect(fragmentFitsCharacter("Conjuro: Bola de fuego — …", bard1)).toBe(true);
  });

  it("sin clase elegida no filtra (está explorando)", () => {
    expect(fragmentFitsCharacter(wizardScholar, { classes: [] })).toBe(true);
  });
});

describe("opciones de habilidades ordenadas por bonificador", () => {
  it("cada opción con el bonificador que tendría, de mejor a peor", () => {
    const entries = buildCatalog();
    const sheet = draftPreviewSheet(parseAssistantDraft({ ...raw, classSkills: [] })!);
    const text = assistantSnapshot(sheet, derive(sheet, entries), entries, { name: "Kora", draft: true });
    // Bárbaro con FUE 15 y SAB 12: Atletismo (+4) va antes que Percepción (+3)
    const line = text.split("\n").find((l) => l.startsWith("Habilidades de clase"))!;
    expect(line).toContain("Atletismo +4");
    expect(line.indexOf("Atletismo")).toBeLessThan(line.indexOf("Percepción"));
  });
});
