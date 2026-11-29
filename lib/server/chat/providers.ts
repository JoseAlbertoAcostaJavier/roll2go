/* Proveedores del Asistente de Rol. Se prueban en orden y, si uno falla o tarda demasiado, se pasa al siguiente:
   1. Un modelo propio con API compatible con OpenAI, si hay AI_BASE_URL: Ollama en local
      (http://localhost:11434/v1), un túnel a tu PC desde Vercel, o un servicio que sirva modelos abiertos.
   2. Gemini, si hay GEMINI_API_KEY: su modelo principal y los de reserva. */

export type ChatTurn = { role: "user" | "model"; text: string };

export type Attempt =
  | { kind: "openai"; label: string; baseUrl: string; model: string; apiKey?: string; timeoutMs: number; temperature: number }
  | { kind: "gemini"; label: string; model: string; timeoutMs: number };

type Env = Record<string, string | undefined>;

// Un modelo local tarda en cargarse la primera vez y genera más despacio que Gemini: se le da más margen
const OPENAI_TIMEOUT_MS = 30_000;
// Un modelo pequeño se aparta más del texto del catálogo cuanto más «creativo»: más bajo que Gemini
const OPENAI_TEMPERATURE = 0.3;
const GEMINI_TIMEOUT_MS = 9_000;

const list = (s: string | undefined) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
const ms = (s: string | undefined, fallback: number) => {
  const n = Number(s);
  return Number.isFinite(n) && n >= 1000 ? n : fallback;
};

/** Intentos en orden según las variables de entorno. Vacío si no hay ningún proveedor configurado. */
export function attemptsFromEnv(env: Env): Attempt[] {
  const attempts: Attempt[] = [];
  const baseUrl = env.AI_BASE_URL?.trim().replace(/\/+$/, "");
  if (baseUrl) {
    const timeoutMs = ms(env.AI_TIMEOUT_MS, OPENAI_TIMEOUT_MS);
    const t = Number(env.AI_TEMPERATURE);
    const temperature = env.AI_TEMPERATURE && Number.isFinite(t) && t >= 0 && t <= 2 ? t : OPENAI_TEMPERATURE;
    const models = list(env.AI_MODEL);
    for (const model of models.length ? models : ["qwen3:8b"]) {
      attempts.push({ kind: "openai", label: `${model} (${baseUrl})`, baseUrl, model, apiKey: env.AI_API_KEY?.trim() || undefined, timeoutMs, temperature });
    }
  }
  if (env.GEMINI_API_KEY) {
    const models = [env.GEMINI_MODEL ?? "gemini-flash-latest", ...list(env.GEMINI_FALLBACK_MODELS ?? "gemini-2.5-flash,gemini-3.5-flash-lite")];
    for (const model of models) attempts.push({ kind: "gemini", label: model, model, timeoutMs: GEMINI_TIMEOUT_MS });
  }
  return attempts;
}

/** Conversación en el formato de las API compatibles con OpenAI: la instrucción de sistema primero. */
export function toOpenAiMessages(turns: ChatTurn[], instruction: string) {
  return [
    { role: "system" as const, content: instruction },
    ...turns.map((t) => ({ role: t.role === "model" ? ("assistant" as const) : ("user" as const), content: t.text })),
  ];
}

/** Quita el razonamiento que algunos modelos (Qwen3, DeepSeek-R1) escriben entre <think> antes de la respuesta. */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*<\/think>/i, "").trim();
}

/**
 * Deja la respuesta en el formato que pinta el chat (ChatText): párrafos separados por una línea en blanco, listas con
 * «- » o «1. » y **negrita**. Quita lo demás que algunos modelos escriben igualmente: títulos (`# `, quedan como texto),
 * cursivas (`*x*`, `_x_`), código (`x`) y `__x__` (pasa a negrita). Un asterisco suelto («2 * 3») no se toca.
 */
