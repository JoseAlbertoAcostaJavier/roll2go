import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { GoogleGenAI } from "@google/genai";
import { attemptsFromEnv, generateOpenAi, generateOpenAiWithTools, tidyReply, type Attempt, type ChatTurn } from "@/lib/server/chat/providers";
import { NextRequest, NextResponse } from "next/server";
import { buildAssistantPrompt, isHelpQuestion } from "@/lib/server/chat/rolAssistant";
import { CONTEXT_ERRORS, dbContextDeps, parseRequestContext, resolveAssistantContext } from "@/lib/server/chat/assistantContext";
import { catalogLookup } from "@/lib/server/chat/catalogContext";
import { referencesFor } from "@/lib/server/chat/references";
import { helpFor, rulesFor } from "@/lib/server/chat/help";
import { saveTurn } from "@/lib/server/chat/history";
import { proposeAction } from "@/lib/server/chat/actions";
import { abilityLines, proposeDraftAbilities } from "@/lib/server/chat/abilityProposal";
import { TOOL_DEFINITIONS, runToolCall, toolsContext, toolsFor } from "@/lib/rules/dnd2024/assistantTools";
import { randomInt } from "node:crypto";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";

// Un modelo propio (Ollama o un túnel a tu PC) puede tardar más que Gemini: hay margen para él y para la reserva
export const maxDuration = 60;

// Todo el intento (con los proveedores de reserva) tiene un presupuesto global que cabe en maxDuration con margen.
// Cada proveedor tiene además su propio plazo (providers.ts); si no responde, se cancela y se pasa al siguiente.
const TOTAL_BUDGET_MS = 54_000;
// Respuestas de chat: con esto sobra y acota el gasto por pregunta
const MAX_OUTPUT_TOKENS = 1024;
const TEMPERATURE = 0.6;
// Como mucho se miran tantos mensajes del historial que manda el navegador (luego se quedan los 10 últimos)
const MAX_HISTORY = 50;

const ATTEMPTS = attemptsFromEnv(process.env);
const gemini = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

type Msg = ChatTurn;

const statusOf = (err: unknown) => (err as { status?: number })?.status;
const isBusy = (err: unknown) => [429, 500, 502, 503].includes(statusOf(err) ?? 0);

// «Tool calling» real (fase 6): opcional y solo con el modelo propio. Sin él, los cálculos se reconocen en la pregunta
// (toolsFor); con él, además, el modelo puede pedirlos. Ver docs/asistente/fase-6-acciones-y-herramientas.md
const TOOL_CALLING = process.env.AI_TOOL_CALLING === "on";

async function ask(a: Attempt, turns: ChatTurn[], instruction: string, signal: AbortSignal, systemId?: string): Promise<string> {
  if (a.kind === "openai") {
    if (TOOL_CALLING && systemId) {
      const dnd = systemId === "dnd-2024" || systemId === "dnd-5";
      const tools = dnd ? TOOL_DEFINITIONS : TOOL_DEFINITIONS.filter((t) => t.function.name === "roll_dice");
      const r = await generateOpenAiWithTools(a, turns, instruction, {
        maxTokens: MAX_OUTPUT_TOKENS,
        signal,
        tools,
        runTool: (name, args) => {
          const res = runToolCall(name, args, systemId, randomInt);
          return res.error ? `No válido: ${res.text}` : res.text;
        },
      });
      return r.text;
    }
    return generateOpenAi(a, turns, instruction, { maxTokens: MAX_OUTPUT_TOKENS, signal });
  }
  const r = await gemini!.models.generateContent({
    model: a.model,
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    config: { systemInstruction: instruction, temperature: TEMPERATURE, maxOutputTokens: MAX_OUTPUT_TOKENS, abortSignal: signal },
  });
  return r.text ?? "No he podido generar una respuesta.";
}

/* Los avisos de la consola son de nivel "warn" y no se muestran al usuario: solo un mensaje genérico de saturación
   si todos los proveedores fallan por estar ocupados, caídos o lentos. */
