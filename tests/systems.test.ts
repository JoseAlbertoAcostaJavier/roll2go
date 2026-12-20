import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isSystemAvailable, SYSTEM_QUICK_LINKS, system, systemById, systemHref, systemPageKind, systemParam } from "@/lib/utils/systems";

describe("disponibilidad de sistemas", () => {
  it("solo D&D 5.5 (2024) está disponible y enlaza a su página en la sección Sistemas", () => {
    const available = system.filter(isSystemAvailable);
    expect(available.map((s) => s.id)).toEqual(["dnd-2024"]);
    expect(systemHref(available[0])).toBe("/systems/dnd-2024");
  });

  it("los demás no tienen enlace", () => {
    const rest = system.filter((s) => !isSystemAvailable(s));
    expect(rest).toHaveLength(5);
    expect(rest.every((s) => systemHref(s) === null)).toBe(true);
  });

  it("cada sistema tiene su ilustración y su logotipo o título", () => {
    for (const s of system) {
      expect(existsSync(`public${s.image}`), s.id).toBe(true);
      if (s.logo) expect(existsSync(`public${s.logo}`), s.id).toBe(true);
      else expect(s.title, s.id).toBeTruthy();
    }
  });
});

describe("sección Sistemas", () => {
  it("distingue sistemas disponibles, en desarrollo e inexistentes", () => {
    expect(systemPageKind("dnd-2024")).toBe("available");
    expect(systemPageKind("pf2")).toBe("inDevelopment");
    expect(systemPageKind("xyz")).toBe("missing");
    expect(systemById("dnd-2024")?.about?.length).toBeGreaterThan(0);
    expect(systemById("xyz")).toBeNull();
  });

  it("solo acepta un id de sistema conocido en la dirección", () => {
    expect(systemParam("dnd-2024")).toBe("dnd-2024");
    expect(systemParam("xyz")).toBeNull();
    expect(systemParam(["dnd-2024", "pf2"])).toBeNull();
    expect(systemParam(undefined)).toBeNull();
  });

  it("los accesos rápidos, en orden; solo los construidos llevan enlace", () => {
    const links = SYSTEM_QUICK_LINKS("dnd-2024");
    expect(links.map((l) => l.label)).toEqual(["Especies", "Clases", "Trasfondos", "Dotes", "Conjuros", "Bestiario", "Estados", "Libros de reglas", "Mis personajes", "Campañas", "Crear personaje"]);
    expect(links.filter((l) => l.href).map((l) => l.href)).toEqual([
      "/systems/dnd-2024/species", "/systems/dnd-2024/classes", "/systems/dnd-2024/backgrounds", "/systems/dnd-2024/feats", "/systems/dnd-2024/spells", "/systems/dnd-2024/bestiary", "/systems/dnd-2024/conditions", "/systems/dnd-2024/books", "/characters?system=dnd-2024", "/campaigns?system=dnd-2024", "/characters/new?system=dnd-2024",
    ]);
    // Compendio y Jugar van en bloques separados (COMP-05)
    expect(links.filter((l) => l.group === "play").map((l) => l.label)).toEqual(["Mis personajes", "Campañas", "Crear personaje"]);
  });
});
