import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { helpContext, parseHelpArticle, pickHelp, type HelpArticle } from "@/lib/shared/help/articles";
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
});

describe("pickHelp", () => {
  const pick = (q: string) => pickHelp(articles, q).map((a) => a.slug);

  it("elige el artículo de la pregunta", () => {
    expect(pick("¿Cómo guardo un borrador de mi personaje?")[0]).toBe("borradores");
    expect(pick("¿Cómo invito a mis amigos a la campaña con un enlace?")[0]).toBe("invitar-unirse");
    expect(pick("¿Dónde cambio mi contraseña?")[0]).toBe("cuenta");
    expect(pick("¿Cómo imprimo la ficha en PDF?")[0]).toBe("ficha");
    expect(pick("¿Cómo fijo la próxima sesión?")[0]).toBe("sesiones-diario-foro");
  });

  it("una pregunta de reglas no trae ayuda", () => {
    expect(pick("¿Cuánto daño hace una bola de fuego?")).toEqual([]);
  });

  it("el bloque lleva el texto y las páginas reales", () => {
    const text = helpContext(articles.filter((a) => a.slug === "cuenta"));
    expect(text).toContain('<articulo titulo="Perfil, cuenta y notificaciones">');
    expect(text).toContain("Cuenta y seguridad (/settings/account)");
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
