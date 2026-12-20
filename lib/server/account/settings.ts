import "server-only";
// Ajustes de la cuenta: lo que muestran las páginas de ajustes y los cambios de PATCH/DELETE /api/account. Quien pide
// el cambio es el propio usuario (sesión) y el límite de peticiones ya se ha comprobado.
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/models/mongodb";
import { User } from "@/lib/models/User";
import { Character } from "@/lib/models/Character";
import { Campaign } from "@/lib/models/Campaign";
import { Book } from "@/lib/models/Book";
import { Friendship } from "@/lib/models/Friendship";
import { forgetBan, sessionsValidNow } from "@/lib/server/auth/ban";
import { deleteUserData } from "@/lib/server/account/accountCleanup";
import { createVerificationToken } from "@/lib/server/auth/verification";
import { sendVerificationEmail } from "@/lib/server/notifications/mail";
import { fail, type Result } from "@/lib/server/result";
import { CAMPAIGN_EMAIL_PREFS, type EmailPrefs } from "@/lib/shared/notificationText";
import { passwordError } from "@/lib/shared/authRules";
import { USERNAME_RULE, type DeletionImpact, type UsernameCheck } from "@/lib/shared/account";
import { privacyOf, BANNER_CUSTOM, BANNER_NONE, BANNER_ROTATE, bannerFocusOf, bannerOf } from "@/lib/shared/profile";
import { system as rpgSystems } from "@/lib/utils/systems";
import { HAS_PORTRAIT, characterPortraitUrl } from "@/lib/shared/defaultPortraits";

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown) => (typeof v === "string" ? v : "");

// Correo actual y, si lo hay, el nuevo pendiente de confirmar (página de la cuenta)
export async function accountEmails(userId: string) {
  await connectDB();
  const u = await User.findById(userId).select("email +pendingEmail").lean();
  return { email: (u?.email ?? "") as string, pendingEmail: (u?.pendingEmail ?? null) as string | null };
}

// Preferencias de correo guardadas (página de notificaciones)
export async function emailPrefsOf(userId: string) {
  await connectDB();
  const u = await User.findById(userId).select("emailPrefs").lean();
  return u?.emailPrefs as EmailPrefs | undefined;
}

// Datos del perfil que se editan en la página del perfil
export async function profileFields(userId: string) {
  await connectDB();
  const u = await User.findById(userId)
    .select("displayName pronouns location bio lookingForGroup favoriteSystems playingSince privacy banner bannerImageId bannerFocus featuredCharacters")
    .lean();
  // Personajes que puede destacar (no los PNJ), los más recientes primero
  const ownCharacters = await Character.find({ owner: userId, status: { $ne: "npc" } })
    .select("name portraitId presetPortrait")
    .sort({ updatedAt: -1 })
    .limit(48)
    .lean();
  const featuredOptions = ownCharacters.map((c) => ({
    id: String(c._id), name: c.name as string, portraitUrl: characterPortraitUrl(c),
  }));
  // Personajes con retrato (subido o del catálogo) que puede elegir como portada (los más recientes)
  const withPortrait = await Character.find({ owner: userId, ...HAS_PORTRAIT })
    .select("name portraitId presetPortrait")
    .sort({ updatedAt: -1 })
    .limit(24)
    .lean();
  const bannerOptions = withPortrait.flatMap((c) => {
    const portraitUrl = characterPortraitUrl(c);
    return portraitUrl ? [{ id: String(c._id), name: c.name as string, portraitUrl }] : [];
  });
  const banner = bannerOf(u?.banner);
  const bannerImageUrl = u?.bannerImageId ? `/api/images/${u.bannerImageId}` : null;
  return {
    displayName: (u?.displayName ?? "") as string,
    pronouns: (u?.pronouns ?? "") as string,
    location: (u?.location ?? "") as string,
    bio: (u?.bio ?? "") as string,
    lookingForGroup: !!u?.lookingForGroup,
    favoriteSystems: ((u?.favoriteSystems ?? []) as string[]).filter((id) => rpgSystems.some((s) => s.id === id)),
    playingSince: typeof u?.playingSince === "number" ? (u.playingSince as number) : null,
    privacy: privacyOf(u?.privacy),
    // Si el personaje elegido ya no está (o no tiene retrato), vuelve a «rotar»
    banner:
      banner === BANNER_ROTATE || banner === BANNER_NONE || bannerOptions.some((o) => o.id === banner) || (banner === BANNER_CUSTOM && bannerImageUrl)
        ? banner
        : BANNER_ROTATE,
    bannerOptions,
    /** Imagen propia de portada ya subida (aunque ahora no esté elegida), o null. */
    bannerImageUrl,
    bannerFocus: bannerFocusOf(u?.bannerFocus),
    // Los que ya no existen (o pasaron a PNJ) se caen solos
    featured: ((u?.featuredCharacters ?? []) as unknown[]).map(String).filter((id) => featuredOptions.some((o) => o.id === id)),
    featuredOptions,
  };
}

