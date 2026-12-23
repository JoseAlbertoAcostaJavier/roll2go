import "server-only";
// Lee el archivo de 5etools que envía el navegador, tal cual o comprimido.
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import { checkBrewShape, IMPORT_LIMITS } from "@/lib/rules/import/limits";
import type { Homebrew } from "@/lib/rules/import/homebrew";
import { fail, type Result } from "@/lib/server/result";

const unzip = promisify(gunzip);
const TOO_BIG = fail(413, "El archivo no puede pesar más de 8 MB.");
const MAX_FILE_NAME = 200;

/** Un archivo de 5etools a partir de sus bytes, con los límites ya comprobados. */
export async function parseBrew(raw: Buffer): Promise<Result<{ brew: Homebrew }>> {
  if (!raw.length) return fail(400, "El archivo está vacío.");
  if (raw.length > IMPORT_LIMITS.bytes) return TOO_BIG;
  let bytes = raw;
  if (raw[0] === 0x1f && raw[1] === 0x8b) {
    try {
      // El límite corta al descomprimir: un archivo pequeño puede esconder uno enorme
      bytes = await unzip(raw, { maxOutputLength: IMPORT_LIMITS.bytes });
    } catch (err) {
      return (err as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? TOO_BIG : fail(400, "El archivo comprimido está dañado.");
    }
  }
  let value: unknown;
  try {
    value = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, ""));
  } catch {
    return fail(400, "El archivo no es un JSON válido.");
  }
  const problem = checkBrewShape(value);
  return problem ? fail(400, problem) : { ok: true, brew: value as Homebrew };
}

export async function readBrewFile(form: FormData): Promise<Result<{ brew: Homebrew; fileName: string }>> {
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "Elige un archivo.");
  if (file.size > IMPORT_LIMITS.bytes) return TOO_BIG;
  const parsed = await parseBrew(Buffer.from(await file.arrayBuffer()));
  return parsed.ok ? { ...parsed, fileName: file.name.replace(/\.gz$/i, "").slice(0, MAX_FILE_NAME) } : parsed;
}
