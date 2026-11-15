import { ChevronDown } from "lucide-react";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { field, labelClass } from "@/app/components/ui/formStyles";
import { ALIGNMENTS } from "@/lib/rules/dnd2024/sheet/alignments";
import FieldError from "./FieldError";
import { LIMITS, MAX_XP } from "./constants";

export type InfoValues = {
  alignment: string;
  age: string;
  xp: string;
  appearance: string;
  backstory: string;
  languages: string;
  notes: string;
};

/* Alineamiento, edad, PX, apariencia, historia, idiomas y notas. Con `collapsible` (el creador), los textos largos y
   opcionales van plegados: abiertos si ya tienen algo o un error. */
export default function InfoFields({
  values, errors, onChange, hideLanguages, collapsible,
}: {
  values: InfoValues;
  errors: Record<string, string>;
  /** Cambia un campo; `key` es también la clave del error del servidor que deja de aplicar. */
  onChange: (patch: Partial<InfoValues>, ...errorKeys: string[]) => void;
  /** El creador elige los idiomas en su propia sección. */
  hideLanguages?: boolean;
  collapsible?: boolean;
}) {
  // Un texto largo: plegable en el creador, a la vista en la edición
  const longField = (key: "appearance" | "backstory" | "notes", label: string, hint: string, body: React.ReactNode) =>
    collapsible ? (
      <details open={!!values[key] || !!errors[key]} className="group/info border-t border-line pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md py-1 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block font-semibold text-fg">{label} <span className="font-normal text-muted">(opcional)</span></span>
            <span className="block text-xs text-muted">{hint}</span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/info:rotate-180" />
        </summary>
        <div className="mt-3">{body}</div>
      </details>
    ) : (
      <div>
        <label htmlFor={key} className={labelClass}>{label}</label>
        {body}
      </div>
    );

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="alignment" className={labelClass}>Alineamiento</label>
        <select id="alignment" className={field} value={values.alignment} onChange={(e) => onChange({ alignment: e.target.value }, "alignment")}>
          <option value="">Sin alineamiento</option>
          {ALIGNMENTS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        {values.alignment && (
          <p className="mt-1 text-sm text-muted">{ALIGNMENTS.find((a) => a.id === values.alignment)?.description}</p>
        )}
        <FieldError errors={errors} keys={["alignment"]} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="age" className={labelClass}>Edad</label>
          <input id="age" className={field} maxLength={LIMITS.age} value={values.age} onChange={(e) => onChange({ age: e.target.value }, "age")} />
          <FieldError errors={errors} keys={["age"]} />
        </div>
        <div>
          <label htmlFor="xp" className={labelClass}>Puntos de experiencia</label>
          <input
            id="xp"
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_XP}
            step={1}
            className={field}
            value={values.xp}
            placeholder="0"
            onChange={(e) => onChange({ xp: e.target.value }, "xp")}
          />
          <FieldError errors={errors} keys={["xp"]} />
        </div>
      </div>
      {longField("appearance", "Apariencia", "Cómo es a simple vista: rasgos, ropa, gestos.", <>
        <textarea id="appearance" aria-label={collapsible ? "Apariencia" : undefined} rows={3} className={field} maxLength={LIMITS.appearance} value={values.appearance} placeholder="Alta, de pelo cano y una cicatriz en la ceja…" onChange={(e) => onChange({ appearance: e.target.value }, "appearance")} />
        <FieldError errors={errors} keys={["appearance"]} />
      </>)}
      {longField("backstory", "Historia", "De dónde viene y qué le mueve.", <>
        <BbcodeEditor
          id="backstory"
          value={values.backstory}
          onChange={(v) => onChange({ backstory: v }, "backstory")}
          placeholder="Cuenta la historia de tu personaje: sus orígenes, qué le motiva y los momentos que le marcaron…"
        />
        <FieldError errors={errors} keys={["backstory"]} />
      </>)}
      {!hideLanguages && <div>
        <label htmlFor="languages" className={labelClass}>Idiomas</label>
        <input id="languages" className={field} maxLength={LIMITS.languages} value={values.languages} onChange={(e) => onChange({ languages: e.target.value }, "languages")} />
        <FieldError errors={errors} keys={["languages"]} />
      </div>}
      {longField("notes", "Otras notas", "Lo que quieras tener a mano en la partida.", <>
        <textarea id="notes" aria-label={collapsible ? "Otras notas" : undefined} rows={4} className={field} maxLength={LIMITS.notes} value={values.notes} onChange={(e) => onChange({ notes: e.target.value }, "notes")} />
        <FieldError errors={errors} keys={["notes"]} />
      </>)}
    </div>
  );
}
