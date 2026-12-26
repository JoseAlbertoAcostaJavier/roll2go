import { describe, expect, it } from "vitest";
import { EMPTY_MONSTER_FILTER, filterMonsters, monsterFilterFrom, monsterFilterQuery, type MonsterRow } from "@/lib/rules/catalog/monsterRows";
import { alignmentLabel, languageLabel, monsterSizeLabel, senseLabel, speedLabel, xpForCr } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import { monsterBlockName, monsterBlocks } from "@/lib/rules/dnd2024/catalog/monsterText";
import { normalizeMonster } from "@/lib/rules/import/normalize";
import { inlineTags } from "@/lib/rules/import/toBbcode";
import type { MonsterData } from "@/lib/rules/types";
import { bbcodeToText } from "@/lib/utils/bbcode";

const show = (name: string, text: string) => {
  const b = monsterBlocks({ actions: [{ name, text }] }).actions[0];
  return [bbcodeToText(b.text), b.translated];
};

describe("textos de las criaturas", () => {
  it("traduce un ataque, venga de la importación antigua o de la nueva", () => {
    const es = "Ataque cuerpo a cuerpo: +4, alcance 5 pies. Impacto: 5 (1d6 + 2) de daño perforante más 3 (1d6) de daño necrótico.";
    expect(show("Bite", "m [b]+4[/b], reach 5 ft. Impacto: 5 ([b]1d6 + 2[/b]) Piercing damage plus 3 ([b]1d6[/b]) Necrotic damage.")).toEqual([es, true]);
    expect(show("Bite", inlineTags("{@atkr m} {@hit 4}, reach 5 ft. {@h}5 ({@damage 1d6 + 2}) Piercing damage plus 3 ({@damage 1d6}) Necrotic damage."))).toEqual([es, true]);
  });

  it("traduce el alcance doble y los ataques de 2014", () => {
    expect(show("Arcane Burst", "m,r [b]+6[/b], reach 5 ft. or range 120 ft. Impacto: 16 ([b]3d8 + 3[/b]) Force damage."))
      .toEqual(["Ataque cuerpo a cuerpo o a distancia: +6, alcance 5 pies o distancia 120 pies. Impacto: 16 (3d8 + 3) de daño de fuerza.", true]);
    expect(show("Claw", "Ataque con arma cuerpo a cuerpo:  [b]+3[/b] to hit, reach 5 ft., one target. Impacto: 4 ([b]1d6 + 1[/b]) slashing damage."))
      .toEqual(["Ataque con arma cuerpo a cuerpo: +3 a impactar, alcance 5 pies, un objetivo. Impacto: 4 (1d6 + 1) de daño cortante.", true]);
  });

  it("recupera las etiquetas perdidas de una salvación y la marca en inglés", () => {
    expect(show("Fire Breath", "dex [b]CD 21[/b], each creature in a 60-foot Cone.  59 ([b]17d6[/b]) Fire damage.  Half damage."))
      .toEqual(["Salvación de Destreza: CD 21, each creature in a 60-foot Cone. Fallo: 59 (17d6) de daño de fuego. Éxito: la mitad del daño.", false]);
  });

  it("traduce el ataque múltiple y los rasgos habituales", () => {
    expect(show("Multiattack", "The ghoul makes two Bite attacks.")).toEqual(["Realiza dos ataques de Mordisco.", true]);
    expect(show("Multiattack", "The bear makes one Bite attack and two Claw attacks.")).toEqual(["Realiza un ataque de Mordisco y dos ataques de Garra.", true]);
    expect(show("Multiattack", "The pirate makes three attacks, using Scimitar or Pistol in any combination.")).toEqual(["Realiza tres ataques con Cimitarra o Pistola en cualquier combinación.", true]);
    expect(show("Magic Resistance", "The lich has [ref=variantrule:advantage|xphb]Advantage[/ref] on saving throws against spells and other magical effects.")[1]).toBe(true);
  });

  it("guarda el nombre en inglés solo si un texto sin traducir lo menciona", () => {
    const { actions } = monsterBlocks({ actions: [{ name: "Bite", text: "x" }, { name: "Claw", text: "x" }, { name: "Odd", text: "The wolf uses Bite." }] });
    expect(actions.map((a) => a.original)).toEqual(["Bite", null, null]);
  });

  it("lo escrito a mano se enseña tal cual, sin marca de «sin traducir»", () => {
    const text = "Si el objetivo has fallado, it recibe daño. Impacto: 5 (1d6 + 2).";
    const { actions } = monsterBlocks({ actions: [{ name: "Charge", text }] }, { spanish: true });
    expect(actions[0]).toMatchObject({ name: "Charge", original: null, translated: true });
    expect(bbcodeToText(actions[0].text)).toBe(text);
    expect(show("Charge", text)[1]).toBe(false);
  });

  it("traduce los usos en el nombre", () => {
    expect(monsterBlockName("Fire Breath {@recharge 5}")).toBe("Aliento de fuego (recarga 5-6)");
    expect(monsterBlockName("Legendary Resistance (3/Day, or 4/Day in Lair)")).toBe("Resistencia legendaria (3/día, o 4/día en su guarida)");
  });
});

