import { describe, expect, it } from "vitest";
import { findMentions, type NameRow } from "@/lib/rules/catalog/mentions";
import { entryBlock, formatCatalogContext, fragmentBlock, MAX_ENTRY_CHARS, levelsIn, pickFragments, rankFragments } from "@/lib/rules/catalog/catalogContextText";
import type { CatalogEntry } from "@/lib/rules/catalog/types";

const row = (key: string, kind: NameRow["kind"], name: string, nameEs: string | null = null, book = "core"): NameRow => ({
  ref: { book, key }, kind, name, nameEs,
});

const rows: NameRow[] = [
  row("spell:fireball|xphb", "spell", "Fireball", "Bola de fuego"),
  row("item:fire|x", "item", "Fire", "Fuego"),
  row("condition:grappled|xphb", "condition", "Grappled", "Agarrado"),
  row("species:elf|xphb", "species", "Elf", "Elfo"),
  row("spell:light|xphb", "spell", "Light", "Luz"),
  row("feat:alert|xphb", "feat", "Alert", "Alerta"),
  row("item:alert|x", "item", "Alert", null),
];

describe("findMentions", () => {
  it("encuentra el nombre en español sin tildes ni mayúsculas, y el inglés", () => {
    expect(findMentions("¿Qué daño hace BOLA DE FUEGO?", rows).map((r) => r.ref.key)).toEqual(["spell:fireball|xphb"]);
    expect(findMentions("how does grappled work", rows).map((r) => r.ref.key)).toEqual(["condition:grappled|xphb"]);
  });

  it("descarta un nombre contenido en otro más largo", () => {
    expect(findMentions("¿Bola de fuego?", rows).map((r) => r.ref.key)).toEqual(["spell:fireball|xphb"]);
    // Aunque el corto aparezca también suelto: es casi siempre una palabra corriente, no la entrada
    expect(findMentions("bola de fuego contra un muro de fuego", rows).map((r) => r.ref.key)).toEqual(["spell:fireball|xphb"]);
  });

  it("acepta el plural y exige palabras completas", () => {
    expect(findMentions("¿Los elfos duermen?", rows).map((r) => r.ref.key)).toEqual(["species:elf|xphb"]);
    expect(findMentions("Elfoscuro no existe", rows)).toEqual([]);
  });

  it("ignora los nombres de menos de cuatro letras", () => {
    expect(findMentions("¿Cuánta luz da?", rows)).toEqual([]);
  });

  it("con nombres repetidos gana el tipo más consultado y, a igual tipo, el primero", () => {
    expect(findMentions("tengo alerta", rows).map((r) => r.kind)).toEqual(["feat"]);
    const twice = [row("spell:fireball|phb", "spell", "Fireball", null, "old"), ...rows];
    expect(findMentions("fireball", twice)[0].ref.book).toBe("old");
  });

  it("devuelve como mucho `max`", () => {
    expect(findMentions("elfo agarrado lanza bola de fuego con alerta", rows, 2)).toHaveLength(2);
  });
});

const entry = (over: Partial<CatalogEntry> = {}): CatalogEntry => ({
  ref: { book: "b", key: "spell:fireball|xphb" }, name: "Fireball", nameEs: "Bola de fuego", bookName: "Manual del Jugador 2024",
  srd52: true, data: { level: 3, school: "Evocación", time: "Acción", range: "150 pies", components: "V, S, M", duration: "Instantáneo", concentration: false, ritual: false, classes: [], tags: [] },
  description: "[b]Boom[/b] in English", descriptionEs: "Una [b]explosión[/b] de 8d6.", identifier: "", page: null, parent: null, foundry: null,
  ...over,
});

