import { Check } from "lucide-react";
import { StatusIcon } from "../sheet/StatusBadge";
import FieldError from "./FieldError";
import { STATUSES, type Status } from "./constants";

/* Estado del personaje: en activo, retirado, fallecido o PNJ. */
export default function StatusField({
  value, onChange, errors,
}: {
  value: Status;
  onChange: (status: Status) => void;
  errors: Record<string, string>;
}) {
  return (
    <>
      <div role="radiogroup" aria-label="Estado" className="grid gap-2.5 sm:grid-cols-2">
        {STATUSES.map((s) => {
          const selected = value === s.id;
          return (
            // El elegido se distingue por borde, fondo, icono en su color y la marca de check; el resto queda atenuado
            <label
              key={s.id}
              className={`relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                selected ? "border-brand bg-brand/10" : "border-line bg-surface/30 hover:border-line-strong hover:bg-surface/60"
              }`}
            >
              <input type="radio" name="status" value={s.id} checked={selected} onChange={() => onChange(s.id)} className="sr-only" />
              <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${selected ? "bg-brand text-white" : "bg-surface text-muted"}`}>
                <StatusIcon status={s.id} size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-bold ${selected ? "text-fg" : "text-fg/90"}`}>{s.label}</span>
                <span className="block text-xs text-muted">{s.description}</span>
              </span>
              {selected && (
                <span className="flex size-5 shrink-0 animate-pop items-center justify-center rounded-full bg-brand text-white">
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </label>
          );
        })}
      </div>
      <FieldError errors={errors} keys={["status"]} />
    </>
  );
}
