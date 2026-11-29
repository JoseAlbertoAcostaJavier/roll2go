// Banco de cálculos del Asistente de Rol: compara el «tool calling» real con el reconocimiento determinista (fase 6).
// Uso: npx tsx --conditions=react-server scripts/eval-tool-calling.ts [repeticiones]
// Llama directamente al modelo propio (AI_BASE_URL y AI_MODEL de .env.local), sin catálogo ni base de datos: no escribe
// nada y no gasta el límite de /api/chat. Cada pregunta tiene un resultado esperado; se mide si la respuesta lo contiene,
// cuánto tarda y cuántas herramientas llama.

try {
  process.loadEnvFile(".env.local");
} catch {}

import { randomInt } from "node:crypto";
import { attemptsFromEnv, generateOpenAi, generateOpenAiWithTools, tidyReply } from "../lib/server/chat/providers";
import { buildAssistantPrompt } from "../lib/server/chat/rolAssistant";
import { TOOL_DEFINITIONS, runToolCall, toolsContext, toolsFor } from "../lib/rules/dnd2024/assistantTools";

type Case = { q: string; expect: RegExp; note?: string };

// Resultados esperados calculados a mano con las reglas de 2024
const BENCH: Case[] = [
  { q: "¿Qué bonificador de ataque tengo con Fuerza 16 y competencia +2?", expect: /\+\s?5\b/ },
  { q: "Mi clérigo de nivel 9 tiene Sabiduría 18, ¿cuál es la CD de sus conjuros?", expect: /\b16\b/ },
  { q: "¿Qué modificador da una puntuación de 7?", expect: /[-−]\s?2\b/ },
  { q: "¿Qué bonificador de competencia tiene un personaje de nivel 17?", expect: /\+\s?6\b/ },
  { q: "¿Es peligroso para 5 personajes de nivel 4 un combate contra 2 ogros de VD 2 y 4 orcos de VD 1/2?", expect: /moderad/i },
  { q: "Si mi pícaro tiene 18 de Destreza y es nivel 5, ¿cuánto suma para impactar?", expect: /\+\s?7\b/ },
  { q: "Tengo un 15 en Carisma y soy brujo de nivel 3: ¿qué CD tienen mis conjuros?", expect: /\b12\b/ },
  { q: "Mi guerrero tiene FUE 20 a nivel 11, ¿qué bonificador de ataque tiene?", expect: /\+\s?9\b/ },
  // Formulaciones que el reconocimiento por patrones no cubre
  { q: "¿Cuánto suma una característica de 22?", expect: /\+\s?6\b/, note: "sin la palabra «modificador»" },
  { q: "Para un grupo de tres aventureros de nivel 10, ¿cuántos PX tengo para un encuentro alto?", expect: /9[.\s]?300/, note: "presupuesto sin criaturas" },
  { q: "Un mago de nivel 13 con Inteligencia 20: ¿a qué tienen que superar los enemigos para resistir sus conjuros?", expect: /\b18\b/, note: "CD sin decir «CD»" },
  // Tampoco cubiertas por los patrones tras ampliarlos: solo puede resolverlas el modelo (con o sin herramientas)
  { q: "Con un 19 en Constitución, ¿qué sumo a mis salvaciones de Constitución si no tengo competencia?", expect: /\+\s?4\b/, note: "salvación sin competencia" },
  { q: "Si mi Destreza es 14, ¿cuánto añado a la iniciativa?", expect: /\+\s?2\b/, note: "iniciativa" },
];

const SYSTEM = { id: "dnd-2024", name: "D&D 5.5 (2024)" };
const MAX_TOKENS = 600;

async function main() {
  const reps = Math.max(1, Number(process.argv[2] ?? 1));
  const attempt = attemptsFromEnv(process.env).find((a) => a.kind === "openai");
  if (!attempt || attempt.kind !== "openai") throw new Error("Falta AI_BASE_URL en .env.local");
  console.log(`Modelo: ${attempt.label}. Preguntas: ${BENCH.length} × ${reps}.\n`);

  type Variant = "sin herramientas" | "determinista" | "tool calling" | "ambos";
  const variants: Variant[] = ["sin herramientas", "determinista", "tool calling", "ambos"];
  const stats = Object.fromEntries(variants.map((v) => [v, { ok: 0, ms: 0, calls: 0, n: 0, fails: [] as string[] }]));

  for (let r = 0; r < reps; r++) {
    for (const c of BENCH) {
      for (const v of variants) {
        const deterministic = v === "determinista" || v === "ambos" ? toolsContext(toolsFor(c.q, SYSTEM.id, randomInt)) : "";
        const withTools = v === "tool calling" || v === "ambos";
        const prompt = buildAssistantPrompt({
          mode: "general", systemName: SYSTEM.name, systemId: SYSTEM.id, question: c.q, tools: deterministic, toolCalling: withTools,
        });
        const signal = AbortSignal.timeout(60_000);
        const t = Date.now();
        let text = "";
        let calls = 0;
        try {
          if (v === "tool calling" || v === "ambos") {
            const out = await generateOpenAiWithTools(attempt, [{ role: "user", text: c.q }], prompt, {
              maxTokens: MAX_TOKENS, signal, tools: TOOL_DEFINITIONS,
              runTool: (name, args) => {
                const res = runToolCall(name, args, SYSTEM.id, randomInt);
                return res.error ? `No válido: ${res.text}` : res.text;
              },
            });
            text = out.text;
            calls = out.calls.length;
          } else {
            text = await generateOpenAi(attempt, [{ role: "user", text: c.q }], prompt, { maxTokens: MAX_TOKENS, signal });
          }
        } catch (err) {
          text = `ERROR ${(err as Error).message}`;
        }
        const s = stats[v];
        const ok = c.expect.test(tidyReply(text));
        s.n++;
        s.ms += Date.now() - t;
        s.calls += calls;
        if (ok) s.ok++;
        else s.fails.push(c.q.slice(0, 50));
        process.stdout.write(ok ? "." : "x");
      }
    }
  }

  console.log("\n\n| Variante | Aciertos | Tiempo medio | Llamadas a herramientas |");
  console.log("|---|---|---|---|");
  for (const v of variants) {
    const s = stats[v];
    console.log(`| ${v} | ${s.ok}/${s.n} | ${(s.ms / s.n / 1000).toFixed(1)} s | ${s.calls} |`);
  }
  for (const v of variants) if (stats[v].fails.length) console.log(`\nFallos (${v}):\n- ${[...new Set(stats[v].fails)].join("\n- ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
