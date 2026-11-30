import Link from "next/link";
import HeroSlideshow from "@/app/components/home/HeroSlideshow";
import { HOME_IMAGES } from "@/app/components/home/homeImages";
import { ArrowRight } from "lucide-react";
import { glassButton, primaryButton } from "@/app/components/ui/formStyles";

/* Portada panorámica del Inicio público (Explore). Las ilustraciones ocupan toda la portada y rotan con zoom y fundido
   (HeroSlideshow, que pone también el velo diagonal y el remate de piedra); el texto lleva una sombra suave para leerse
   sobre cualquiera. Son decorativas: todo lo que cuenta va en HTML. */
export default function PublicHero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <HeroSlideshow slides={HOME_IMAGES.publicHero} className="absolute inset-0 -z-10" />

      <div className="mx-auto flex max-w-app flex-col justify-center px-5 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)] pb-24 pt-14 sm:min-h-[36rem] sm:pb-32 sm:pt-16 lg:min-h-[40rem]">
        <h1 id="hero-title" className="mt-3 max-w-[15ch] font-heading text-[clamp(2.5rem,5.4vw,4.25rem)] font-extrabold leading-[1.04] text-fg">
          Toda aventura comienza con un personaje.
        </h1>
        <p className="mt-6 max-w-[34rem] text-base leading-relaxed text-fg/90 sm:text-lg">
          Crea personajes, organiza campañas y comparte aventuras con tu grupo. Todo lo que necesitas para jugar al rol, en
          un solo lugar.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/sign_up" className={`${primaryButton} min-h-12`}>
            Empieza tu aventura <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="/systems" className={`${glassButton} min-h-12`}>Explorar sistemas</Link>
        </div>
      </div>
    </section>
  );
}
