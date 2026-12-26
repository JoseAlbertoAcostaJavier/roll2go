"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Dices, Lightbulb, LoaderCircle } from "lucide-react";
import Bbcode from "@/app/components/ui/Bbcode";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import { rollSuggestion, withSuggestion, type FieldSuggestions } from "@/lib/rules/dnd2024/sheet/backgroundSuggestions";
import { SHEET_TEXT_LIMITS, type SheetTextField } from "@/lib/rules/dnd2024/sheet/textFields";
import { saveField } from "./InlineText";
import StatDialog from "./StatDialog";

/* Botón «Sugerencias» de un texto de la ficha: abre la lista del trasfondo, de la que se elige una o se tira el dado. La
   elegida se añade a lo que ya hubiera escrito. */
export default function SuggestionsDialog({ characterId, field, value, suggestions: { title, hint, options } }: {
  characterId: string; field: SheetTextField; value: string; suggestions: FieldSuggestions;
}) {
  const router = useRouter();
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [rolled, setRolled] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function open(button: HTMLElement) {
    setOpener(button);
    setPicked(null);
    setRolled("");
    setError("");
  }
  function roll() {
    const i = rollSuggestion(options);
    setPicked(i);
    setRolled(`Ha salido un ${i + 1}: ${options[i]}`);
    document.getElementById(`suggestion-${field}-${i}`)?.scrollIntoView({ block: "nearest" });
  }
  async function use() {
    if (picked === null || saving) return;
    const next = withSuggestion(value, options[picked], SHEET_TEXT_LIMITS[field]);
    if (next !== value) {
      setSaving(true);
      const message = await saveField(characterId, field, next);
      setSaving(false);
      if (message) {
        setError(message);
        return;
      }
      router.refresh();
    }
    setOpener(null);
  }

  return (
    <>
      <button
        type="button" onClick={(e) => open(e.currentTarget)} aria-haspopup="dialog" aria-label={`Sugerencias: ${title}`}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold text-brand-soft hover:underline print:hidden"
      >
        <Lightbulb size={14} aria-hidden="true" /> Sugerencias
      </button>
      {opener && (
        <StatDialog title={title} description="" opener={opener} onClose={() => !saving && setOpener(null)} wide>
          {hint && <Bbcode source={hint} className="mb-3 text-sm" />}
          <ol className="max-h-[50vh] space-y-1.5 overflow-y-auto">
            {options.map((o, i) => (
              <li key={i} id={`suggestion-${field}-${i}`}>
                <button
                  type="button" aria-pressed={picked === i} onClick={() => { setPicked(i); setRolled(""); }}
                  className={`flex min-h-11 w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-soft ${
                    picked === i ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`}
                >
                  <span className="w-6 shrink-0 text-right font-bold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 wrap-anywhere">{o}</span>
                </button>
              </li>
            ))}
          </ol>
          <p role="status" className="sr-only">{rolled}</p>
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-brand-soft">{error}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-3">
            {options.length > 1 && <button type="button" onClick={roll} className={secondaryButton}><Dices size={16} aria-hidden="true" /> Tirar 1d{options.length}</button>}
            <button type="button" onClick={use} disabled={picked === null || saving} className={primaryButton}>
              {saving && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Usar esta
            </button>
          </div>
        </StatDialog>
      )}
    </>
  );
}
