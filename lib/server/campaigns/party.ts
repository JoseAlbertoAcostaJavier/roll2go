import "server-only";
// «Pantalla del DM»: lo que se consulta en la mesa de cada personaje sin abrir su ficha (CA, PV, percepción pasiva,
// CD de conjuros y estados). Reutiliza el cálculo de la ficha (`derive`); solo lee.
import { Character } from "@/lib/models/Character";
import { loadUserCards } from "@/lib/server/account/userCards";
import type { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { loadCharacterFor } from "@/lib/server/characters/characterAccess";
import { derive } from "@/lib/rules/dnd2024/derive";
import { CONDITION_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import type { PartyRow } from "@/lib/shared/campaignViews";
import { characterPortraitUrl } from "@/lib/shared/defaultPortraits";

export type { PartyRow };

type AccessCampaign = Awaited<ReturnType<typeof getCampaignAccess>>["campaign"];

/** Personajes aprobados de la campaña con sus valores de mesa y los participantes que aún no tienen personaje. */
export async function partyOf(campaign: AccessCampaign, viewerId: string) {
  const found = await Character.find({ campaign: campaign._id, campaignStatus: { $ne: "pending" } })
    .select("_id name owner portraitId presetPortrait status")
    .sort({ createdAt: 1 })
    .lean();
  const withChar = new Set(
    (await Character.find({ campaign: campaign._id }).select("owner").lean()).map((c) => String(c.owner)),
  );
  const ownerId = String(campaign.owner);
  const memberIds: string[] = campaign.members.map(String);
  const withoutIds = memberIds.filter((m) => m !== ownerId && !withChar.has(m));
  const cards = await loadUserCards([...found.map((c) => c.owner), ...withoutIds]);

  const rows: PartyRow[] = await Promise.all(
    found.map(async (c) => {
      const base = {
        id: String(c._id),
        name: c.name as string,
        portraitUrl: characterPortraitUrl(c),
        player: cards.get(String(c.owner))?.displayName ?? null,
      };
      try {
        const loaded = await loadCharacterFor(viewerId, String(c._id), "read");
        if (!loaded) return { ...base, stats: null };
        const d = derive(loaded.sheet, loaded.entries);
        const skill = (id: string) => d.skills.find((s) => s.id === id)?.total ?? 0;
        const dcs = d.spells.blocks.map((b) => b.dc);
        const sheet = loaded.sheet;
        return {
          ...base,
          stats: {
            level: d.level,
            hp: d.hp,
            ac: d.ac,
            passivePerception: 10 + skill("perception"),
            passiveInsight: 10 + skill("insight"),
            spellDc: dcs.length ? Math.max(...dcs) : null,
            speed: d.speed,
            conditions: (sheet.conditions ?? []).map((k) => CONDITION_NAMES[k] ?? k),
            exhaustion: sheet.exhaustion ?? 0,
            inspiration: !!sheet.heroicInspiration,
          },
        };
      } catch (err) {
        console.error("No se pudo calcular la ficha para la vista del grupo:", err);
        return { ...base, stats: null };
      }
    }),
  );

  const without = withoutIds.map((id) => cards.get(id)).filter((u) => !!u).map((u) => ({ id: u.id, username: u.username, displayName: u.displayName }));
  return { rows, without };
}
