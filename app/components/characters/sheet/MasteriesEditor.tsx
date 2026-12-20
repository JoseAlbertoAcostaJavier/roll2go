"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { refFromKey } from "../creator/ClassFeaturesSection";
import { Check, Settings2 } from "lucide-react";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { sheetUiSrc } from "@/lib/utils/icons";
import StatDialog from "./StatDialog";
import { Dist } from "@/app/components/ui/DistanceUnit";
import { SectionBar, switchThumb, switchTrack } from "./statUi";

/** Un arma con maestría: su propiedad (`Vejar`, con lo que hace) y la clase que la da. */
export type MasteryOption = { id: string; name: string; property: string; text: string; source: string };

// Arma | propiedad | origen (también en la barra de la sección)
const propertyColumn = "w-20 shrink-0 sm:w-28";
const sourceColumn = "w-16 shrink-0 sm:w-36";

/* Maestrías con armas: a la vista, solo las elegidas; «Gestionar maestrías» despliega las armas del inventario con maestría y
   competencia, con un interruptor por arma (la píldora de Roll20, con el emblema `mastery.svg` en el botón), hasta las que
   dan sus clases. El dueño puede cambiarlas libremente (Roll2Go
   no registra los descansos largos, tras los que la regla permite cambiar una). `current` y las opciones van por `libro:clave`. */
export default function MasteriesEditor({ characterId, isOwner, allowed, current, options }: {
  characterId: string;
  isOwner: boolean;
  /** Número de maestrías que dan sus clases. */
  allowed: number;
  current: MasteryOption[];
  /** Armas con maestría y con competencia (del Bárbaro, solo cuerpo a cuerpo). */
  options: MasteryOption[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(current.map((c) => c.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [property, setProperty] = useState<{ option: MasteryOption; opener: HTMLElement } | null>(null);
  const [managing, setManaging] = useState(false);

  if (allowed === 0 && current.length === 0) return null;
  // Las elegidas primero y, al gestionar, el resto
  const all = [...current, ...options.filter((o) => !current.some((c) => c.id === o.id))];
  const list = isOwner && managing ? all : all.filter((o) => value.includes(o.id));

  async function toggle(id: string, on: boolean) {
    const before = value;
    const next = on ? [...value, id] : value.filter((k) => k !== id);
    setValue(next);
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/characters/${characterId}/masteries`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ masteries: next.map(refFromKey), partial: true }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setValue(before);
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      router.refresh();
    } catch {
      setValue(before);
      setError("No se pudo conectar con el servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Maestría con armas" className="animate-rise">
      <SectionBar title="Maestría con armas" extra={`${value.length}/${allowed}`}>
        {isOwner && (
          <button
            type="button"
            aria-expanded={managing}
            onClick={() => setManaging((m) => !m)}
            className="flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 py-1 font-semibold transition-colors hover:border-brand-soft print:hidden"
          >
            {managing ? <><Check size={14} aria-hidden="true" /> Listo</> : <><Settings2 size={14} aria-hidden="true" /> Gestionar</>}
          </button>
        )}
      </SectionBar>
      {list.length > 0 && (
        <div aria-hidden="true" className="mt-1 flex gap-3 px-3 text-xs font-medium text-muted">
          <span className="flex-1">Arma</span><span className={propertyColumn}>Propiedad</span><span className={sourceColumn}>Origen</span>
        </div>
      )}
      {error && <p role="alert" className="mt-1 px-3 text-xs text-danger">{error}</p>}
      {list.length === 0 && <p className="px-3 py-2 text-sm text-muted">{isOwner ? "Sin maestrías elegidas: pulsa «Gestionar maestrías»." : "Sin maestrías elegidas."}</p>}
      <ul className={`mt-1 divide-y divide-line ${managing ? "max-h-72 overflow-y-auto print:max-h-none" : ""}`}>
        {list.map((o) => {
          const on = value.includes(o.id);
          return (
            <li key={o.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${on ? "" : "print:hidden"}`}>
              {!isOwner ? (
                // Solo lectura: la píldora encendida, sin atenuar (solo se ven las elegidas)
                <span aria-hidden="true" className="relative inline-flex h-[1.125rem] w-8 shrink-0 items-center rounded-full bg-brand print:hidden">
                  <span className="absolute right-0.5 grid size-3.5 place-items-center rounded-full bg-white">
                    <MaskIcon src={sheetUiSrc("mastery")} size={9} className="text-brand" />
                  </span>
                </span>
              ) : (
              <label
                title={on ? "Quitar la maestría" : "Elegir la maestría"}
                className={`${switchTrack} after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] print:hidden`}
              >
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={on}
                  disabled={saving || (!on && value.length >= allowed)}
                  aria-label={`Maestría con ${o.name}`}
                  onChange={() => toggle(o.id, !on)}
                />
                <span aria-hidden="true" className={switchThumb}>
                  <MaskIcon src={sheetUiSrc("mastery")} size={9} className="text-brand opacity-0 transition-opacity group-has-checked:opacity-100" />
                </span>
              </label>
              )}
              <span className="min-w-0 flex-1 font-semibold text-fg">{o.name}</span>
              <span className={propertyColumn}>
                {o.text ? (
                  <button
                    type="button" data-print="text" aria-haspopup="dialog" title={`Qué hace ${o.property}`}
                    onClick={(e) => setProperty({ option: o, opener: e.currentTarget })}
                    className="relative font-semibold text-brand-soft decoration-dotted underline-offset-4 after:absolute after:-inset-2 after:content-[''] hover:underline"
                  >
                    {o.property}
                  </button>
                ) : <span className="text-muted">{o.property || "—"}</span>}
              </span>
              <span className={`${sourceColumn} text-muted`}>{o.source || "—"}</span>
            </li>
          );
        })}
      </ul>
      {property && createPortal(
        <StatDialog title={property.option.property} description="" onClose={() => setProperty(null)} opener={property.opener}>
          <p className="mb-3 text-sm font-semibold text-muted">Propiedad de maestría · {property.option.name}</p>
          <p><Dist>{property.option.text}</Dist></p>
        </StatDialog>,
        document.body,
      )}
    </section>
  );
}
