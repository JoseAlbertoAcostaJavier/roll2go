import { NextRequest, NextResponse } from "next/server";
import { signUpUsernameCheck } from "@/lib/server/auth/credentials";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

/* GET /api/auth/username?u=nombre → { status, message }. Disponibilidad del nombre de usuario para el registro,
   sin sesión. El formulario la pide con un retardo mientras se escribe; el registro la vuelve a comprobar. */
export async function GET(req: NextRequest) {
  // Máximo 60 consultas cada 15 minutos por IP: de sobra para escribir un nombre, poco para recorrer la lista
  const limited = await rateLimit("username_check", getClientIp(req), 60, 15 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const raw = req.nextUrl.searchParams.get("u") ?? "";
  try {
    return NextResponse.json(await signUpUsernameCheck(raw.slice(0, 40)));
  } catch (err) {
    console.error("Error al comprobar el nombre de usuario:", err);
    return NextResponse.json({ error: "No se pudo comprobar el nombre." }, { status: 500 });
  }
}
