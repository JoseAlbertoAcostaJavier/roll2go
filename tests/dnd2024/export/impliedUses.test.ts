import { describe, expect, it } from "vitest";
import { impliedUses } from "@/lib/rules/dnd2024/export/impliedUses";

const stats = { prof: 3, mods: { str: 0, dex: 2, con: 1, int: 0, wis: 4, cha: -1 } };

describe("impliedUses", () => {
  it.each([
    ["Once you use this feature, you can't use it again until you finish a [b]Long Rest[/b].", { max: 1, formula: "1", short: "none" }],
    ["Once you use this benefit, you can't do so again until you finish a Short or Long Rest unless you expend a slot.", { max: 1, formula: "1", short: "all" }],
    ["You can't use this feature again until you finish a Long Rest.", { max: 1, formula: "1", short: "none" }],
    ["You can use this feature a number of times equal to your Wisdom modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.", { max: 4, formula: "max(1, @abilities.wis.mod)", short: "none" }],
    ["You can do this a number of times equal to your Charisma modifier (minimum of once), and you regain all expended uses when you finish a Short or Long Rest.", { max: 1, formula: "max(1, @abilities.cha.mod)", short: "all" }],
    ["You can use this a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest.", { max: 3, formula: "@prof", short: "none" }],
  ])("%s", (text, expected) => expect(impliedUses(text, stats)).toEqual(expected));

  it("si la frase no es inequívoca, no supone nada", () => {
    for (const text of ["", "You regain all expended Focus Points.", "The target can't move until you finish a Long Rest.", "You can also cast it once without a spell slot."]) {
      expect(impliedUses(text, stats)).toBeNull();
    }
  });
});
