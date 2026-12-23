import { beforeEach, describe, expect, it, vi } from "vitest";

const CAMPAIGN = "c00000000000000000000001";
const OTHER_CAMPAIGN = "c00000000000000000000002";
const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const CHAR = "b00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const state = vi.hoisted(() => ({
  found: null as null | Record<string, unknown>,
  booksError: false,
  loads: 0,
}));

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Campaign", "Character", "CampaignImage", "Notification", "AssistantConversation"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
vi.mock("@/lib/server/characters/characterAccess", () => ({
  OUTDATED_SHEET_ERROR: "antigua",
  loadCharacterFor: async () => (state.loads++, state.found),
}));
vi.mock("@/lib/server/catalog/catalog", () => {
  class NotFoundError extends Error {}
  return {
    NotFoundError,
    listLineages: async () => ({}),
    usableBooks: async () => {
      if (state.booksError) throw new NotFoundError();
      return ["libro"];
    },
    listEntries: async () => [],
    listMasteryWeapons: async () => [],
    listChoiceItems: async () => [],
    getEntries: async () => [],
    getEntry: async () => null,
    resolveRef: async () => null,
  };
});
vi.mock("@/lib/server/catalog/books", () => ({ visibleBooksOf: async () => [] }));
vi.mock("@/lib/server/campaigns/campaignEligibility", () => ({
  joinReasons: async (_user: string, checks: unknown[]) => checks.map(() => "no se puede"),
}));
vi.mock("@/lib/server/notifications/notify", () => ({ notify: async () => {} }));
// Catálogo de retratos con un solo archivo (el real puede estar vacío)
vi.mock("@/lib/server/characters/portraitCatalog", () => ({
  isCatalogPortrait: async (f: unknown) => f === "elf/elf-1.png",
}));

const queries = await import("@/lib/server/characters/queries");
const { createCharacter } = await import("@/lib/server/characters/creation");
const { updateCharacter, deleteCharacter } = await import("@/lib/server/characters/editCharacter");
const { requestJoinCampaign, leaveCampaign } = await import("@/lib/server/characters/campaignMembership");
const { saveHp, saveMasteries, applySpellOperation } = await import("@/lib/server/characters/sheetEdits");
const { levelUp, deleteLastLevel } = await import("@/lib/server/characters/levels");

type Loaded = Parameters<typeof queries.loadSheetCampaign>[1];
const character = (extra: Record<string, unknown> = {}) =>
  ({ _id: CHAR, owner: OWNER, systemId: "dnd-2024", name: "Grog", ...extra }) as unknown as Loaded;
const notFound = { ok: false, status: 404, error: "Personaje no encontrado." };

beforeEach(() => {
  db.reset();
  state.found = null;
  state.booksError = false;
  state.loads = 0;
});

