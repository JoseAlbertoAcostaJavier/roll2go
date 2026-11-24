import { beforeEach, describe, expect, it, vi } from "vitest";

// Estado de la sesión que consulta verifySession en cada petición
const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/User", () => ({ User: db.model("User") }));

const { sessionState, forgetBan } = await import("@/lib/server/auth/ban");
const ID = "a00000000000000000000001";

beforeEach(() => {
  db.reset();
  forgetBan(ID);
});

describe("estado de la sesión", () => {
  it("una cuenta que no existe (borrada) se marca como ausente", async () => {
    db.results["User.findById"] = null;
    expect(await sessionState(ID)).toMatchObject({ missing: true });
  });

  it("un id que no es de MongoDB también", async () => {
    expect(await sessionState("no-es-un-id")).toMatchObject({ missing: true });
  });

  it("una cuenta normal no", async () => {
    db.results["User.findById"] = { bannedAt: null };
    expect(await sessionState(ID)).toEqual({ banned: false, validFrom: null });
  });
});
