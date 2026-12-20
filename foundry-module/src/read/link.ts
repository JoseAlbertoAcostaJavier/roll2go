// Enlace de importación de Roll2Go: «<Roll2Go>/characters/<personaje>#foundry=<clave>».
export type Link = { origin: string; characterId: string; key: string };
/** `noKey`: es la dirección de una ficha, pero sin la clave (copiada de la barra del navegador). */
export type LinkError = "empty" | "format" | "noKey";

const PATH = /^\/characters\/([0-9a-f]{24})\/?$/;
const KEY = /^#foundry=([\w-]{22})$/;

export function parseLink(text: string): Link | LinkError {
  const trimmed = text.trim();
  if (!trimmed) return "empty";
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "format";
  }
  const characterId = PATH.exec(url.pathname)?.[1];
  if ((url.protocol !== "http:" && url.protocol !== "https:") || !characterId) return "format";
  const key = KEY.exec(url.hash)?.[1];
  return key ? { origin: url.origin, characterId, key } : "noKey";
}

export const linkText = (l: Link): string => `${l.origin}/characters/${l.characterId}#foundry=${l.key}`;
