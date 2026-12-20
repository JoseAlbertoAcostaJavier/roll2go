import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const CHAR = "b00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/Character", () => ({ Character: db.model("Character") }));

const { clearUpdateKey, createUpdateKey, findByUpdateKey, hasUpdateKey, UPDATE_KEY_REGEX } = await import("@/lib/server/characters/foundryUpdateKey");

const sha = (key: string) => crypto.createHash("sha256").update(key).digest("hex");
let stored: string | null = null;

beforeEach(() => {
  db.reset();
  stored = null;
  db.results["Character.findOne"] = (f: { _id: string; owner?: string; updateKeyHash?: string }) => {
    if (f._id !== CHAR) return null;
    if (f.owner !== undefined) return f.owner === OWNER ? { _id: CHAR, owner: OWNER, updateKeyHash: stored ?? undefined } : null;
    return f.updateKeyHash && f.updateKeyHash === stored ? { _id: CHAR, owner: OWNER, updatedAt: new Date(0) } : null;
  };
  db.results["Character.updateOne"] = (f: { owner?: string }, u: { $set?: { updateKeyHash: string }; $unset?: object }) => {
    if (f.owner !== OWNER) return { matchedCount: 0 };
    stored = u.$set?.updateKeyHash ?? null;
    return { matchedCount: 1 };
  };
});

describe("clave de actualización", () => {
  it("se devuelve una vez y solo se guarda su huella", async () => {
    const r = await createUpdateKey(OWNER, CHAR);
    if (!r.ok) throw new Error("debería crearla");
    expect(r.key).toMatch(UPDATE_KEY_REGEX);
    expect(stored).toBe(sha(r.key));
    expect(JSON.stringify(db.callsOf("Character", "updateOne"))).not.toContain(r.key);
    expect(db.callsOf("Character", "updateOne")[0][2]).toEqual({ timestamps: false });
  });
  it("después solo se sabe si hay, nunca cuál es", async () => {
    expect(await hasUpdateKey(OWNER, CHAR)).toEqual({ ok: true, enabled: false });
    await createUpdateKey(OWNER, CHAR);
    const r = await hasUpdateKey(OWNER, CHAR);
    expect(r).toEqual({ ok: true, enabled: true });
  });
  it("crear otra anula la anterior; anular la borra", async () => {
    const a = await createUpdateKey(OWNER, CHAR);
    const b = await createUpdateKey(OWNER, CHAR);
    if (!a.ok || !b.ok) throw new Error("debería crearlas");
    expect(await findByUpdateKey(CHAR, a.key)).toBeNull();
    expect(await findByUpdateKey(CHAR, b.key)).not.toBeNull();
    expect(await clearUpdateKey(OWNER, CHAR)).toEqual({ ok: true });
    expect(await findByUpdateKey(CHAR, b.key)).toBeNull();
  });
  it("quien no es el dueño no la crea, ni la ve, ni la anula", async () => {
    for (const r of [await createUpdateKey(DM, CHAR), await hasUpdateKey(DM, CHAR), await clearUpdateKey(DM, CHAR)]) {
      expect(r).toEqual({ ok: false, status: 404, error: "Personaje no encontrado." });
    }
  });
  it("lo que no tiene forma de clave no llega a la base de datos", async () => {
    for (const [id, key] of [[CHAR, { $ne: null }], [CHAR, "corta"], ["x", "A".repeat(43)], [CHAR, null]] as const) {
      expect(await findByUpdateKey(id, key)).toBeNull();
    }
    expect(db.callsOf("Character", "findOne")).toEqual([]);
  });
});