describe("listMyCharacters", () => {
  beforeEach(() => {
    db.results["Campaign.find"] = [];
    db.results["Character.find"] = [];
  });

  it("solo los personajes del usuario, con el estado elegido", async () => {
    await queries.listMyCharacters(OWNER, { q: "", status: "dead", sort: "recent" });
    expect(db.callsOf("Character", "find")[0][0]).toEqual({ owner: OWNER, status: "dead" });
    await queries.listMyCharacters(OWNER, { q: "", status: "all", sort: "name" });
    // (la primera llamada de cada listado es la de las tarjetas; la segunda, la de contar por estado)
    expect(db.callsOf("Character", "find")[2][0]).toEqual({ owner: OWNER });
  });

  it("cuenta por estado sin filtrar por el estado elegido, pero sí por la búsqueda", async () => {
    db.results["Character.find"] = [{ _id: CHAR, name: "A", status: "active" }, { _id: OTHER_CAMPAIGN, name: "B", status: "dead" }];
    const r = await queries.listMyCharacters(OWNER, { q: "elfo", status: "dead", sort: "recent" });
    const [cards, counts] = db.callsOf("Character", "find").map((c) => c[0] as Record<string, unknown>);
    expect(cards.status).toBe("dead");
    expect(counts.status).toBeUndefined();
    expect(counts.$or).toBeDefined();
    expect(r.counts).toEqual({ active: 1, retired: 0, dead: 1, npc: 0, all: 2 });
  });

  it("la tarjeta muestra todas las clases y solo deja subir de nivel por debajo del máximo", async () => {
    const summary = (fighter: number, wizard: number) => [
      { class: { ref: { book: "b", key: "class:fighter|xphb" }, name: "Guerrero" }, level: fighter },
      { class: { ref: { book: "b", key: "class:wizard|xphb" }, name: "Mago" }, level: wizard },
    ];
    db.results["Character.find"] = [
      { _id: CHAR, name: "A", status: "active", sheet: { version: 2, species: { name: "Elfo" }, lineage: { name: "Alto elfo" }, classesSummary: summary(3, 2) } },
      { _id: OTHER_CAMPAIGN, name: "B", status: "active", sheet: { version: 2, classesSummary: summary(15, 5) } },
    ];
    const { cards } = await queries.listMyCharacters(OWNER, { q: "", status: "active", sort: "recent" });
    expect(cards[0].species).toBe("Elfo (Alto elfo)");
    expect(cards[0].classes).toEqual([
      { name: "Guerrero", level: 3, icon: "fighter" },
      { name: "Mago", level: 2, icon: "wizard" },
    ]);
    expect(cards[0].canLevelUp).toBe(true);
    expect(cards[1].canLevelUp).toBe(false);
  });

  it("con sistema, solo los personajes de ese sistema (también al contar por estado)", async () => {
    await queries.listMyCharacters(OWNER, { q: "", status: "active", sort: "recent", system: "dnd-2024" });
    const [cards, counts] = db.callsOf("Character", "find").map((c) => c[0] as Record<string, unknown>);
    expect(cards).toEqual({ owner: OWNER, systemId: "dnd-2024", status: "active" });
    expect(counts).toEqual({ owner: OWNER, systemId: "dnd-2024" });
  });

  it("la búsqueda mira nombre, especie, legado, clase y el nombre de sus campañas", async () => {
    db.results["Campaign.find"] = (f: { name?: unknown }) => (f.name ? [{ _id: CAMPAIGN }] : []);
    await queries.listMyCharacters(OWNER, { q: "elfo", status: "active", sort: "recent" });
    const filter = db.callsOf("Character", "find")[0][0] as { $or: Record<string, unknown>[] };
    expect(filter.$or.map((c) => Object.keys(c)[0])).toEqual([
      "name", "sheet.species.name", "sheet.lineage.name", "sheet.classesSummary.class.name", "sheet.classes.name", "campaign",
    ]);
    expect(filter.$or[5]).toEqual({ campaign: { $in: [CAMPAIGN] } });
    // Las campañas por nombre, solo de las que es miembro
    expect(db.callsOf("Campaign", "find")[1][0]).toMatchObject({ members: OWNER });
  });

  it("tarjetas con el nombre de su campaña y solo las campañas que admiten crear personajes en el diálogo", async () => {
    db.results["Campaign.find"] = [
      { _id: CAMPAIGN, name: "Abierta", systemId: "dnd-2024", characters: { allowed: true, internal: true } },
      { _id: OTHER_CAMPAIGN, name: "Cerrada", systemId: "dnd-2024", characters: { allowed: true, internal: false } },
    ];
    db.results["Character.find"] = [{ _id: CHAR, name: "Grog", systemId: "dnd-2024", status: "active", campaign: OTHER_CAMPAIGN }];
    const r = await queries.listMyCharacters(OWNER, { q: "", status: "active", sort: "recent" });
    expect(r.cards[0].campaign).toEqual({ id: OTHER_CAMPAIGN, name: "Cerrada" });
    expect(r.dialogCampaigns.map((c) => c.name)).toEqual(["Abierta"]);
  });
});

