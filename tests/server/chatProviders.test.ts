import { afterEach, describe, expect, it, vi } from "vitest";
import { attemptsFromEnv, generateOpenAi, generateOpenAiWithTools, stripThinking, tidyReply, toOpenAiMessages, type Attempt } from "@/lib/server/chat/providers";

describe("attemptsFromEnv", () => {
  it("sin variables no hay proveedores", () => {
    expect(attemptsFromEnv({})).toEqual([]);
  });

  it("el modelo propio va primero y Gemini queda de reserva", () => {
    const a = attemptsFromEnv({ AI_BASE_URL: "http://localhost:11434/v1/", AI_MODEL: "qwen3:8b", GEMINI_API_KEY: "k", GEMINI_MODEL: "g1", GEMINI_FALLBACK_MODELS: "g2" });
    expect(a.map((x) => [x.kind, x.model])).toEqual([["openai", "qwen3:8b"], ["gemini", "g1"], ["gemini", "g2"]]);
    expect(a[0]).toMatchObject({ baseUrl: "http://localhost:11434/v1", timeoutMs: 30_000, apiKey: undefined, temperature: 0.3 });
  });

  it("acepta varios modelos propios, clave y plazo propio; ignora un plazo inválido", () => {
    const a = attemptsFromEnv({ AI_BASE_URL: "https://x.test/v1", AI_MODEL: "a, b", AI_API_KEY: " s ", AI_TIMEOUT_MS: "45000", AI_TEMPERATURE: "0" });
    expect(a.map((x) => x.model)).toEqual(["a", "b"]);
    expect(a[0]).toMatchObject({ apiKey: "s", timeoutMs: 45_000, temperature: 0 });
    expect(attemptsFromEnv({ AI_BASE_URL: "https://x.test/v1", AI_TIMEOUT_MS: "nada" })[0]).toMatchObject({ model: "qwen3:8b", timeoutMs: 30_000 });
  });

  it("solo Gemini, como hasta ahora", () => {
    expect(attemptsFromEnv({ GEMINI_API_KEY: "k" }).map((x) => x.model)).toEqual(["gemini-flash-latest", "gemini-2.5-flash", "gemini-3.5-flash-lite"]);
  });
});

describe("toOpenAiMessages y stripThinking", () => {
  it("pone la instrucción de sistema primero y traduce el rol del modelo", () => {
    expect(toOpenAiMessages([{ role: "user", text: "hola" }, { role: "model", text: "buenas" }], "sé breve")).toEqual([
      { role: "system", content: "sé breve" },
      { role: "user", content: "hola" },
      { role: "assistant", content: "buenas" },
    ]);
  });

  it("quita el razonamiento entre <think>, también si falta la apertura", () => {
    expect(stripThinking("<think>pienso\nmucho</think>\n\nCarisma.")).toBe("Carisma.");
    expect(stripThinking("pienso</think> Carisma.")).toBe("Carisma.");
    expect(stripThinking("Sin razonamiento.")).toBe("Sin razonamiento.");
  });
});

describe("generateOpenAi", () => {
  const attempt: Extract<Attempt, { kind: "openai" }> = { kind: "openai", label: "m", baseUrl: "https://x.test/v1", model: "m", apiKey: "s", timeoutMs: 1000, temperature: 0.3 };
  const opts = () => ({ maxTokens: 100, signal: new AbortController().signal });
  afterEach(() => vi.unstubAllGlobals());

  it("envía la petición compatible con OpenAI y devuelve el texto limpio", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "<think>x</think>Carisma." } }] })));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateOpenAi(attempt, [{ role: "user", text: "¿bardo?" }], "inst", opts())).resolves.toBe("Carisma.");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.test/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer s");
    expect(JSON.parse(init.body as string)).toMatchObject({ model: "m", max_tokens: 100, stream: false, temperature: 0.3 });
  });

  it("un servidor apagado cuenta como no disponible (503) para pasar a la reserva", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(generateOpenAi(attempt, [], "i", opts())).rejects.toMatchObject({ status: 503 });
  });

  it("propaga el estado HTTP del proveedor", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    await expect(generateOpenAi(attempt, [], "i", opts())).rejects.toMatchObject({ status: 404 });
  });
});

describe("tidyReply", () => {
  it("conserva negritas y listas; quita cursivas, código y títulos (que quedan en negrita)", () => {
    expect(tidyReply("El conjuro **Revivificar**, del *Manual del Jugador 2024*.")).toBe("El conjuro **Revivificar**, del Manual del Jugador 2024.");
    expect(tidyReply("## Furia\n* __Resistencia__ al daño\n• usa `Acción adicional`")).toBe("**Furia**\n- **Resistencia** al daño\n- usa Acción adicional");
  });

  it("deja como mucho una línea en blanco entre párrafos y no toca un asterisco suelto", () => {
    expect(tidyReply("Uno.\n\n\n\nDos.  \n")).toBe("Uno.\n\nDos.");
    expect(tidyReply("Tira 2 * 3 dados")).toBe("Tira 2 * 3 dados");
  });

  it("quita separadores, <br> y asteriscos de más", () => {
    expect(tidyReply("****1. Enfoque****\n\n---\n\nUno<br>Dos")).toBe("**1. Enfoque**\n\nUno\nDos");
  });
});

describe("generateOpenAiWithTools", () => {
  const attempt = { kind: "openai" as const, label: "m", baseUrl: "http://x/v1", model: "m", timeoutMs: 1000, temperature: 0.3 };

  it("ejecuta las llamadas en el servidor, devuelve el resultado al modelo y deja de ofrecer herramientas en la última ronda", async () => {
    const bodies: { tools?: unknown; messages: { role: string; content?: string }[] }[] = [];
    const replies = [
      { tool_calls: [{ id: "c1", type: "function", function: { name: "attack_bonus", arguments: '{"score":16,"proficiency":2}' } }] },
      { content: "Tienes **+5**." },
    ];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ choices: [{ message: replies.shift() }] }));
    });
    const out = await generateOpenAiWithTools(attempt, [{ role: "user", text: "¿ataque?" }], "sys", {
      maxTokens: 100, signal: new AbortController().signal, tools: [{ type: "function" }], runTool: (n, a) => `${n}(${a}) = +5`,
    });
    vi.unstubAllGlobals();
    expect(out.text).toBe("Tienes **+5**.");
    expect(out.calls).toEqual([{ name: "attack_bonus", args: '{"score":16,"proficiency":2}', result: 'attack_bonus({"score":16,"proficiency":2}) = +5' }]);
    expect(bodies[1].messages.at(-1)).toMatchObject({ role: "tool", content: 'attack_bonus({"score":16,"proficiency":2}) = +5' });
  });

  it("como mucho maxRounds rondas: en la última no hay herramientas", async () => {
    const bodies: { tools?: unknown }[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body);
      bodies.push(body);
      const msg = body.tools
        ? { tool_calls: [{ id: "c", type: "function", function: { name: "roll_dice", arguments: '{"expression":"1d20"}' } }] }
        : { content: "Listo." };
      return new Response(JSON.stringify({ choices: [{ message: msg }] }));
    });
    const out = await generateOpenAiWithTools(attempt, [{ role: "user", text: "tira" }], "sys", {
      maxTokens: 100, signal: new AbortController().signal, tools: [{ type: "function" }], runTool: () => "7", maxRounds: 2,
    });
    vi.unstubAllGlobals();
    expect(bodies.map((b) => !!b.tools)).toEqual([true, true, false]);
    expect(out.text).toBe("Listo.");
    expect(out.calls).toHaveLength(2);
  });
});
