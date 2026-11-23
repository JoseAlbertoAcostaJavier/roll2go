import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";

export type PrepItem = { label: string; href: string; done: boolean };

/* Lo que falta por preparar de una campaña recién creada. Solo lo ve el DM, solo hasta la primera partida y solo
   mientras quede algo pendiente: al crear se piden pocos datos y esto recuerda el resto sin obligar a nada. */
export default function PrepChecklist({ items }: { items: PrepItem[] }) {
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return null;

  return (
    <section aria-labelledby="prep-title" className="rounded-xl border border-line bg-panel p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 id="prep-title" className="font-heading font-bold">Prepara la campaña</h2>
        <span className="text-xs text-muted">{done} de {items.length}</span>
      </div>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.label}>
            {item.done ? (
              <span className="flex min-h-10 items-center gap-2.5 px-1 text-sm text-muted line-through decoration-line-strong">
                <Check size={16} className="shrink-0" aria-hidden="true" />
                {item.label}
                <span className="sr-only">(hecho)</span>
              </span>
            ) : (
              <Link
                href={item.href}
                className="group flex min-h-10 items-center gap-2.5 rounded-md px-1 text-sm font-semibold text-fg transition-colors hover:bg-surface"
              >
                <span className="h-4 w-4 shrink-0 rounded-full border-2 border-line-strong" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                <ChevronRight size={16} className="text-muted group-hover:text-fg" aria-hidden="true" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
