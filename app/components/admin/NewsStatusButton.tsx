"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";

type Action = "publish" | "archive" | "draft" | "resume";
const LABEL: Record<Action, string> = {
  publish: "Publicar",
  archive: "Retirar del listado público",
  draft: "Pasar a borrador",
  resume: "Reanudar envío",
};

/* Cambia el estado de una publicación sin abrir el editor. «Reanudar envío» vuelve a publicar: el servidor solo envía
   el aviso a quien aún no lo tiene. */
export default function NewsStatusButton({ id, action, label }: { id: string; action: Action; label?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/news/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: action === "resume" ? "publish" : action }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const first = data?.errors ? Object.values(data.errors)[0] : null;
        setMessage({ ok: false, text: (first as string) ?? data?.error ?? `Error ${res.status}.` });
        return;
      }
      if (data?.notified && "sent" in data.notified) setMessage({ ok: true, text: `Aviso enviado a ${data.notified.sent}.` });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "No se pudo conectar con el servidor." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={run} disabled={loading} className={`${secondaryButtonSm} min-h-10`}>
        {loading && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
        {label ?? LABEL[action]}
      </button>
      {message && (
        <span role={message.ok ? "status" : "alert"} className={`text-xs ${message.ok ? "text-success" : "text-danger"}`}>
          {message.text}
        </span>
      )}
    </span>
  );
}
