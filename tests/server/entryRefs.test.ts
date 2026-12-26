import { beforeEach, describe, expect, it, vi } from "vitest";
import { backgroundForm } from "@/lib/rules/entries/backgroundForm";
import type { BackgroundData, Ref } from "@/lib/rules/types";

const USER = "a00000000000000000000001";
const BOOK = "b00000000000000000000001";
const OFFICIAL = "b00000000000000000000002";
const OTHER = "b00000000000000000000003";
const ENTRY = "e00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const session = vi.hoisted(() => ({ value: null as { id: string } | null }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn(), unstable_cache: (fn: () => unknown) => fn }));
vi.mock("@/lib/server/campaigns/campaignApi", () => ({ sessionOf: async () => session.value }));
for (const name of ["Book", "BookEntry", "Campaign", "CampaignImage", "Character"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
const { linkableBooks, unknownRefs } = await import("@/lib/server/books/entryRefs");
const { createEntry, updateEntry } = await import("@/lib/server/books/entries");

const ctx = { edition: "2024" } as const;
// Lo que hay en la base de datos; `BookEntry.find` devuelve solo lo que se le pide
const stored: Ref[] = [{ book: OFFICIAL, key: "feat:alert|xphb" }, { book: BOOK, key: "feat:mia|x" }, { book: OTHER, key: "feat:ajena|x" }, { book: OFFICIAL, key: "item:book|xphb" }];
const fieldsWith = (feat: Ref, over: object = {}) => ({ ...backgroundForm.fields(null, ctx), abilities: ["str", "dex", "con"], feat, ...over });
const form = (fields: object, version?: number) => {
  const fd = new FormData();
  fd.set("entry", JSON.stringify({ kind: "background", name: "Sabio", description: "", fields, version }));
  return fd;
};
const REFUSED = "No es de este libro ni de los oficiales.";

beforeEach(() => {
  db.reset();
  session.value = { id: USER };
  const book = { _id: BOOK, owner: USER, systemId: "dnd-2024", edition: "2024", visibility: "private" };
  db.results["Book.findOne"] = book;
  db.results["Book.findById"] = book;
  db.results["Book.find"] = [{ _id: OFFICIAL, name: "Oficial" }];
  db.results["BookEntry.countDocuments"] = 0;
  db.results["BookEntry.create"] = { _id: ENTRY };
  db.results["BookEntry.updateOne"] = { matchedCount: 1 };
  db.results["BookEntry.find"] = (filter: { $or?: Ref[] }) => stored.filter((s) => filter.$or?.some((r) => r.book === s.book && r.key === s.key));
});

describe("referencias", () => {
  it("se pueden citar los libros oficiales del sistema y el propio", async () => {
    expect(await linkableBooks(BOOK)).toEqual([OFFICIAL, BOOK]);
    expect(db.callsOf("Book", "find")[0][0]).toMatchObject({ owner: null, systemId: "dnd-2024" });
  });

  it("no se conocen las de otro libro ni las que no existen", async () => {
    const missing = { book: BOOK, key: "feat:nada|x" };
    expect(await unknownRefs([...stored, missing], BOOK)).toEqual([stored[2], missing]);
    expect(db.callsOf("BookEntry", "find")[0][0]).toMatchObject({ superseded: { $ne: true } });
    expect(await unknownRefs([], BOOK)).toEqual([]);
  });

  it("un trasfondo nuevo solo puede citar esas", async () => {
    expect(await createEntry(USER, BOOK, form(fieldsWith(stored[1])))).toMatchObject({ ok: true });
    expect(await createEntry(USER, BOOK, form(fieldsWith(stored[2])))).toMatchObject({ ok: false, errors: { feat: REFUSED } });
    const equipment = [{ packs: [{ kind: "item", ref: { book: OTHER, key: "item:espada|x" }, quantity: 1, price: { amount: "", coin: "po" }, text: "", choose: [] }] }];
    expect(await createEntry(USER, BOOK, form(fieldsWith(stored[0], { equipment })))).toMatchObject({ ok: false, errors: { "equipment.0.packs.0.ref": REFUSED } });
    expect(db.callsOf("BookEntry", "create")).toHaveLength(1);
  });

  it("la que ya citaba por la importación se respeta", async () => {
    const updatedAt = new Date(1_700_000_000_000);
    const data: BackgroundData = { abilities: ["str", "dex", "con"], feat: stored[2], skills: [], tools: [], equipment: { A: [{ value: 0 }] } };
    db.results["BookEntry.findOne"] = { _id: ENTRY, book: BOOK, kind: "background", key: "background:x|x", name: "Sabio", data, origin: {}, updatedAt };
    const fields = { ...backgroundForm.fields(data, ctx), skills: ["arcana"] };
    expect(await updateEntry(USER, BOOK, ENTRY, form(fields, updatedAt.getTime()))).toEqual({ ok: true });
    expect(await updateEntry(USER, BOOK, ENTRY, form({ ...fields, feat: { book: OTHER, key: "feat:otra|x" } }, updatedAt.getTime()))).toMatchObject({ ok: false, errors: { feat: REFUSED } });
  });
});

describe("GET /api/books/[id]/options", async () => {
  const { GET } = await import("@/app/api/books/[id]/options/route");
  const get = () => GET(new Request("http://x") as never, { params: Promise.resolve({ id: BOOK }) });
  it("solo para su dueño, con las dotes de origen y los objetos de los libros que se pueden citar", async () => {
    const feat = (key: string, category: string) => ({ book: OFFICIAL, key, name: key, data: { category, level: 0, repeatable: false, prerequisites: "" } });
    db.results["BookEntry.find"] = (f: { kind: string }) => (f.kind === "feat" ? [feat("feat:alert|xphb", "origin"), feat("feat:grappler|xphb", "general")] : []);
    const res = await get();
    expect(res.status).toBe(200);
    expect(db.callsOf("BookEntry", "find").map((c) => (c[0] as { book: unknown }).book)).toEqual([{ $in: [BOOK, OFFICIAL] }, { $in: [BOOK, OFFICIAL] }]);
    const body = await res.json();
    expect(body.items).toEqual([]);
    expect(body.feats.every((f: { ref: Ref }) => f.ref.key === "feat:alert|xphb")).toBe(true);
    session.value = { id: "a00000000000000000000009" };
    expect((await get()).status).toBe(404);
    session.value = null;
    expect((await get()).status).toBe(401);
  });
});
