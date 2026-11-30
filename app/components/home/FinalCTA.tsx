import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { primaryButton } from "@/app/components/ui/formStyles";

/* Llamada final del Inicio público: crear la cuenta (la única acción en rojo del bloque). */
export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-app px-5 pb-16">
      <div className="relative overflow-hidden rounded-xl border border-line-strong bg-panel px-6 py-10 text-center sm:px-10 sm:py-14">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 mx-auto h-0.5 w-24 bg-brand" />
        <h2 id="cta-title" className="font-heading text-[clamp(1.75rem,3.4vw,2.5rem)] font-extrabold leading-tight text-fg">
          Tu próxima aventura empieza aquí.
        </h2>
        <p className="mx-auto mt-3 max-w-[46ch] text-muted">Crea tu personaje y prepara tu próxima partida con Roll2Go.</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          <Link href="/sign_up" className={`${primaryButton} min-h-12`}>
            Crear cuenta <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="/sign_in" className="inline-flex min-h-11 items-center text-sm font-semibold text-muted underline-offset-4 hover:text-fg hover:underline">
            Ya tengo cuenta
          </Link>
        </div>
      </div>
    </section>
  );
}