describe("loadCreatorPage", () => {
  const params = { systemId: "dnd-2024", campaignId: CAMPAIGN, chosenBooks: [] };

  it("sin campaña, solo las listas", async () => {
    expect(await queries.loadCreatorPage(OWNER, { ...params, campaignId: "" })).toMatchObject({ campaign: null });
  });

  it("no miembro, id no válido, otro sistema o sin personajes internos: 404", async () => {
    expect(await queries.loadCreatorPage(OWNER, { ...params, campaignId: "x" })).toBeNull();
    db.results["Campaign.findOne"] = null;
    expect(await queries.loadCreatorPage(OWNER, params)).toBeNull();
    expect(db.callsOf("Campaign", "findOne")[0][0]).toEqual({ _id: CAMPAIGN, members: OWNER });
    db.results["Campaign.findOne"] = { name: "C", systemId: "otro", characters: { allowed: true, internal: true } };
    expect(await queries.loadCreatorPage(OWNER, params)).toBeNull();
    db.results["Campaign.findOne"] = { name: "C", systemId: "dnd-2024", characters: { allowed: true, internal: false } };
    expect(await queries.loadCreatorPage(OWNER, params)).toBeNull();
  });

  it("con una campaña válida la devuelve; si los libros no se pueden usar, 404", async () => {
    db.results["Campaign.findOne"] = { name: "C", systemId: "dnd-2024", characters: { allowed: true, internal: true } };
    expect(await queries.loadCreatorPage(OWNER, params)).toMatchObject({ campaign: { id: CAMPAIGN, name: "C" } });
    state.booksError = true;
    expect(await queries.loadCreatorPage(OWNER, params)).toBeNull();
  });
});

describe("loadSheetCampaign y campaignRefOf", () => {
  it("con campaña: si está pendiente y si quien mira es el DM", async () => {
    db.results["Campaign.findById"] = { _id: CAMPAIGN, name: "C", owner: DM };
    const r = await queries.loadSheetCampaign(DM, character({ campaign: CAMPAIGN, campaignStatus: "pending" }), false);
    expect(r).toEqual({ campaign: { id: CAMPAIGN, name: "C", pending: true, isDm: true }, joinable: [] });
  });

  it("sin campaña, solo el dueño recibe las campañas a las que puede unirlo, con su motivo", async () => {
    db.results["Campaign.find"] = [{ _id: CAMPAIGN, name: "C", owner: DM }];
    expect((await queries.loadSheetCampaign(DM, character(), false)).joinable).toEqual([]);
    expect(db.callsOf("Campaign", "find")).toEqual([]);
    const r = await queries.loadSheetCampaign(OWNER, character(), true);
    expect(r.joinable).toEqual([{ id: CAMPAIGN, name: "C", isDm: false, reason: "no se puede" }]);
    expect(db.callsOf("Campaign", "find")[0][0]).toEqual({ members: OWNER, status: "active", systemId: "dnd-2024" });
  });

  it("campaignRefOf: null sin campaña o si ya no existe", async () => {
    expect(await queries.campaignRefOf(character())).toBeNull();
    db.results["Campaign.findById"] = null;
    expect(await queries.campaignRefOf(character({ campaign: CAMPAIGN }))).toBeNull();
    db.results["Campaign.findById"] = { name: "C" };
    expect(await queries.campaignRefOf(character({ campaign: CAMPAIGN }))).toEqual({ id: CAMPAIGN, name: "C" });
  });
});

