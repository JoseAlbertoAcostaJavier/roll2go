// Privacidad y preferencias del perfil de jugador (sin código de servidor: lo usan también los componentes)

/** Quién ve un apartado del perfil. Uno mismo lo ve siempre. */
export type Visibility = "everyone" | "friends" | "nobody";
export const VISIBILITIES: { id: Visibility; label: string }[] = [
  { id: "everyone", label: "Todos" },
  { id: "friends", label: "Solo amigos" },
  { id: "nobody", label: "Solo yo" },
];

export type ProfilePrivacy = { characters: Visibility; friends: Visibility; location: Visibility };
/* Por defecto, los personajes y los amigos solo para amigos (son nuevos en el perfil); la ubicación, para todos (como
   hasta ahora: el usuario ya decidió escribirla). */
export const DEFAULT_PRIVACY: ProfilePrivacy = { characters: "friends", friends: "friends", location: "everyone" };
export const PRIVACY_FIELDS: { id: keyof ProfilePrivacy; label: string }[] = [
  { id: "characters", label: "Mis personajes" },
  { id: "friends", label: "Mis amigos" },
  { id: "location", label: "Mi ubicación" },
];

/** Quién mira el perfil respecto a su dueño. */
export type Viewer = "self" | "friend" | "other";

export const canSee = (v: Visibility, viewer: Viewer) => viewer === "self" || v === "everyone" || (v === "friends" && viewer === "friend");

const isVisibility = (v: unknown): v is Visibility => v === "everyone" || v === "friends" || v === "nobody";

/** Privacidad guardada o recibida, con los valores por defecto en lo que falte o no sea válido. */
export function privacyOf(raw: unknown): ProfilePrivacy {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    characters: isVisibility(r.characters) ? r.characters : DEFAULT_PRIVACY.characters,
    friends: isVisibility(r.friends) ? r.friends : DEFAULT_PRIVACY.friends,
    location: isVisibility(r.location) ? r.location : DEFAULT_PRIVACY.location,
  };
}

/** Primer año que se puede indicar en «Juego desde» (la primera edición de D&D). */
export const FIRST_YEAR = 1974;

/** «Juego desde»: un año válido entre FIRST_YEAR y el actual; null si no se indica o no es válido. */
export function playingSinceOf(raw: unknown, now = new Date()): number | null {
  const n = typeof raw === "string" ? Number(raw.trim()) : raw;
  return typeof n === "number" && Number.isInteger(n) && n >= FIRST_YEAR && n <= now.getFullYear() ? n : null;
}

/** «Juega desde 2015 · 11 años» o «Empezó este año». */
export function experienceText(since: number, now = new Date()) {
  const years = now.getFullYear() - since;
  if (years <= 0) return "Empezó a jugar este año";
  return `Juega desde ${since} · ${years} ${years === 1 ? "año" : "años"}`;
}

/** Portada del perfil: un retrato de sus personajes al azar en cada visita, ninguna, o el id de un personaje concreto. */
export type ProfileBanner = "rotate" | "none" | string;
export const BANNER_ROTATE = "rotate";
export const BANNER_NONE = "none";
/** Valor de portada válido (el id de personaje se comprueba después contra los suyos); lo demás vale «rotar». */
export const bannerOf = (raw: unknown): ProfileBanner =>
  raw === BANNER_NONE || (typeof raw === "string" && /^[a-f0-9]{24}$/.test(raw)) ? (raw as string) : BANNER_ROTATE;
