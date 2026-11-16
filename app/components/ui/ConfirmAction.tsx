"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

/* Acción con confirmación en línea: el botón se cambia por la pregunta y «Sí, …» / «Cancelar».
   El foco pasa a «Sí, …» al preguntar y vuelve al botón al cancelar, para no perder el sitio con el teclado.
   tone: "danger" para lo que destruye o expulsa (rojo de peligro); "link" (por defecto) para el resto. */
export default function ConfirmAction({
  url,
  method = "DELETE",
  label,
  question,
  confirmLabel,
  redirectTo,
  tone = "link",
}: {
  url: string;
  method?: "DELETE" | "POST" | "PUT";
  label: string; // texto del botón
  question: string; // pregunta de confirmación
  confirmLabel: string; // texto del botón que confirma
  redirectTo?: string; // a dónde ir tras hacerlo (si no, se refresca la página)
  tone?: "link" | "danger";
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  // Solo devuelve el foco al botón si se ha cancelado (no en la primera carga)
  const restore = useRef(false);

  useEffect(() => {
    if (asking) confirm.current?.focus();
    else if (restore.current) {
      restore.current = false;
      trigger.current?.focus();
    }
  }, [asking]);

  async function run() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(url, { method });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  // El rojo brasa es el rojo legible como texto (DESIGN.md); lo destructivo gana peso, no otro rojo
  const color = tone === "danger" ? "font-semibold text-brand-soft" : "text-brand-soft";
  // Objetivo táctil de 40 px de alto sin mover el diseño (el relleno se compensa con margen negativo)
  const hit = "-my-2.5 inline-flex min-h-10 items-center py-2.5";

  if (!asking) {
    return (
      <button ref={trigger} type="button" onClick={() => setAsking(true)} className={`${hit} text-sm ${color} hover:underline`}>
        {label}
      </button>
    );
  }

  return (
    <span className="flex animate-fade-in flex-wrap items-center gap-x-3 gap-y-1 text-sm" role="group" aria-label={question}>
      <span className="text-muted">{question}</span>
      <button
        ref={confirm}
        type="button"
        onClick={run}
        disabled={loading}
        className={`${hit} gap-1 font-semibold ${color} hover:underline disabled:opacity-50`}
      >
        {loading && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
        {confirmLabel}
      </button>
      <button
        type="button"
        onClick={() => {
          restore.current = true;
          setAsking(false);
          setError("");
        }}
        disabled={loading}
        className={`${hit} text-muted hover:text-fg disabled:opacity-50`}
      >
        Cancelar
      </button>
      {error && (
        <span className="w-full text-xs text-danger" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
