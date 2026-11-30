import { describe, expect, it } from "vitest";
import { categoryLabel, forumCategory, parseForumBody } from "@/lib/shared/forum";

// Categorías de los temas del foro (lo que el Asistente de Rol usa para distinguir reglas de la casa, lore o resúmenes)
describe("categorías del foro", () => {
  it("solo las conocidas; lo demás (y los temas antiguos sin categoría) es «Conversación»", () => {
    expect(forumCategory("house-rule")).toBe("house-rule");
    expect(forumCategory("dm-note")).toBe("discussion");
    expect(forumCategory(undefined)).toBe("discussion");
    expect(categoryLabel("session-summary")).toBe("Resumen de sesión");
    expect(categoryLabel(null)).toBe("Conversación");
  });

  it("la categoría solo cuenta en el mensaje principal", () => {
    expect(parseForumBody({ title: "T", content: "x", category: "lore" }, true).value.category).toBe("lore");
    expect(parseForumBody({ content: "x", category: "lore" }, false).value.category).toBe("discussion");
  });
});
