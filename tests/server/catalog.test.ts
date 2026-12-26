import { beforeEach, describe, expect, it, vi } from "vitest";
import spanishNames from "@/lib/rules/i18n/es.json";
import { normalizeName } from "@/lib/rules/schemas";

const A = "a00000000000000000000001";
const B = "b00000000000000000000002";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const cache = vi.hoisted(() => ({ options: [] as { tags?: string[] }[], keys: [] as string[][] }));

vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown, key: string[], options: { tags?: string[] }) => {
    cache.keys.push(key);
    cache.options.push(options);
    return fn;
  },
  revalidateTag: () => {},
}));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "BookEntry", "Campaign", "User"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}

const catalog = await import("@/lib/server/catalog/catalog");

const entry = (book: string, key: string, data: unknown, nameLower = key) => ({ book, key, name: key, nameLower, data });
const language = { type: "standard" };

beforeEach(() => {
  db.reset();
  cache.options.length = 0;
  cache.keys.length = 0;
  db.results["Book.find"] = [{ _id: A, name: "Libro A" }, { _id: B, name: "Libro B" }];
});

describe("listEntries", () => {
  it("busca también otros tipos por palabras desordenadas y nombres originales", async () => {
    const doc = { ...entry(A, "language:deep speech|xphb", language, "habla de las profundidades"), name: "Deep Speech", nameEs: "Habla de las profundidades" };
    const matches = (filter: Record<string, unknown>): boolean => Object.entries(filter).every(([field, value]) => {
      if (field === "$and") return (value as Record<string, unknown>[]).every(matches);
      if (field === "$or") return (value as Record<string, unknown>[]).some(matches);
      const regex = value as { $regex?: string; $options?: string } | null;
      return !regex?.$regex || new RegExp(regex.$regex, regex.$options).test(String(doc[field as keyof typeof doc] ?? ""));
    });
    db.results["BookEntry.find"] = (filter: Record<string, unknown>) => matches(filter) ? [doc] : [];
    for (const q of ["profund habla", "SPEECH", "habla deep", "  habla   de profundidades "]) {
      expect((await catalog.listEntries({ books: [A], kind: "language", q })).map((o) => o.ref.key)).toEqual([doc.key]);
    }
    expect(await catalog.listEntries({ books: [A], kind: "language", q: "habla elfico" })).toEqual([]);
  });

  it.each([
    ["kit", "healer's kit"], ["kit de sanador", "healer's kit"],
    ["suministro de curandero", "healer's kit"], ["sanador", "healer's kit"],
    ["healer", "healer's kit"], ["kit de aventurero", "explorer's pack"],
    ["explorador", "explorer's pack"], ["paquete de explorador", "explorer's pack"],
    ["kit de", "healer's kit"], ["botiquín", "healer's kit"],
    ["kit de escalada", "climber's kit"], ["kit de disfraces", "disguise kit"],
    ["kit de falsificación", "forgery kit"], ["kit de herborista", "herbalism kit"],
    ["kit de venenos", "poisoner's kit"], ["kit de ladrón", "burglar's pack"],
    ["kit de diplomático", "diplomat's pack"], ["kit de artista", "entertainer's pack"],
    ["kit de sacerdote", "priest's pack"], ["kit de erudito", "scholar's pack"],
    ["kit de explorador de mazmorras", "dungeoneer's pack"],
  ])("encuentra %s en el catálogo del inventario", async (q, itemName) => {
    const key = `item:${itemName}|xphb`;
    const nameEs = (spanishNames as Record<string, string>)[key];
    const doc = { ...entry(A, key, { type: "G", weight: 3, value: 500 }), name: itemName, nameEs, nameLower: normalizeName(nameEs) };
    // Ejecuta las condiciones de búsqueda que el servicio envía a MongoDB, con los nombres reales traducidos.
    type Filter = { $or?: Filter[] } & Record<string, unknown>;
    const matches = (filter: Filter): boolean => Object.entries(filter).every(([field, condition]) => {
      if (field === "$or") return (condition as Filter[]).some(matches);
      if (field === "$and") return (condition as Filter[]).every(matches);
      const regex = condition as { $regex?: string; $options?: string } | null;
      return !regex?.$regex || new RegExp(regex.$regex, regex.$options).test(String(doc[field as keyof typeof doc] ?? ""));
    });
    db.results["BookEntry.find"] = (filter: Filter) => matches(filter) ? [doc] : [];
    expect((await catalog.listEntries({ books: [A], kind: "item", q })).map((o) => o.ref.key)).toContain(key);
  });

  it("escapa la búsqueda de objetos y conserva los filtros de acceso y versiones", async () => {
    db.results["BookEntry.find"] = [];
    await catalog.listEntries({ books: [A], kind: "item", q: ".*" });
    const filter = db.callsOf("BookEntry", "find")[0][0];
    expect(filter).toEqual({
      book: { $in: [A] }, kind: "item", superseded: { $ne: true },
      $and: [{ $or: [
        { nameLower: { $regex: "\\.\\*" } },
        { name: { $regex: "\\.\\*", $options: "i" } },
        { nameEs: { $regex: "\\.\\*", $options: "i" } },
      ] }],
    });
  });

  it("hace una sola consulta aunque haya varios libros", async () => {
    db.results["BookEntry.find"] = [];
    await catalog.listEntries({ books: [A, B], kind: "language" });
    expect(db.callsOf("BookEntry", "find")).toHaveLength(1);
    expect(db.callsOf("Book", "find")).toHaveLength(1);
  });

  it("lo que cuelga de una clase, solo del libro de esa clase si se pide", async () => {
    db.results["BookEntry.find"] = [];
    await catalog.listEntries({ books: [A, B], kind: "subclass", parent: "class:cleric|phb", parentBook: A });
    expect(db.callsOf("BookEntry", "find")[0][0]).toMatchObject({ "parent.key": "class:cleric|phb", "parent.book": A });
  });

  it("no ofrece lo sustituido por una versión más nueva", async () => {
    db.results["BookEntry.find"] = [];
    await catalog.listEntries({ books: [A], kind: "language" });
    expect(db.callsOf("BookEntry", "find")[0][0]).toMatchObject({ kind: "language", superseded: { $ne: true } });
  });

  it("devuelve cada entrada con el nombre de su libro y sus datos, en el orden de la consulta", async () => {
    db.results["BookEntry.find"] = [entry(B, "language:abisal|b", language), entry(A, "language:comun|a", language)];
    const out = await catalog.listEntries({ books: [A, B], kind: "language" });
    expect(out.map((o) => [o.ref.key, o.bookName, o.data])).toEqual([
      ["language:abisal|b", "Libro B", language],
      ["language:comun|a", "Libro A", language],
    ]);
  });

  it("omite las entradas con datos no válidos y las de libros que ya no existen", async () => {
    db.results["BookEntry.find"] = [
      entry(A, "language:mala|a", { type: "otro" }),
      entry("c00000000000000000000003", "language:huerfana|c", language),
      entry(A, "language:buena|a", language),
    ];
    const out = await catalog.listEntries({ books: [A], kind: "language" });
    expect(out.map((o) => o.ref.key)).toEqual(["language:buena|a"]);
  });

  it("sin libros válidos no consulta nada", async () => {
    expect(await catalog.listEntries({ books: ["no-es-un-id"], kind: "language" })).toEqual([]);
    expect(db.callsOf("BookEntry", "find")).toHaveLength(0);
  });

  it("la caché depende de los libros y de los filtros, y se invalida con cualquiera de sus libros", async () => {
    db.results["BookEntry.find"] = [];
    await catalog.listEntries({ books: [B, A, A], kind: "lineage", parent: "species:elf|a", q: "Dró" });
    expect(cache.keys[0]).toEqual(["rules-entries-v16", `${A},${B}`, "lineage", "species:elf|a", "", "dro"]);
    expect(cache.options[0].tags).toEqual([`book:${A}`, `book:${B}`]);
    expect(db.callsOf("BookEntry", "find")[0][0]).toMatchObject({ book: { $in: [A, B] }, "parent.key": "species:elf|a", $and: [{ $or: expect.arrayContaining([{ nameLower: { $regex: "dro" } }]) }] });
  });
});

