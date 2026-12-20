// Peticiones a Roll2Go con la clave del enlace. Salen del navegador de quien importa, sin cookies.
import type { Link } from "./link";
import { validateExport, type ReadError, type ReadResult } from "./validate";

/** `outdated`: la ficha es de una versión antigua y su dueño tiene que abrirla en Roll2Go. */
export type FetchError = "unreachable" | "mixedContent" | "badLink" | "outdated" | "tooMany" | "server";
export type CharacterResult = Extract<ReadResult, { ok: true }> | { ok: false; error: FetchError | ReadError; detail?: string };

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const STATUS: Record<number, FetchError> = { 404: "badLink", 409: "outdated", 429: "tooMany" };

// Una página HTTPS no puede pedir a una dirección HTTP, salvo a este mismo ordenador
const isBlocked = (origin: string, page: string) => {
  const url = new URL(origin);
  return page === "https:" && url.protocol === "http:" && !LOCAL.has(url.hostname);
};
const pageProtocol = () => (typeof location === "undefined" ? "http:" : location.protocol);

const post = (link: Link, path: string, doFetch: typeof fetch) => doFetch(`${link.origin}/api/v1/foundry/${path}`, {
  method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ characterId: link.characterId, key: link.key }),
});

export async function fetchCharacter(link: Link, doFetch: typeof fetch = fetch, page = pageProtocol()): Promise<CharacterResult> {
  if (isBlocked(link.origin, page)) return { ok: false, error: "mixedContent" };
  let res: Response;
  try {
    res = await post(link, "character", doFetch);
  } catch {
    return { ok: false, error: "unreachable" };
  }
  if (!res.ok) return { ok: false, error: STATUS[res.status] ?? "server" };
  return validateExport(await res.json().catch(() => null));
}

/** El retrato, o null si no hay o no se puede leer: nunca impide importar. */
export async function fetchPortrait(link: Link, doFetch: typeof fetch = fetch): Promise<Blob | null> {
  try {
    const res = await post(link, "portrait", doFetch);
    const type = res.headers.get("Content-Type") ?? "";
    return res.ok && /^image\/(?:png|jpeg|webp)$/.test(type) ? await res.blob() : null;
  } catch {
    return null;
  }
}
