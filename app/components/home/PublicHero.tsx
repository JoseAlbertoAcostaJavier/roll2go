import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";

/* Portada panorámica del Inicio público (Explore). La ilustración ocupa todo el ancho con el grupo a la derecha y una
   máscara de pizarra de izquierda a derecha para que el texto se lea. En móvil la ilustración es una franja arriba (las
   caras quedan visibles) y el texto va delante, sobre su final fundido. La ilustración es decorativa: todo lo que
   cuenta va en HTML. */
export default function PublicHero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <div className="absolute inset-x-0 top-0 -z-10 h-[min(62vw,22rem)] sm:h-full">
        <Image
          src="/assets/systems/pathfinder2e.webp"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[72%_30%] sm:object-[85%_center]"
        />
        {/* Máscara: de izquierda a derecha en escritorio; de arriba abajo en móvil, para fundir la franja con el texto */}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-surface/10 via-surface/40 to-surface sm:bg-linear-to-r sm:from-surface sm:from-30% sm:via-surface/75 sm:via-55% sm:to-surface/5" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 hidden h-32 bg-linear-to-t from-surface to-transparent sm:block" />
      </div>

      <div className="mx-auto flex max-w-320 flex-col justify-center px-5 pb-24 pt-[min(48vw,17rem)] sm:min-h-[36rem] sm:pb-32 sm:pt-16 lg:min-h-[40rem]">
        <p className="text-meta font-bold uppercase tracking-[0.16em] text-brand-soft">Roll2Go — Tu mesa de rol digital</p>
        <h1 id="hero-title" className="mt-3 max-w-[15ch] font-heading text-[clamp(2.5rem,5.4vw,4.25rem)] font-extrabold leading-[1.04] text-fg">
          Toda aventura comienza con un personaje.
        </h1>
        <p className="mt-5 max-w-[46ch] text-base text-fg/85 sm:text-lg">
          Crea personajes, organiza tus campañas y comparte historias con tu grupo. Todo lo que necesitas para llevar tus
          aventuras a la mesa.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href="/sign_up" className={`${primaryButton} min-h-12`}>
            Empieza a crear <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="/systems" className={`${secondaryButton} min-h-12 bg-surface/70`}>Explorar sistemas</Link>
        </div>
        <p className="mt-4 text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/sign_in" className="font-semibold text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
            Inicia sesión
          </Link>
        </p>
      </div>
    </section>
  );
}