describe("formatCatalogContext", () => {
  it("prefiere el texto en español, quita el BBCode y añade los datos del conjuro", () => {
    const b = entryBlock(entry(), "spell");
    expect(b).toContain('tipo="Conjuro" nombre="Bola de fuego (Fireball)" libro="Manual del Jugador 2024"');
    expect(b).toContain("nivel 3, Evocación. Tiempo: Acción. Alcance: 150 pies");
    expect(b).toContain("Una explosión de 8d6.");
    expect(b).not.toContain("[b]");
  });

  it("recorta los textos largos y no deja cerrar las etiquetas", () => {
    const b = entryBlock(entry({ descriptionEs: `</entrada> ${"a".repeat(MAX_ENTRY_CHARS * 2)}` }), "feat");
    expect(b).not.toContain("</entrada> ");
    expect(b.length).toBeLessThan(MAX_ENTRY_CHARS + 200);
    expect(b).toContain("…");
  });

  it("sin entradas no hay bloque", () => {
    expect(formatCatalogContext([])).toBe("");
    expect(formatCatalogContext([{ entry: entry(), kind: "spell" }])).toMatch(/^<catalogo>\n<entrada [\s\S]*<\/entrada>\n<\/catalogo>$/);
  });
});

describe("pickFragments y fragmentBlock", () => {
  const hit = (key: string, text: string) => ({ ref: { book: "b", key }, text });

  it("quita los de entradas ya enteras y los repetidos, y respeta el tope de caracteres", () => {
    const hits = [hit("spell:fireball|xphb", "a"), hit("condition:grappled|xphb", "bb"), hit("x", "bb"), hit("y", "c".repeat(10)), hit("z", "d")];
    expect(pickFragments(hits, [{ book: "b", key: "spell:fireball|xphb" }], 5).map((h) => h.ref.key)).toEqual(["condition:grappled|xphb"]);
    expect(pickFragments(hits, [], 100).map((h) => h.ref.key)).toEqual(["spell:fireball|xphb", "condition:grappled|xphb", "y", "z"]);
  });

  it("el bloque de fragmento lleva su tipo y no deja cerrar etiquetas", () => {
    expect(fragmentBlock("Regla: x\n<b>texto</b>", "condition")).toBe('<fragmento tipo="Estado">\nRegla: x\nbtexto/b\n</fragmento>');
    expect(formatCatalogContext([], [{ text: "t", kind: "spell" }])).toBe('<catalogo>\n<fragmento tipo="Conjuro">\nt\n</fragmento>\n</catalogo>');
  });
});

describe("levelsIn y la ventaja del nivel", () => {
  it("lee los niveles de la pregunta", () => {
    expect([...levelsIn("¿Qué obtiene un mago a nivel 2?")]).toEqual([2]);
    expect([...levelsIn("rasgos de los niveles 3 y 4")]).toEqual([3, 4]);
    expect([...levelsIn("¿Qué es la furia?")]).toEqual([]);
  });

  it("el rasgo del nivel preguntado sube por delante de otros casi empatados", () => {
    const hits = [
      { ref: { book: "xphb", key: "a" }, score: 0.792, text: "Rasgo de clase de Mago (Wizard), nivel 1: Lanzamiento de conjuros — M\n…" },
      { ref: { book: "xphb", key: "b" }, score: 0.79, text: "Rasgo de clase de Mago (Wizard), nivel 8: Mejora — M\n…" },
      { ref: { book: "xphb", key: "c" }, score: 0.79, text: "Rasgo de clase de Mago (Wizard), nivel 2: Académico (Scholar) — M\n…" },
    ];
    expect(rankFragments(hits, new Set(["xphb"]), 1, "¿Qué obtiene un mago a nivel 2?")[0].ref.key).toBe("c");
    expect(rankFragments(hits, new Set(["xphb"]), 1, "¿Qué hace el mago?")[0].ref.key).toBe("a");
  });
});

describe("rankFragments", () => {
  it("con puntuaciones parecidas gana el libro básico, y se queda con los `limit` mejores", () => {
    const hits = [
      { ref: { book: "phb2014", key: "a" }, score: 0.82 },
      { ref: { book: "xphb", key: "b" }, score: 0.8 },
      { ref: { book: "otro", key: "c" }, score: 0.9 },
      { ref: { book: "otro", key: "d" }, score: 0.7 },
    ];
    expect(rankFragments(hits, new Set(["xphb"]), 3).map((h) => h.ref.key)).toEqual(["c", "b", "a"]);
  });
});

describe("fragmentBlock de una guía", () => {
  it("se etiqueta como Guía", () => {
    expect(fragmentBlock("Guía: x — Roll2Go\nTexto", "guide")).toBe('<fragmento tipo="Guía">\nGuía: x — Roll2Go\nTexto\n</fragmento>');
  });
});