describe("listas especializadas", () => {
  beforeEach(() => {
    db.results["BookEntry.find"] = [];
  });

  it.each([
    ["armas con maestría", () => catalog.listMasteryWeapons([A, B]), "item"],
    ["objetos a elegir", () => catalog.listChoiceItems([A, B]), "item"],
    ["conjuros", () => catalog.listSpells([A, B]), "spell"],
    ["acciones", () => catalog.listActions([A, B]), "action"],
  ])("%s: una consulta y sin lo sustituido", async (_name, list, kind) => {
    await list();
    // Los conjuros piden aparte las listas de las clases importadas
    const calls = db.callsOf("BookEntry", "find").filter(([f]) => !("data.extraSpells.0" in (f as object)));
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toMatchObject({ book: { $in: [A, B] }, kind, superseded: { $ne: true } });
  });
});

describe("usableBooks con los libros del director", () => {
  const PLAYER = "a00000000000000000000009";
  const DM = "a00000000000000000000008";
  const CAMPAIGN = "c00000000000000000000001";
  const CORE = "b00000000000000000000009";
  type Filter = { _id?: { $in: string[] }; owner?: unknown; systemId?: string; archived?: unknown };
  beforeEach(() => {
    db.results["Book.find"] = (f: Filter) => (f._id ? (f.owner === DM && f._id.$in.includes(B) ? [{ _id: B, systemId: "dnd-2024", name: "Del director" }] : []) : [{ _id: CORE, key: "XPHB", systemId: "dnd-2024", name: "Manual" }]);
    db.results["Campaign.findOne"] = { owner: DM, systemId: "dnd-2024", restrictBooks: true, allowedBooks: [], sharedBooks: [B, A] };
  });

  it("un jugador los usa en la campaña; un id que no es del director no llega a nadie", async () => {
    expect(await catalog.usableBooks({ userId: PLAYER, systemId: "dnd-2024", campaignId: CAMPAIGN })).toEqual([CORE, B]);
    expect(db.callsOf("Book", "find").at(-1)![0]).toEqual({ _id: { $in: [B, A] }, owner: DM, systemId: "dnd-2024", archived: { $ne: true } });
  });

  it("sin campaña, no", async () => {
    expect(await catalog.usableBooks({ userId: PLAYER, systemId: "dnd-2024" })).toEqual([CORE]);
  });
});

