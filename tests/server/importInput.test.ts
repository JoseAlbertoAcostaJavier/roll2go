import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readBrewFile } from "@/lib/server/books/importInput";

const form = (data: string | Uint8Array | null, name = "Casa.json") => {
  const fd = new FormData();
  if (data !== null) fd.set("file", new File([data as BlobPart], name));
  return fd;
};
const brew = { _meta: { sources: [{ json: "CASA" }] }, feat: [{ name: "Ñandú", source: "CASA" }] };
const error = async (fd: FormData) => {
  const r = await readBrewFile(fd);
  return r.ok ? null : [r.status, r.error];
};

describe("readBrewFile", () => {
  it("lee el JSON tal cual, con marca de orden o comprimido", async () => {
    const json = JSON.stringify(brew);
    for (const [data, name] of [[json, "Casa.json"], [`\uFEFF${json}`, "Casa.json"], [gzipSync(json), "Casa.json.gz"]] as const)
      expect(await readBrewFile(form(data, name))).toEqual({ ok: true, brew, fileName: "Casa.json" });
  });

  it("sin archivo, vacío o que no es de 5etools", async () => {
    expect(await error(form(null))).toEqual([400, "Elige un archivo."]);
    expect(await error(form(""))).toEqual([400, "El archivo está vacío."]);
    expect(await error(form("hola"))).toEqual([400, "El archivo no es un JSON válido."]);
    expect(await error(form("[1]"))).toEqual([400, "Este archivo no es de 5etools."]);
  });

  it("demasiado grande, también al descomprimirlo", async () => {
    const big = "x".repeat(8 * 1024 * 1024 + 1);
    expect(await error(form(big))).toEqual([413, "El archivo no puede pesar más de 8 MB."]);
    expect(await error(form(gzipSync(big)))).toEqual([413, "El archivo no puede pesar más de 8 MB."]);
  });

  it("un gzip roto", async () => {
    expect(await error(form(new Uint8Array([0x1f, 0x8b, 1, 2, 3])))).toEqual([400, "El archivo comprimido está dañado."]);
  });
});
