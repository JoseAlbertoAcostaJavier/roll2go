import { beforeEach, describe, expect, it, vi } from "vitest";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref } from "@/lib/rules/types";
import { B, ref, wizard, wizardEntries } from "../dnd2024/export/sample";

const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const STRANGER = "a00000000000000000000003";
const CHAR = "b00000000000000000000001";
const ORIGIN = "http://localhost:3000";

const state = vi.hoisted(() => ({ outdated: false, books: ["libro-prueba"] }));

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/Character", () => ({ Character: {} }));
vi.mock("@/lib/server/characters/characterAccess", () => ({
  OUTDATED_SHEET_ERROR: "antigua",
  // El dueño lee y escribe; el DM solo lee. Las entradas de la hoja no traen los conjuros, como en la web
  loadCharacterFor: async (userId: string, id: string, mode: string) => {
    if (userId !== OWNER && (userId !== DM || mode === "write")) return null;
    return {
      character: { _id: id, owner: OWNER, name: "Gromar", pronouns: ["he"], backstory: "", updatedAt: new Date("2026-12-20T10:00:00Z"), presetPortrait: "elf/elf-1.png" },
      sheet: wizard(), books: state.books, outdated: state.outdated,
      entries: new Map([...wizardEntries].filter(([k]) => !k.includes(":spell:"))),
    };
  },
}));
vi.mock("@/lib/server/catalog/catalog", () => ({
  getEntries: async (refs: Ref[]) => refs.flatMap((r) => {
    const e = wizardEntries.get(refKey(r));
    return e ? [{ ...e, descriptionEs: "Un conjuro" }] : [];
  }),
}));
vi.mock("@/lib/server/catalog/books", () => ({
  booksByIds: async (ids: string[]) => ids.map((id) => ({ id, key: "XPHB", systemId: "dnd-2024", name: "Manual", license: "official", attribution: "" })),
}));

const { exportCharacter } = await import("@/lib/server/characters/foundryExport");

describe("exportCharacter", () => {
  beforeEach(() => {
    state.outdated = false;
    state.books = [B];
  });

  it("el dueño recibe su personaje, con los conjuros cargados del catálogo", async () => {
    const res = await exportCharacter(OWNER, CHAR, ORIGIN);
    if (!res.ok) throw new Error("debería exportar");
    expect(res.data.character).toMatchObject({ id: CHAR, name: "Gromar", url: `${ORIGIN}/characters/${CHAR}`, hasPortrait: true });
    expect(res.data.spells.find((s) => s.key === ref("spell:shield|xphb").key)?.text).toBe("<p>Un conjuro</p>");
    expect(res.data.books).toEqual([{ id: B, key: "XPHB", name: "Manual", license: "official", rules: "2024", attribution: "" }]);
  });
  it("no salen datos internos", async () => {
    const res = await exportCharacter(OWNER, CHAR, ORIGIN);
    expect(JSON.stringify(res)).not.toMatch(/exportKey|"owner"|a0000000/);
  });
  it("un conjuro de un libro al que ya no tiene acceso sale sin texto ni datos", async () => {
    state.books = ["otro"];
    const res = await exportCharacter(OWNER, CHAR, ORIGIN);
    if (!res.ok) throw new Error("debería exportar");
    const shield = res.data.spells.find((s) => s.key === "spell:shield|xphb")!;
    expect(shield).toMatchObject({ name: "Escudo", data: null });
    expect(shield.text).toBeUndefined();
  });
  it("el director de su campaña también puede", async () => {
    expect((await exportCharacter(DM, CHAR, ORIGIN)).ok).toBe(true);
  });
  it("sin acceso: 404", async () => {
    expect(await exportCharacter(STRANGER, CHAR, ORIGIN)).toEqual({ ok: false, status: 404, error: "Personaje no encontrado." });
  });
  it("una ficha antigua no se exporta: sus objetos cambiarían de id cada vez", async () => {
    state.outdated = true;
    expect(await exportCharacter(OWNER, CHAR, ORIGIN)).toEqual({ ok: false, status: 409, error: "antigua" });
    expect(await exportCharacter(DM, CHAR, ORIGIN)).toEqual({
      ok: false, status: 409,
      error: "Esta ficha es de una versión anterior. Su dueño tiene que abrir «Exportar a FoundryVTT» una vez para actualizarla.",
    });
  });
});
