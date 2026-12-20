import { describe, expect, it } from "vitest";
import { splitMentions } from "@/lib/utils/mentions";

describe("splitMentions", () => {
  it("separa las menciones del texto", () => {
    expect(splitMentions("Hola @anneta, ¿vienes?")).toEqual([
      { type: "text", text: "Hola " },
      { type: "mention", username: "anneta" },
      { type: "text", text: ", ¿vienes?" },
    ]);
  });
  it("reconoce menciones al principio y seguidas", () => {
    expect(splitMentions("@baby y @cyclado")).toEqual([
      { type: "mention", username: "baby" },
      { type: "text", text: " y " },
      { type: "mention", username: "cyclado" },
    ]);
  });
  it("ignora correos, nombres demasiado cortos o largos", () => {
    expect(splitMentions("escribe a ana@correo.com o @ab")).toEqual([{ type: "text", text: "escribe a ana@correo.com o @ab" }]);
    expect(splitMentions("@" + "a".repeat(21))).toEqual([{ type: "text", text: "@" + "a".repeat(21) }]);
  });
  it("sin menciones devuelve el texto tal cual", () => {
    expect(splitMentions("Nada que ver")).toEqual([{ type: "text", text: "Nada que ver" }]);
    expect(splitMentions("")).toEqual([]);
  });
});
