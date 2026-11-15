import { describe, expect, it } from "vitest";
import { classTableRows } from "@/lib/rules/dnd2024/catalog/classTable";
import type { ClassData, Ref } from "@/lib/rules/types";

const ref = (key: string): Ref => ({ book: "b", key });
const data = {
  features: [{ ref: ref("classFeature:rage|barbarian|xphb|1"), level: 1 }, { ref: ref("classFeature:unarmored defense|barbarian|xphb|1"), level: 1 }],
  table: { columns: [{ label: "Furia", values: Array.from({ length: 20 }, (_, i) => String(2 + Math.floor(i / 4))) }] },
} as unknown as ClassData;
const names: Record<string, string> = { "classFeature:rage|barbarian|xphb|1": "Furia", "classFeature:unarmored defense|barbarian|xphb|1": "Defensa sin armadura" };

describe("classTableRows", () => {
  const rows = classTableRows(data, (r) => names[r.key]);
  it("20 filas con el bonificador por competencia de cada nivel", () => {
    expect(rows).toHaveLength(20);
    expect(rows.map((r) => r.proficiency).filter((_, i) => [0, 4, 16].includes(i))).toEqual([2, 3, 6]);
  });
  it("los rasgos de cada nivel y las columnas de la tabla", () => {
    expect(rows[0].features).toEqual(["Furia", "Defensa sin armadura"]);
    expect(rows[1].features).toEqual([]);
    expect(rows[4].columns).toEqual(["3"]);
  });
  it("marca como mejora un rasgo que ya salió en un nivel anterior", () => {
    const again = { ...data, features: [...data.features, { ref: ref("classFeature:rage|barbarian|xphb|3"), level: 3 }] } as unknown as ClassData;
    const r = classTableRows(again, (x) => names[x.key] ?? "Furia");
    expect(r[0].improved).toEqual([false, false]);
    expect(r[2].improved).toEqual([true]);
  });
  it("sin tabla, sin columnas", () => {
    expect(classTableRows({ ...data, table: undefined } as unknown as ClassData, () => "")[0].columns).toEqual([]);
  });
});
