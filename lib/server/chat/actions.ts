import "server-only";
import { loadCharacterFor } from "@/lib/server/characters/characterAccess";
import { applySpellOperation, saveInventory } from "@/lib/server/characters/sheetEdits";
import { getEntriesIn, listNameIndex, type CatalogEntry } from "@/lib/server/catalog/catalog";
import { newId } from "@/lib/server/ids";
import { fail, type Result } from "@/lib/server/result";
import { derive } from "@/lib/rules/dnd2024/derive";
import { applyInventoryOp } from "@/lib/rules/dnd2024/sheet/edits";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { findMentions } from "@/lib/rules/catalog/mentions";
import { preparedKey } from "@/lib/rules/dnd2024/spells/spellcasting";
import { applySpellOp } from "@/lib/rules/dnd2024/spells/spellOps";
import type { Dnd2024SheetV2 } from "@/lib/rules/dnd2024/sheet/sheet";
import type { Ref } from "@/lib/rules/types";
import { actionIntent, versionOf, type AssistantAction } from "@/lib/shared/assistantActions";

/* Acciones confirmadas del Asistente de Rol (fase 6): propuesta validada y aplicación con comprobación de versión.
   Ver lib/shared/assistantActions.ts. Solo el dueño del personaje, solo hojas actuales (v2) de D&D 2024. */

/** Resultado de buscar una acción en la pregunta: una propuesta, un motivo por el que no se puede, o nada. */
export type ActionProposal = { action: AssistantAction } | { error: string } | null;

const nameOf = (e: CatalogEntry | null | undefined, fallback = "") => (e ? e.nameEs || e.name : fallback);
const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// Datos que toca cada acción: su huella decide si la propuesta sigue valiendo al aplicarla
const spellVersion = (sheet: Dnd2024SheetV2) => versionOf({ prepared: sheet.prepared ?? {}, levels: sheet.levels.length });
const inventoryVersion = (sheet: Dnd2024SheetV2) => versionOf(sheet.inventory.items.map((i) => [i.id, i.equipped, i.container ?? null]));

