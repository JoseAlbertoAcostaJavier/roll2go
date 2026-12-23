import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { helpContext, parseHelpArticle, pickHelp, type HelpArticle } from "@/lib/shared/help/articles";
import { CREATION_STEP_LABELS, suggestionsFor, type AssistantScope } from "@/lib/shared/assistant";
import { HELP_ROUTES } from "@/lib/shared/help/routes";

// Los artículos reales de content/help
const dir = path.resolve("content/help");
const files = readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md");
const raw = (f: string) => readFileSync(path.join(dir, f), "utf8");
const articles = files.map((f) => parseHelpArticle(f, raw(f))).filter((a): a is HelpArticle => !!a);

describe("artículos de ayuda", () => {
  it("todos se leen, están publicados y solo enlazan páginas registradas", () => {
    expect(articles).toHaveLength(files.length);
    for (const f of files) {
      const keys = /^links:\s*(.*)$/m.exec(raw(f))?.[1].split(",").map((k) => k.trim()).filter(Boolean) ?? [];
      for (const k of keys) expect(HELP_ROUTES, `${f}: «${k}»`).toHaveProperty(k);
    }
  });

  it("cada página registrada existe en app/ (AC-23: ninguna dirección inventada)", () => {
    for (const { href } of Object.values(HELP_ROUTES)) {
      expect(existsSync(path.resolve("app/(main)", `.${href}`, "page.tsx")), href).toBe(true);
    }
  });

  it("no se publica un borrador", () => {
    expect(parseHelpArticle("x.md", "---\ntitle: X\nstatus: draft\n---\nTexto")).toBeNull();
  });

  it("cabecera YAML con `type`: la ayuda no lee resúmenes de reglas ni otros tipos", () => {
    const article = (type: string) => `---\ntype: ${type}\ntitle: X\nstatus: published\n---\nTexto`;
    expect(parseHelpArticle("x.md", article("rule-summary"), "platform-help")).toBeNull();
    expect(parseHelpArticle("x.md", article("platform-help"), "platform-help")?.type).toBe("platform-help");
    for (const a of articles) expect(a.type, a.slug).toBe("platform-help");
  });
});

describe("pickHelp", () => {
  const pick = (q: string) => pickHelp(articles, q).map((a) => a.slug);

  it("elige el artículo de la pregunta", () => {
    expect(pick("¿Cómo guardo un borrador de mi personaje?")[0]).toBe("borradores");
    expect(pick("¿Cómo invito a mis amigos a la campaña con un enlace?")[0]).toBe("invitar-unirse");
    expect(pick("¿Dónde cambio mi contraseña?")[0]).toBe("cuenta");
    expect(pick("¿Cómo imprimo la ficha en PDF?")[0]).toBe("ficha");
    expect(pick("¿Cómo fijo la próxima sesión?")[0]).toBe("sesiones-diario-foro");
    expect(pick("¿Cómo creo un libro de reglas propio?")[0]).toBe("libros-propios");
    expect(pick("¿Cómo importo un libro de 5etools?")[0]).toBe("importar-5etools");
  });

  it("una pregunta de reglas no trae ayuda", () => {
    expect(pick("¿Cuánto daño hace una bola de fuego?")).toEqual([]);
  });

  it("el bloque lleva el texto y el nombre de las páginas reales, sin direcciones (las pone el chat)", () => {
    const text = helpContext(articles.filter((a) => a.slug === "cuenta"));
    expect(text).toMatch(/<articulo titulo="Perfil, cuenta y notificaciones" paginas="[^"]*Cuenta y seguridad/);
    expect(text).toContain("Cuenta y seguridad");
    expect(text).not.toContain("/settings/account");
  });
});

describe("resúmenes de reglas (content/reglas/dnd2024)", () => {
  const rulesDir = path.resolve("content/reglas/dnd2024");
  const rules = readdirSync(rulesDir).filter((f) => f.endsWith(".md")).map((f) => parseHelpArticle(f, readFileSync(path.join(rulesDir, f), "utf8")));

  it("todos se leen y se eligen por la pregunta", () => {
    expect(rules.every(Boolean)).toBe(true);
    const ok = rules.filter((r): r is HelpArticle => !!r);
    expect(pickHelp(ok, "¿Cómo funciona la concentración?")[0].slug).toBe("concentracion");
    expect(pickHelp(ok, "¿Qué pasa si un personaje llega a 0 puntos de golpe?")[0].slug).toBe("cero-puntos-de-golpe");
    expect(pickHelp(ok, "¿Qué hace Bola de fuego?")).toEqual([]);
  });
});

describe("sugerencias del panel", () => {
  it("las preguntas de rol sugeridas no arrastran artículos de ayuda de la web (umbral de preguntas que no son de ayuda)", () => {
    const scopes: (AssistantScope | null)[] = [
      null,
      { mode: "campaign", campaignId: "c", systemId: "dnd-2024", title: "X", role: "dm" },
      { mode: "campaign", campaignId: "c", systemId: "dnd-2024", title: "X", role: "player" },
      { mode: "character", stage: "sheet", characterId: "b", systemId: "dnd-2024", title: "X" },
      { mode: "character", stage: "level-up", characterId: "b", systemId: "dnd-2024", title: "X" },
      ...Object.keys(CREATION_STEP_LABELS).map((step): AssistantScope => ({ mode: "character", stage: "creation", systemId: "dnd-2024", title: "X", step })),
    ];
    for (const s of scopes.flatMap((scope) => suggestionsFor(scope))) {
      expect(pickHelp(articles, s, 2, 6).map((a) => a.slug), s).toEqual([]);
    }
  });
});
