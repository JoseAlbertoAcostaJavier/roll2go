"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

// Copia la dirección de la página para compartirla
export default function ShareButton() {
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
    setTimeout(() => setCopied(null), 2500);
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={share} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
        <Share2 size={16} aria-hidden="true" /> Compartir
      </button>
      <span role="status" className="text-xs text-muted">
        {copied === "ok" ? "Enlace copiado" : copied === "error" ? "No se pudo copiar el enlace" : ""}
      </span>
    </span>
  );
}
