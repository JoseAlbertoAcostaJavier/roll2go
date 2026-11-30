"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useDistanceUnit } from "@/app/components/ui/DistanceUnit";
import { DISTANCE_UNIT_COOKIE, formatFeet, type DistanceUnit } from "@/lib/utils/distance";

const OPTIONS: { value: DistanceUnit; label: string; hint: string }[] = [
  { value: "ft", label: "Pies", hint: "Como en el manual original: velocidad 30 pies, alcance 60 pies." },
  { value: "m", label: "Metros", hint: "Equivalencia del manual en español: 5 pies = 1,5 m." },
];

function saveUnitCookie(unit: DistanceUnit) {
  document.cookie = `${DISTANCE_UNIT_COOKIE}=${unit}; path=/; max-age=31536000; samesite=lax`;
}

/* Unidad de las distancias (velocidad, alcances, sentidos, áreas). Se guarda en una cookie de este navegador, como la
   zona horaria, para que el servidor pinte ya en la buena unidad; al cambiarla se vuelve a pedir la página. */
export default function DistanceUnitForm() {
  const current = useDistanceUnit();
  const router = useRouter();
  const [saved, setSaved] = useState(false);

  function choose(unit: DistanceUnit) {
    saveUnitCookie(unit);
    setSaved(true);
    router.refresh();
  }

  return (
    <fieldset className="rounded-xl border border-line bg-panel p-5 sm:p-6">
      <legend className="sr-only">Unidad de distancia</legend>
      <h2 className="font-heading text-lg font-bold text-fg">Unidad de distancia</h2>
      <p className="mt-1 text-sm text-muted">
        Para la velocidad, los alcances, los sentidos y las áreas de la ficha, los conjuros y el compendio. Se recuerda en este navegador.
      </p>
      <div role="radiogroup" aria-label="Unidad de distancia" className="mt-4 grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((o) => {
          const active = current === o.value;
          return (
            <label
              key={o.value}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                active ? "border-brand bg-brand/10" : "border-line hover:border-line-strong"
              }`}
            >
              <input type="radio" name="distance-unit" value={o.value} checked={active} onChange={() => choose(o.value)} className="sr-only" />
              <span
                aria-hidden="true"
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-brand bg-brand text-white" : "border-line-strong"}`}
              >
                {active && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-fg">{o.label}</span>
                <span className="mt-0.5 block text-sm text-muted">{o.hint}</span>
                <span className="mt-2 block text-xs text-muted">Ejemplo: velocidad {formatFeet(30, o.value)}</span>
              </span>
            </label>
          );
        })}
      </div>
      <p role="status" className="mt-3 min-h-5 text-sm text-success">{saved ? "Guardado." : ""}</p>
    </fieldset>
  );
}