/** Busca en la pregunta un cambio que el dueño pide para su personaje y lo valida sin guardar nada. */
export async function proposeAction(userId: string, characterId: string, question: string): Promise<ActionProposal> {
  const intent = actionIntent(question);
  if (!intent) return null;
  const found = await loadCharacterFor(userId, characterId, "write");
  if (!found) return null; // no es el dueño: el asistente no propone cambios en fichas ajenas
  if (found.outdated) return { error: "Este personaje es de una versión anterior y no se puede cambiar desde el asistente." };
  const { sheet, entries, books } = found;
  const d = derive(sheet, entries);

  if (intent.type === "prepareSpell" || intent.type === "unprepareSpell") {
    const rows = (await listNameIndex(books)).filter((r) => r.kind === "spell");
    const [row] = findMentions(intent.text, rows, 1);
    // Sin un conjuro reconocible no es una petición de cambio («prepárame una build para nivel 5»): no hay acción
    if (!row) return null;
    const all = new Map(entries);
    for (const e of await getEntriesIn([row.ref], books)) all.set(refKey(e.ref), e);
    const spell = all.get(refKey(row.ref));
    const resolve = (r: Ref) => (books.includes(r.book) ? (all.get(refKey(r)) ?? null) : null);
    const ctx = { blocks: d.spells.blocks, slots: d.spells.slots, other: d.spells.other, resolve, proficiencyBonus: d.proficiencyBonus };
    const prepare = intent.type === "prepareSpell";
    const blocks = d.spells.blocks.filter((b) => b.mode !== "levelUp");
    if (!blocks.length) return { error: "Este personaje no prepara conjuros (o los cambia al subir de nivel)." };
    let firstError = "";
    for (const block of blocks) {
      const current = (sheet.prepared ?? {})[preparedKey(block.class)] ?? [];
      const has = current.some((r) => refKey(r) === refKey(row.ref));
      if (!prepare && !has) continue;
      if (prepare && has) return { error: `${nameOf(spell, row.name)} ya está preparado.` };
      const result = applySpellOp(sheet, { op: prepare ? "prepare" : "unprepare", class: block.class, ref: row.ref }, ctx);
      if (!result.ok) {
        firstError ||= result.error;
        continue;
      }
      const after = (result.sheet.prepared ?? {})[preparedKey(block.class)] ?? [];
      return {
        action: {
          type: intent.type,
          characterId,
          label: `${prepare ? "Preparar" : "Dejar de preparar"} ${nameOf(spell, row.name)} como conjuro de ${block.name}`,
          changes: [`Conjuros preparados de ${block.name}: ${current.length} de ${block.preparedLimit} → ${after.length} de ${block.preparedLimit}`],
          spell: { book: row.ref.book, key: row.ref.key },
          casterClass: { book: block.class.book, key: block.class.key },
          version: spellVersion(sheet),
        },
      };
    }
    return { error: firstError || `${nameOf(spell, row.name)} no está entre los preparados.` };
  }

  // Objetos: la línea del inventario cuyo nombre aparece en la petición (el más largo, por si uno contiene a otro)
  const q = ` ${intent.text.replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const lines = sheet.inventory.items
    .map((line) => {
      const e = line.ref ? entries.get(refKey(line.ref)) : undefined;
      const names = [line.name, e?.nameEs, e?.name].filter((n): n is string => !!n && n.trim().length >= 3).map(fold);
      const hit = names.filter((n) => q.includes(` ${n.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `)).sort((a, b) => b.length - a.length)[0];
      return hit ? { line, entry: e, len: hit.length } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.len - a.len);
  // Sin un objeto del inventario no es una petición de cambio («ponme un ejemplo», «quítame una duda»): no hay acción
  if (!lines.length) return null;
  const { line, entry } = lines[0];
  // La mejora («+1») solo está en el nombre de la línea
  const itemName = line.bonus ? line.name : nameOf(entry, line.name);
  const equip = intent.type === "equipItem";
  if (line.equipped === equip) return { error: `${itemName} ya está ${equip ? "equipado" : "sin equipar"}.` };
  const result = applyInventoryOp(sheet, { op: "update", id: line.id, equipped: equip }, (r) => entries.get(refKey(r)) ?? null, newId);
  if (!result.ok) return { error: result.error };
  const after = derive(result.sheet, entries);
  const changes = [`${itemName}: ${equip ? "sin equipar → equipado" : "equipado → sin equipar"}`];
  if (after.ac !== d.ac) changes.push(`CA: ${d.ac} → ${after.ac}`);
  // Al equipar, la ficha desequipa lo que ocupa el mismo sitio (otra armadura, otro escudo)
  for (const other of sheet.inventory.items) {
    const now = result.sheet.inventory.items.find((i) => i.id === other.id);
    if (other.id !== line.id && other.equipped && now && !now.equipped) changes.push(`${other.name}: equipado → sin equipar`);
  }
  return {
    action: {
      type: intent.type,
      characterId,
      label: `${equip ? "Equipar" : "Desequipar"} ${itemName}`,
      changes,
      itemId: line.id,
      version: inventoryVersion(sheet),
    },
  };
}

/** Aplica una acción confirmada: solo el dueño, solo si los datos no han cambiado desde la propuesta (AC-26). */
export async function applyAction(userId: string, action: AssistantAction): Promise<Result<{ applied: true }>> {
  const found = await loadCharacterFor(userId, action.characterId, "write");
  if (!found) return fail(404, "Personaje no encontrado.");
  if (found.outdated) return fail(409, "Este personaje es de una versión anterior y no se puede cambiar desde el asistente.");
  const spellAction = action.type === "prepareSpell" || action.type === "unprepareSpell";
  const current = spellAction ? spellVersion(found.sheet) : inventoryVersion(found.sheet);
  if (current !== action.version) {
    return fail(409, "El personaje ha cambiado desde la propuesta: no se ha aplicado. Vuelve a pedírselo al asistente.");
  }
  // La operación la arma el servidor con los campos validados; el servicio de la ficha vuelve a comprobarla
  const result = spellAction
    ? await applySpellOperation(userId, action.characterId, {
        op: action.type === "prepareSpell" ? "prepare" : "unprepare", class: action.casterClass, ref: action.spell,
      })
    : await saveInventory(userId, action.characterId, { op: "update", id: action.itemId, equipped: action.type === "equipItem" });
  if (!result.ok) return result;
  return { ok: true, applied: true };
}
