import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// La subida de nivel solo se aplica al confirmar: ningún paso del asistente (ni los componentes que pinta) escribe en
// la ficha. Las únicas peticiones que no son GET son el POST final, la tirada de PG (que solo lee el personaje y firma
// el valor) y el botón de borrar el último nivel, que va aparte y pide confirmación.
const ROOT = join(__dirname, "..", "..");
const DIRS = ["app/components/characters/levelup"];
const SHARED = [
  "app/components/characters/spells/SpellList.tsx",
  "app/components/characters/spells/SpellFilters.tsx",
  "app/components/characters/spells/SpellDialog.tsx",
  "app/components/characters/creator/RuleSelect.tsx",
  "app/components/characters/creator/ClassFeaturesSection.tsx",
  "app/components/characters/creator/CreatorSteps.tsx",
  "app/components/characters/hooks/useCatalogEntries.ts",
  "app/components/characters/hooks/useSpellLists.ts",
];

const files = (dir: string): string[] => readdirSync(join(ROOT, dir)).flatMap((f) => {
  const rel = `${dir}/${f}`;
  return statSync(join(ROOT, rel)).isDirectory() ? files(rel) : /\.tsx?$/.test(f) ? [rel] : [];
});

describe("asistente de subir de nivel: nada se escribe antes de confirmar", () => {
  it("solo hay estas peticiones de escritura", () => {
    const writes = [...DIRS.flatMap(files), ...SHARED].flatMap((f) => {
      const src = readFileSync(join(ROOT, f), "utf8");
      return [...src.matchAll(/fetch\(\s*([`"][^`"]*[`"])[\s\S]{0,120}?method:\s*"(POST|PUT|PATCH|DELETE)"/g)]
        .map((m) => `${f.split("/").pop()} ${m[2]} ${m[1]}`);
    });
    expect(writes.sort()).toEqual([
      "DeleteLevel.tsx DELETE `/api/characters/${characterId}/levels/last`",
      "HpStep.tsx POST \"/api/dice/hit-die\"",
      "LevelUpWizard.tsx POST `/api/characters/${characterId}/levels`",
    ]);
  });

  it("el POST del nivel sale solo de confirm()", () => {
    const src = readFileSync(join(ROOT, "app/components/characters/levelup/LevelUpWizard.tsx"), "utf8");
    const at = src.indexOf("/levels`, {");
    const fn = src.lastIndexOf("async function ", at);
    expect(src.slice(fn, src.indexOf("(", fn))).toBe("async function confirm");
  });
});
