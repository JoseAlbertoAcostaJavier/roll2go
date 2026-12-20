import "server-only";
// Perfil público (nombre visible, pronombres, ubicación, biografía y foto) y libros que el usuario dice tener
import { connectDB } from "@/lib/models/mongodb";
import { CampaignImage } from "@/lib/models/CampaignImage";
import { User } from "@/lib/models/User";
import { storeImage, type NewImage } from "@/lib/server/campaigns/campaignInput";
import { officialBookIds } from "@/lib/server/catalog/books";
import { fail, type Result } from "@/lib/server/result";

import { BANNER_CUSTOM, BANNER_NONE, BANNER_ROTATE, type BannerFocus, type ProfilePrivacy } from "@/lib/shared/profile";
import { Character } from "@/lib/models/Character";
import { HAS_PORTRAIT } from "@/lib/shared/defaultPortraits";

/** Lo que se edita del perfil (ya validado). Las preferencias y la privacidad, si vienen, también se guardan. */
export type ProfileInput = {
  displayName: string;
  pronouns: string;
  location: string;
  bio: string;
  lookingForGroup?: boolean;
  favoriteSystems?: string[];
  playingSince?: number | null;
  privacy?: ProfilePrivacy;
  /** Portada (`bannerOf`): un id de personaje solo vale si es suyo y tiene retrato; «custom», si tiene imagen propia. */
  banner?: string;
  /** Encuadre de la portada (ya acotado con `bannerFocusOf`). */
  bannerFocus?: BannerFocus;
  /** Personajes destacados (ya acotados con `featuredOf`): deben ser suyos y no PNJ. */
  featuredCharacters?: string[];
};

/** Cambios en la imagen propia de portada: una nueva (sustituye a la anterior) o quitarla. */
export type BannerImageChange = { image?: NewImage & { animated: boolean }; remove?: boolean };

/* Guarda el perfil (ya validado). Con `newAvatar` sustituye la foto; con `removeAvatar`, la quita. La foto antigua se
   borra después de guardar; si el guardado falla, se borra la nueva. */
export async function updateProfile(
  userId: string,
  fields: ProfileInput,
  newAvatar: NewImage | undefined,
  removeAvatar: boolean,
  bannerImage: BannerImageChange = {},
): Promise<Result> {
  await connectDB();
  const user = await User.findById(userId).select("avatarId bannerImageId");
  if (!user) return fail(401, "Inicia sesión.");

  const { displayName, pronouns, location, bio } = fields;
  const set: Record<string, unknown> = {
    displayName,
    displayNameLower: displayName.toLowerCase(),
    pronouns,
    location,
    bio,
  };
  if (fields.lookingForGroup !== undefined) set.lookingForGroup = fields.lookingForGroup;
  if (fields.favoriteSystems !== undefined) set.favoriteSystems = fields.favoriteSystems;
  if (fields.playingSince !== undefined) set.playingSince = fields.playingSince;
  if (fields.privacy !== undefined) set.privacy = fields.privacy;
  if (fields.bannerFocus !== undefined) set.bannerFocus = fields.bannerFocus;
  // Imagen propia: con una nueva o con la que ya tiene (si no la está quitando)
  const hasCustom = !!bannerImage.image || (!!user.bannerImageId && !bannerImage.remove);
  if (fields.banner === BANNER_CUSTOM && !hasCustom) return fail(400, "Sube una imagen para usarla como portada.");
  if (fields.banner !== undefined && fields.banner !== BANNER_CUSTOM) {
    if (fields.banner !== BANNER_ROTATE && fields.banner !== BANNER_NONE) {
      const own = await Character.exists({ _id: fields.banner, owner: userId, ...HAS_PORTRAIT });
      if (!own) return fail(400, "Elige como portada uno de tus personajes con retrato.");
    }
  }
  if (fields.banner !== undefined) set.banner = fields.banner;
  if (fields.featuredCharacters !== undefined) {
    const ids = fields.featuredCharacters;
    const own = ids.length ? await Character.countDocuments({ _id: { $in: ids }, owner: userId, status: { $ne: "npc" } }) : 0;
    if (own !== ids.length) return fail(400, "Elige como destacados solo personajes tuyos.");
    set.featuredCharacters = ids;
  }
  const unset: Record<string, ""> = {};
  let createdId: unknown;
  let createdBanner: unknown;
  let oldAvatar: unknown;
  let oldBanner: unknown;

  try {
    if (bannerImage.image) {
      const { animated, ...img } = bannerImage.image;
      createdBanner = await storeImage(img, userId);
      oldBanner = user.bannerImageId;
      set.bannerImageId = createdBanner;
      set.bannerAnimated = animated;
    } else if (bannerImage.remove && user.bannerImageId) {
      oldBanner = user.bannerImageId;
      unset.bannerImageId = "";
      set.bannerAnimated = false;
    }
    if (newAvatar) {
      createdId = await storeImage(newAvatar, userId);
      oldAvatar = user.avatarId;
      set.avatarId = createdId;
    } else if (removeAvatar && user.avatarId) {
      oldAvatar = user.avatarId;
      unset.avatarId = "";
    }
    await User.updateOne({ _id: user._id }, Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set });
  } catch (err) {
    if (createdId) await CampaignImage.deleteOne({ _id: createdId });
    if (createdBanner) await CampaignImage.deleteOne({ _id: createdBanner });
    console.error("Error al guardar el perfil:", err);
    return fail(500, "No se pudo guardar el perfil. Inténtalo de nuevo.");
  }

  for (const old of [oldAvatar, oldBanner]) {
    if (!old) continue;
    try {
      await CampaignImage.deleteOne({ _id: old });
    } catch (err) {
      console.error("No se pudo borrar la imagen antigua:", err);
    }
  }
  return { ok: true };
}

// «Buscando grupo» desde Social, sin tocar el resto del perfil
export async function setLookingForGroup(userId: string, value: boolean) {
  await connectDB();
  await User.updateOne({ _id: userId }, { $set: { lookingForGroup: value } });
}

// Ids de los libros oficiales que el usuario tiene
export async function ownedBooksOf(userId: string): Promise<string[]> {
  await connectDB();
  const me = await User.findById(userId).select("ownedBooks").lean();
  return me?.ownedBooks ?? [];
}

// Sustituye la lista de libros del usuario. Solo se guardan ids de libros oficiales existentes; devuelve la lista.
export async function setOwnedBooks(userId: string, requested: string[]): Promise<string[]> {
  const ownedBooks = await officialBookIds(requested);
  await connectDB();
  await User.updateOne({ _id: userId }, { $set: { ownedBooks } });
  return ownedBooks;
}
