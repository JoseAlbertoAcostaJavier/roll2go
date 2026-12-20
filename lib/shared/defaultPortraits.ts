/* Catálogo de retratos predefinidos: en el creador y en la edición del personaje, junto a «Subir imagen», se puede
   elegir uno de estos en lugar de subir uno propio (como «Manage Portrait» de D&D Beyond), filtrando por especie.

   Para añadir retratos basta con dejar los archivos (PNG, WebP o JPG) en la carpeta de su especie, dentro de
   `public/assets/default-portraits/`: el catálogo lee las carpetas solo (lib/server/characters/portraitCatalog.ts).
   Cuadrados o casi, unos 512 × 512 px o más, con la cara centrada en la mitad superior: se muestran recortados en
   cuadrado y en círculo. Las carpetas son las especies del SRD (abajo, `PORTRAIT_CATEGORIES`) y `misc` para el resto.
   Una carpeta con otro nombre se ignora; una carpeta vacía no sale en el filtro.

   El personaje guarda la ruta del archivo («elf/elf-1.png», en `presetPortrait`). No renombres ni borres un archivo
   ya en uso: los personajes que lo eligieron se quedarían sin imagen. */

/** Carpetas del catálogo, en el orden del filtro: especies del SRD 5.2 (identificador en inglés) y Miscelánea. */
export const PORTRAIT_CATEGORIES = [
  { id: "dragonborn", label: "Dracónido" },
  { id: "dwarf", label: "Enano" },
  { id: "elf", label: "Elfo" },
  { id: "gnome", label: "Gnomo" },
  { id: "goliath", label: "Goliat" },
  { id: "halfling", label: "Mediano" },
  { id: "human", label: "Humano" },
  { id: "orc", label: "Orco" },
  { id: "tiefling", label: "Tiefling" },
  { id: "misc", label: "Miscelánea" },
] as const;

export type PortraitCategoryId = (typeof PORTRAIT_CATEGORIES)[number]["id"];

/** Una especie del catálogo con sus retratos (rutas «elf/elf-1.png»), solo si tiene alguno. */
export type PortraitGroup = { id: PortraitCategoryId; label: string; files: string[] };

const DIR = "/assets/default-portraits/";
// «carpeta/archivo.ext»: sin «..», sin barras de más; así una ruta guardada nunca sale de la carpeta del catálogo
const SAFE_PATH = /^[a-z-]+\/[\w-]+(?:\.[\w-]+)*\.(?:png|webp|jpe?g)$/i;

export const defaultPortraitSrc = (file: string) => `${DIR}${file}`;

/** La ruta tiene la forma de un retrato del catálogo (carpeta conocida + archivo de imagen). */
export function isPortraitPath(file: unknown): file is string {
  if (typeof file !== "string" || !SAFE_PATH.test(file)) return false;
  const folder = file.slice(0, file.indexOf("/"));
  return PORTRAIT_CATEGORIES.some((c) => c.id === folder);
}

/** Filtro de Mongo: personajes con retrato, subido o elegido del catálogo (la portada del perfil puede ser cualquiera). */
export const HAS_PORTRAIT = {
  $or: [{ portraitId: { $exists: true, $ne: null } }, { presetPortrait: { $type: "string", $ne: "" } }],
};

/** URL del retrato de un personaje: el subido manda; si no, el elegido del catálogo; si no, ninguno. */
export function characterPortraitUrl(c: { portraitId?: unknown; presetPortrait?: unknown }): string | null {
  if (c.portraitId) return `/api/images/${String(c.portraitId)}`;
  return isPortraitPath(c.presetPortrait) ? defaultPortraitSrc(c.presetPortrait) : null;
}

/** URL de la ilustración de un personaje: la subida manda; si no, la del catálogo; si no, ninguna. */
export function characterImageUrl(c: { imageId?: unknown; presetImage?: unknown }): string | null {
  if (c.imageId) return `/api/images/${String(c.imageId)}`;
  return isPortraitPath(c.presetImage) ? defaultPortraitSrc(c.presetImage) : null;
}

/** Categoría que corresponde a la especie del personaje: la suya o la de su especie base («sea-elf» → «elf»). */
export function portraitCategoryOf(species: string | null | undefined): PortraitCategoryId | null {
  const id = species?.trim().toLowerCase();
  if (!id) return null;
  const match = PORTRAIT_CATEGORIES.find((c) => c.id !== "misc" && (id === c.id || id.endsWith(`-${c.id}`)));
  return match?.id ?? null;
}
