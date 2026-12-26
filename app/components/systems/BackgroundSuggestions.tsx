import Bbcode from "@/app/components/ui/Bbcode";
import type { BackgroundData } from "@/lib/rules/types";

export const SUGGESTION_TITLES = { personality: "Rasgos de personalidad", ideals: "Ideales", bonds: "Vínculos", flaws: "Defectos" } as const;

/* Sugerencias de un trasfondo para la ficha: su texto, la especialidad y las listas de personalidad, ideales, vínculos y
   defectos, cada una plegada porque pueden ser largas. */
export default function BackgroundSuggestions({ suggestions: s }: { suggestions: NonNullable<BackgroundData["suggestions"]> }) {
  const lists = [
    ...(s.specialty ? [{ title: s.specialty.name, text: s.specialty.text, items: s.specialty.options }] : []),
    ...(Object.keys(SUGGESTION_TITLES) as (keyof typeof SUGGESTION_TITLES)[]).map((id) => ({ title: SUGGESTION_TITLES[id], text: "", items: s[id] ?? [] })),
  ].filter((l) => l.items.length || l.text);
  return (
    <div className="space-y-2">
      {s.text && <Bbcode source={s.text} className="text-sm" />}
      {lists.map((l) => (
        <details key={l.title} className="rounded-md border border-line px-3">
          <summary className="cursor-pointer py-2.5 text-sm font-semibold">{l.title}{l.items.length > 0 && <span className="font-normal text-muted"> ({l.items.length})</span>}</summary>
          {l.text && <Bbcode source={l.text} className="mb-2 text-sm" />}
          <ol className="mb-3 list-decimal space-y-1 pl-6 text-sm text-muted">{l.items.map((x) => <li key={x} className="wrap-anywhere">{x}</li>)}</ol>
        </details>
      ))}
    </div>
  );
}
