import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { arcanumKey, innateKey, signatureKey } from "@/lib/rules/dnd2024/derive/spells";
import { SIGNATURE_SPELLS } from "@/lib/rules/dnd2024/levels/featureChoices";
import { spellRefs } from "@/lib/rules/dnd2024/export/spells";
import type { FoundryExport } from "@/lib/shared/foundryExport";
import { build, CLASS, ref, warlock, warlockEntries, withSpells, wizard, wizardEntries as entries } from "./sample";

const find = (x: FoundryExport, key: string) => x.spells.filter((s) => s.key === key);

describe("conjuros exportados", () => {
  it("mago: truco, preparado y sin preparar", () => {
    const x = build();
    expect(find(x, "spell:fire bolt|xphb")).toMatchObject([{ prepared: "always", method: "spell", caster: CLASS, ability: "int" }]);
    expect(find(x, "spell:shield|xphb")).toMatchObject([{ prepared: "prepared" }]);
    expect(find(x, "spell:magic missile|xphb")).toMatchObject([{ prepared: "unprepared" }]);
  });
  it("el truco del legado no es de la clase", () => {
    const [lights] = find(build(), "spell:dancing lights|xphb");
    expect(lights).toMatchObject({ caster: null, origin: "Legado: Drow", method: "spell" });
    expect(lights.uses).toBeUndefined();
  });
  it("conjuro innato de nivel 1 o más: un uso gratis, con lo gastado", () => {
    const s = wizard({ limitedUsed: { [innateKey(ref("spell:faerie fire|xphb"))]: 1 } });
    s.levels.push({ n: 3, class: s.levels[0].class, classLevel: 3, hp: { method: "average", value: 4 }, choices: [] });
    expect(find(build(s), "spell:faerie fire|xphb")).toMatchObject([{ method: "spell", prepared: "always", uses: { max: 1, used: 1 } }]);
  });
  it("brujo: magia de pacto", () => {
    const own = build(warlock(), warlockEntries).spells.filter((s) => s.caster);
    expect(own.map((s) => [s.key, s.method, s.prepared])).toEqual([
      ["spell:eldritch blast|xphb", "pact", "always"],
      ["spell:hex|xphb", "pact", "prepared"],
      ["spell:charm person|xphb", "pact", "prepared"],
    ]);
  });
  it("arcano místico: solo su uso, sin gastar espacios", () => {
    const arcanum = { ref: ref("spell:eyebite|xphb"), name: "Mal de ojo" };
    const s = warlock({ limitedUsed: { [arcanumKey(arcanum.ref)]: 1 } });
    s.levels[0].choices.push({ type: "arcanum", source: "classFeature:mystic arcanum|warlock|xphb|11", value: arcanum });
    expect(find(build(s, withSpells(warlockEntries, { "spell:eyebite|xphb": 6 })), "spell:eyebite|xphb"))
      .toMatchObject([{ method: "innate", prepared: "always", uses: { max: 1, used: 1 } }]);
  });
  it("conjuros distintivos: siempre preparados, con un uso que vuelve en el descanso corto", () => {
    const signature = { ref: ref("spell:fireball|xphb"), name: "Bola de fuego" };
    const s = wizard({ limitedUsed: { [signatureKey(signature.ref)]: 1 } });
    s.levels[1].choices.push({ type: "bonusSpells", source: SIGNATURE_SPELLS, value: { spells: [signature] } });
    expect(find(build(s), "spell:fireball|xphb")).toMatchObject([
      { method: "spell", prepared: "always", origin: "Conjuros distintivos", uses: { max: 1, used: 1, short: true } },
    ]);
  });
  it("identificadores sin repetir", () => {
    const ids = build().spells.map((s) => s.instanceId);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("spellRefs: cada conjuro una vez, también los preparados y los arcanos", () => {
    const keys = spellRefs(derive(wizard(), entries)).map((r) => r.key);
    expect(keys).toEqual([...new Set(keys)]);
    expect([...keys].sort()).toEqual([...new Set(build().spells.map((s) => s.key))].sort());
  });
});
