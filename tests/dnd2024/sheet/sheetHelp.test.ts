import { describe, expect, it } from "vitest";
import { helpParts, SHEET_HELP, type HelpTopic } from "@/lib/rules/dnd2024/sheet/sheetHelp";

describe("ayuda de la ficha", () => {
  it("separa los términos resaltados", () => {
    expect(helpParts("Tu **nivel** y tu **clase**.")).toEqual(["Tu ", "nivel", " y tu ", "clase", "."]);
    expect(helpParts("Sin resaltar")).toEqual(["Sin resaltar"]);
  });
  it("cada apartado tiene título y texto, sin marcas sin cerrar", () => {
    for (const topic of Object.values(SHEET_HELP) as HelpTopic[]) {
      expect(topic.title).not.toBe("");
      expect(topic.blocks.length).toBeGreaterThan(0);
      const texts = topic.blocks.flatMap((b) => ("text" in b ? [b.text] : "list" in b ? b.list : []));
      for (const t of texts) expect((t.match(/\*\*/g) ?? []).length % 2).toBe(0);
    }
  });
});
