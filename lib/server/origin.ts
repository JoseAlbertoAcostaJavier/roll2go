import "server-only";
import type { NextRequest } from "next/server";

const HOST = /^[\w.-]+(?::\d+)?$|^\[[\da-f:]+\](?::\d+)?$/i;

/** Dirección pública de Roll2Go para quien hace la petición. `nextUrl.origin` da la interna («localhost») aunque se entre por
 *  la IP de una red privada. */
export function requestOrigin(req: NextRequest): string {
  const first = (name: string) => req.headers.get(name)?.split(",")[0].trim() ?? "";
  const host = [first("x-forwarded-host"), first("host")].find((h) => HOST.test(h));
  if (!host) return req.nextUrl.origin;
  const proto = first("x-forwarded-proto");
  return `${proto === "http" || proto === "https" ? proto : req.nextUrl.protocol.replace(":", "")}://${host}`;
}
