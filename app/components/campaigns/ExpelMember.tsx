"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EllipsisVertical, LoaderCircle, TriangleAlert, UserX } from "lucide-react";
import Dialog, { dialogDanger, dialogSecondary, WarningIcon } from "@/app/components/ui/Dialog";

type Step = "confirm" | "notes";

/* Menú de tres puntos de cada participante (para el DM). Expulsar es raro y destructivo: va dentro del menú, no como
   texto rojo en cada fila.
   Expulsar a un participante en dos pasos: confirmar (con la opción de añadirlo a la lista de bloqueados) y,
   si tenía notas en el diario, decidir si se mantienen (por defecto) o se borran. */
export default function ExpelMember({
  campaignId,
  userId,
  name,
}: {
  campaignId: string;
  userId: string;
  name: string;
}) {
  const router = useRouter();
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [step, setStep] = useState<Step>("confirm");
  const [ban, setBan] = useState(false);
  const [notes, setNotes] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRoot = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Abierto: el foco va a la opción; se cierra al pulsar fuera
  useEffect(() => {
    if (!menuOpen) return;
    menuRoot.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: MouseEvent) => {
      if (!menuRoot.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  // La página se refresca solo al terminar: la fila del expulsado desaparece y, si se hiciera antes,
  // se cerraría el cuadro a mitad del proceso
  function finish() {
    setOpener(null);
    setStep("confirm");
    router.refresh();
  }

  // Escape o pulsar fuera: en el primer paso cancela; en el segundo equivale a «Mantener las notas»
  function close() {
    if (loading) return;
    if (step === "notes") return finish();
    setOpener(null);
    setError("");
  }

  async function call(url: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return null;
      }
      return data;
    } catch {
      setError("No se pudo conectar con el servidor.");
      return null;
    } finally {
      setLoading(false);
    }
  }

  async function expel() {
    const data = await call(`/api/campaigns/${campaignId}/members/${userId}${ban ? "?ban=1" : ""}`);
    if (!data) return;
    if (data.notes > 0) {
      setNotes(data.notes);
      setStep("notes");
    } else finish();
  }

  async function deleteNotes() {
    const data = await call(`/api/campaigns/${campaignId}/members/${userId}/notes`);
    if (data) finish();
  }

  return (
    <>
      <div
        ref={menuRoot}
        className="relative inline-block"
        onKeyDown={(e) => {
          if (e.key === "Escape" && menuOpen) {
            setMenuOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <button
          ref={menuButton}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Acciones sobre ${name}`}
          title="Acciones"
          onClick={() => setMenuOpen((o) => !o)}
          className="-my-1 flex size-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-panel hover:text-fg aria-expanded:bg-panel aria-expanded:text-fg"
        >
          <EllipsisVertical size={18} aria-hidden="true" />
        </button>
        {menuOpen && (
          <div role="menu" aria-label={`Acciones sobre ${name}`} className="absolute right-0 top-full z-30 mt-1 min-w-52 rounded-lg border border-line-strong bg-panel p-1 shadow-lg">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setOpener(menuButton.current);
              }}
              className="flex w-full items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-sm text-brand-soft outline-none hover:bg-surface focus-visible:bg-surface"
            >
              <UserX size={16} aria-hidden="true" /> Expulsar de la campaña…
            </button>
          </div>
        )}
      </div>

      {opener && (
        <Dialog
          key={step}
          title={step === "confirm" ? `¿Expulsar a ${name}?` : `${name} ya no está en la campaña`}
          opener={opener}
          onClose={close}
          size="md"
          icon={<WarningIcon><TriangleAlert size={20} aria-hidden="true" /></WarningIcon>}
        >
          {step === "confirm" ? (
            <>
              <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-muted">
                <li>Sus personajes de la campaña se quedarán sin campaña.</li>
                <li>Sus notas del diario se mantienen. Podrás borrarlas a continuación.</li>
                <li>Recibirá una notificación.</li>
              </ul>
              <label className="mb-5 flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={ban} onChange={(e) => setBan(e.target.checked)} className="mt-1 h-4 w-4 accent-brand" />
                <span>
                  <span className="block font-semibold">Añadir a la lista de bloqueados de la campaña</span>
                  <span className="block text-muted">No podrá volver a unirse por ningún enlace ni invitación.</span>
                </span>
              </label>
              {error && <p className="mb-4 text-sm text-brand-soft" role="alert">{error}</p>}
              <div className="flex flex-wrap justify-end gap-3">
                <button type="button" data-autofocus onClick={close} disabled={loading} className={dialogSecondary}>
                  Cancelar
                </button>
                <button type="button" onClick={expel} disabled={loading} className={dialogDanger}>
                  {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                  Expulsar
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mb-5 text-sm text-muted">
                Tenía <strong className="text-fg">{notes}</strong> {notes === 1 ? "nota" : "notas"} en el diario de
                la campaña. Por defecto se mantienen, pero puedes borrarlas ahora.
              </p>
              {error && <p className="mb-4 text-sm text-brand-soft" role="alert">{error}</p>}
              <div className="flex flex-wrap justify-end gap-3">
                <button type="button" onClick={deleteNotes} disabled={loading} className={dialogSecondary}>
                  {loading ? "Borrando..." : `Borrar ${notes === 1 ? "su nota" : "sus notas"}`}
                </button>
                <button type="button" data-autofocus onClick={finish} disabled={loading} className="flex min-h-10 items-center gap-2 rounded-md bg-brand px-4 py-2 text-sm font-bold text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-50">
                  Mantener las notas
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
