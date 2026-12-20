import "server-only";
// Exportación de un personaje a FoundryVTT: carga lo que hace falta y construye el contenido.
import { derive } from "@/lib/rules/dnd2024/derive";
import { buildFoundryExport } from "@/lib/rules/dnd2024/export";
import { spellRefs } from "@/lib/rules/dnd2024/export/spells";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { booksByIds } from "@/lib/server/catalog/books";
import { getEntries } from "@/lib/server/catalog/catalog";
import { loadCharacterFor, OUTDATED_SHEET_ERROR } from "@/lib/server/characters/characterAccess";
import { fail, type Result } from "@/lib/server/result";
import { characterPortraitUrl } from "@/lib/shared/defaultPortraits";
import type { FoundryExport } from "@/lib/shared/foundryExport";

const NOT_FOUND = "Personaje no encontrado.";
const OUTDATED_FOR_OTHERS =
  "Esta ficha es de una versión anterior. Su dueño tiene que abrir «Exportar a FoundryVTT» una vez para actualizarla.";

/**
 * Contenido de un personaje para FoundryVTT, para quien puede ver su ficha. `origin`: dirección de Roll2Go. Al dueño se le
 * carga como para escribir: así una hoja antigua se convierte y se guarda, y los ids de sus objetos quedan fijos. Leída
 * por otro, recibiría ids nuevos en cada exportación y al reimportar se duplicaría todo: por eso se rechaza.
 */
export async function exportCharacter(userId: string, id: string, origin: string): Promise<Result<{ data: FoundryExport }>> {
  const own = await loadCharacterFor(userId, id, "write");
  const found = own ?? (await loadCharacterFor(userId, id, "read"));
  if (!found) return fail(404, NOT_FOUND);
  if (found.outdated) return fail(409, own ? OUTDATED_SHEET_ERROR : OUTDATED_FOR_OTHERS);

  const { character, sheet } = found;
  // Los conjuros no vienen con las entradas de la hoja
  const spells = await getEntries(spellRefs(derive(sheet, found.entries)));
  const entries = new Map([...found.entries, ...spells.map((e) => [refKey(e.ref), e] as const)]);
  const books = await booksByIds([...new Set([...entries.values()].map((e) => e.ref.book))]);

  return {
    ok: true,
    data: buildFoundryExport({
      character: {
        id: String(character._id), name: character.name, pronouns: character.pronouns ?? [], backstory: character.backstory ?? "",
        updatedAt: new Date(character.updatedAt), hasPortrait: !!characterPortraitUrl(character), url: `${origin}/characters/${id}`,
      },
      sheet, entries,
      books: books.map((b) => ({ id: b.id, key: b.key, name: b.name, license: b.license, attribution: b.attribution })),
      now: new Date(),
    }),
  };
}
