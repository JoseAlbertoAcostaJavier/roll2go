import { describe, expect, it } from "vitest";
import { featureChoiceOf, hpCurrentChange, stepShortLabel, stepTitle } from "@/lib/rules/dnd2024/levels/levelUpSteps";
import { currentHpAfter } from "@/lib/rules/dnd2024/levels/levelOps";
import { multiclassRequirementRows, type PendingChoice } from "@/lib/rules/dnd2024/levels/pendingChoices";

const choice = (p: Partial<PendingChoice> & Pick<PendingChoice, "type" | "source">): PendingChoice => ({ count: 1, label: "", ...p });

describe("etiquetas de los pasos", () => {
  it("la barra lleva una etiqueta corta y el título, la completa", () => {
    const magic = choice({ type: "featSpells", source: "featSpells:x", label: "Conjuros de Iniciado en la magia (mago)" });
    expect(stepShortLabel(magic)).toBe("Iniciado en la magia");
    expect(stepTitle(magic)).toBe("Conjuros de Iniciado en la magia (mago)");
    expect(stepShortLabel(choice({ type: "asi", source: "a", label: "Mejora de característica" }))).toBe("Mejora");
    expect(stepShortLabel(choice({ type: "spells", source: "s", label: "Conjuros" }))).toBe("Conjuros");
    const lang = choice({ type: "languages", source: "l", label: "Explorador hábil: elige 2 idiomas." });
    expect(stepShortLabel(lang)).toBe("Idiomas");
    expect(stepTitle(lang)).toBe("Explorador hábil: elige 2 idiomas");
    // Sin paréntesis al final, la etiqueta se queda igual
    expect(stepShortLabel(choice({ type: "subclass", source: "class:subclass", label: "Senda primitiva" }))).toBe("Senda primitiva");
  });
});

describe("rasgos que piden una elección", () => {
  const pending = [
    choice({ type: "subclass", source: "class:subclass" }),
    choice({ type: "asi", source: "classFeature:ability score improvement|wizard|xphb|4" }),
  ];
  it("por su clave o, el de la subclase, por su nombre", () => {
    expect(featureChoiceOf("classFeature:ability score improvement|wizard|xphb|4", pending)?.type).toBe("asi");
    expect(featureChoiceOf("classFeature:barbarian subclass|barbarian|xphb|3", pending)?.type).toBe("subclass");
    expect(featureChoiceOf("classFeature:danger sense|barbarian|xphb|2", pending)).toBeUndefined();
    // Sin elección de subclase, el rasgo de subclase no pide nada
    expect(featureChoiceOf("classFeature:wizard subclass|wizard|xphb|3", pending.slice(1))).toBeUndefined();
  });
});

describe("PG actuales al subir", () => {
  it("al máximo (o sin anotar) suben al nuevo máximo; si no, no cambian", () => {
    expect(currentHpAfter(15, 15, 19)).toBe(19);
    expect(currentHpAfter(null, 15, 19)).toBe(19);
    expect(currentHpAfter(8, 15, 19)).toBe(8);
    expect(hpCurrentChange(15, 15, 19)).toMatchObject({ before: 15, after: 19 });
    const hurt = hpCurrentChange(8, 15, 19);
    expect(hurt).toMatchObject({ before: 8, after: 8 });
    expect(hurt.text).toContain("no cambian");
  });
});

describe("requisitos de multiclase frente al valor actual", () => {
  const scores = { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 };
  it("cada característica con su puntuación y si llega a 13", () => {
    const rows = multiclassRequirementRows({ multiclass: { requirements: { abilities: ["cha"], any: false }, proficiencies: { armor: [], weapons: [], tools: [], skills: null } } }, scores);
    expect(rows).toEqual({ any: false, items: [{ ability: "cha", label: "Carisma", score: 10, need: 13, ok: false }] });
    const any = multiclassRequirementRows({ multiclass: { requirements: { abilities: ["str", "dex"], any: true }, proficiencies: { armor: [], weapons: [], tools: [], skills: null } } }, scores);
    expect(any?.any).toBe(true);
    expect(any?.items.map((i) => i.ok)).toEqual([true, false]);
    expect(multiclassRequirementRows(undefined, scores)).toBeNull();
  });
});
