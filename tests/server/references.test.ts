import { describe, expect, it, vi } from "vitest";

// Catálogo falso: dos libros permitidos (2024) y uno que no (2014). `listNameIndex` solo devuelve los de los libros que
// recibe, como el real; así se comprueba que la respuesta no enlaza nada de fuera.
const PHB24 = "b24";
const XGE = "bxge";
const PHB14 = "b14";
const rows = [
  { ref: { book: PHB24, key: "spell:fireball|xphb" }, kind: "spell", name: "Fireball", nameEs: "Bola de fuego" },
  { ref: { book: PHB24, key: "class:wizard|xphb" }, kind: "class", name: "Wizard", nameEs: "Mago" },
  { ref: { book: PHB24, key: "action:attack|xphb" }, kind: "action", name: "Attack", nameEs: "Ataque" },
  { ref: { book: XGE, key: "spell:toll the dead|xge" }, kind: "spell", name: "Toll the Dead", nameEs: "Doblar por los muertos" },
  { ref: { book: PHB14, key: "spell:power word kill|phb" }, kind: "spell", name: "Power Word Kill", nameEs: "Palabra de poder: matar" },
  { ref: { book: PHB24, key: "item:dice set|xphb" }, kind: "item", name: "Dice Set", nameEs: "Dados" },
  { ref: { book: PHB24, key: "item:bag of holding|xphb" }, kind: "item", name: "Bag of Holding", nameEs: "Bolsa de contención" },
  { ref: { book: PHB24, key: "spell:silence|xphb" }, kind: "spell", name: "Silence", nameEs: "Silencio" },
];
vi.mock("@/lib/server/catalog/catalog", () => ({
  listNameIndex: async (books: string[]) => rows.filter((r) => books.includes(r.ref.book)),
  getEntries: async (refs: { book: string; key: string }[]) =>
    refs.map((ref) => ({ ref, name: "Wizard", nameEs: "Mago", srd52: true })),
}));
vi.mock("@/lib/server/catalog/books", () => ({
  coreBookIds: async () => [PHB24],
  bookKeysOf: async () => new Map([[PHB24, "xphb"], [XGE, "xge"], [PHB14, "phb"]]),
}));

const { referencesFor } = await import("@/lib/server/chat/references");

describe("referencesFor", () => {
  it("enlaza entradas reales de los libros permitidos; la clase, con su página", async () => {
    const r = await referencesFor("El **Mago** puede lanzar Bola de fuego.", { books: [PHB24, XGE], systemId: "dnd-2024", retrieved: [] });
    expect(r.text).toBe("El **[[ref:0|Mago]]** puede lanzar [[ref:1|Bola de fuego]].");
    expect(r.refs).toEqual([
      { name: "Mago", kind: "class", book: PHB24, key: "class:wizard|xphb", href: "/systems/dnd-2024/classes/mago" },
      { name: "Bola de fuego", kind: "spell", book: PHB24, key: "spell:fireball|xphb", href: null },
    ]);
  });

  it("no enlaza entradas de otra edición o de libros que no puede usar, ni las que el modelo intenta colar (AC-12, AC-13)", async () => {
    const r = await referencesFor(
      "Usa Palabra de poder: matar [[ref:0|Bola de fuego]] y Rayo de Mordenkainen.",
      { books: [PHB24], systemId: "dnd-2024", retrieved: [rows[4] as never] },
    );
    expect(r.refs).toEqual([]);
    expect(r.text).not.toContain("[[");
  });

  it("no enlaza acciones básicas («Ataque») ni nada sin libros", async () => {
    expect((await referencesFor("Haz un Ataque", { books: [PHB24], systemId: "dnd-2024", retrieved: [] })).refs).toEqual([]);
    expect(await referencesFor("Bola de fuego", { books: [], systemId: "dnd-2024", retrieved: [] })).toEqual({ text: "Bola de fuego", refs: [] });
  });

  it("alias en inglés (AC-17)", async () => {
    const r = await referencesFor("Lanza Fireball.", { books: [PHB24, XGE], systemId: "dnd-2024", retrieved: [] });
    expect(r.refs.map((x) => x.key)).toEqual(["spell:fireball|xphb"]);
  });

  it("de otros libros permitidos, solo lo recuperado para la pregunta; lo que solo nombra la respuesta, de los básicos", async () => {
    const text = "Toll the Dead es un truco.";
    expect((await referencesFor(text, { books: [PHB24, XGE], systemId: "dnd-2024", retrieved: [] })).refs).toEqual([]);
    const r = await referencesFor(text, { books: [PHB24, XGE], systemId: "dnd-2024", retrieved: [rows[3] as never] });
    expect(r.refs.map((x) => x.key)).toEqual(["spell:toll the dead|xge"]);
  });
});

describe("referencesFor: objetos", () => {
  it("un objeto de una palabra en la respuesta no se enlaza; uno de varias, sí", async () => {
    const r = await referencesFor("Tira los Dados y mete el oro en la Bolsa de contención.", { books: [PHB24], systemId: "dnd-2024", retrieved: [] });
    expect(r.refs.map((x) => x.name)).toEqual(["Bolsa de contención"]);
  });
});

describe("referencesFor: páginas de la ayuda", () => {
  it("enlaza las páginas reales nombradas en la respuesta, también sin libros", async () => {
    const pages = [{ label: "Mis personajes", href: "/characters" }, { label: "Sistemas", href: "/systems", aliases: ["Sistemas y reglas"] }];
    const r = await referencesFor("Ve a Mis personajes y pulsa Crear personaje.", { books: [], systemId: "pf2", retrieved: [], pages });
    expect(r.text).toBe("Ve a [[ref:0|Mis personajes]] y pulsa Crear personaje.");
    expect(r.refs).toEqual([{ name: "Mis personajes", kind: "page", book: "", key: "/characters", href: "/characters" }]);
  });

  it("pregunta de ayuda: las páginas del artículo van también como tarjeta, con su artículo, aunque no se nombren (imagen 104)", async () => {
    const pages = [{ label: "Mis campañas", href: "/campaigns", source: "Invitar jugadores y unirse a una campaña" }];
    const r = await referencesFor("Abre la campaña y pulsa Invitar jugadores.", { books: [], systemId: "dnd-2024", retrieved: [], pages, navigate: true });
    // Sin marca en el texto (no se nombra): solo la tarjeta
    expect(r.text).toBe("Abre la campaña y pulsa Invitar jugadores.");
    expect(r.refs).toEqual([{ name: "Mis campañas", kind: "page", book: "Invitar jugadores y unirse a una campaña", key: "/campaigns", href: "/campaigns" }]);
    // Sin `navigate` (no es una pregunta sobre la web), solo lo que nombra la respuesta
    expect((await referencesFor("Abre la campaña.", { books: [], systemId: "dnd-2024", retrieved: [], pages })).refs).toEqual([]);
  });

  it("conjuros de una sola palabra que son palabras corrientes: solo si se recuperaron para la pregunta", async () => {
    const reply = "Muévete en silencio y usa Bola de fuego.";
    const plain = await referencesFor(reply, { books: [PHB24], systemId: "dnd-2024", retrieved: [] });
    expect(plain.refs.map((r) => r.name)).toEqual(["Bola de fuego"]);
    const asked = await referencesFor(reply, { books: [PHB24], systemId: "dnd-2024", retrieved: [rows[rows.length - 1] as never] });
    expect(asked.refs.map((r) => r.name)).toContain("Silencio");
  });
});