async function generate(turns: ChatTurn[], instruction: string, clientSignal?: AbortSignal, systemId?: string): Promise<string> {
  let lastErr: unknown;
  let sawBusy = false;
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (const a of ATTEMPTS) {
    const remaining = deadline - Date.now();
    if (remaining <= 1000) break; // no queda tiempo para otro intento
    // El panel canceló (cambio de personaje o de campaña, o cerró la pestaña): no se sigue gastando
    if (clientSignal?.aborted) throw Object.assign(new Error("Cancelada"), { status: 499 });
    // Al vencer el plazo se aborta la petición de verdad: no sigue trabajando (ni gastando) mientras se prueba otra
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(a.timeoutMs, remaining));
    const onClientAbort = () => controller.abort();
    clientSignal?.addEventListener("abort", onClientAbort);
    try {
      // Solo el formato que pinta el chat (párrafos, listas y negrita)
      return tidyReply(await ask(a, turns, instruction, controller.signal, systemId));
    } catch (err) {
      lastErr = controller.signal.aborted ? Object.assign(new Error("Timeout"), { status: 503 }) : err;
      if (statusOf(err) === 404) {
        console.warn(`Modelo no disponible: ${a.label}. Revisa AI_MODEL / GEMINI_MODEL / GEMINI_FALLBACK_MODELS.`);
        continue;
      }
      if (!controller.signal.aborted && !isBusy(err)) throw err;
      sawBusy = true;
      console.warn(`Asistente lento, saturado o apagado con ${a.label}`);
    } finally {
      clearTimeout(timer);
      clientSignal?.removeEventListener("abort", onClientAbort);
    }
  }
  if (sawBusy) throw Object.assign(new Error("Modelos saturados"), { status: 503 });
  throw lastErr;
}

