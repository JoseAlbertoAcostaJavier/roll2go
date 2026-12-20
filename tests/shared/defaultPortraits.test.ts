import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { characterImageUrl, characterPortraitUrl,defaultPortraitSrc, isPortraitPath, portraitCategoryOf } from "@/lib/shared/defaultPortraits";

vi.mock("server-only", () => ({}));
const { loadPortraitCatalog, isCatalogPortrait } = await import("@/lib/server/characters/portraitCatalog");

describe("rutas del catálogo de retratos", () => {
  it("solo acepta «especie/archivo» de una carpeta conocida", () => {
    expect(isPortraitPath("elf/elf-1.png")).toBe(true);
    expect(isPortraitPath("misc/aasimar.v2.webp")).toBe(true);
    expect(isPortraitPath("../secreto.png")).toBe(false);
    expect(isPortraitPath("elf/../../secreto.png")).toBe(false);
    expect(isPortraitPath("dragones/uno.png")).toBe(false);
    expect(isPortraitPath("elf/notas.txt")).toBe(false);
    expect(isPortraitPath(undefined)).toBe(false);
  });

  it("el retrato subido manda sobre el elegido", () => {
    expect(characterPortraitUrl({ portraitId: "abc", presetPortrait: "elf/elf-1.png" })).toBe("/api/images/abc");
    expect(characterPortraitUrl({ presetPortrait: "elf/elf-1.png" })).toBe(defaultPortraitSrc("elf/elf-1.png"));
    expect(characterPortraitUrl({ presetPortrait: "../x.png" })).toBeNull();
    expect(characterPortraitUrl({})).toBeNull();
    expect(characterImageUrl({ imageId: "abc", presetImage: "elf/elf-1.png" })).toBe("/api/images/abc");
    expect(characterImageUrl({ presetImage: "elf/elf-1.png" })).toBe(defaultPortraitSrc("elf/elf-1.png"));
    expect(characterImageUrl({ presetImage: "../x.png" })).toBeNull();
  });

  it("la especie del personaje lleva a su carpeta (o a la de su especie base)", () => {
    expect(portraitCategoryOf("elf")).toBe("elf");
    expect(portraitCategoryOf("High-Elf")).toBe("elf");
    expect(portraitCategoryOf("aasimar")).toBeNull();
    expect(portraitCategoryOf("misc")).toBeNull();
    expect(portraitCategoryOf(null)).toBeNull();
  });
});

describe("lectura de las carpetas", () => {
  let root: string;
  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "retratos-"));
    await mkdir(path.join(root, "elf"));
    await mkdir(path.join(root, "dwarf")); // vacía
    await mkdir(path.join(root, "dragones")); // desconocida
    await mkdir(path.join(root, "misc"));
    for (const f of ["elf-10.png", "elf-2.png", "elf-1.webp", "léeme.txt"]) await writeFile(path.join(root, "elf", f), "");
    await writeFile(path.join(root, "misc", "aasimar-1.jpg"), "");
    await writeFile(path.join(root, "dragones", "rojo.png"), "");
  });
  afterAll(() => rm(root, { recursive: true, force: true }));

  it("agrupa por especie en orden, con orden numérico y sin carpetas vacías ni desconocidas", async () => {
    expect(await loadPortraitCatalog(root)).toEqual([
      { id: "elf", label: "Elfo", files: ["elf/elf-1.webp", "elf/elf-2.png", "elf/elf-10.png"] },
      { id: "misc", label: "Miscelánea", files: ["misc/aasimar-1.jpg"] },
    ]);
  });

  it("comprueba que el retrato exista", async () => {
    expect(await isCatalogPortrait("elf/elf-2.png", root)).toBe(true);
    expect(await isCatalogPortrait("elf/elf-3.png", root)).toBe(false);
    expect(await isCatalogPortrait("dragones/rojo.png", root)).toBe(false);
  });
});