describe("alta y edición", () => {
  it("un sistema sin creador: 400", async () => {
    const form = new FormData();
    form.set("system", "otro");
    expect(await createCharacter(OWNER, form)).toEqual({ ok: false, status: 400, error: "Sistema de juego no disponible." });
  });

  it("una campaña de la que no es miembro: 404", async () => {
    const form = new FormData();
    form.set("system", "dnd-2024");
    form.set("campaign", CAMPAIGN);
    db.results["Campaign.findOne"] = null;
    expect(await createCharacter(OWNER, form)).toEqual({ ok: false, status: 404, error: "Campaña no encontrada." });
  });

  it("editar o borrar un personaje ajeno: 404", async () => {
    expect(await updateCharacter(DM, CHAR, new FormData())).toEqual(notFound);
    expect(await deleteCharacter(DM, CHAR)).toEqual(notFound);
    expect(db.callsOf("Character", "deleteOne")).toEqual([]);
  });

  it("borrar el personaje borra también sus conversaciones del Asistente de Rol", async () => {
    state.found = { character: character(), outdated: false };
    expect(await deleteCharacter(OWNER, CHAR)).toEqual({ ok: true });
    expect(db.callsOf("AssistantConversation", "deleteMany")).toEqual([[{ character: CHAR }]]);
  });

  it("errores por campo en orden; y la hoja antigua no se escribe", async () => {
    state.found = { character: character(), outdated: true };
    const form = new FormData();
    form.set("name", "");
    form.set("status", "raro");
    expect(await updateCharacter(OWNER, CHAR, form)).toEqual({
      ok: false, status: 400, errors: { name: "Escribe un nombre.", status: "Estado no válido." },
    });
    const notes = new FormData();
    notes.set("notes", "hola");
    expect(await updateCharacter(OWNER, CHAR, notes)).toEqual({ ok: false, status: 409, error: "antigua" });
  });

  describe("retrato del catálogo", () => {
    const updateOf = () => db.callsOf("Character", "updateOne")[0][1] as { $set?: Record<string, unknown>; $unset?: Record<string, unknown> };

    it("elegir uno sustituye al retrato subido (que se borra)", async () => {
      state.found = { character: character({ portraitId: "img1" }), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const form = new FormData();
      form.set("presetPortrait", "elf/elf-1.png");
      expect(await updateCharacter(OWNER, CHAR, form)).toEqual({ ok: true });
      expect(updateOf()).toEqual({ $set: { presetPortrait: "elf/elf-1.png" }, $unset: { portraitId: "" } });
      expect(db.callsOf("CampaignImage", "deleteMany")[0][0]).toEqual({ _id: { $in: ["img1"] } });
    });

    it("vacío lo quita; uno que no está en el catálogo da error y no guarda nada", async () => {
      state.found = { character: character({ presetPortrait: "elf/elf-1.png" }), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const clear = new FormData();
      clear.set("presetPortrait", "");
      expect(await updateCharacter(OWNER, CHAR, clear)).toEqual({ ok: true });
      expect(updateOf()).toEqual({ $unset: { presetPortrait: "" } });

      db.reset();
      const bad = new FormData();
      bad.set("presetPortrait", "../otro.png");
      expect(await updateCharacter(OWNER, CHAR, bad)).toEqual({
        ok: false, status: 400, errors: { portrait: "Ese retrato ya no está disponible. Elige otro." },
      });
      expect(db.callsOf("Character", "updateOne")).toEqual([]);
    });

    it("sin cambios de retrato no toca ni el subido ni el elegido", async () => {
      state.found = { character: character({ portraitId: "img1", presetPortrait: "elf/elf-1.png" }), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const form = new FormData();
      form.set("name", "Grog");
      await updateCharacter(OWNER, CHAR, form);
      const update = updateOf();
      expect(update.$unset).toBeUndefined();
      expect(update.$set).not.toHaveProperty("presetPortrait");
      expect(update.$set).not.toHaveProperty("presetImage");
    });

    it("la misma imagen como ilustración sustituye a la subida; subir una la quita", async () => {
      state.found = { character: character({ portraitId: "img1", imageId: "img2" }), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const form = new FormData();
      form.set("presetPortrait", "elf/elf-1.png");
      form.set("presetImage", "elf/elf-1.png");
      expect(await updateCharacter(OWNER, CHAR, form)).toEqual({ ok: true });
      expect(updateOf()).toEqual({
        $set: { presetPortrait: "elf/elf-1.png", presetImage: "elf/elf-1.png" },
        $unset: { portraitId: "", imageId: "" },
      });
      expect(db.callsOf("CampaignImage", "deleteMany")[0][0]).toEqual({ _id: { $in: ["img1", "img2"] } });

      db.reset();
      const bad = new FormData();
      bad.set("presetImage", "../otro.png");
      expect(await updateCharacter(OWNER, CHAR, bad)).toEqual({
        ok: false, status: 400, errors: { image: "Esa imagen ya no está disponible. Elige otra." },
      });

      db.reset();
      state.found = { character: character({ presetImage: "elf/elf-1.png" }), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const remove = new FormData();
      remove.set("removeImage", "true");
      expect(await updateCharacter(OWNER, CHAR, remove)).toEqual({ ok: true });
      expect(updateOf()).toEqual({ $unset: { imageId: "", presetImage: "" } });
    });
  });

  describe("campos de trasfondo y notas", () => {
    const sheetSetOf = () => (db.callsOf("Character", "updateOne")[0][1] as { $set: Record<string, unknown> }).$set;

    it("guarda el texto limpio en la hoja, aunque no lo tuviera", async () => {
      state.found = { character: character(), outdated: false };
      db.results["Character.updateOne"] = { matchedCount: 1 };
      const form = new FormData();
      form.set("gender", " Mujer ");
      form.set("personality", "   ");
      expect(await updateCharacter(OWNER, CHAR, form)).toEqual({ ok: true });
      expect(sheetSetOf()).toEqual({ "sheet.gender": "Mujer", "sheet.personality": "" });
    });

    it("rechaza lo que pasa el límite de cada grupo y no guarda nada", async () => {
      state.found = { character: character(), outdated: false };
      const form = new FormData();
      form.set("allies", "a".repeat(5001));
      form.set("eyes", "a".repeat(101));
      form.set("ideals", "a".repeat(2001));
      expect(await updateCharacter(OWNER, CHAR, form)).toEqual({
        ok: false, status: 400,
        errors: { eyes: "Máximo 100 caracteres.", ideals: "Máximo 2000 caracteres.", allies: "Máximo 5000 caracteres." },
      });
      expect(db.callsOf("Character", "updateOne")).toEqual([]);
    });

    it("el creador no los pide: TEXT_LIMITS no los incluye", async () => {
      const { SHEET_TEXT_LIMITS } = await import("@/lib/rules/dnd2024/sheet/textFields");
      const { TEXT_LIMITS } = await import("@/lib/rules/dnd2024/creation/validateSheet");
      expect(Object.keys(TEXT_LIMITS)).toEqual(["alignment", "appearance", "age", "languages", "notes"]);
      expect(Object.keys(SHEET_TEXT_LIMITS)).toEqual(expect.arrayContaining(["notes", "gender", "faith", "enemies"]));
    });
  });
});

describe("campaña del personaje", () => {
  it("unir a una campaña con un id no válido: 404 sin cargar el personaje", async () => {
    expect(await requestJoinCampaign(OWNER, CHAR, "x")).toEqual({ ok: false, status: 404, error: "Campaña no encontrada." });
    expect(state.loads).toBe(0);
  });

  it("si no puede unirse, 400 con el motivo", async () => {
    state.found = { character: character(), sheet: {}, outdated: false };
    db.results["Campaign.findById"] = { _id: CAMPAIGN, owner: DM };
    expect(await requestJoinCampaign(OWNER, CHAR, CAMPAIGN)).toEqual({ ok: false, status: 400, error: "no se puede" });
    expect(db.callsOf("Character", "updateOne")).toEqual([]);
  });

  it("sacar de la campaña un personaje que no está en ninguna: 409", async () => {
    db.results["Character.findOne"] = { _id: CHAR, name: "Grog" };
    expect(await leaveCampaign(OWNER, CHAR)).toEqual({
      ok: false, status: 409, error: "Este personaje no está en ninguna campaña.",
    });
    db.results["Character.findOne"] = null;
    expect(await leaveCampaign(DM, CHAR)).toEqual(notFound);
  });
});

describe("cambios en la hoja", () => {
  it("maestrías y operaciones de conjuros no válidas: 400 sin cargar el personaje", async () => {
    expect(await saveMasteries(OWNER, CHAR, { masteries: "x" })).toEqual({ ok: false, status: 400, error: "Maestrías no válidas." });
    expect(await applySpellOperation(OWNER, CHAR, { op: "volar" })).toEqual({ ok: false, status: 400, error: "Operación no válida." });
    expect(state.loads).toBe(0);
  });

  it("personaje ajeno: 404; hoja antigua: 409", async () => {
    expect(await saveHp(DM, CHAR, { current: 1 })).toEqual(notFound);
    expect(await levelUp(DM, CHAR, {})).toEqual(notFound);
    expect(await deleteLastLevel(DM, CHAR)).toEqual(notFound);
    state.found = { character: character(), outdated: true };
    expect(await saveHp(OWNER, CHAR, { current: 1 })).toEqual({ ok: false, status: 409, error: "antigua" });
    expect(await saveMasteries(OWNER, CHAR, { masteries: [] })).toEqual({ ok: false, status: 409, error: "antigua" });
    expect(db.callsOf("Character", "updateOne")).toEqual([]);
  });
});