export async function POST(req: NextRequest) {
  if (!ATTEMPTS.length) {
    return NextResponse.json(
      { error: "El asistente no está configurado: falta AI_BASE_URL o GEMINI_API_KEY en el servidor." },
      { status: 500 },
    );
  }

  // Máximo 20 preguntas cada 10 minutos por IP (protege la cuota del proveedor y la GPU propia)
  const limited = await rateLimit("chat", getClientIp(req), 20, 10 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: Record<string, unknown>;
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  // Contexto pedido (modo, personaje, campaña, etapa): solo los campos del contrato; `isDm` y permisos se ignoran
  const requested = parseRequestContext(body);
  if (!requested) return NextResponse.json({ error: CONTEXT_ERRORS.badRequest }, { status: 400 });

  // Sesión (opcional): da acceso a los libros propios en el catálogo y es obligatoria con personaje o campaña
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;

  // El historial llega del navegador: cada elemento se comprueba (puede venir `null` o cualquier otra cosa)
  const history = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY) : [];
  const contents: ChatTurn[] = history
    .filter(
      (m): m is Msg =>
        !!m &&
        typeof m === "object" &&
        ((m as Msg).role === "user" || (m as Msg).role === "model") &&
        typeof (m as Msg).text === "string" &&
        !!(m as Msg).text.trim(),
    )
    .slice(-10)
    // Sin las marcas de referencia de respuestas anteriores (se queda el texto)
    .map((m) => ({ role: m.role, text: m.text.replace(/\[\[ref:\d{1,2}\|([^\]\n|]{1,80})\]\]/g, "$1").slice(0, 1000) }));

  while (contents.length && contents[0].role === "model") contents.shift();
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return NextResponse.json(
      { error: "Escribe una pregunta." },
      { status: 400 },
    );
  }

  // La pregunta y la anterior (la última puede ser «¿y a nivel 5?»): para el catálogo y para elegir qué partes de la
  // campaña entran. Para los bloques del prompt (creación, ayuda de Roll2Go) cuenta solo la última
  const userTurns = contents.filter((c) => c.role === "user");
  const question = userTurns.slice(-2).map((c) => c.text).join("\n");
  const lastQuestion = userTurns[userTurns.length - 1].text;

  // El servidor decide: propiedad o pertenencia, rol y sistema efectivo (el de la entidad, no el que manda el cliente)
  const resolved = await resolveAssistantContext(requested, user?.id ?? null, dbContextDeps, question);
  if (!resolved.ok) return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  const ctx = resolved.context;

  // Catálogo (RAG): entradas que nombran la pregunta, de los libros que el usuario puede usar en ese sistema o campaña
  const { context: catalog, books, retrieved } = await catalogLookup({
    question,
    systemId: ctx.systemId,
    userId: user?.id ?? null,
    campaignId: ctx.campaignId,
    character: ctx.character?.profile,
  });

  // Ayuda de Roll2Go: los artículos pertinentes si la pregunta es sobre la web (o si coinciden mucho con uno)
  const helpQuestion = isHelpQuestion(lastQuestion);
  const help = await helpFor(lastQuestion, 2, helpQuestion ? 3 : 6);
  // Resúmenes de reglas comprobados del sistema (concentración, salvaciones contra muerte…)
  const rules = await rulesFor(lastQuestion, ctx.systemId);
  // Cálculos y tiradas deterministas de la última pregunta (fase 5); las tiradas, con un generador criptográfico
  const tools = toolsContext(toolsFor(lastQuestion, ctx.systemId, randomInt));
  // Cambios en la ficha que pide su dueño (fase 6): se proponen ya validados y solo se aplican si el usuario los confirma
  const stage = ctx.character?.stage;
  const proposal = user && ctx.mode === "character" && ctx.character?.id && (stage === "sheet" || stage === "edition")
    ? await proposeAction(user.id, ctx.character.id, lastQuestion).catch((err) => {
        console.warn("Asistente sin propuesta de cambio:", err);
        return null;
      })
    : null;

  // Reparto de características en el creador (imagen 106): se propone ya calculado y solo se aplica si el usuario lo
  // confirma en el chat (cambia el formulario del borrador; nada se guarda)
  const abilities = user && ctx.mode === "character" && stage === "creation"
    ? await proposeDraftAbilities(user.id, ctx, requested.draft, lastQuestion).catch((err) => {
        console.warn("Asistente sin propuesta de características:", err);
        return null;
      })
    : null;

  try {
    const reply = await generate(
      contents,
      buildAssistantPrompt({
        mode: ctx.mode,
        systemName: ctx.systemName,
        systemId: ctx.systemId,
        locked: ctx.locked,
        isDm: ctx.isDm,
        question: lastQuestion,
        campaign: ctx.campaign,
        character: ctx.character,
        catalog,
        help: help.context,
        rules,
        tools,
        toolCalling: TOOL_CALLING,
        action: proposal ? ("action" in proposal ? { label: proposal.action.label, changes: proposal.action.changes } : { error: proposal.error }) : undefined,
        abilities: abilities ? { className: abilities.className, lines: abilityLines(abilities) } : undefined,
      }),
      req.signal,
      ctx.systemId,
    );
    // Referencias validadas al compendio: solo entradas reales de los libros que puede usar (fase 4)
    const linked = await referencesFor(reply, {
      books, systemId: ctx.systemId, retrieved,
      pages: help.articles.flatMap((a) => a.links.map((l) => ({ ...l, source: a.title }))),
      // Pregunta sobre la web: sus páginas, también como tarjetas de navegación (rutas del registro verificado)
      navigate: helpQuestion && help.articles.length > 0,
    });
    // Historial persistente (fase 6): con sesión, la pregunta y la respuesta se guardan en la conversación de ese contexto.
    // Si falla el guardado, la respuesta llega igual
    if (user) {
      try {
        await saveTurn(user.id, requested, ctx, lastQuestion, linked);
      } catch (err) {
        console.warn("Asistente sin guardar el historial:", err);
      }
    }
    return NextResponse.json({
      reply: linked.text,
      refs: linked.refs,
      ...(proposal && "action" in proposal ? { action: proposal.action } : {}),
      ...(abilities ? { abilities } : {}),
    });
  } catch (err) {
    // Cancelada por el panel: nadie espera la respuesta
    if (statusOf(err) === 499 || req.signal.aborted) return new NextResponse(null, { status: 499 });
    console.error("Error del asistente:", err);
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