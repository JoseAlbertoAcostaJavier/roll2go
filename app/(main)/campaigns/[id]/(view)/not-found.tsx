import Link from "next/link";
import { SearchX } from "lucide-react";

/* Algo de dentro de la campaña que ya no existe (un hilo o una nota borrados): se queda la cabecera con las pestañas,
   desde donde se puede seguir. */
export default function CampaignItemNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <SearchX size={28} className="text-muted" aria-hidden="true" />
      <h2 className="font-heading text-lg font-bold">Esto ya no está en la campaña</h2>
      <p className="max-w-md text-sm text-muted">
        Puede que se haya borrado o que el enlace esté mal escrito. Usa las pestañas de arriba para seguir.
      </p>
      <Link href="/campaigns" className="text-sm font-semibold text-brand-soft hover:underline">
        Ir a Mis campañas
      </Link>
    </div>
  );
}
