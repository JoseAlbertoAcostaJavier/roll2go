import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { User } from "@/lib/models/User";

/* Comprobar el baneo en cada petición costaría una consulta, así que el resultado se recuerda unos
   segundos por servidor. Al banear se borra al momento en este servidor; en los demás, como mucho
   tarda TTL_MS en notarse. */
const TTL_MS = 30_000;
const MAX_ENTRIES = 5_000;
type SessionState = { banned: boolean; validFrom: number | null };
const cache = new Map<string, SessionState & { until: number }>();
const OPEN: SessionState = { banned: false, validFrom: null };

/* Baneo y, si la hay, la fecha desde la que valen sus sesiones (ms; al cambiar la contraseña se cierran las demás).
   Va en la misma consulta y en la misma caché que el baneo. */
export async function sessionState(userId: string): Promise<SessionState> {
  const hit = cache.get(userId);
  if (hit && hit.until > Date.now()) return hit;
  if (!mongoose.isValidObjectId(userId)) return OPEN;

  try {
    await connectDB();
    const u = await User.findById(userId).select("bannedAt sessionsValidFrom").lean<{ bannedAt?: Date | null; sessionsValidFrom?: Date | null }>();
    const state: SessionState = {
      banned: !!u?.bannedAt,
      validFrom: u?.sessionsValidFrom ? new Date(u.sessionsValidFrom).getTime() : null,
    };
    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(userId, { ...state, until: Date.now() + TTL_MS });
    return state;
  } catch (err) {
    // Si la base de datos falla, no se cierra la sesión a nadie (la petición fallará igualmente)
    console.error("Error al comprobar el baneo:", err);
    return OPEN;
  }
}

export async function isBanned(userId: string) {
  return (await sessionState(userId)).banned;
}

// Tras banear o quitar el baneo (o cerrar las sesiones), para que el cambio se note ya en este servidor
export function forgetBan(userId: string) {
  cache.delete(userId);
}
