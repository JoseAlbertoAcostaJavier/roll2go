import { describe, expect, it } from "vitest";
import { classHref, entrySlug, findBySlug, keptQuery, slugify, speciesHref, subclassHref, type BookKeys } from "@/lib/rules/catalog/slugs";

const XPHB = "6ada8f53dd8f4ea7f80ba204";
const XGE = "6adb9247dd8f4ea7f80bc0d9";
const OWN = "6af04f5dd958368d53f6aaaa";
const keys: BookKeys = new Map([[XPHB, "xphb"], [XGE, "xge"], [OWN, ""]]);

const e = (book: string, key: string, name: string, nameEs: string | null, srd52 = false) => ({ ref: { book, key }, name, nameEs, srd52 });

const dragonborn = e(XPHB, "species:dragonborn|xphb", "Dragonborn", "Dracónido", true);
const aasimar = e(XPHB, "species:aasimar|xphb", "Aasimar", null);
const own = e(OWN, "species:dracónido|own", "Dracónido", null, true);
const deathKnight = e(XGE, "class:death knight|xge", "Death Knight", "Caballero de la muerte");

describe("slugify", () => {
  it("quita tildes y eñes, pasa a minúsculas y separa con guiones", () => {
    expect(slugify("Dracónido")).toBe("draconido");
    expect(slugify("Juramento de Entrega")).toBe("juramento-de-entrega");
    expect(slugify("Señor de la Guerra")).toBe("senor-de-la-guerra");
    expect(slugify("  Path of the Giant (UA) ")).toBe("path-of-the-giant-ua");
    expect(slugify("Baldur's Gate")).toBe("baldur-s-gate");
  });
});

describe("entrySlug", () => {
  it("el SRD va con su nombre en español y sin prefijo", () => {
    expect(entrySlug(dragonborn, keys)).toBe("draconido");
  });
  it("lo que no es del SRD lleva la sigla del libro (y el nombre en inglés si no hay traducción)", () => {
    expect(entrySlug(aasimar, keys)).toBe("xphb-aasimar");
    expect(entrySlug(deathKnight, keys)).toBe("xge-caballero-de-la-muerte");
  });
  it("los libros de usuario llevan su id aunque la entrada diga srd52", () => {
    expect(entrySlug(own, keys)).toBe(`${OWN}-draconido`);
  });
});

describe("findBySlug", () => {
  const all = [dragonborn, aasimar, own, deathKnight];
  it("encuentra la entrada por su dirección", () => {
    expect(findBySlug(all, "draconido", keys, [XPHB])).toEqual({ entry: dragonborn, canonical: true });
    expect(findBySlug(all, "xge-caballero-de-la-muerte", keys, [XPHB])).toEqual({ entry: deathKnight, canonical: true });
    expect(findBySlug(all, `${OWN}-draconido`, keys, [XPHB])?.entry).toBe(own);
  });
  it("las formas en inglés, con el id del libro o en mayúsculas llevan a la entrada para redirigir", () => {
    expect(findBySlug(all, "dragonborn", keys, [XPHB])).toEqual({ entry: dragonborn, canonical: false });
    expect(findBySlug(all, "xge-death-knight", keys, [XPHB])).toEqual({ entry: deathKnight, canonical: false });
    expect(findBySlug(all, `${XGE}-death-knight`, keys, [XPHB])?.entry).toBe(deathKnight);
    expect(findBySlug(all, "XPHB-Aasimar", keys, [XPHB])).toEqual({ entry: aasimar, canonical: true });
  });
  it("lo que no es del SRD no responde sin prefijo", () => {
    expect(findBySlug(all, "aasimar", keys, [XPHB])).toBeNull();
    expect(findBySlug(all, "caballero-de-la-muerte", keys, [XPHB])).toBeNull();
  });
  it("si dos comparten dirección, gana la de las reglas básicas", () => {
    const other = e(XGE, "species:dragonborn|xge", "Dragonborn", "Dracónido", true);
    expect(findBySlug([other, dragonborn], "draconido", keys, [XPHB])?.entry).toBe(dragonborn);
  });
});

describe("direcciones", () => {
  it("especie, clase y subclase", () => {
    expect(speciesHref("dnd-2024", dragonborn, keys)).toBe("/systems/dnd-2024/species/draconido");
    expect(classHref("dnd-2024", deathKnight, keys)).toBe("/systems/dnd-2024/classes/xge-caballero-de-la-muerte");
    const champion = e(XPHB, "subclass:champion|fighter|xphb", "Champion", "Campeón", true);
    expect(subclassHref("dnd-2024", "guerrero", champion, keys)).toBe("/systems/dnd-2024/classes/guerrero/campeon");
  });
  it("keptQuery conserva todo menos el libro", () => {
    expect(keptQuery({ book: XPHB, tab: "rasgos" })).toBe("?tab=rasgos");
    expect(keptQuery({ book: XPHB })).toBe("");
  });
});
