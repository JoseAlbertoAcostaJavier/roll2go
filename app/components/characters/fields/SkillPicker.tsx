"use client";

import { useEffect } from "react";
import { Check } from "lucide-react";
import { labelClass } from "@/app/components/ui/formStyles";
import NativeSelect from "@/app/components/ui/NativeSelect";

/** `disabled`: motivo por el que no se puede elegir (p. ej. «Requiere nivel 5»); se muestra desactivada. */
export type PickerOption = { id: string; label: string; disabled?: string };

/* Una fila de desplegables, uno por elección (habilidades, pericias, maestrías…). Lo elegido en uno no aparece en los
   demás. `value` guarda una posición por desplegable ("" = sin elegir). */
export default function SkillPicker({
  id, label, count, options, value, onChange, hint,
}: {
  id: string;
  label: string;
  count: number;
  /** Opciones disponibles (sin las que ya da otra fuente). */
  options: PickerOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Texto bajo la etiqueta (p. ej. «Ya tienes: Perspicacia (trasfondo)»). */
  hint?: string;
}) {
  const slots = Array.from({ length: count }, (_, i) => value[i] ?? "");
  const chosen = slots.filter(Boolean).length;

  // Lo elegido que ya no está entre las opciones (p. ej. una habilidad que ahora da el trasfondo) o que ya no se puede
  // elegir deja de estarlo. Sin opciones (aún cargando, o un borrador recuperado) no se toca nada.
  const valid = (v: string) => options.some((o) => o.id === v && !o.disabled);
  const stale = options.length > 0 && slots.some((v) => v && !valid(v));
  useEffect(() => {
    if (stale) onChange(slots.map((v) => (v && valid(v) ? v : "")));
  }, [stale]); // eslint-disable-line react-hooks/exhaustive-deps

  function set(i: number, v: string) {
    const next = [...slots];
    next[i] = v;
    onChange(next);
  }

  // Listas de hasta 40 opciones (habilidades, maestrías con armas, pericias): casillas en forma de chip, con todas las opciones a la vista,
  // en lugar de desplegables que las esconden (auditoría UI/UX 30-11, CRE-03 y LVL-02). Mismo formato de valor.
  const chips = options.length > 0 && options.length <= 40;
  function toggle(v: string) {
    const at = slots.indexOf(v);
    if (at >= 0) return set(at, "");
    const free = slots.indexOf("");
    if (free >= 0) set(free, v);
  }
  if (chips) {
    const full = chosen >= count;
    return (
      <fieldset className="min-w-0">
        <legend className={labelClass}>
          {label} <span className="font-normal text-muted">· elige {count} ({chosen}/{count})</span>
        </legend>
        {hint && <p className="mb-2 text-xs text-muted">{hint}</p>}
        <div className="flex flex-wrap gap-2">
          {options.map((o, i) => {
            const on = slots.includes(o.id);
            const off = !on && (full || !!o.disabled);
            return (
              <label
                key={o.id}
                title={o.disabled ?? undefined}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                  on ? "border-brand bg-brand/10 text-fg" : off ? "cursor-not-allowed border-line text-muted/70" : "cursor-pointer border-line-strong text-fg hover:border-fg"
                }`}
              >
                <input
                  id={i === 0 ? id : undefined}
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  disabled={off}
                  onChange={() => toggle(o.id)}
                />
                {on && <Check size={14} strokeWidth={3} className="text-brand-soft" aria-hidden="true" />}
                {o.label}
                {o.disabled && <span className="sr-only"> ({o.disabled})</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  return (
    // (min-w-0: un fieldset no encoge por debajo de su contenido y las opciones largas desbordan a 375 px)
    <fieldset className="min-w-0">
      <legend className={labelClass}>
        {label} <span className="font-normal text-muted">· elige {count} ({chosen}/{count})</span>
      </legend>
      {hint && <p className="mb-2 text-xs text-muted">{hint}</p>}
      <div className="flex flex-wrap gap-2">
        {slots.map((v, i) => (
          <NativeSelect
            key={i}
            id={i === 0 ? id : `${id}-${i}`}
            aria-label={`${label} ${i + 1} de ${count}`}
            className="flex-1 basis-40"
            filled={!!v}
            value={v}
            onChange={(e) => set(i, e.target.value)}
          >
            <option value="">Elige…</option>
            {options
              .filter((o) => o.id === v || !slots.includes(o.id))
              .map((o) => (
                <option key={o.id} value={o.id} disabled={!!o.disabled}>
                  {o.disabled ? `${o.label} — ${o.disabled}` : o.label}
                </option>
              ))}
          </NativeSelect>
        ))}
      </div>
    </fieldset>
  );
}
