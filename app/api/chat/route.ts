import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { loadCampaignContext } from "@/lib/server/campaigns/campaignContext";
import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { systemPromptFor } from "@/lib/server/chat/rolAssistant";
import { system as rpgSystems } from "@/lib/utils/systems";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";

export const maxDuration = 30;

// Cada modelo tiene 9 s; si no responde, se cancela su petición y se pasa al siguiente. Todo el intento (con los
// modelos de reserva) tiene además un presupuesto global que cabe en los 30 s de maxDuration con margen para lo demás.
const TIMEOUT_MS = 9000;
const TOTAL_BUDGET_MS = 24_000;
// Respuestas de chat: con esto sobra y acota el gasto por pregunta
const MAX_OUTPUT_TOKENS = 1024;
// Como mucho se miran tantos mensajes del historial que manda el navegador (luego se quedan los 10 últimos)
const MAX_HISTORY = 50;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Se prueban en orden: si el primero está saturado, pasa al siguiente
const MODELS = [
  process.env.GEMINI_MODEL ?? "gemini-flash-latest",
  ...(
    process.env.GEMINI_FALLBACK_MODELS ??
    "gemini-2.5-flash,gemini-3.5-flash-lite"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
];

type Msg = { role: "user" | "model"; text: string };
type Content = { role: "user" | "model"; parts: { text: string }[] };

const statusOf = (err: unknown) => (err as { status?: number })?.status;
const isBusy = (err: unknown) => [429, 500, 503].includes(statusOf(err) ?? 0);
/*Todos los mensajes que aparezcan en la consola de Gemini son de nivel "warn" 
y no se muestran al usuario. Solo se muestra un mensaje genérico de saturación si el error es 429 o 503.*/
async function generate(
  contents: Content[],
  instruction: string,
): Promise<string> {
  let lastErr: unknown;
  let sawBusy = false;
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining <= 1000) break; // no queda tiempo para otro intento
    // Al vencer el plazo se aborta la petición de verdad: no sigue trabajando (ni gastando) mientras se prueba otra
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(TIMEOUT_MS, remaining));
    try {
      const r = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: instruction,
          temperature: 0.6,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          abortSignal: controller.signal,
        },
      });
      return r.text ?? "No he podido generar una respuesta.";
    } catch (err) {
      lastErr = controller.signal.aborted ? Object.assign(new Error("Timeout"), { status: 503 }) : err;
      if (statusOf(err) === 404) {
        console.warn(
          `Modelo no disponible: ${model}. Revisa GEMINI_MODEL / GEMINI_FALLBACK_MODELS.`,
        );
        continue;
      }
      if (!controller.signal.aborted && !isBusy(err)) throw err;
      sawBusy = true;
      console.warn(`Gemini lento o saturado con ${model}`);
    } finally {
      clearTimeout(timer);
    }
  }
  if (sawBusy)
    throw Object.assign(new Error("Modelos saturados"), { status: 503 });
  throw lastErr;
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: "Falta GEMINI_API_KEY en el servidor." },
      { status: 500 },
    );
  }

  // Máximo 20 preguntas cada 10 minutos por IP (protege tu cuota de Gemini)
  const limited = await rateLimit("chat", getClientIp(req), 20, 10 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: { messages?: unknown; systemId?: unknown; campaignId?: unknown };
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  // Campaña (opcional): exige sesión iniciada y que el usuario sea miembro
  let campaign: Awaited<ReturnType<typeof loadCampaignContext>> = null;
  if (typeof body.campaignId === "string" && body.campaignId) {
    const token = req.cookies.get(COOKIE_NAME)?.value;
    const user = token ? await verifySession(token) : null;
    if (!user) {
      return NextResponse.json(
        { error: "Inicia sesión para usar el asistente con tu campaña." },
        { status: 401 },
      );
    }
    campaign = await loadCampaignContext(user.id, body.campaignId);
    if (!campaign) {
      return NextResponse.json(
        { error: "No tienes acceso a esa campaña." },
        { status: 403 },
      );
    }
  }

  // El sistema de rol es obligatorio: el de la campaña si hay una, o el elegido en el chat
  const selected = rpgSystems.find(
    (s) => s.id === (campaign?.systemId ?? body.systemId),
  );
  if (!selected) {
    return NextResponse.json(
      { error: "Elige primero un sistema de rol." },
      { status: 400 },
    );
  }

  // El historial llega del navegador: cada elemento se comprueba (puede venir `null` o cualquier otra cosa)
  const history = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY) : [];
  const contents: Content[] = history
    .filter(
      (m): m is Msg =>
        !!m &&
        typeof m === "object" &&
        ((m as Msg).role === "user" || (m as Msg).role === "model") &&
        typeof (m as Msg).text === "string" &&
        !!(m as Msg).text.trim(),
    )
    .slice(-10)
    .map((m) => ({ role: m.role, parts: [{ text: m.text.slice(0, 1000) }] }));

  while (contents.length && contents[0].role === "model") contents.shift();
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return NextResponse.json(
      { error: "Escribe una pregunta." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json({
      reply: await generate(
        contents,
        systemPromptFor(selected.name, campaign ?? undefined),
      ),
    });
  } catch (err) {
    console.error("Error de Gemini:", err);
    if (isBusy(err)) {
      return NextResponse.json(
        {
          error:
            "El asistente está saturado ahora mismo. Inténtalo de nuevo en unos segundos.",
        },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "El asistente no está disponible ahora mismo." },
      { status: 502 },
    );
  }
}