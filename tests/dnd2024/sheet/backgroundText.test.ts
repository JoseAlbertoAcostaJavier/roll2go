import { describe, expect, it } from "vitest";
import { withoutBackgroundFacts } from "@/lib/rules/dnd2024/sheet/backgroundText";

describe("withoutBackgroundFacts", () => {
  it("quita las líneas repetidas y deja el equipo", () => {
    const text = "[list]\n[*][b]Ability Scores:[/b] Intelligence, Wisdom\n[*][b]Feat:[/b] Magic Initiate\n[*][b]Skill Proficiencies:[/b] Insight\n[*][b]Tool Proficiency:[/b] Calligrapher's Supplies\n[*][b]Equipment:[/b] Choose A or B\n[/list]";
    expect(withoutBackgroundFacts(text)).toBe("[list]\n[*][b]Equipment:[/b] Choose A or B\n[/list]");
  });
  it("si la lista se vacía, desaparece; el resto del texto se queda", () => {
    expect(withoutBackgroundFacts("Intro.\n\n[list]\n[*][b]Feat:[/b] Alert\n[/list]")).toBe("Intro.");
  });
  it("también la lista traducida", () => {
    const text = "[list]\n[*][b]Puntuaciones de característica:[/b] Inteligencia\n[*][b]Dote:[/b] Iniciado en la magia\n[*][b]Competencias en habilidades:[/b] Historia\n[*][b]Competencia con herramientas:[/b] suministros de calígrafo\n[*][b]Equipo:[/b] elige A o B\n[/list]";
    expect(withoutBackgroundFacts(text)).toBe("[list]\n[*][b]Equipo:[/b] elige A o B\n[/list]");
  });
  it("un texto sin esa lista no cambia", () => {
    expect(withoutBackgroundFacts("Creciste en un templo.")).toBe("Creciste en un templo.");
  });
});
