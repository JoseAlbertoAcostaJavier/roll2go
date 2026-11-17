"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, EllipsisVertical, LoaderCircle, UserMinus } from "lucide-react";

const item =
  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors hover:bg-surface focus-visible:bg-surface";

type Pending = { kind: "unfriend" | "cancel" | "block"; question: string; confirm: string };

// Acciones poco frecuentes o destructivas sobre otro jugador (dejar de ser amigos, bloquear), fuera de la vista principal:
// un botón «⋯» abre el menú y cada acción pide confirmación dentro del propio menú. Escape y pulsar fuera lo cierran.
export default function PersonMenu({ username, displayName, isFriend, sentRequest = false, canBlock = true, className = "" }: {
  username: string;
  displayName: string;
  isFriend: boolean;
  /** Le has enviado una solicitud: el menú permite cancelarla. */
  sentRequest?: boolean;
  canBlock?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem], [data-autofocus]")?.focus();
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, pending]);

  function close() {
    setOpen(false);
    setPending(null);
    setError("");
  }

  async function run(kind: Pending["kind"]) {
    setLoading(true);
    setError("");
    try {
      const res = kind !== "block"
        ? await fetch(`/api/friends/${username}`, { method: "DELETE" })
        : await fetch(`/api/blocks/${username}`, { method: "PUT" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      close();
      window.dispatchEvent(new Event("notifications:changed"));
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      ref={root}
      className={`relative ${className}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          close();
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Más acciones con ${displayName}`}
        title="Más acciones"
        onClick={() => (open ? close() : setOpen(true))}
        className="flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg"
      >
        <EllipsisVertical size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          role={pending ? "dialog" : "menu"}
          aria-label={pending ? pending.question : `Acciones con ${displayName}`}
          className="absolute right-0 top-10 z-30 w-60 animate-pop rounded-md border border-line-strong bg-panel p-1 shadow-[0_12px_30px_rgba(0,0,0,0.5)]"
        >
          {pending ? (
            <div className="p-2 text-sm">
              <p className="text-fg">{pending.question}</p>
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" data-autofocus onClick={() => setPending(null)} disabled={loading} className="rounded-md border border-line-strong px-3 py-1.5 font-semibold text-fg transition-colors hover:border-fg">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void run(pending.kind)}
                  disabled={loading}
                  className="flex items-center gap-1.5 rounded-md border border-danger px-3 py-1.5 font-semibold text-danger transition-colors enabled:hover:bg-danger/15 disabled:opacity-50"
                >
                  {loading && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} {pending.confirm}
                </button>
              </div>
              {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
            </div>
          ) : (
            <>
              {isFriend && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => setPending({ kind: "unfriend", question: `¿Eliminar a ${displayName} de tus amigos?`, confirm: "Eliminar" })}
                >
                  <UserMinus size={16} aria-hidden="true" className="text-muted" /> Eliminar de amigos
                </button>
              )}
              {sentRequest && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => setPending({ kind: "cancel", question: `¿Cancelar la solicitud a ${displayName}?`, confirm: "Cancelar solicitud" })}
                >
                  <UserMinus size={16} aria-hidden="true" className="text-muted" /> Cancelar solicitud
                </button>
              )}
              {canBlock && (
                <button
                  type="button"
                  role="menuitem"
                  className={`${item} text-danger`}
                  onClick={() => setPending({ kind: "block", question: `¿Bloquear a ${displayName}? Dejará de poder escribirte y enviarte solicitudes.`, confirm: "Bloquear" })}
                >
                  <Ban size={16} aria-hidden="true" /> Bloquear
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
