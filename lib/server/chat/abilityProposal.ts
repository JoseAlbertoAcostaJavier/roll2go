import "server-only";
import { resolveRef, usableBooks } from "@/lib/server/catalog/catalog";
import { parseAssistantDraft } from "@/lib/rules/dnd2024/creation/assistantDraft";
import { asksForAbilities, proposeAbilities, type AbilityProposal } from "@/lib/rules/dnd2024/creation/abilityProposal";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { abilityModifier } from "@/lib/rules/dnd2024/assistantTools";
import type { ClassData } from "@/lib/rules/types";
import type { ResolvedAssistantContext } from "@/lib/server/chat/assistantContext";

/**
 * Propuesta de características para el borrador del creador (D&D 2024), si la pregunta pide repartirlas y el borrador
 * tiene clase y método compatible. La clase se busca solo en los libros que el usuario puede usar (los de la campaña si
 * se adapta a ella), como el resto del borrador.
 */
export async function proposeDraftAbilities(
  userId: string,
  ctx: ResolvedAssistantContext,
  rawDraft: unknown,
  question: string,
): Promise<AbilityProposal | null> {
  if (ctx.systemId !== "dnd-2024" || ctx.character?.stage !== "creation" || !asksForAbilities(question)) return null;
  const draft = rawDraft === undefined ? null : parseAssistantDraft(rawDraft);
  if (!draft?.klass) return null;
  const books = await usableBooks({ userId, systemId: ctx.systemId, campaignId: ctx.campaignId });
  const entry = await resolveRef(draft.klass, books);
  const data = entry?.data as ClassData | null | undefined;
  if (!entry || !data?.primaryAbility) return null;
  return proposeAbilities({ name: entry.nameEs || entry.name, primaryAbility: data.primaryAbility, saves: data.saves ?? [] }, draft.method);
}

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/** Líneas del reparto para el prompt, en orden de prioridad («Fuerza 15 (+2)»). */
export const abilityLines = (p: AbilityProposal) =>
  p.priority.map((a) => `${ABILITY_NAMES[a]} ${p.base[a]} (${sign(abilityModifier(p.base[a]))})`);
