import { describe, expect, it } from "vitest";
import { parseBookForm } from "@/lib/server/books/bookInput";

const form = (over: Record<string, string | File> = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ name: "Reglas D20", systemId: "dnd-2024", description: "", visibility: "private", edition: "2024", ...over })) fd.set(k, v);
  return fd;
};
const opts = { imported: false, hasEntries: false };
const PNG = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0])], "x.png");

describe("parseBookForm", () => {
  it("un formulario correcto, con el nombre limpio", async () => {
    const r = await parseBookForm(form({ name: "  Reglas   D20 ", description: "[b]Hola[/b]", visibility: "friends" }), opts);
    expect(r).toMatchObject({
      errors: {}, removeImage: false,
      value: { name: "Reglas D20", systemId: "dnd-2024", description: "[b]Hola[/b]", visibility: "friends", edition: "2024" },
    });
  });

  it("nombre vacío o demasiado largo, y descripción demasiado larga", async () => {
    expect((await parseBookForm(form({ name: "  " }), opts)).errors.name).toBe("Escribe un nombre de 120 caracteres como máximo.");
    expect((await parseBookForm(form({ name: "a".repeat(121) }), opts)).errors.name).toBeTruthy();
    expect((await parseBookForm(form({ description: "a".repeat(20001) }), opts)).errors.description).toBeTruthy();
  });

  it("sistema y acceso desconocidos", async () => {
    expect((await parseBookForm(form({ systemId: "otro" }), opts)).errors.systemId).toBeTruthy();
    expect((await parseBookForm(form({ visibility: "otra" }), opts)).errors.visibility).toBe("Elige quién puede ver el libro.");
  });

  it("un libro con contenido importado solo puede ser privado", async () => {
    for (const visibility of ["link", "friends", "public"]) {
      expect((await parseBookForm(form({ visibility }), { ...opts, imported: true })).errors.visibility)
        .toBe("Un libro con contenido importado tiene que ser privado.");
    }
    expect((await parseBookForm(form(), { ...opts, imported: true })).errors).toEqual({});
  });

  it("la edición es obligatoria en D&D 2024 y se ignora en otro sistema", async () => {
    expect((await parseBookForm(form({ edition: "" }), opts)).errors.edition).toBe("Elige para qué reglas es el libro.");
    const other = await parseBookForm(form({ systemId: "pf2" }), opts);
    expect(other.errors).toEqual({});
    expect(other.value).not.toHaveProperty("edition");
  });

  it("con contenido no cambia la edición, pero se puede guardar la misma", async () => {
    const full = { imported: false, hasEntries: true, current: { edition: "2014" } };
    expect((await parseBookForm(form(), full)).errors.edition).toBe("No se puede cambiar la edición de un libro con contenido.");
    expect((await parseBookForm(form({ edition: "2014" }), full)).errors).toEqual({});
  });

  it("al editar, el sistema es el del libro", async () => {
    expect((await parseBookForm(form({ systemId: "pf2" }), { ...opts, systemId: "dnd-2024" })).value.systemId).toBe("dnd-2024");
  });

  it("la imagen se comprueba por su contenido", async () => {
    expect((await parseBookForm(form({ image: PNG }), opts)).image?.contentType).toBe("image/png");
    expect((await parseBookForm(form({ image: new File(["hola"], "x.png", { type: "image/png" }) }), opts)).errors.image).toBeTruthy();
  });
});
