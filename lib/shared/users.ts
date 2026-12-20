// Tipos de usuario compartidos entre servidor y componentes (sin código de servidor)
import type { BannerFocus, ProfilePreview, ProfilePrivacy, Viewer } from "./profile";

export type UserCard = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type Relation = "none" | "friend" | "outgoing" | "incoming";

/** Personaje en la galería de un perfil: lo que se ve en su tarjeta (la ficha solo la abre quien tiene acceso). */
export type ProfileCharacter = {
  id: string;
  name: string;
  portraitUrl: string | null;
  species: string;
  classes: { name: string; level: number; icon: string | null }[];
  systemName: string;
  status: "active" | "retired" | "dead" | "npc";
};

/* Perfil de un jugador tal como lo ve `viewer`: lo que su privacidad no deja ver llega como null (la ubicación, los
   contadores y las listas), así nunca sale de servidor. */
export type ProfilePage = {
  id: string;
  username: string;
  displayName: string;
  pronouns: string;
  location: string | null;
  bio: string;
  avatarUrl: string | null;
  memberSince: string;
  lookingForGroup: boolean;
  favoriteSystems: { id: string; name: string }[];
  playingSince: number | null;
  viewer: Viewer;
  /** Relación del que mira con el dueño (para las acciones sociales) y bloqueos en cada sentido. */
  relation: Relation;
  blockedByMe: boolean;
  blockedByThem: boolean;
  /** Solo para el dueño, para recordarle quién ve cada apartado. */
  privacy: ProfilePrivacy | null;
  friendCount: number | null;
  characterCount: number | null;
  characters: ProfileCharacter[] | null;
  /** Personajes destacados por el dueño, en su orden (null si no puede ver sus personajes; [] si no eligió). */
  featured: ProfileCharacter[] | null;
  friends: UserCard[] | null;
  /** Portada del perfil (ver `ProfileBanner`): un retrato de personaje o la imagen propia, o null sin portada. */
  bannerUrl: string | null;
  /** Encuadre de la portada (`bannerImageStyle`). */
  bannerFocus: BannerFocus;
  /** La portada es un GIF propio: con «reducir movimiento» no se muestra. */
  bannerAnimated: boolean;
  /** El dueño viendo su perfil como lo vería un visitante (`viewer` y `relation` son los simulados). */
  preview: ProfilePreview | null;
};
