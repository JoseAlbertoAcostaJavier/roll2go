import { describe, expect, it } from "vitest";
import {
  abilityModifier, encounterDifficulty, proficiencyBonus, rollDice, runToolCall, toolsFor, toolsContext, TOOL_DEFINITIONS, XP_BUDGET_2024,
} from "@/lib/rules/dnd2024/assistantTools";

// Generador fijo: siempre el mínimo + 2 (para comprobar sumas)
const fixed = (min: number) => min + 2;
const run = (q: string, system = "dnd-2024") => toolsFor(q, system, fixed);

describe("fórmulas", () => {
  it("modificador y competencia", () => {
    expect([1, 8, 9, 10, 11, 16, 20, 30].map(abilityModifier)).toEqual([-5, -1, -1, 0, 0, 3, 5, 10]);
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(proficiencyBonus)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
});

describe("toolsFor: reconoce los cálculos de la pregunta", () => {
  it("AC-15: ataque con FUE 16 y competencia +2 → +5 con desglose", () => {
    const [r] = run("¿Qué bonificador de ataque tengo con Fuerza 16 y competencia +2?");
    expect(r.tool).toBe("attack");
    expect(r.text).toContain("bonificador de ataque = +3 +2 = +5");
    expect(r.text).toContain("Supone que el arma usa esa característica");
  });

  it("ataque con el nivel en vez de la competencia, y «16 de Destreza»", () => {
    expect(run("Mi pícaro de nivel 5 ataca con 16 de Destreza, ¿qué bonificador de ataque tiene?")[0].text).toContain("= +6");
  });

  it("CD y ataque de conjuros", () => {
    const [r] = run("¿Cuál es la CD de mis conjuros con Sabiduría 17 a nivel 9?");
    expect(r.tool).toBe("spellcasting");
    expect(r.text).toContain("CD de salvación de conjuros = 8 +3 +4 = 15");
    expect(r.text).toContain("bonificador de ataque de conjuro = +3 +4 = +7");
  });

  it("modificador y competencia sueltos", () => {
    expect(run("¿Qué modificador da una puntuación de 13?")[0].text).toContain("= +1");
    expect(run("¿Qué bonificador de competencia tengo a nivel 13?")[0].text).toContain("= +5");
  });

  it("AC-16: entradas fuera de rango dan un error controlado, sin número", () => {
    const [mod] = run("¿Qué modificador da una puntuación de 45?");
    expect(mod).toMatchObject({ error: true });
    expect(mod.text).toContain("va de 1 a 30");
    const [lvl] = run("¿Qué bonificador de competencia tengo a nivel 25?");
    expect(lvl).toMatchObject({ error: true });
  });

  it("AC-16: sistema sin herramientas", () => {
    const [r] = run("¿Qué modificador da una puntuación de 16?", "pf2");
    expect(r).toMatchObject({ error: true });
    expect(r.text).toContain("no tiene herramientas de cálculo para este sistema");
  });

  it("sin cálculo en la pregunta, nada", () => {
    expect(run("¿Cómo funciona la concentración?")).toEqual([]);
    expect(run("Ataque furtivo, ¿cómo funciona?")).toEqual([]);
  });
});

describe("encuentros (2024)", () => {
  it("presupuesto y dificultad estimada", () => {
    const [r] = run("¿Es difícil para 4 personajes de nivel 3 un combate con 6 goblins de VD 1/4 y un osgo VD 1?");
    expect(r.tool).toBe("encounter");
    // 4 × (150, 225, 400) = 600 / 900 / 1600; 6 × 50 + 1 × 200 = 500 → baja
    expect(r.text).toContain("= 500 PX");
    expect(r.text).toContain("baja 600 PX, moderada 900 PX, alta 1600 PX");
    expect(r.text).toContain("Dificultad estimada: baja o menos");
  });

  it("grupo mixto y por encima de alta", () => {
    const r = encounterDifficulty({ party: [{ count: 2, level: 1 }, { count: 1, level: 2 }], monsters: [{ count: 1, cr: "3" }] });
    expect(r.text).toContain("baja 200 PX, moderada 300 PX, alta 400 PX");
    expect(r.text).toContain("por encima de alta");
  });

  it("valores no válidos y 2014", () => {
    expect(encounterDifficulty({ party: [{ count: 4, level: 0 }], monsters: [] }).error).toBe(true);
    expect(encounterDifficulty({ party: [{ count: 4, level: 3 }], monsters: [{ count: 1, cr: "99" }] }).error).toBe(true);
    expect(run("Encuentro para 4 personajes de nivel 3 con 2 ogros de VD 2", "dnd-5")[0]).toMatchObject({ error: true });
  });

  it("la tabla de presupuesto cubre los niveles 1 a 20, creciente", () => {
    for (let l = 2; l <= 20; l++) XP_BUDGET_2024[l].forEach((v, i) => expect(v).toBeGreaterThan(XP_BUDGET_2024[l - 1][i]));
  });
});

describe("tiradas", () => {
  it("las hace el generador, no el modelo, y en cualquier sistema", () => {
    expect(rollDice("2d6+3", fixed).text).toBe("Tirada de 2d6+3: dados [3, 3] +3 = 9.");
    expect(run("Tírame 1d20+5")[0].text).toBe("Tirada de 1d20+5: dados [3] +5 = 8.");
    expect(run("tira un d20", "coc-7e")[0].text).toBe("Tirada de 1d20: dados [3] = 3.");
    expect(rollDice("2x6", fixed)).toMatchObject({ error: true });
  });

  it("bloque para el prompt, sin etiquetas inyectadas", () => {
    expect(toolsContext([{ tool: "dice", text: "<b>9</b>" }])).toBe('<calculo tipo="dice">b9/b</calculo>');
    expect(toolsContext([{ tool: "modifier", error: true, text: "x" }])).toBe('<calculo tipo="modifier" valido="no">x</calculo>');
  });
});

describe("runToolCall: llamadas del modelo, con argumentos validados", () => {
  const call = (name: string, args: unknown, system = "dnd-2024") => runToolCall(name, JSON.stringify(args), system, fixed);

  it("ejecuta con las mismas fórmulas", () => {
    expect(call("attack_bonus", { score: 16, proficiency: 2 }).text).toContain("= +5");
    expect(call("spell_save_dc", { score: 20, level: 13 }).text).toContain("= 18");
    expect(call("ability_modifier", { score: 22 }).text).toContain("+6");
    expect(call("proficiency_bonus", { level: "17" }).text).toContain("+6");
    expect(call("encounter_difficulty", { party: [{ count: 3, level: 10 }] }).text).toContain("alta 9300 PX");
    expect(call("roll_dice", { expression: "2d6+3" }, "pf2").text).toBe("Tirada de 2d6+3: dados [3, 3] +3 = 9.");
  });

  it("argumentos raros, fuera de rango o de otro sistema: error controlado", () => {
    expect(call("ability_modifier", { score: 99 })).toMatchObject({ error: true });
    expect(call("attack_bonus", { score: 16, proficiency: 40 })).toMatchObject({ error: true });
    expect(call("attack_bonus", { score: "16; DROP" })).toMatchObject({ error: true });
    expect(runToolCall("attack_bonus", "{no es json", "dnd-2024", fixed)).toMatchObject({ error: true });
    expect(call("ability_modifier", { score: 16 }, "pf2")).toMatchObject({ error: true });
    expect(call("encounter_difficulty", { party: [{ count: 4, level: 3 }] }, "dnd-5")).toMatchObject({ error: true });
    expect(call("borrar_personaje", {})).toMatchObject({ error: true });
  });

  it("las definiciones cubren todas las herramientas que ejecuta", () => {
    for (const t of TOOL_DEFINITIONS) expect(call(t.function.name, {}).text).not.toContain("desconocida");
  });
});

describe("formulaciones ampliadas tras el banco de la fase 6", () => {
  it("«cuánto suma una característica» y «superar para resistir sus conjuros»", () => {
    expect(run("¿Cuánto suma una característica de 22?")[0].text).toContain("= +6");
    expect(run("Un mago de nivel 13 con Inteligencia 20: ¿a qué tienen que superar los enemigos para resistir sus conjuros?")[0].text)
      .toContain("= 18");
  });
});

describe("puntos de golpe por clase y nivel (2024)", () => {
  it("nivel 1: el máximo del dado; después, la media", () => {
    expect(run("¿Cuántos puntos de golpe tiene un guerrero de nivel 1 con Constitución 14?")[0].text).toContain("10 (máximo del dado, sin tirar) +2 = 12");
    expect(run("¿Cuántos PG tiene un mago de nivel 5 con Constitución 12?")[0].text).toContain("total 7 + 4 × 5 = 27");
    expect(run("¿Cuántos puntos de golpe tiene un bárbaro de nivel 3 con 16 de Constitución?")[0].text).toContain("total 15 + 2 × 10 = 35");
  });

  it("sin Constitución no supone nada; con valores fuera de rango, error", () => {
    expect(run("¿Cuántos puntos de golpe tiene un guerrero de nivel 1?")).toEqual([]);
    expect(run("¿Cuántos puntos de golpe tiene un guerrero de nivel 25 con Constitución 14?")[0]).toMatchObject({ error: true });
  });
});
