"use client";

import { useState } from "react";
import { Check, Copy, ThumbsDown, ThumbsUp } from "lucide-react";

/* Acciones de una respuesta del asistente: copiar y valorar 👍/👎 (se guarda en el servidor: /api/chat/feedback). Con 👎
   se puede añadir un motivo corto. Sin sesión, la valoración avisa de que hay que entrar (auditoría UI/UX 30-11, ASIS-03). */
const button =
  "inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-panel-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-brand-soft";

export default function ChatFeedback({ conversationKey, question, answer }: { conversationKey: string; question: string; answer: string }) {
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [reason, setReason] = useState("");
  const [askReason, setAskReason] = useState(false);
  const [status, setStatus] = useState<"" | "saved" | "copied" | string>("");

  async function send(next: "up" | "down", why = "") {
    setRating(next);
    try {
      const res = await fetch("/api/chat/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: conversationKey, question, answer, rating: next, reason: why }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo guardar la valoración.");
      setStatus("saved");
    } catch (e) {
      setRating(null);
      setStatus(e instanceof Error ? e.message : "No se pudo guardar la valoración.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(answer);
      setStatus("copied");
    } catch {
      setStatus("No se pudo copiar.");
    }
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-0.5" role="group" aria-label="Acciones de la respuesta">
        <button type="button" className={button} onClick={copy} aria-label="Copiar la respuesta" title="Copiar">
          <Copy size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${button} ${rating === "up" ? "text-success" : ""}`}
          onClick={() => { setAskReason(false); void send("up"); }}
          aria-pressed={rating === "up"}
          aria-label="Respuesta útil"
          title="Útil"
        >
          <ThumbsUp size={15} aria-hidden="true" className={rating === "up" ? "fill-current" : ""} />
        </button>
        <button
          type="button"
          className={`${button} ${rating === "down" ? "text-danger" : ""}`}
          onClick={() => { void send("down"); setAskReason(true); }}
          aria-pressed={rating === "down"}
          aria-label="Respuesta incorrecta o poco útil"
          title="Incorrecta o poco útil"
        >
          <ThumbsDown size={15} aria-hidden="true" className={rating === "down" ? "fill-current" : ""} />
        </button>
        <span role="status" className="ml-1 text-xs text-muted">
          {status === "saved" ? (
            <span className="inline-flex items-center gap-1 text-success"><Check size={12} aria-hidden="true" /> Gracias</span>
          ) : status === "copied" ? "Copiada" : status}
        </span>
      </div>
      {askReason && rating === "down" && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) void send("down", reason);
            setAskReason(false);
          }}
        >
          <label className="sr-only" htmlFor={`why-${conversationKey}-${answer.length}`}>Qué falla en la respuesta</label>
          <input
            id={`why-${conversationKey}-${answer.length}`}
            value={reason}
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="¿Qué falla? (opcional)"
            className="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-surface-inset px-2.5 text-sm text-fg placeholder:text-muted focus:border-brand focus:outline-none"
          />
          <button type="submit" className="h-9 rounded-md border border-line-strong px-3 text-sm font-semibold text-fg hover:bg-panel-raised">
            Enviar
          </button>
        </form>
      )}
    </div>
  );
}
