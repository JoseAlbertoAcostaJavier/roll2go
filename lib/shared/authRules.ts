// Reglas del registro y del inicio de sesión, compartidas entre el formulario y el servidor (sin código de servidor).
import { USERNAME_RULE } from "@/lib/shared/account";

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX = 254;

export const PASSWORD_MIN = 8;
// bcrypt solo usa los primeros 72 bytes: es un límite técnico, no una regla de complejidad
export const PASSWORD_MAX_BYTES = 72;

/** Mensaje único cuando no se puede iniciar sesión: no dice si falló el usuario o la contraseña. */
export const SIGN_IN_FAILED = "No hemos podido iniciar sesión. Comprueba tus credenciales e inténtalo de nuevo.";

/** Ayuda bajo el campo de contraseña del registro. */
export const PASSWORD_HINT =
  "Al menos 8 caracteres. Una frase de varias palabras es fácil de recordar y difícil de adivinar.";

/* Contraseñas tan repetidas que se prueban las primeras en cualquier ataque. No hay reglas de mayúsculas, números ni
   símbolos: la longitud protege más y no castiga las frases largas. */
const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "password", "password1",
  "contraseña", "contrasena", "qwertyui", "qwerty123", "asdfghjk", "iloveyou", "abcd1234", "12341234",
  "roll2go", "roll2go1", "roll2go123",
]);

export type SignUpField = "username" | "email" | "password" | "confirm";
export type SignUpErrors = Partial<Record<SignUpField, string>>;

const byteLength = (s: string) => new TextEncoder().encode(s).length;

export function usernameError(raw: string): string | undefined {
  return USERNAME_REGEX.test(raw.trim()) ? undefined : USERNAME_RULE;
}

export function emailError(raw: string): string | undefined {
  const email = raw.trim();
  return EMAIL_REGEX.test(email) && email.length <= EMAIL_MAX ? undefined : "Escribe un correo válido (nombre@dominio.com).";
}

/** Error de la contraseña nueva, o undefined si vale. Compara con el usuario y el correo si se conocen. */
export function passwordError(password: string, context: { username?: string; email?: string } = {}): string | undefined {
  if (password.length < PASSWORD_MIN) return `Usa al menos ${PASSWORD_MIN} caracteres.`;
  if (byteLength(password) > PASSWORD_MAX_BYTES) return "Es demasiado larga: usa como mucho 72 caracteres (menos si lleva tildes o emojis).";
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return "Es una de las contraseñas más usadas. Elige otra.";
  const name = context.username?.trim().toLowerCase();
  const email = context.email?.trim().toLowerCase();
  if ((name && lower === name) || (email && (lower === email || lower === email.split("@")[0]))) {
    return "No uses tu nombre de usuario ni tu correo como contraseña.";
  }
  return undefined;
}

export function confirmError(password: string, confirm: string): string | undefined {
  return confirm === password ? undefined : "Las contraseñas no coinciden.";
}

/** Valida todo el formulario de registro: lo usan el formulario al enviar y la ruta del servidor. */
export function validateSignUp(input: { username: string; email: string; password: string; confirm?: string }): SignUpErrors {
  const errors: SignUpErrors = {};
  const u = usernameError(input.username);
  const e = emailError(input.email);
  const p = passwordError(input.password, input);
  if (u) errors.username = u;
  if (e) errors.email = e;
  if (p) errors.password = p;
  if (input.confirm !== undefined) {
    const c = confirmError(input.password, input.confirm);
    if (c) errors.confirm = c;
  }
  return errors;
}
