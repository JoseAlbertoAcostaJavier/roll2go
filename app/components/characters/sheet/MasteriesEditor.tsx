"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { refFromKey } from "../creator/ClassFeaturesSection";
import type { PickerOption } from "../fields/SkillPicker";
import { Check, Settings2, Star } from "lucide-react";
import { SectionBar, toggleIcon } from "./statUi";

/* Maestrías con armas: a la vista, solo las elegidas; «Gestionar maestrías» despliega todas las armas posibles con un botón
   por arma, hasta las que dan sus clases. El dueño puede cambiarlas libremente (Roll2Go
   no registra los descansos largos, tras los que la regla permite cambiar una). `current` y las opciones van por `libro:clave`. */
export default function MasteriesEditor({ characterId, isOwner, allowed, current, options }: {
  characterId: string;
  isOwner: boolean;
  /** Número de maestrías que dan sus clases. */
  allowed: number;
  /** Las actuales, con su etiqueta («Espada corta (Vejar)»). */
  current: PickerOption[];
  /** Armas con maestría y con competencia (del Bárbaro, solo cuerpo a cuerpo). */
  options: PickerOption[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(current.map((c) => c.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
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
    <section aria-label="Maestría con armas" className="animate-fade-up">
      <SectionBar title="Maestría con armas" extra={`${value.length}/${allowed}`}>
        {isOwner && (
          <button
            type="button"
            aria-expanded={managing}
            onClick={() => setManaging((m) => !m)}
            className="flex items-center gap-1.5 rounded-md border border-line-strong px-2.5 py-1 font-semibold transition-colors hover:border-brand-soft print:hidden"
          >
            {managing ? <><Check size={14} aria-hidden="true" /> Listo</> : <><Settings2 size={14} aria-hidden="true" /> Gestionar maestrías ({value.length}/{allowed})</>}
          </button>
        )}
      </SectionBar>
      {error && <p role="alert" className="mt-1 px-3 text-xs text-danger">{error}</p>}
      {list.length === 0 && <p className="px-3 py-2 text-sm text-muted">{isOwner ? "Sin maestrías elegidas: pulsa «Gestionar maestrías»." : "Sin maestrías elegidas."}</p>}
      <ul className="mt-1 max-h-72 divide-y divide-line overflow-y-auto print:max-h-none">
        {list.map((o) => {
          const on = value.includes(o.id);
          return (
            <li key={o.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${on ? "" : "print:hidden"}`}>
              {isOwner && managing ? (
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`Maestría con ${o.label}`}
                  disabled={saving || (!on && value.length >= allowed)}
                  onClick={() => toggle(o.id, !on)}
                  className={`${toggleIcon} print:hidden`}
                >
                  <Star size={15} aria-hidden="true" />
                </button>
              ) : (
                <Star size={14} aria-hidden="true" className="shrink-0 fill-brand-soft text-brand-soft" />
              )}
              <span className="font-semibold text-fg">{o.label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
