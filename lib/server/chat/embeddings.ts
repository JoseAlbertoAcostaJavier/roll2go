/* Huellas (embeddings) de textos con una API compatible con OpenAI: Ollama en local (`bge-m3`) o un servicio que sirva
   modelos de embeddings. Sin "server-only": también lo usa el script de indexado. */
import { DEFAULT_EMBED_MODEL } from "@/lib/rules/knowledge/store";

export type EmbedConfig = { baseUrl: string; model: string; apiKey?: string };

type Env = Record<string, string | undefined>;

/** Configuración desde el entorno: AI_EMBED_BASE_URL (o AI_BASE_URL) y AI_EMBED_MODEL. `null` si no hay servidor. */
export function embedConfigFromEnv(env: Env): EmbedConfig | null {
  const baseUrl = (env.AI_EMBED_BASE_URL || env.AI_BASE_URL)?.trim().replace(/\/+$/, "");
  if (!baseUrl) return null;
  return {
    baseUrl,
    model: env.AI_EMBED_MODEL?.trim() || DEFAULT_EMBED_MODEL,
    apiKey: (env.AI_EMBED_API_KEY || env.AI_API_KEY)?.trim() || undefined,
  };
}

/** Huella de cada texto, en el mismo orden. Los errores llevan `status` (503 si el servidor no responde). */
export async function embed(texts: string[], cfg: EmbedConfig, signal?: AbortSignal): Promise<Float32Array[]> {
  if (!texts.length) return [];
  let res: Response;
  try {
    res = await fetch(`${cfg.baseUrl}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify({ model: cfg.model, input: texts }),
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw Object.assign(new Error(`No se pudo conectar con ${cfg.baseUrl}`), { status: 503, cause: err });
  }
  if (!res.ok) throw Object.assign(new Error(`Embeddings de ${cfg.model}: ${res.status} ${await res.text()}`), { status: res.status });
  const data = (await res.json()) as { data?: { index?: number; embedding: number[] }[] };
  const rows = [...(data.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  if (rows.length !== texts.length) throw new Error(`Se esperaban ${texts.length} huellas y llegaron ${rows.length}`);
  return rows.map((r) => Float32Array.from(r.embedding));
}
