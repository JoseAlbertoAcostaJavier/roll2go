import { describe, expect, it } from "vitest";
import { iconFor, isGenericIcon } from "@/foundry-module/src/convert/icons";

const at = "systems/dnd5e/icons/";
describe("iconFor", () => {
  it.each([
    ["spell", { school: "evo" }, "svg/schools/evocation.svg"], ["spell", {}, "svg/items/spell.svg"],
    ["class", { identifier: "wizard" }, "classes/wizard.webp"], ["class", { identifier: "artificer" }, "svg/items/class.svg"],
    ["subclass", { identifier: "psi-warrior", classIdentifier: "fighter" }, "classes/fighter.webp"], ["subclass", { classIdentifier: "x" }, "svg/items/subclass.svg"],
    ["weapon", {}, "svg/items/weapon.svg"], ["equipment", {}, "svg/items/equipment.svg"], ["consumable", {}, "svg/items/consumable.svg"],
    ["tool", {}, "svg/items/tool.svg"], ["container", {}, "svg/items/container.svg"], ["loot", {}, "svg/items/loot.svg"],
    ["race", {}, "svg/items/race.svg"], ["background", {}, "svg/items/background.svg"], ["feat", {}, "svg/items/feature.svg"], ["otro", {}, "svg/items/loot.svg"],
  ])("%s %o", (type, system, expected) => expect(iconFor({ type, system })).toBe(at + expected));
  it("genérico: sin icono, los que ponía antes Roll2Go y los de esta tabla", () => {
    for (const img of [null, "", "icons/svg/item-bag.svg", "icons/svg/daze.svg", `${at}svg/items/feature.svg`, `${at}classes/fighter.webp`]) expect(isGenericIcon(img)).toBe(true);
    for (const img of ["icons/magic/fire/x.webp", "icons/svg/castle.svg", "worlds/x/mio.png"]) expect(isGenericIcon(img)).toBe(false);
  });
});
