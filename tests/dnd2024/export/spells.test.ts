import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { arcanumKey, innateKey, signatureKey } from "@/lib/rules/dnd2024/derive/spells";
import { SIGNATURE_SPELLS } from "@/lib/rules/dnd2024/levels/featureChoices";
import { SPELL_MASTERY } from "@/lib/rules/dnd2024/levels/featureChoices";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { ClassData } from "@/lib/rules/types";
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
  describe("invocaciones y otros conjuros concedidos", () => {
    const invocation = "optionalFeature:ascendant step|xphb";
    const withInvocation = (key: string) => {
      const s = warlock();
      s.levels[0].choices.push({
        type: "optionalFeature", source: "progression:eldritch invocations|warlock|xphb", value: [{ ref: ref(key), name: "Invocación" }],
      });
      const cat = new Map(warlockEntries).set(refKey(ref(key)), { ...warlockEntries.get(refKey(ref(invocation)))!, ref: ref(key) });
      return build(s, cat).spells.filter((x) => x.key === "spell:levitate|xphb");
    };
    it("a voluntad solo las que de verdad no gastan nada", () => {
      expect(withInvocation(invocation)).toMatchObject([{ method: "atwill", ability: "cha", giver: refKey(ref(invocation)) }]);
    });
    it("las demás, «special»: lo dice su texto", () => {
      expect(withInvocation("optionalFeature:gift of the depths|xphb")).toMatchObject([{ method: "special" }]);
    });
  });
  it("Dominio de conjuros: a voluntad", () => {
    const cls = entries.get(refKey(ref("class:wizard|xphb")))!;
    const data = cls.data as ClassData;
    const cat = new Map(entries).set(refKey(cls.ref), {
      ...cls, data: { ...data, features: [...data.features, { ref: ref(SPELL_MASTERY), level: 1 }] },
    });
    const shield = ref("spell:shield|xphb");
    expect(find(build(wizard({ spellMastery: { 1: shield } }), cat), shield.key)).toMatchObject([{ method: "atwill", prepared: "always" }]);
  });
  it("sin característica conocida, null en lugar de suponer una", () => {
    expect(find(build(), "spell:dancing lights|xphb")[0].ability).toBeNull();
  });
  it("una dote repetida no repite sus conjuros", () => {
    const feat = { ref: ref("feat:magic initiate|xphb"), name: "Iniciado en la magia" };
    const picked = (key: string) => ({
      type: "featSpells" as const, source: "x", value: { feat: feat.ref, cantrips: [], spells: [{ ref: ref(key), name: "x" }], ability: "int" as const },
    });
    const s = wizard();
    s.levels[0].choices.push({ type: "feat", source: "a", value: [feat] }, picked("spell:hex|xphb"));
    s.levels[1].choices.push({ type: "feat", source: "b", value: [feat] }, picked("spell:charm person|xphb"));
    const keys = build(s).spells.filter((x) => x.giver === refKey(feat.ref)).map((x) => x.key);
    expect(keys.sort()).toEqual(["spell:charm person|xphb", "spell:hex|xphb"]);
  });
  it("traducir el nombre de quien lo da no cambia el identificador", () => {
    const k = refKey(ref("feat:magic initiate; cleric|xphb"));
    const featSpell = (nameEs: string | null) => {
      const s = wizard();
      s.levels[0].choices.push({
        type: "featSpells", source: "x", value: { feat: ref("feat:magic initiate; cleric|xphb"), cantrips: [], spells: [{ ref: ref("spell:hex|xphb"), name: "x" }] },
      });
      return find(build(s, new Map(entries).set(k, { ...entries.get(k)!, nameEs })), "spell:hex|xphb")[0];
    };
    expect(featSpell("Iniciado en la magia").origin).not.toBe(featSpell(null).origin);
    expect(featSpell("Iniciado en la magia").instanceId).toBe(featSpell(null).instanceId);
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
