import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { registerUser } from "@/lib/server/auth/credentials";
import { failureResponse } from "@/lib/server/result";
import { validateSignUp } from "@/lib/shared/authRules";
import { readJsonObject } from "@/lib/server/requestBody";

export async function POST(req: NextRequest) {
  // Máximo 10 registros por hora y por IP
  const limited = await rateLimit("sign_up", getClientIp(req), 10, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: { username?: unknown; email?: unknown; password?: unknown };
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  const username =
    typeof body.username === "string" ? body.username.trim() : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  // El servidor repite las validaciones del formulario (las mismas reglas, en lib/shared/authRules)
  const errors = validateSignUp({ username, email, password });
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ errors }, { status: 400 });
  }

  /* Crea la cuenta y envía el correo de verificación, sin iniciar la sesión. Si el correo ya tenía cuenta, la respuesta
     es la misma (201) y al correo le llega un aviso: el registro no revela qué correos existen. */
  const result = await registerUser({ username, email, password });
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ success: true }, { status: 201 });
}
