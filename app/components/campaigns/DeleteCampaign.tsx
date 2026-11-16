"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Trash2, TriangleAlert } from "lucide-react";
import Dialog, { dialogDanger, dialogSecondary, WarningIcon } from "@/app/components/ui/Dialog";
import { field } from "@/app/components/ui/formStyles";

/* Zona de peligro al final de los ajustes: borrar la campaña exige escribir su nombre exacto. */
export default function DeleteCampaign({
  campaignId,
  campaignName,
}: {
  campaignId: string;
  campaignName: string;
}) {
  const router = useRouter();
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const matches = typed.trim() === campaignName.trim();

  function close() {
    if (loading) return;
    setOpener(null);
    setTyped("");
    setError("");
  }

  async function confirmDelete() {
    if (!matches || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmName: typed.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      router.push("/campaigns");
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="danger-zone" className="rounded-xl border border-brand-soft/40 p-5 sm:p-6">
      <h2 id="danger-zone" className="mb-1 font-heading text-xl font-bold">Zona de peligro</h2>
      <p className="mb-4 text-sm text-muted">
        Borrar la campaña elimina también su diario, su foro y sus imágenes. Los personajes no se borran: se quedan sin campaña.
      </p>
      <button
        type="button"
        onClick={(e) => setOpener(e.currentTarget)}
        aria-haspopup="dialog"
        className="flex min-h-10 items-center gap-2 rounded-md border border-brand-soft/60 px-4 py-2 text-sm font-bold text-brand-soft transition-colors hover:bg-brand/10"
      >
        <Trash2 size={14} aria-hidden="true" /> Borrar campaña
      </button>

      {opener && (
        <Dialog
          title="¿Borrar la campaña?"
          opener={opener}
          onClose={close}
          size="md"
          icon={<WarningIcon><TriangleAlert size={20} aria-hidden="true" /></WarningIcon>}
        >
          <ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Se borrarán la campaña, su diario, su foro, su imagen, su icono y el contenido propio de la campaña.</li>
            <li>Los personajes no se borran: seguirán existiendo, pero sin campaña asignada.</li>
            <li>
              <strong className="text-fg">Esta acción no se puede deshacer.</strong>
            </li>
          </ul>

          <label htmlFor="confirm-name" className="mb-1.5 block text-sm">
            Para confirmar, escribe el nombre de la campaña:{" "}
            <strong className="break-all font-semibold text-fg">{campaignName}</strong>
          </label>
          <input
            id="confirm-name"
            data-autofocus
            type="text"
            value={typed}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && confirmDelete()}
            aria-describedby={error ? "confirm-name-error" : undefined}
            className={field}
          />
          {error && (
            <p id="confirm-name-error" className="mt-2 text-sm text-brand-soft" role="alert">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" onClick={close} disabled={loading} className={dialogSecondary}>
              Cancelar
            </button>
            <button type="button" onClick={confirmDelete} disabled={!matches || loading} className={dialogDanger}>
              {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              Borrar definitivamente
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
