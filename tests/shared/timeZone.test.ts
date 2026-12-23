import { describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE, timeZoneOrDefault } from "@/lib/utils/timeZone";
import { visibleBooksFilter } from "@/lib/server/catalog/books";

describe("zona horaria de la cookie", () => {
  it("acepta una zona IANA válida", () => {
    expect(timeZoneOrDefault("America/Mexico_City")).toBe("America/Mexico_City");
  });

  it("sin cookie o con un valor inválido usa la hora de España", () => {
    expect(timeZoneOrDefault(undefined)).toBe(DEFAULT_TIME_ZONE);
    expect(timeZoneOrDefault("")).toBe(DEFAULT_TIME_ZONE);
    expect(timeZoneOrDefault("Marte/Olympus")).toBe(DEFAULT_TIME_ZONE);
  });

  it("con la zona por defecto, una sesión a las 15:16 UTC de noviembre se lee a las 16:16", () => {
    const text = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: DEFAULT_TIME_ZONE })
      .format(new Date("2026-11-20T15:16:00.000Z"));
    expect(text).toBe("16:16");
  });
});

describe("libros visibles en el catálogo", () => {
  it("un visitante sin cuenta solo ve los oficiales públicos", () => {
    const filter = visibleBooksFilter(null, "dnd-2024") as { $or: unknown[]; systemId: string };
    expect(filter.$or).toHaveLength(1);
    expect(filter.$or[0]).toMatchObject({ owner: null, visibility: "public" });
    expect(filter.systemId).toBe("dnd-2024");
  });

  it("un usuario ve además los suyos", () => {
    const filter = visibleBooksFilter("u1") as { $or: unknown[] };
    expect(filter.$or).toContainEqual({ owner: "u1", archived: { $ne: true } });
  });
});
