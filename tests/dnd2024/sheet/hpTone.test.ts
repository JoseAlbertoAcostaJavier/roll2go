import { describe, expect, it } from "vitest";
import { effectsLabel } from "@/lib/rules/dnd2024/sheet/conditionRolls";
import { hpRatio, hpTone } from "@/lib/rules/dnd2024/sheet/hpTone";

describe("hpTone", () => {
  it("sano por encima de la mitad, herido hasta un cuarto, crítico por debajo", () => {
    expect(hpTone(20, 20)).toBe("healthy");
    expect(hpTone(11, 20)).toBe("healthy");
    expect(hpTone(10, 20)).toBe("wounded");
    expect(hpTone(5, 20)).toBe("wounded");
    expect(hpTone(4, 20)).toBe("critical");
    expect(hpTone(0, 0)).toBe("critical");
  });
  it("la proporción no sale de 0-1", () => {
    expect(hpRatio(30, 20)).toBe(1);
    expect(hpRatio(-3, 20)).toBe(0);
  });
});

describe("effectsLabel", () => {
  it("singular y plural", () => {
    expect(effectsLabel(1)).toBe("1 efecto activo");
    expect(effectsLabel(3)).toBe("3 efectos activos");
  });
});
