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

describe("ayuda", () => {
  it("cuenta cómo tener animaciones", () => {
    const help = /{{#if isHelp}}([\s\S]*?){{\/if}}/.exec(read("templates/importer.hbs"))![1];
    expect(help).toContain("ROLL2GO.help.animationsTitle");
    expect(help).toContain('"ROLL2GO.help.animations"');
  });
});

describe("opciones", () => {
  it("una que no se puede usar sale desactivada, y su explicación está unida a la casilla", () => {
    const option = /<input[^>]*data-option="[^>]*>/.exec(read("templates/importer.hbs"))![0];
    expect(option).toContain("{{disabled disabled}}");
    expect(option).toContain('aria-describedby="{{@root.rootId}}-h-{{id}}"');
  });
});

describe("foco al repintar", () => {
  // FoundryVTT devuelve el foco tras pintar de nuevo buscando «#id» o «[name]»; un id con puntos («dnd5e.classes24») no vale
  it("cada botón y casilla tiene id o name, y los de los compendios no llevan su nombre", () => {
    const controls = [...read("templates/importer.hbs").matchAll(/<(?:button|input)\b[^>]*>/g)].map((m) => m[0]);
    expect(controls.filter((c) => !/\s(?:id|name)="/.test(c))).toEqual([]);
    expect(controls.filter((c) => /id="[^"]*\{\{id\}\}/.test(c) && /data-source/.test(c))).toEqual([]);
  });
});
