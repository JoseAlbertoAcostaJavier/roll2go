import { Check } from "lucide-react";
import { StatusIcon } from "../sheet/StatusBadge";
import FieldError from "./FieldError";
import { STATUSES, type Status } from "./constants";

/* Estado del personaje: en activo, retirado, fallecido o PNJ. `compact` (el creador, donde casi siempre se deja «En
   activo»): una fila de segmentos con el icono y el nombre, y la descripción solo del elegido. */
export default function StatusField({
  value, onChange, errors, compact = false,
}: {
  value: Status;
  onChange: (status: Status) => void;
  errors: Record<string, string>;
  compact?: boolean;
}) {
  if (compact) {
    const current = STATUSES.find((s) => s.id === value);
    return (
      <>
        <div role="radiogroup" aria-label="Estado" aria-describedby="status-description" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STATUSES.map((s) => {
            const selected = value === s.id;
            return (
              <label
                key={s.id}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                  selected ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
                }`}
              >
                <input type="radio" name="status" value={s.id} checked={selected} onChange={() => onChange(s.id)} className="sr-only" />
                <StatusIcon status={s.id} size={15} />
                <span className="min-w-0 truncate">{s.label}</span>
              </label>
            );
          })}
        </div>
        {current && <p id="status-description" className="mt-1.5 text-xs text-muted">{current.description}</p>}
        <FieldError errors={errors} keys={["status"]} />
      </>
    );
  }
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
