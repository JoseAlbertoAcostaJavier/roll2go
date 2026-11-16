"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import Dialog, { dialogDanger, dialogSecondary, WarningIcon } from "@/app/components/ui/Dialog";

type Step = "confirm" | "notes";

/* Expulsar a un participante en dos pasos: confirmar (con la opción de añadirlo a la lista de bloqueados) y,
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
      <button
        type="button"
        onClick={(e) => setOpener(e.currentTarget)}
        aria-haspopup="dialog"
        className="-my-2.5 inline-flex min-h-10 items-center py-2.5 text-sm font-semibold text-brand-soft hover:underline"
      >
        Expulsar<span className="sr-only"> a {name}</span>
      </button>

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