describe("listBookSummaries", () => {
  it("imagen, acceso, edición y si está archivado o tiene contenido importado", async () => {
    db.results["BookEntry.aggregate"] = [];
    db.results["User.find"] = [];
    db.results["Book.find"] = [
      { _id: A, systemId: "dnd-2024", name: "Mío", visibility: "friends", edition: "2014", imageId: "img", archived: true, imports: [{}] },
      { _id: B, systemId: "dnd-2024", name: "Antiguo" },
    ];
    const [a, b] = await catalog.listBookSummaries([A, B]);
    expect(a).toMatchObject({ visibility: "friends", edition: "2014", imageUrl: "/api/images/img", archived: true, imported: true });
    expect(b).toMatchObject({ visibility: "private", imageUrl: null, archived: false, imported: false });
  });
});

describe("edición y tamaño de los libros propios", () => {
  it("las entradas de un libro que declara su edición la llevan; las demás, no", async () => {
    db.results["Book.find"] = [{ _id: A, name: "Libro A" }, { _id: B, name: "Mío", edition: "2024" }];
    db.results["BookEntry.find"] = [entry(A, "language:a|x", language), entry(B, "language:b|x", language)];
    const out = await catalog.listEntries({ books: [A, B], kind: "language" });
    expect(out.map((o) => o.edition)).toEqual([undefined, "2024"]);
    expect("edition" in out[0]).toBe(false);
  });

  it("los resúmenes recortan la descripción y se piden de 100 en 100 libros", async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `b${String(i).padStart(23, "0")}`);
    db.results["BookEntry.aggregate"] = [];
    db.results["User.find"] = [];
    db.results["Book.find"] = (f: { _id: { $in: string[] } }) => f._id.$in.map((_id) => ({ _id, systemId: "dnd-2024", name: "L", description: "a".repeat(5000) }));
    const out = await catalog.listBookSummaries(ids);
    expect(out).toHaveLength(150);
    expect(Math.max(...out.map((b) => b.description.length))).toBeLessThanOrEqual(300);
    expect(cache.options.every((o) => o.tags!.length <= 100)).toBe(true);
    expect(db.callsOf("BookEntry", "aggregate")).toHaveLength(2);
  });
});

