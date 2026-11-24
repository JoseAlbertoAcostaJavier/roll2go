import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { User } from "@/lib/models/User";

/* Comprobar el baneo en cada petición costaría una consulta, así que el resultado se recuerda unos
   segundos por servidor. Al banear se borra al momento en este servidor; en los demás, como mucho
   tarda TTL_MS en notarse. */
const TTL_MS = 30_000;
const MAX_ENTRIES = 5_000;
/* `missing`: la cuenta no existe (se ha borrado, o el id no es válido). Sus tokens no valen aunque la firma sea buena. */
type SessionState = { banned: boolean; validFrom: number | null; missing?: boolean };
const cache = new Map<string, SessionState & { until: number }>();
const OPEN: SessionState = { banned: false, validFrom: null };
const MISSING: SessionState = { banned: false, validFrom: null, missing: true };

/* Baneo y, si la hay, la fecha desde la que valen sus sesiones (ms; al cambiar la contraseña se cierran las demás).
   Va en la misma consulta y en la misma caché que el baneo. */
export async function sessionState(userId: string): Promise<SessionState> {
  const hit = cache.get(userId);
  if (hit && hit.until > Date.now()) return hit;
  if (!mongoose.isValidObjectId(userId)) return MISSING;

  try {
    await connectDB();
    const u = await User.findById(userId).select("bannedAt sessionsValidFrom").lean<{ bannedAt?: Date | null; sessionsValidFrom?: Date | null }>();
    const state: SessionState = u
      ? { banned: !!u.bannedAt, validFrom: u.sessionsValidFrom ? new Date(u.sessionsValidFrom).getTime() : null }
      : MISSING;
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

// Tras banear o quitar el baneo (o cerrar las sesiones, o borrar la cuenta), para que el cambio se note ya en este servidor
export function forgetBan(userId: string) {
  cache.delete(userId);
}

/* Valor de `sessionsValidFrom` para cerrar las sesiones abiertas: los tokens anteriores a este segundo dejan de valer
   (el `iat` de los tokens va en segundos exactos). Lo usan el cambio de contraseña y la recuperación. */
export function sessionsValidNow() {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}
