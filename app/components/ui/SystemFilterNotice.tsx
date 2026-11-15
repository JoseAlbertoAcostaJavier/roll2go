import Link from "next/link";
import { Filter, X } from "lucide-react";
import { systemById } from "@/lib/utils/systems";

/** Dirección de la lista sin el filtro de sistema, con los demás parámetros. */
export function withoutSystem(base: string, params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (k === "system" || k === "page" || v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) query.append(k, one);
  }
  const s = query.toString();
  return s ? `${base}?${s}` : base;
}

// Aviso de una lista filtrada por sistema (al llegar desde la sección Sistemas), con el enlace para quitar el filtro
export default function SystemFilterNotice({ systemId, clearHref }: { systemId: string; clearHref: string }) {
  const name = systemById(systemId)?.name ?? systemId;
  return (
    <p role="status" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-surface/60 px-3 py-2 text-sm text-muted">
      <Filter size={14} className="text-brand-soft" aria-hidden="true" />
      <span>Mostrando solo <strong className="text-fg">{name}</strong></span>
      <Link href={clearHref} className="inline-flex items-center gap-1 font-semibold text-brand-soft hover:underline">
        <X size={14} aria-hidden="true" /> Quitar filtro
      </Link>
    </p>
  );
}