describe("listLineages", () => {
  it("los legados de cada especie, también los de otro libro, con una sola consulta", async () => {
    const lineage = (book: string, key: string, parent: string) => ({ ...entry(book, key, { spells: [], traitName: "x" }), parent: { book: A, key: parent } });
    db.results["BookEntry.find"] = [lineage(A, "lineage:alto|a", "species:elfo|a"), lineage(B, "lineage:umbrio|b", "species:elfo|a")];
    const out = await catalog.listLineages([A, B]);
    expect(out[`${A}:species:elfo|a`].map((o) => o.ref.key)).toEqual(["lineage:alto|a", "lineage:umbrio|b"]);
    expect(db.callsOf("BookEntry", "find")).toHaveLength(1);
  });
});

describe("listas de conjuros de clases importadas", () => {
  const light = { ...entry(A, "spell:light|xphb", { level: 0, school: "V", time: "1 acción", range: "Toque", components: "V", duration: "1 hora", concentration: false, ritual: false, classes: ["wizard"], tags: [] }) };
  type Filter = { kind?: string; book?: unknown; key?: string; $or?: { key: string }[] };
  beforeEach(() => {
    db.results["BookEntry.find"] = (f: Filter & { book?: { $in: string[] } }) =>
      f.kind === "class" ? (f.book!.$in.includes(B) ? [{ identifier: "vigia", data: { extraSpells: [{ book: A, key: light.key }] } }] : []) : [light];
    db.results["BookEntry.findOne"] = light;
  });
  const classes = (e: unknown) => (e as { data: { classes: string[] } }).data.classes;

  it("salen solo con el libro de la clase", async () => {
    expect(classes((await catalog.listSpells([A, B]))[0])).toEqual(["wizard", "vigia"]);
    expect(classes((await catalog.listSpells([A]))[0])).toEqual(["wizard"]);
  });

  it("también al resolver referencias, que es lo que valida una elección", async () => {
    const ref = { book: A, key: light.key };
    expect(classes(await catalog.resolveRef(ref, [A, B]))).toEqual(["wizard", "vigia"]);
    expect(classes(await catalog.resolveRef(ref, [A]))).toEqual(["wizard"]);
    expect(classes((await catalog.getEntriesIn([ref], [A, B]))[0])).toEqual(["wizard", "vigia"]);
  });

  it("un libro que no se puede usar no llega por getEntriesIn", async () => {
    expect(await catalog.getEntriesIn([{ book: A, key: light.key }], [B])).toEqual([]);
  });
});

describe("conjuros de una ficha", () => {
  const spell = (key: string, name: string) => ({
    ...entry(A, key, { level: 1, school: "V", time: "1 acción", range: "Toque", components: "V", duration: "1 hora", concentration: false, ritual: false, classes: ["wizard"], tags: [], damage: { dice: "2d8+4" } }), name,
  });
  const listed = spell("spell:light|xphb", "Luz");
  const retired = { ...spell("spell:chispa|1", "Chispa"), superseded: true, descriptionEs: "Salta una chispa." };
  type Filter = { kind?: string; $or?: { book: string; key: string }[] };
  const ref = (d: { key: string }, book = A) => ({ book, key: d.key });
  beforeEach(() => {
    db.results["BookEntry.find"] = (f: Filter) =>
      f.kind === "class" ? []
        : f.$or ? [listed, retired].filter((d) => f.$or!.some((r) => r.key === d.key && r.book === d.book))
          : [listed];
  });
  const names = async (refs: { book: string; key: string }[], books = [A]) => (await catalog.listSheetSpells(books, refs)).map((s) => s.name);

  it("incluyen los retirados que ya tiene el personaje, con sus datos", async () => {
    const spells = await catalog.listSheetSpells([A], [ref(listed), ref(retired)]);
    expect(spells.map((s) => s.name)).toEqual(["Luz", "Chispa"]);
    expect(spells[1]).toMatchObject({ ref: ref(retired), data: { damage: { dice: "2d8+4" } }, summary: expect.stringContaining("chispa") });
  });

  it("no ofrecen los retirados que no tiene", async () => {
    expect(await names([ref(listed)])).toEqual(["Luz"]);
  });

  it("no traen los de un libro que no puede usar", async () => {
    expect(await names([ref(retired, B)])).toEqual(["Luz"]);
  });
});

