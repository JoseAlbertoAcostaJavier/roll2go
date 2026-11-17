import "server-only";
// Inicio de sesión y registro con usuario (o correo) y contraseña. Las rutas validan la entrada y ponen la cookie.
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/models/mongodb";
import { BannedEmail } from "@/lib/models/BannedEmail";
import { User } from "@/lib/models/User";
import { createVerificationToken } from "@/lib/server/auth/verification";
import { sendAccountExistsEmail, sendVerificationEmail } from "@/lib/server/notifications/mail";
import { fail, invalid, type Failure, type Result } from "@/lib/server/result";
import { USERNAME_RULE, type UsernameCheck } from "@/lib/shared/account";
import { SIGN_IN_FAILED, USERNAME_REGEX } from "@/lib/shared/authRules";

// Hash falso: se compara igualmente cuando el usuario no existe, para que la
// respuesta tarde lo mismo y no se pueda averiguar qué cuentas existen.
// El coste (10) tiene que ser el mismo que el del registro.
const DUMMY_HASH = bcrypt.hashSync("no-existe", 10);

// Cuenta baneada o sin verificar: la respuesta lleva un código (y el correo, para pedir otro enlace)
export type SignInRefusal = {
  ok: false;
  status: 403;
  body: { error: string; code: "banned" } | { error: string; code: "unverified"; email: string };
};

export async function signIn(
  identifier: string,
  password: string,
): Promise<Result<{ id: string; username: string }> | SignInRefusal> {
  try {
    await connectDB();

    // Si lleva "@" es un correo; si no, un nombre de usuario. passwordHash no se devuelve por defecto, así que se pide.
    const isEmail = identifier.includes("@");
    const user = await User.findOne(
      isEmail ? { email: identifier.toLowerCase() } : { usernameLower: identifier.toLowerCase() },
    ).select("+passwordHash");

    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // Mensaje genérico a propósito: no se dice si falló el usuario o la contraseña
    if (!user || !ok) return fail(401, SIGN_IN_FAILED);

    // Cuenta baneada: solo se avisa tras acertar la contraseña, para no revelar qué cuentas lo están
    if (user.bannedAt) {
      return {
        ok: false,
        status: 403,
        body: {
          error: user.banReason
            ? `Tu cuenta ha sido suspendida de forma permanente. Motivo: ${user.banReason}`
            : "Tu cuenta ha sido suspendida de forma permanente.",
          code: "banned",
        },
      };
    }
    // Si el usuario no está verificado, no se le permite iniciar sesión
    if (!user.verified) {
      return {
        ok: false,
        status: 403,
        body: { error: "Tu cuenta aún no está verificada. Revisa tu correo.", code: "unverified", email: user.email },
      };
    }

    return { ok: true, id: user._id.toString(), username: user.username };
  } catch (err) {
    console.error("Error al iniciar sesión:", err);
    return fail(500, "No se pudo iniciar sesión. Inténtalo de nuevo.");
  }
}

// El nombre de usuario es público (sale en perfiles y campañas), así que sí se dice que está ocupado
const USERNAME_TAKEN = "Ese nombre de usuario ya está en uso.";
const usernameTaken = (): Failure => invalid({ username: USERNAME_TAKEN }, 409);

/* ¿Está libre este nombre de usuario? Para comprobarlo mientras se escribe en el registro, sin sesión. El correo no
   tiene una comprobación equivalente a propósito: sería una forma de averiguar quién tiene cuenta. */
export async function signUpUsernameCheck(raw: string): Promise<UsernameCheck> {
  const username = raw.trim();
  if (!USERNAME_REGEX.test(username)) return { status: "invalid", message: USERNAME_RULE };
  await connectDB();
  const taken = await User.exists({ usernameLower: username.toLowerCase() });
  return taken ? { status: "taken", message: USERNAME_TAKEN } : { status: "available", message: "Disponible." };
}

/* Crea la cuenta sin verificar y envía el correo de verificación. Si el correo no sale, se deshace el registro para
   que pueda volver a intentarlo con el mismo nombre y correo. La entrada ya viene validada.

   Anti-enumeración: si el correo ya tiene cuenta, la respuesta es la misma que la de un registro correcto ({ ok: true })
   y a ese correo le llega un aviso con enlaces para iniciar sesión o recuperar la contraseña. Así el registro no
   confirma a un tercero qué correos están dados de alta, igual que ya hacía la recuperación de contraseña. */
export async function registerUser(input: { username: string; email: string; password: string }): Promise<Result> {
  const { username, email, password } = input;
  try {
    await connectDB();
    const usernameLower = username.toLowerCase();

    // Un correo baneado no puede crear otra cuenta
    if (await BannedEmail.exists({ email })) {
      return invalid({ email: "Este correo no puede usarse para registrarse en Roll2Go." }, 403);
    }

    if (await User.exists({ usernameLower })) return usernameTaken();

    // Contraseña con coste 10. Se calcula también cuando el correo ya existe, para que las dos respuestas tarden igual.
    const passwordHash = await bcrypt.hash(password, 10);

    const owner = await User.findOne({ email }).select("username email");
    if (owner) {
      try {
        await sendAccountExistsEmail(owner.email, owner.username);
      } catch (mailErr) {
        // No se avisa al cliente: un error distinto delataría que la cuenta existe
        console.error("No se pudo enviar el aviso de cuenta existente:", mailErr);
      }
      return { ok: true };
    }

    // Verified es falso por defecto; el token de verificación se guarda en la cuenta.
    const newUser = new User({ username, usernameLower, email, passwordHash });
    const { token, hash, expires } = createVerificationToken();
    newUser.verifyTokenHash = hash;
    newUser.verifyTokenExpires = expires;
    await newUser.save();

    try {
      await sendVerificationEmail(newUser.email, newUser.username, token);
    } catch (mailErr) {
      console.error("No se pudo enviar el correo de verificación:", mailErr);
      await User.deleteOne({ _id: newUser._id });
      return fail(502, "No se pudo enviar el correo de verificación. Inténtalo de nuevo en unos minutos.");
    }
    return { ok: true };
  } catch (err) {
    // 11000 significa clave duplicada en MongoDB: dos registros a la vez con el mismo nombre o correo
    if ((err as { code?: number }).code === 11000) {
      const key = (err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
      return key.email ? { ok: true } : usernameTaken();
    }
    console.error("Error en el registro:", err);
    return fail(500, "No se pudo crear la cuenta. Inténtalo de nuevo.");
  }
}
