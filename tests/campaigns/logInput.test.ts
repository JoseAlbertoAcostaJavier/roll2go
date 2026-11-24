import { describe, expect, it } from "vitest";
import { parseLogBody } from "@/lib/server/campaigns/logInput";

const base = { title: "Teorías", content: "El conde sabe algo.", visibility: "private" };
const SESSION_ID = "6ad4dd880045e686ffca94af";

describe("parseLogBody · sesión relacionada", () => {
  it("una nota puede ligarse a una sesión", () => {
    const { errors, value } = parseLogBody({ ...base, kind: "note", relatedSession: SESSION_ID });
    expect(errors).toEqual({});
    expect(value.relatedSession).toBe(SESSION_ID);
  });

  it("sin sesión elegida, la nota queda sin vínculo", () => {
    expect(parseLogBody({ ...base, kind: "note", relatedSession: "" }).value.relatedSession).toBeUndefined();
    expect(parseLogBody({ ...base, kind: "note" }).value.relatedSession).toBeUndefined();
  });

  it("rechaza un id que no lo es", () => {
    const { errors } = parseLogBody({ ...base, kind: "note", relatedSession: "sesion-3" });
    expect(errors.relatedSession).toBeDefined();
  });

  it("un resumen de sesión nunca se liga a otra sesión", () => {
    const { errors, value } = parseLogBody({ ...base, kind: "session", relatedSession: SESSION_ID });
    expect(errors).toEqual({});
    expect(value.relatedSession).toBeUndefined();
  });

  it("la clave existe aunque no haya vínculo, para que editar pueda quitarlo", () => {
    expect("relatedSession" in parseLogBody({ ...base, kind: "note" }).value).toBe(true);
  });
});