describe("datos cortos", () => {
  it("nombres en español", () => {
    expect(alignmentLabel(["L", "E"])).toBe("Legal malvado");
    expect(monsterSizeLabel(["S", "M"], "beast")).toBe("Pequeña o Mediana");
    expect(senseLabel("Darkvision 60 ft.")).toBe("visión en la oscuridad 60 pies");
    expect(languageLabel("understands Common and Elvish but can't speak")).toBe("entiende común y élfico, pero no habla");
    expect(speedLabel({ walk: 30, fly: 60 })).toBe("30 pies, volar 60 pies");
    expect([xpForCr("0"), xpForCr("1"), xpForCr("12"), xpForCr("21"), xpForCr("30"), xpForCr("")]).toEqual([10, 200, 8400, 33000, 155000, null]);
  });
});

describe("filtros del Bestiario", () => {
  const row = (name: string, type: string, cr: string): MonsterRow => ({ slug: name, name, original: "", type, alignment: "", cr, book: "", basic: false, portraitUrl: null });
  const rows = [row("Espíritu", "celestial/fiend", ""), row("Guardia", "humanoid", "1/8"), row("Lich", "undead", "21"), row("Lobo", "beast", "1/4")];
  const names = (f: object) => filterMonsters(rows, { ...EMPTY_MONSTER_FILTER, ...f }).map((r) => r.name);

  it("filtra por categoría, tipo y desafío, y ordena por desafío", () => {
    expect(names({ category: "npc" })).toEqual(["Guardia"]);
    expect(names({ type: "fiend" })).toEqual(["Espíritu"]);
    expect(names({ from: "1/4" })).toEqual(["Lich", "Lobo"]);
    expect(names({ to: "1/4" })).toEqual(["Guardia", "Lobo"]);
    expect(names({ sort: "cr" })).toEqual(["Espíritu", "Guardia", "Lobo", "Lich"]);
  });

  it("van y vuelven de la dirección", () => {
    const f = { ...EMPTY_MONSTER_FILTER, q: "lo", from: "1/8", sort: "cr" as const };
    expect(monsterFilterFrom(new URLSearchParams(monsterFilterQuery(f)))).toEqual(f);
    expect(monsterFilterQuery(EMPTY_MONSTER_FILTER)).toBe("");
  });
});

describe("importación de criaturas", () => {
  it("guarda conjuros en su sección, iniciativa y equipo", () => {
    const d = normalizeMonster({
      name: "Mage", source: "XMM", type: "humanoid", dex: 14, cr: "6", initiative: { proficiency: 1 }, gear: ["wand|xphb"],
      spellcasting: [
        {
          name: "Spellcasting", displayAs: "action",
          headerEntries: ["The mage casts one of the following spells, using Intelligence as the spellcasting ability (spell save {@dc 14}):"],
          will: ["{@spell Light|XPHB}"], daily: { "1e": ["{@spell Fly|XPHB}"], "2e": ["{@spell Fireball|XPHB} (level 4 version)"] },
        },
        { name: "Misty Step (3/Day)", displayAs: "bonus", headerEntries: ["x"], daily: { 3: ["{@spell Misty Step|XPHB}"] }, hidden: ["daily"] },
      ],
    }).data as MonsterData;
    expect([d.initiative, d.gear, d.bonus]).toEqual([5, ["wand"], [{ name: "Misty Step (3/Day)", text: "x" }]]);
    const [text, translated] = show("Spellcasting", d.actions[0].text);
    expect(translated).toBe(true);
    expect(text).toContain("con Inteligencia como característica (CD de salvación 14)");
    expect(String(text).replace(/\s+/g, " ")).toContain("- A voluntad: Luz - 2/día cada uno: Bola de fuego (versión de nivel 4) - 1/día cada uno: Volar");
  });
});
