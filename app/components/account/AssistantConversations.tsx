"use client";

import { useState } from "react";
import { MessageCircle, Trash2 } from "lucide-react";
import { badge, card, secondaryButton } from "@/app/components/ui/formStyles";
import { timeAgo } from "@/lib/utils/timeAgo";

export type ConversationRow = {
  key: string;
  kind: string;
  title: string;
  detail: string;
  messages: number;
  updatedAt: string;
};

/* Lista de conversaciones guardadas del Asistente de Rol, con borrado de una (con confirmación en la propia fila) o de
   todas (con confirmación). Borrar es definitivo. */
export default function AssistantConversations({ initial }: { initial: ConversationRow[] }) {
  const [rows, setRows] = useState(initial);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function remove(body: { key: string } | { all: true }) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      setRows((r) => ("all" in body ? [] : r.filter((x) => x.key !== body.key)));
      setStatus("all" in body ? "Se han borrado todas las conversaciones." : "Conversación borrada.");
    } catch {
      setError("No se pudo borrar. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <div className="space-y-4">
      <p className="sr-only" role="status">{status}</p>
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      {rows.length === 0 ? (
        <div className={`${card} flex items-center gap-3 text-sm text-muted`}>
          <MessageCircle size={18} aria-hidden="true" />
          No tienes conversaciones guardadas.
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
            {rows.map((c) => (
              <li key={c.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                    <span className="min-w-0 wrap-anywhere">{c.title}</span>
                    <span className={badge}>{c.kind}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {c.detail} · {c.messages} {c.messages === 1 ? "mensaje" : "mensajes"} · {timeAgo(c.updatedAt)}
                  </p>
                </div>
                {confirm === c.key ? (
                  <span className="flex items-center gap-2">
                    <button autoFocus disabled={busy} onClick={() => remove({ key: c.key })} className="rounded-md bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                      Borrar
                    </button>
                    <button disabled={busy} onClick={() => setConfirm(null)} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-brand">
                      Cancelar
                    </button>
                  </span>
                ) : (
                  <button
                    onClick={() => setConfirm(c.key)}
                    className="flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted transition-colors hover:text-fg"
                    aria-label={`Borrar la conversación de ${c.title}`}
                  >
                    <Trash2 size={16} aria-hidden="true" /> Borrar
                  </button>
                )}
              </li>
            ))}
          </ul>
          {confirm === "*" ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 text-fg">¿Borrar todas tus conversaciones con el asistente? No se puede deshacer.</span>
              <button autoFocus disabled={busy} onClick={() => remove({ all: true })} className="rounded-md bg-brand px-3 py-1.5 font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                Borrar todas
              </button>
              <button disabled={busy} onClick={() => setConfirm(null)} className="rounded-md border border-line px-3 py-1.5 hover:border-brand">
                Cancelar
              </button>
            </div>
          ) : (
            <button onClick={() => setConfirm("*")} className={secondaryButton}>
              <Trash2 size={16} aria-hidden="true" /> Borrar todas las conversaciones
            </button>
          )}
        </>
      )}
    </div>
  );
}
