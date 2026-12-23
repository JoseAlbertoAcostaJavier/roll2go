import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Campaign } from "@/lib/models/Campaign";
import { Character } from "@/lib/models/Character";
import { HomebrewEntry } from "@/lib/models/HomebrewEntry";
import { homebrewVisibleTo } from "@/lib/server/campaigns/campaignContext";
import { booksByIds, sharedBooksOf } from "@/lib/server/catalog/books";
import { NotFoundError, getEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { classesOf } from "@/lib/rules/dnd2024/sheet/upgrade";
import { speciesLabel } from "@/lib/rules/dnd2024/sheet/labels";
import { spellSummary } from "@/lib/rules/dnd2024/spells/spellText";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { SpellData } from "@/lib/rules/types";
import { refDetailLabel, type CampaignPanelInfo, type LinkableData, type RefDetail } from "@/lib/shared/assistantPanel";
import { characterPortraitUrl } from "@/lib/shared/defaultPortraits";

/* Datos de presentación del panel del Asistente de Rol: la tarjeta del contexto, lo que se puede vincular en el modo
   general y los detalles de las referencias. Nada de esto autoriza preguntas: el servidor vuelve a decidir el contexto
   en /api/chat. Pero sí se comprueba aquí el acceso, para no enseñar nombres de lo que no es del usuario. */

type SheetLite = {
  species?: { name?: string };
  lineage?: { name?: string } | null;
  classes?: Parameters<typeof classesOf>[0]["classes"];
  classesSummary?: Parameters<typeof classesOf>[0]["classesSummary"];
};

/** «Enano · Guerrero · Nivel 1» de una hoja guardada (vacío si aún no tiene especie ni clase). */
export function characterLine(sheet: SheetLite | undefined | null): string {
  const s = sheet ?? {};
  const classes = classesOf(s).filter((k) => k.class?.name);
  const level = classes.reduce((sum, k) => sum + (k.level ?? 0), 0);
  const parts = [
    s.species?.name ? speciesLabel(s.species.name, s.lineage?.name) : "",
    classes.map((k) => k.class.name).join(" / "),
    level > 0 ? `Nivel ${level}` : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

const oid = (id: string) => new mongoose.Types.ObjectId(id);

/** Personajes propios y campañas de las que es miembro, para «Vincular personaje» y «Vincular campaña». */
export async function listLinkable(userId: string): Promise<LinkableData> {
  if (!mongoose.isValidObjectId(userId)) return { characters: [], campaigns: [] };
  await connectDB();
  const [characters, campaigns] = await Promise.all([
    Character.find({ owner: oid(userId) })
      .select("name systemId status portraitId presetPortrait updatedAt sheet.species sheet.lineage sheet.classes sheet.classesSummary")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean<{ _id: unknown; name: string; systemId: string; status?: string; portraitId?: unknown; presetPortrait?: string; sheet?: SheetLite }[]>(),
    Campaign.find({ members: oid(userId), status: "active" })
      .select("name systemId owner imageId")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean<{ _id: unknown; name: string; systemId: string; owner: unknown; imageId?: unknown }[]>(),
  ]);
  return {
    characters: characters.map((c) => ({
      id: String(c._id),
      name: c.name,
      systemId: c.systemId,
      summary: characterLine(c.sheet),
      portraitUrl: characterPortraitUrl(c),
    })),
    campaigns: campaigns.map((c) => ({
      id: String(c._id),
      name: c.name,
      systemId: c.systemId,
      role: String(c.owner) === userId ? "dm" : "player",
      imageUrl: c.imageId ? `/api/images/${c.imageId}` : null,
    })),
  };
}

/**
 * Libros y homebrew de una campaña para la tarjeta del panel (null si el usuario no es miembro). El homebrew solo
 * cuenta lo que ese usuario puede ver (los jugadores, sin las entradas «solo DM»).
 */
export async function campaignPanelInfo(userId: string, campaignId: string): Promise<CampaignPanelInfo | null> {
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(campaignId)) return null;
  await connectDB();
  const c = await Campaign.findOne({ _id: oid(campaignId), members: oid(userId) })
    .select("restrictBooks allowedBooks sharedBooks systemId owner imageId")
    .lean<{ restrictBooks?: boolean; allowedBooks?: unknown[]; sharedBooks?: unknown[]; systemId: string; owner: unknown; imageId?: unknown }>();
  if (!c) return null;
  const isDm = String(c.owner) === userId;
  const [allowed, shared, homebrew] = await Promise.all([
    c.restrictBooks ? booksByIds((c.allowedBooks ?? []).map(String)) : Promise.resolve([]),
    c.sharedBooks?.length ? sharedBooksOf(c) : Promise.resolve([]),
    HomebrewEntry.countDocuments({ campaign: oid(campaignId), ...(isDm ? {} : homebrewVisibleTo(oid(userId))) }),
  ]);
  return {
    restricted: !!c.restrictBooks,
    books: [...new Map([...allowed, ...shared].map((b) => [b.id, b])).values()].map((b) => ({ id: b.id, label: b.key || b.name, name: b.name })),
    homebrew: homebrew > 0,
    imageUrl: c.imageId ? `/api/images/${c.imageId}` : null,
  };
}

const MAX_REF_DETAILS = 12;
const MAX_SUMMARY = 140;

/**
 * Detalles de las referencias de una respuesta para sus tarjetas: tipo y nivel, sigla del libro y una línea de resumen.
 * Se vuelve a comprobar que el usuario puede usar cada libro (con los de la campaña, si la hay): las que ya no puede
 * usar no se devuelven (la tarjeta se queda sin detalle, como en la vista previa).
 */
export async function refDetails(
  userId: string | null,
  refs: { book: string; key: string; kind: string }[],
  campaignId?: string,
): Promise<RefDetail[]> {
  const wanted = refs.filter((r) => mongoose.isValidObjectId(r.book) && typeof r.key === "string" && r.key.length <= 200).slice(0, MAX_REF_DETAILS);
  if (!wanted.length) return [];
  const books = await booksByIds([...new Set(wanted.map((r) => r.book))]);
  const bySystem = new Map<string, string[]>();
  for (const b of books) bySystem.set(b.systemId, [...(bySystem.get(b.systemId) ?? []), b.id]);
  const allowed = new Set<string>();
  for (const systemId of bySystem.keys()) {
    try {
      for (const id of await usableBooks({ userId, systemId, campaignId })) allowed.add(id);
    } catch (e) {
      if (!(e instanceof NotFoundError)) throw e;
    }
  }
  const usable = wanted.filter((r) => allowed.has(r.book));
  if (!usable.length) return [];
  const entries = await getEntries(usable.map((r) => ({ book: r.book, key: r.key })));
  const label = new Map(books.map((b) => [b.id, b.key || b.name]));
  const kindOf = new Map(usable.map((r) => [refKey({ book: r.book, key: r.key }), r.kind]));
  return entries.map((e) => {
    const kind = kindOf.get(refKey(e.ref)) ?? "";
    const spell = kind === "spell" ? (e.data as SpellData | null) : null;
    // Solo en español (sin traducción, la tarjeta se queda sin resumen) y sin la viñeta inicial de las listas
    const text = spellSummary(e.descriptionEs || "").replace(/^[-•*]\s+/, "");
    return {
      book: e.ref.book,
      key: e.ref.key,
      detail: refDetailLabel(kind, label.get(e.ref.book) ?? e.bookName, spell?.level),
      summary: text.length <= MAX_SUMMARY ? text : `${text.slice(0, MAX_SUMMARY - 1).trimEnd()}…`,
    };
  });
}
