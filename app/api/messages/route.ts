import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { countUnreadMessages } from "@/lib/server/social/messages";

// GET /api/messages  ->  { unread }: mensajes recibidos sin leer (para el contador del Navbar)
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  try {
    return NextResponse.json({ unread: await countUnreadMessages(session.id) });
  } catch (err) {
    console.error("Error al contar los mensajes sin leer:", err);
    return NextResponse.json({ error: "No se pudieron contar los mensajes." }, { status: 500 });
  }
}