/* ¿Puede usar este nombre de usuario? Para comprobarlo en vivo mientras se escribe (el cambio lo vuelve a comprobar).
   Si es el suyo, `current`. */
export async function usernameAvailability(userId: string, raw: string): Promise<UsernameCheck> {
  const username = raw.trim();
  if (!USERNAME_REGEX.test(username)) return { status: "invalid", message: USERNAME_RULE };
  await connectDB();
  const taken = await User.findOne({ usernameLower: username.toLowerCase() }).select("_id").lean<{ _id: unknown }>();
  if (!taken) return { status: "available", message: "Disponible." };
  if (String(taken._id) === userId) return { status: "current", message: "Es tu nombre de usuario actual." };
  return { status: "taken", message: "Ese nombre de usuario ya está en uso." };
}

/* Lo que se borraría con la cuenta, para enseñarlo antes de confirmar: sus personajes, las campañas que dirige (con
   cuántos jugadores tiene cada una, que se quedan sin ella), aquellas en las que juega, sus libros y sus amistades. */
export async function deletionImpact(userId: string): Promise<DeletionImpact> {
  await connectDB();
  const [characters, owned, memberOf, books, friends] = await Promise.all([
    Character.countDocuments({ owner: userId }),
    Campaign.find({ owner: userId }).select("name members").sort({ updatedAt: -1 }).limit(50).lean(),
    Campaign.countDocuments({ members: userId, owner: { $ne: userId } }),
    Book.countDocuments({ owner: userId }),
    Friendship.countDocuments({ status: "accepted", $or: [{ requester: userId }, { recipient: userId }] }),
  ]);
  return {
    characters,
    ownedCampaigns: (owned as { _id: unknown; name: string; members?: unknown[] }[]).map((c) => ({
      id: String(c._id),
      name: c.name,
      // Los jugadores son los miembros que no son el DM
      players: (c.members ?? []).filter((m) => String(m) !== userId).length,
    })),
    memberCampaigns: memberOf,
    books,
    friends,
  };
}

/* Un cambio de PATCH /api/account según `kind` (notifications, username, password o email). Devuelve lo que se
   responde: { username } al cambiar el nombre, { pendingEmail } al pedir el cambio de correo, { sessionsClosed } al
   cambiar la contraseña (se cierran las demás sesiones); si no, nada. */