describe("contenido escrito a mano", () => {
  const spell = { level: 1, school: "V", time: "1 acción", range: "Toque", components: "V", duration: "Instantáneo", concentration: false, ritual: false, classes: [], tags: [], higherLevels: "+1d6." };
  it("la mejora de un conjuro propio sale en su texto; la de los importados ya viene en el suyo", async () => {
    db.results["BookEntry.findOne"] = { ...entry(A, "spell:x|1", spell), description: "", descriptionEs: "Texto." };
    expect((await catalog.getEntry({ book: A, key: "spell:x|1" }))?.descriptionEs).toContain("Con un espacio de nivel superior");
    for (const doc of [{ description: "English +1d6.", descriptionEs: "Texto." }, { description: "", descriptionEs: "Texto.", origin: { source: "X" } }]) {
      db.results["BookEntry.findOne"] = { ...entry(A, "spell:x|1", spell), ...doc };
      expect((await catalog.getEntry({ book: A, key: "spell:x|1" }))?.descriptionEs).toBe("Texto.");
    }
  });

  it("el contenido de un libro lleva el id de cada elemento, para su página", async () => {
    db.results["BookEntry.find"] = [{ ...entry(A, "spell:x|1", spell), _id: "e1", kind: "spell" }];
    expect((await catalog.listBookContents(A))[0]).toMatchObject({ id: "e1", kind: "spell" });
  });
});

describe("imágenes de una criatura", () => {
  const monster = { type: "humanoid", alignment: ["C", "E"], cr: "3", ac: 13 };
  const doc = { ...entry(A, "monster:orco|1", monster), portraitId: "p1", imageId: "i1" };
  it("la lista trae el retrato, y sigue sin el perfil", async () => {
    db.results["BookEntry.find"] = [doc, entry(A, "monster:lobo|1", { type: "beast" })];
    const [orc, wolf] = await catalog.listMonsters([A]);
    expect(orc).toMatchObject({ portraitUrl: "/api/images/p1", data: { type: "humanoid", alignment: ["C", "E"], cr: "3" } });
    expect(orc.data).not.toHaveProperty("ac");
    expect(wolf.portraitUrl).toBeNull();
  });
  it("la entrada, las dos", async () => {
    db.results["BookEntry.findOne"] = doc;
    expect(await catalog.getEntry({ book: A, key: "monster:orco|1" })).toMatchObject({ portraitUrl: "/api/images/p1", imageUrl: "/api/images/i1" });
  });
});

describe("rasgo de un trasfondo de 2014", () => {
  it("va al final de su descripción, para que lo enseñen la ficha y el catálogo", async () => {
    const data = { abilities: ["str", "dex", "con", "int", "wis", "cha"], feat: null, skills: [], tools: [], equipment: {}, feature: { name: "Refugio", text: "Te dan cobijo." } };
    db.results["BookEntry.findOne"] = { ...entry(A, "background:acolito|1", data), descriptionEs: "Texto." };
    expect((await catalog.getEntry({ book: A, key: "background:acolito|1" }))?.descriptionEs).toBe("Texto.\n\n[b]Refugio.[/b] Te dan cobijo.");
    // En uno importado sin traducir, detrás del original: si no, taparía el resto del texto
    db.results["BookEntry.findOne"] = { ...entry(A, "background:acolito|1", data), description: "Text.", descriptionEs: "" };
    expect(await catalog.getEntry({ book: A, key: "background:acolito|1" })).toMatchObject({ description: "Text.\n\n[b]Refugio.[/b] Te dan cobijo.", descriptionEs: "" });
  });
});
