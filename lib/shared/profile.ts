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

/** Experiencia en dos partes: el dato principal («11 años jugando al rol») y el año como dato secundario («Desde 2015»). */
export function experienceOf(since: number, now = new Date()): { main: string; detail: string } {
  const years = now.getFullYear() - since;
  if (years <= 0) return { main: "Empezó a jugar este año", detail: `Desde ${since}` };
  return { main: `${years} ${years === 1 ? "año" : "años"} jugando al rol`, detail: `Desde ${since}` };
}

/** «Juega desde 2015 · 11 años» o «Empezó este año» (texto en una línea). */
export function experienceText(since: number, now = new Date()) {
  const years = now.getFullYear() - since;
  if (years <= 0) return "Empezó a jugar este año";
  return `Juega desde ${since} · ${years} ${years === 1 ? "año" : "años"}`;
}

/** Portada del perfil: un retrato de sus personajes que va rotando, ninguna, una imagen propia (`custom`, que puede ser
    un GIF) o el id de un personaje concreto. */
export type ProfileBanner = "rotate" | "none" | "custom" | string;
export const BANNER_ROTATE = "rotate";
export const BANNER_NONE = "none";
export const BANNER_CUSTOM = "custom";
/** Valor de portada válido (el id de personaje y la imagen propia se comprueban después); lo demás vale «rotar». */
export const bannerOf = (raw: unknown): ProfileBanner =>
  raw === BANNER_NONE || raw === BANNER_CUSTOM || (typeof raw === "string" && /^[a-f0-9]{24}$/.test(raw)) ? (raw as string) : BANNER_ROTATE;

/** Personajes destacados que se pueden elegir como mucho. */
export const MAX_FEATURED = 3;
/** Ids de personajes destacados recibidos («id,id,id»): válidos, sin repetir y como mucho MAX_FEATURED. */
export function featuredOf(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  return [...new Set(raw.split(",").map((s) => s.trim()).filter((s) => /^[a-f0-9]{24}$/.test(s)))].slice(0, MAX_FEATURED);
}

/* Encuadre de la portada: el punto de la imagen que queda a la vista (x, y en %) y el zoom. No recorta la imagen: se
   aplica con CSS (object-position + scale), así vale igual para retratos, imágenes propias y GIF animados (recortar
   un GIF en el navegador perdería la animación). */
export type BannerFocus = { x: number; y: number; zoom: number };
export const DEFAULT_BANNER_FOCUS: BannerFocus = { x: 50, y: 20, zoom: 1 };
export const BANNER_MAX_ZOOM = 3;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Encuadre guardado o recibido, acotado y redondeado; lo que no sea válido toma el valor por defecto. */
export function bannerFocusOf(raw: unknown): BannerFocus {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = typeof v === "string" ? Number(v) : v;
    return typeof n === "number" && Number.isFinite(n) ? clamp(n, min, max) : fallback;
  };
  return {
    x: Math.round(num(r.x, DEFAULT_BANNER_FOCUS.x, 0, 100)),
    y: Math.round(num(r.y, DEFAULT_BANNER_FOCUS.y, 0, 100)),
    zoom: Math.round(num(r.zoom, DEFAULT_BANNER_FOCUS.zoom, 1, BANNER_MAX_ZOOM) * 100) / 100,
  };
}

/** Estilo de la <img> de portada para un encuadre (con `object-cover` y un contenedor con `overflow-hidden`). */
export function bannerImageStyle(f: BannerFocus) {
  const origin = `${f.x}% ${f.y}%`;
  return { objectPosition: origin, transformOrigin: origin, transform: f.zoom > 1 ? `scale(${f.zoom})` : undefined };
}

/* «Ir rotando»: el retrato se elige con una semilla por dueño, visitante y día, así que no cambia al pasar de una
   pestaña del perfil a otra ni al recargar; cambia al día siguiente. Solo se elige entre lo que el visitante ya puede
   ver (lo decide el servidor). */
export function bannerSeed(ownerId: string, viewerId: string, now = new Date()) {
  return `${ownerId}:${viewerId}:${now.toISOString().slice(0, 10)}`;
}

/** Elemento estable para una semilla (FNV-1a): la misma semilla y la misma lista dan siempre el mismo. */
export function stablePick<T>(items: T[], seed: string): T | null {
  if (items.length === 0) return null;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return items[h % items.length];
}

/** «Ver como visitante» en el propio perfil: como alguien que no es tu amigo o como un amigo. */
export type ProfilePreview = "public" | "friend";
export const previewOf = (raw: unknown): ProfilePreview | null => (raw === "public" || raw === "friend" ? raw : null);
