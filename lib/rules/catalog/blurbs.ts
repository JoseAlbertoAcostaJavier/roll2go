// Textos propios de presentación de especies y clases (lib/rules/i18n/es-blurbs.json): originales de Roll2Go, no traducciones.
// Por nombre inglés en minúsculas, para que una especie o clase repetida en varios libros comparta texto. Módulo puro.
import blurbs from "@/lib/rules/i18n/es-blurbs.json";

export type Blurb = { card: string; intro?: string };
const TEXTS = blurbs as { species: Record<string, Blurb>; classes: Record<string, Blurb> };

/** El texto propio de una especie o clase por su nombre inglés; null si no tiene. */
export function blurbFor(kind: "species" | "class", name: string): Blurb | null {
  const list = kind === "species" ? TEXTS.species : TEXTS.classes;
  return list[name.trim().toLowerCase()] ?? null;
}

export const BLURB_LIMITS = { card: 200, intro: 700 } as const;
