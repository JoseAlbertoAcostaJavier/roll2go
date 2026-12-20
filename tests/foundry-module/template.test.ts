import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.resolve(import.meta.dirname, "../../foundry-module", file), "utf8");
// Acciones que ApplicationV2 atiende por su cuenta antes de mirar las de la ventana
const RESERVED = ["tab", "close", "toggleControls"];

describe("plantilla de la ventana", () => {
  it("cada acción existe en la ventana y ninguna es de las que reserva FoundryVTT", () => {
    const used = new Set([...read("templates/importer.hbs").matchAll(/data-action="(\w+)"/g)].map((m) => m[1]));
    const block = /actions: \{([^}]*)\}/.exec(read("src/ui/importer.ts"))![1];
    const declared = new Set([...block.matchAll(/(\w+): Importer\./g)].map((m) => m[1]));
    expect([...used].filter((a) => !declared.has(a))).toEqual([]);
    expect([...declared].filter((a) => RESERVED.includes(a))).toEqual([]);
  });
});
