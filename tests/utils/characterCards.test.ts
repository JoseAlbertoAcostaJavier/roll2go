import { describe, expect, it } from "vitest";
import { classGradient, classTone, draftProgressText, totalLevel } from "@/lib/utils/characterCards";

describe("classTone y classGradient", () => {
  it("un tono por clase, con el id en cualquier forma; sin clase, el neutro", () => {
    expect(classTone("barbarian")).not.toBe(classTone("wizard"));
    expect(classTone("Blood Hunter")).toBe(classTone("blood-hunter"));
    expect(classTone(null)).toBe(classTone("homebrew"));
  });
  it("el degradado parte del tono de la clase", () => {
    expect(classGradient("wizard")).toContain(classTone("wizard"));
  });
});

describe("totalLevel", () => {
  it("la suma de las clases; sin niveles, null", () => {
    expect(totalLevel([{ level: 3 }, { level: 2 }])).toBe(5);
    expect(totalLevel([])).toBeNull();
    expect(totalLevel([{ level: 0 }])).toBeNull();
  });
});

describe("draftProgressText", () => {
  it("«Listo para finalizar» con todo hecho; si no, el conteo", () => {
    expect(draftProgressText(7, 7)).toBe("Listo para finalizar");
    expect(draftProgressText(3, 7)).toBe("3 de 7 pasos");
    expect(draftProgressText(0, 1)).toBe("0 de 1 paso");
    expect(draftProgressText(0, 0)).toBe("0 de 0 pasos");
  });
});
