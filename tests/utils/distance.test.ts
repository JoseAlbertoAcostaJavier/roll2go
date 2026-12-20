import { describe, expect, it } from "vitest";
import { distanceUnitOrDefault, formatFeet, formatFeetRange, localizeDistances } from "@/lib/utils/distance";

// Unidad de distancia única (auditoría UI/UX 30-11, G-07): pies por defecto, metros si el usuario lo elige; nunca ambas.
describe("localizeDistances", () => {
  it("las proporciones por metro no se convierten: solo cambia la unidad", () => {
    expect(localizeDistances("cada metro de movimiento le cuesta 1 m adicional", "ft")).toBe("cada pie de movimiento le cuesta 1 pie adicional");
    expect(localizeDistances("gastar 2 m de movimiento por cada metro que se mueva", "ft")).toBe("gastar 2 pies de movimiento por cada pie que se mueva");
    expect(localizeDistances("cada metro de movimiento le cuesta 1 m adicional", "m")).toBe("cada metro de movimiento le cuesta 1 m adicional");
  });

  it("parejas guardadas al importar: se queda solo la unidad elegida", () => {
    expect(localizeDistances("18 metros (60 pies)", "ft")).toBe("60 pies");
    expect(localizeDistances("18 metros (60 pies)", "m")).toBe("18 metros");
    expect(localizeDistances("3 metros (10 pies)", "ft")).toBe("10 pies");
    expect(localizeDistances("1,5 kilómetros (1 milla)", "ft")).toBe("1 milla");
    expect(localizeDistances("60 pies (18 m)", "m")).toBe("18 m");
    expect(localizeDistances("60 pies (18 m)", "ft")).toBe("60 pies");
  });

  it("metros sueltos de la ficha → pies", () => {
    expect(localizeDistances("1,5 m", "ft")).toBe("5 pies");
    expect(localizeDistances("1,5 m · 6/18 m", "ft")).toBe("5 pies · 20/60 pies");
    expect(localizeDistances("Personal (emanación de 1,5 metros)", "ft")).toBe("Personal (emanación de 5 pies)");
    expect(localizeDistances("Alcance 24/96 m", "ft")).toBe("Alcance 80/320 pies");
  });

  it("pies sueltos → metros", () => {
    expect(localizeDistances("30 pies", "m")).toBe("9 m");
    expect(localizeDistances("+10 pies", "m")).toBe("+3 m");
  });

  it("no toca lo que no es una distancia", () => {
    expect(localizeDistances("12 pies cúbicos", "m")).toBe("12 pies cúbicos");
    expect(localizeDistances("V, S, M (un trozo de lana)", "ft")).toBe("V, S, M (un trozo de lana)");
    expect(localizeDistances("Toque", "m")).toBe("Toque");
    expect(localizeDistances("", "m")).toBe("");
  });
});

describe("formatFeet y formatFeetRange", () => {
  it("una sola unidad", () => {
    expect(formatFeet(30, "ft")).toBe("30 pies");
    expect(formatFeet(30, "m")).toBe("9 m");
    expect(formatFeet(5, "m")).toBe("1,5 m");
    expect(formatFeetRange("20/60", "ft")).toBe("20/60 pies");
    expect(formatFeetRange("20/60", "m")).toBe("6/18 m");
  });

  it("la cookie solo admite «ft» o «m»; por defecto, pies", () => {
    expect(distanceUnitOrDefault("m")).toBe("m");
    expect(distanceUnitOrDefault("ft")).toBe("ft");
    expect(distanceUnitOrDefault(undefined)).toBe("ft");
    expect(distanceUnitOrDefault("km")).toBe("ft");
  });
});
