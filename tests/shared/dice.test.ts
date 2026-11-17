import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { DICE_EXAMPLES, idleDiceMessage, parseDice } from "@/lib/shared/dice";
import { GET } from "@/app/api/roll/route";

const roll = (dice: string) => GET(new NextRequest(`http://localhost/api/roll?dice=${encodeURIComponent(dice)}`));

describe("parseDice", () => {
  it("lee NdC con modificador opcional, sin espacios y con la d en mayúscula", () => {
    expect(parseDice("1d20")).toEqual({ count: 1, sides: 20, modifier: 0, text: "1d20" });
    expect(parseDice(" 2D6 + 3 ")).toEqual({ count: 2, sides: 6, modifier: 3, text: "2d6+3" });
    expect(parseDice("4d8-1")).toMatchObject({ modifier: -1, text: "4d8-1" });
  });

  it("rechaza lo que la API no acepta", () => {
    for (const bad of ["", "d20", "0d6", "1d1", "100d6", "1d1000", "2d6+3+1", "1d20+12345", "dos dados"]) expect(parseDice(bad)).toBeNull();
  });

  it("acepta y rechaza lo mismo que /api/roll", async () => {
    for (const expr of ["1d20", "2d6+3", "4d8-1", "0d6", "1d1", "d20", "2d6*2"]) {
      const res = await roll(expr);
      expect(res.ok, expr).toBe(parseDice(expr) !== null);
    }
  });

  it("los ejemplos de ayuda son tiradas válidas para la API", async () => {
    for (const expr of DICE_EXAMPLES) {
      expect(parseDice(expr)).not.toBeNull();
      expect((await roll(expr)).ok).toBe(true);
    }
  });
});

describe("idleDiceMessage", () => {
  it("con una tirada válida en el campo, invita a tirarla", () => {
    expect(idleDiceMessage("1d20")).toBe("¡Todo listo! Pulsa Tirar para lanzar 1d20.");
    expect(idleDiceMessage("2d6 + 3")).toBe("¡Todo listo! Pulsa Tirar para lanzar 2d6+3.");
  });

  it("vacío o mal escrito, lo dice", () => {
    expect(idleDiceMessage("  ")).toBe("Escribe una tirada o elige un dado.");
    expect(idleDiceMessage("2d")).toMatch(/^Formato no válido/);
  });
});