export function tidyReply(text: string): string {
  return text
    .replace(/\r/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, "")
    .replace(/\*{3,}/g, "**")
    .replace(/__(\S(?:[^_\n]*?\S)?)__/g, "**$1**")
    .replace(/^#{1,6}\s+(.+?)\s*#*$/gm, "**$1**")
    .replace(/^(\s*)[*•+]\s+/gm, "$1- ")
    .replace(/(^|[^\w*])\*(?!\*)(\S(?:[^*\n]*?\S)?)\*(?![\w*])/g, "$1$2")
    .replace(/(^|[^\w_])_(\S(?:[^_\n]*?\S)?)_(?!\w)/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Pide la respuesta a una API compatible con OpenAI. Los errores llevan `status` como los de Gemini. */
export async function generateOpenAi(
  a: Extract<Attempt, { kind: "openai" }>,
  turns: ChatTurn[],
  instruction: string,
  opts: { maxTokens: number; signal: AbortSignal },
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${a.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(a.apiKey ? { Authorization: `Bearer ${a.apiKey}` } : {}) },
      body: JSON.stringify({
        model: a.model,
        messages: toOpenAiMessages(turns, instruction),
        temperature: a.temperature,
        max_tokens: opts.maxTokens,
        // Sin razonamiento previo: en un chat de reglas solo alarga la espera (Ollama y otros lo aceptan)
        reasoning_effort: "none",
        stream: false,
      }),
      signal: opts.signal,
    });
  } catch (err) {
    if (opts.signal.aborted) throw err;
    // Servidor apagado o inalcanzable (Ollama cerrado, túnel caído): se trata como no disponible y se prueba otro
    throw Object.assign(new Error(`No se pudo conectar con ${a.baseUrl}`), { status: 503, cause: err });
  }
  if (!res.ok) throw Object.assign(new Error(`${a.label} respondió ${res.status}`), { status: res.status });
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = stripThinking(data.choices?.[0]?.message?.content ?? "");
  return text || "No he podido generar una respuesta.";
}

type ToolCall = { id: string; type?: string; function: { name: string; arguments: string } };
type OpenAiMessage = { role: string; content?: string | null; tool_calls?: ToolCall[]; tool_call_id?: string };

/**
 * Como `generateOpenAi`, pero ofreciendo herramientas al modelo («tool calling», fase 6, opcional con
 * AI_TOOL_CALLING=on). Las llamadas las ejecuta el servidor con `runTool`, que valida sus argumentos; el modelo recibe
 * el resultado y escribe la respuesta. Como mucho `maxRounds` rondas de llamadas; después se le pide responder sin más.
 */
export async function generateOpenAiWithTools(
  a: Extract<Attempt, { kind: "openai" }>,
  turns: ChatTurn[],
  instruction: string,
  opts: {
    maxTokens: number;
    signal: AbortSignal;
    tools: readonly unknown[];
    runTool: (name: string, args: string) => string;
    maxRounds?: number;
  },
): Promise<{ text: string; calls: { name: string; args: string; result: string }[] }> {
  const messages: OpenAiMessage[] = toOpenAiMessages(turns, instruction);
  const calls: { name: string; args: string; result: string }[] = [];
  const maxRounds = opts.maxRounds ?? 2;
  for (let round = 0; round <= maxRounds; round++) {
    let res: Response;
    try {
      res = await fetch(`${a.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(a.apiKey ? { Authorization: `Bearer ${a.apiKey}` } : {}) },
        body: JSON.stringify({
          model: a.model,
          messages,
          temperature: a.temperature,
          max_tokens: opts.maxTokens,
          reasoning_effort: "none",
          stream: false,
          // En la última ronda ya no se ofrecen: tiene que responder
          ...(round < maxRounds ? { tools: opts.tools, tool_choice: "auto" } : {}),
        }),
        signal: opts.signal,
      });
    } catch (err) {
      if (opts.signal.aborted) throw err;
      throw Object.assign(new Error(`No se pudo conectar con ${a.baseUrl}`), { status: 503, cause: err });
    }
    if (!res.ok) throw Object.assign(new Error(`${a.label} respondió ${res.status}`), { status: res.status });
    const data = (await res.json()) as { choices?: { message?: OpenAiMessage }[] };
    const msg = data.choices?.[0]?.message;
    const toolCalls = (msg?.tool_calls ?? []).slice(0, 4);
    if (!toolCalls.length) {
      const text = stripThinking(msg?.content ?? "");
      return { text: text || "No he podido generar una respuesta.", calls };
    }
    messages.push({ role: "assistant", content: msg?.content ?? "", tool_calls: toolCalls });
    for (const call of toolCalls) {
      const result = opts.runTool(call.function?.name ?? "", call.function?.arguments ?? "{}");
      calls.push({ name: call.function?.name ?? "", args: call.function?.arguments ?? "", result });
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }
  return { text: "No he podido generar una respuesta.", calls };
}