export async function updateAccount(
  userId: string,
  kind: string,
  body: Record<string, unknown>,
): Promise<Result<{ username?: string; pendingEmail?: string; sessionsClosed?: boolean }>> {
  await connectDB();
  try {
    if (kind === "notifications") {
      const flag = (v: unknown) => v === true;
      const types = (body.campaignTypes ?? {}) as Record<string, unknown>;
      const campaignTypes = Object.fromEntries(CAMPAIGN_EMAIL_PREFS.map(({ key }) => [key, flag(types[key])]));
      await User.updateOne(
        { _id: userId },
        {
          $set: {
            emailPrefs: {
              campaigns: Object.values(campaignTypes).some(Boolean),
              messages: flag(body.messages),
              // Sin el campo, como hasta ahora: el correo incluye el mensaje
              messagePreview: body.messagePreview !== false,
              social: flag(body.social),
              campaignTypes,
            },
          },
        },
      );
      return { ok: true };
    }

    if (kind === "username") {
      const username = str(body.username).trim();
      if (!USERNAME_REGEX.test(username)) {
        return fail(400, USERNAME_RULE);
      }
      const usernameLower = username.toLowerCase();
      if (await User.exists({ usernameLower, _id: { $ne: userId } })) {
        return fail(409, "Ese nombre de usuario ya está en uso.");
      }
      await User.updateOne({ _id: userId }, { $set: { username, usernameLower } });
      return { ok: true, username };
    }

    // Contraseña y correo exigen la contraseña actual
    const user = await User.findById(userId).select("+passwordHash username email");
    if (!user || !(await bcrypt.compare(str(body.currentPassword), user.passwordHash))) {
      return fail(403, "La contraseña actual no es correcta.");
    }

    if (kind === "password") {
      const next = str(body.newPassword);
      // Las mismas reglas que el registro (bytes para bcrypt, contraseñas muy usadas, nombre o correo)
      const invalid = passwordError(next, { username: user.username, email: user.email });
      if (invalid) return fail(400, invalid);
      if (await bcrypt.compare(next, user.passwordHash)) return fail(400, "La contraseña nueva es igual que la actual.");
      // Cierra las demás sesiones: los tokens anteriores a este segundo dejan de valer (la ruta renueva el de esta)
      const sessionsValidFrom = sessionsValidNow();
      await User.updateOne({ _id: user._id }, { $set: { passwordHash: await bcrypt.hash(next, 10), sessionsValidFrom } });
      forgetBan(userId);
      return { ok: true, sessionsClosed: true };
    }

    if (kind === "email") {
      const newEmail = str(body.newEmail).trim().toLowerCase();
      if (!EMAIL_REGEX.test(newEmail) || newEmail.length > 254) return fail(400, "Escribe un correo electrónico válido.");
      if (user.email === newEmail) return fail(400, "Ese ya es tu correo actual.");
      if (await User.exists({ email: newEmail })) return fail(409, "Ya existe una cuenta con ese correo.");

      // El correo no cambia hasta que se pulse el enlace enviado a la dirección NUEVA
      const { token, hash, expires } = createVerificationToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { pendingEmail: newEmail, verifyTokenHash: hash, verifyTokenExpires: expires } },
      );
      try {
        await sendVerificationEmail(newEmail, user.username, token);
      } catch (mailErr) {
        console.error("No se pudo enviar el correo de confirmación:", mailErr);
        await User.updateOne(
          { _id: user._id },
          { $unset: { pendingEmail: "", verifyTokenHash: "", verifyTokenExpires: "" } },
        );
        return fail(502, "No se pudo enviar el correo de confirmación. Inténtalo de nuevo en unos minutos.");
      }
      return { ok: true, pendingEmail: newEmail };
    }

    return fail(400, "Acción no válida.");
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return fail(409, "Ese dato ya está en uso.");
    console.error("Error al actualizar la cuenta:", err);
    return fail(500, "No se pudo guardar el cambio. Inténtalo de nuevo.");
  }
}

// Borrar la cuenta: exige la contraseña y escribir el nombre de usuario
export async function deleteAccount(userId: string, password: string, confirmUsername: string): Promise<Result> {
  await connectDB();
  const user = await User.findById(userId).select("+passwordHash username");
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return fail(403, "La contraseña no es correcta.");
  }
  if (confirmUsername.trim() !== user.username) return fail(400, "El nombre de usuario escrito no coincide.");

  try {
    await deleteUserData(userId);
    forgetBan(userId); // sus tokens dejan de valer ya en este servidor (en los demás, al caducar la caché)
    return { ok: true };
  } catch (err) {
    console.error("Error al borrar la cuenta:", err);
    return fail(500, "No se pudo borrar la cuenta. Inténtalo de nuevo.");
  }
}
