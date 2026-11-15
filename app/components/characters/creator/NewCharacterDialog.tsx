"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BookOpen, Library, Map as MapIcon, Plus } from "lucide-react";
import { CORE_BOOK_KEY } from "@/lib/rules/catalog/pickBooks";
import type { BookOption } from "@/lib/rules/catalog/types";
import { field, labelClass, primaryButton, secondaryButton } from "@/app/components/ui/formStyles";

type Props = {
  systems: { id: string; name: string; creator: boolean }[];
  campaigns: { id: string; name: string; systemId: string; restrictBooks: boolean; allowedBooks: string[] }[];
  books: BookOption[];
};

/* «Prepara tu personaje»: elige juego y campaña (opcional). Por defecto se usa solo el Manual del Jugador 2024; con
   «Añadir otros libros de reglas» se añaden los que se marquen (en una campaña que filtra libros, solo los suyos).
   Al continuar lleva al creador con esos datos en la dirección. */
export default function NewCharacterDialog({ systems, campaigns, books }: Props) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [systemId, setSystemId] = useState(systems.find((s) => s.creator)?.id ?? "");
  const [campaignId, setCampaignId] = useState("");
  const [filter, setFilter] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const systemCampaigns = useMemo(() => campaigns.filter((c) => c.systemId === systemId), [campaigns, systemId]);
  const systemBooks = useMemo(() => books.filter((b) => b.systemId === systemId), [books, systemId]);
  const campaign = systemCampaigns.find((c) => c.id === campaignId);
  const campaignRestricts = campaign?.restrictBooks ?? false;
  const coreBook = systemBooks.find((b) => b.key === CORE_BOOK_KEY);
  // Los que se pueden añadir a las reglas básicas: los del sistema o, si la campaña filtra, solo los que permite
  const extraBooks = systemBooks.filter((b) => b.key !== CORE_BOOK_KEY && (!campaignRestricts || campaign!.allowedBooks.includes(b.id)));

  // Foco inicial en el título (el lector lo anuncia y ningún campo aparece «activo» sin tocarlo) y cierre con Escape
  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function changeSystem(id: string) {
    setSystemId(id);
    setCampaignId("");
    setPicked([]);
  }

  function changeCampaign(id: string) {
    setCampaignId(id);
    setPicked([]);
  }

  function toggleBook(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ system: systemId });
    if (campaignId) params.set("campaign", campaignId);
    // Siempre las reglas básicas y, si se usan otros libros, los marcados que sigan disponibles
    const extra = filter ? picked.filter((id) => extraBooks.some((b) => b.id === id)) : [];
    const chosen = [...(coreBook ? [coreBook.id] : []), ...extra];
    if (chosen.length > 0) params.set("books", chosen.join(","));
    router.push(`/characters/new?${params.toString()}`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-md bg-brand px-4 py-2 font-heading text-sm font-bold text-white transition-colors hover:bg-brand-hover"
      >
        <Plus size={16} aria-hidden="true" /> Crear personaje
      </button>

      {/* En el cuerpo de la página: dentro de un contenedor animado (el estado vacío), `position: fixed` queda atrapado en él */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${uid}-title`}
            onSubmit={submit}
            className="flex max-h-full w-full max-w-lg animate-pop flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
          >
            <div className="border-b border-line bg-surface/50 p-6">
              <h3 id={`${uid}-title`} ref={titleRef} tabIndex={-1} className="font-heading text-2xl font-extrabold text-fg outline-none">
                Prepara tu personaje
              </h3>
              <p className="mt-1 text-sm text-muted">Elige el juego, la campaña y los libros de reglas. Después empezarás a crearlo paso a paso.</p>
            </div>

            <div className="space-y-6 overflow-y-auto p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-system`} className={`${labelClass} flex items-center gap-2`}>
                  <BookOpen size={14} className="text-brand-soft" aria-hidden="true" /> Sistema de juego
                </label>
                <select
                  id={`${uid}-system`}
                  value={systemId}
                  onChange={(e) => changeSystem(e.target.value)}
                  className={field}
                >
                  {systems.map((s) => (
                    <option key={s.id} value={s.id} disabled={!s.creator}>
                      {s.name}{s.creator ? "" : " (Próximamente)"}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`${uid}-campaign`} className={`${labelClass} flex items-center gap-2`}>
                  <MapIcon size={14} className="text-brand-soft" aria-hidden="true" /> Campaña <span className="font-normal text-muted">(opcional)</span>
                </label>
                <select
                  id={`${uid}-campaign`}
                  value={campaignId}
                  onChange={(e) => changeCampaign(e.target.value)}
                  className={field}
                >
                  <option value="">Sin campaña</option>
                  {systemCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Libros de reglas: lo que va siempre (las reglas básicas) y, debajo, la fila entera para añadir otros, que
                despliega su lista ahí mismo */}
            <fieldset>
              <legend className={labelClass}>Libros de reglas</legend>
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface/40">
                <div className="flex items-center gap-3 p-4 text-sm">
                  <Library size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-fg">{coreBook?.name ?? "Reglas básicas"}</span>
                    <span className="block text-muted">Reglas básicas: se usan siempre.</span>
                  </span>
                  <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs font-bold text-muted">Incluido</span>
                </div>

                <label className="flex cursor-pointer items-center gap-3 p-4 text-sm transition-colors hover:bg-surface/60 has-disabled:cursor-not-allowed has-disabled:opacity-60 has-disabled:hover:bg-transparent">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-fg">Añadir otros libros de reglas</span>
                    <span className="block text-muted">
                      {extraBooks.length === 0
                        ? (campaignRestricts ? "Esta campaña solo permite las reglas básicas." : "No tienes otros libros para este juego.")
                        : campaignRestricts ? "Esta campaña solo permite algunos: elige entre ellos." : "Más especies, clases, trasfondos y dotes."}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={filter && extraBooks.length > 0}
                    disabled={extraBooks.length === 0}
                    onChange={(e) => setFilter(e.target.checked)}
                    className="peer sr-only"
                  />
                  {/* Interruptor dibujado; el foco del teclado se ve en él */}
                  <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-panel transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
                </label>

                {filter && extraBooks.length > 0 && (
                  <div className="animate-fade-in max-h-52 space-y-1 overflow-y-auto p-3" role="group" aria-label="Libros adicionales">
                    {extraBooks.map((b) => (
                      <label key={b.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface/60">
                        <input
                          type="checkbox"
                          checked={picked.includes(b.id)}
                          onChange={() => toggleBook(b.id)}
                          className="h-4 w-4 shrink-0 accent-brand"
                        />
                        {b.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {filter && extraBooks.length > 0 && (
                <p aria-live="polite" className="mt-2 text-xs text-muted">
                  {picked.length === 0 ? "Marca al menos uno o se usarán solo las reglas básicas." : `${picked.length} ${picked.length === 1 ? "libro añadido" : "libros añadidos"}.`}
                </p>
              )}
            </fieldset>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-surface/50 p-4">
              <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>Cancelar</button>
              <button type="submit" disabled={!systemId} className={primaryButton}>Continuar</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}
