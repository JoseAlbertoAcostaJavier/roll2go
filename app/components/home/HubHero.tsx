import type { ReactNode } from "react";
import HeroSlideshow from "@/app/components/home/HeroSlideshow";
import { HOME_IMAGES } from "@/app/components/home/homeImages";

/* Portada del Inicio con sesión: la misma composición que la pública (ilustraciones rotatorias a toda la portada, velo
   diagonal y remate de piedra), más baja, con el saludo, una frase y las dos acciones de crear. La próxima sesión va en su
   propia sección, debajo, para que la portada sea siempre igual. Todo en blanco salvo «Crear personaje», la única acción en rojo. */
export default function HubHero({
  name,
  welcome,
  actions,
}: {
  name: string;
  /** Usuario nuevo (sin personajes ni campañas): una frase de bienvenida bajo el saludo. */
  welcome: boolean;
  actions: ReactNode;
}) {
  return (
    <section aria-labelledby="hub-title" className="relative isolate overflow-hidden">
      <HeroSlideshow slides={HOME_IMAGES.hubHero} className="absolute inset-0 -z-10" />

      <div className="mx-auto flex max-w-320 flex-col justify-center px-5 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)] pb-22 pt-14 sm:min-h-[30rem] sm:pb-28 sm:pt-12">
        <p className="text-meta font-bold uppercase tracking-[0.16em] text-fg">Tu mesa de rol</p>
        <h1 id="hub-title" className="mt-3 max-w-[18ch] font-heading text-[clamp(2.5rem,5.4vw,4.25rem)] font-extrabold leading-[1.04] text-fg wrap-anywhere">
          Hola, {name}
        </h1>

        <p className="mt-4 max-w-[46ch] text-base text-fg/85 sm:text-lg">
          {welcome ? "Te ayudamos a preparar tu primera partida." : "Tu mesa de rol te espera. Prepara tu próxima aventura."}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
      </div>
    </section>
  );
}
