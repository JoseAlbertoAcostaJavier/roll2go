"use client";

/* Interruptor «Solo en español» de los listados del compendio: oculta las entradas cuyo texto solo existe en inglés
   (las marcadas con «EN»). Desactivado por defecto para no esconder contenido sin avisar (auditoría UI/UX 30-11, G-06). */
export default function OnlySpanish({ checked, onChange, hidden }: { checked: boolean; onChange: (v: boolean) => void; hidden: number }) {
  return (
    <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-xs font-semibold text-muted hover:text-fg">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-brand"
      />
      Solo en español
      <span className="font-normal">({hidden} solo en inglés)</span>
    </label>
  );
}
