"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { HERO_INTERVAL, HERO_STONE, type HeroSlide } from "@/app/components/home/homeImages";

/** Lo que dura el fundido entre imágenes; debe coincidir con `duration-[1200ms]` de abajo. */
const FADE_MS = 1200;

/* Fondo rotatorio de las portadas del Inicio (DESIGN.md §7.19). Cada imagen hace un zoom lento (Ken Burns) durante
   `interval`; al terminar, la siguiente aparece encima con un fundido de 1,2 s mientras la anterior se apaga. La que se
   va conserva su zoom final hasta ser invisible y solo entonces se desmonta, así que nunca da un salto.
   Solo se montan la imagen visible, la que se está yendo y la siguiente (para que ya esté cargada al aparecer).
   - Con la pestaña oculta no avanza; al volver pasa a la siguiente con un zoom nuevo.
   - Con movimiento reducido no hay zoom: las imágenes solo se funden (más rápido, por la regla global).
   Las imágenes son decorativas (alt=""). */
export default function HeroSlideshow({
  slides,
  interval = HERO_INTERVAL,
  /* Ancho real que ocupa la imagen: la portada es baja y ancha en escritorio pero casi cuadrada en móvil, así que con
     `object-cover` la imagen (16:9) se pinta más ancha que la pantalla, y encima el zoom la amplía hasta 1,18×.
     Con «100vw» Next servía una versión pequeña (828 px en un móvil, 1920 px en escritorio) que se veía estirada.
     118vw cubre el zoom; 64rem (móvil) y 84rem (desde sm) cubren el alto de la portada multiplicado por 1,78 y el zoom. */
  sizes = "(min-width: 40rem) max(118vw, 84rem), max(118vw, 64rem)",
  className,
}: {
  slides: HeroSlide[];
  interval?: number;
  sizes?: string;
  /** Caja del fondo (posición y alto); las imágenes la llenan. */
  className: string;
}) {
  const [{ current, previous }, setShow] = useState<{ current: number; previous: number | null }>({ current: 0, previous: null });
  const count = slides.length;

  // Avance: al acabar el zoom de la actual, pasa a la siguiente
  useEffect(() => {
    if (count < 2) return;
    let timer: number | undefined;
    const advance = () => setShow((s) => ({ current: (s.current + 1) % count, previous: s.current }));
    const onVisibility = () => {
      window.clearTimeout(timer);
      // De vuelta a la pestaña: la imagen ya terminó su zoom mientras tanto, así que se pasa a la siguiente
      if (!document.hidden) advance();
    };
    if (!document.hidden) timer = window.setTimeout(advance, interval);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [current, count, interval]);

  // La anterior se desmonta cuando ya es invisible
  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => setShow((s) => ({ ...s, previous: null })), FADE_MS + 100);
    return () => window.clearTimeout(timer);
  }, [previous]);

  if (!count) return null;
  const next = (current + 1) % count;

  return (
    <div className={className}>
      {slides.map((slide, i) => {
        const active = i === current;
        const leaving = i === previous;
        if (!active && !leaving && !(count > 1 && i === next)) return null;
        return (
          <Image
            key={slide.src}
            src={slide.src}
            alt=""
            fill
            preload={i === 0}
            loading={i === 0 ? undefined : "eager"}
            sizes={sizes}
            quality={90}
            style={{ animationDuration: `${interval}ms` }}
            className={`object-cover ${slide.position} transition-opacity duration-[1200ms] ease-in-out [transform:scale(1.09)] ${
              active ? "z-[1] opacity-100" : "opacity-0"
            } ${active || leaving ? "motion-safe:animate-ken-burns" : ""}`}
          />
        );
      })}
      {/* Velo de izquierda a derecha: muy oscuro bajo el texto (≈90 % → 75 %), más ligero en el centro (≈40 %) y casi
          transparente a la derecha (≈15 %), donde la ilustración se ve entera. En móvil, donde el texto cubre casi todo
          el ancho, un velo uniforme más. */}
      <div aria-hidden="true" className="absolute inset-0 z-[2] bg-surface/45 sm:bg-transparent" />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-[linear-gradient(90deg,rgb(20_24_26/0.9)_0%,rgb(20_24_26/0.75)_32%,rgb(20_24_26/0.4)_58%,rgb(20_24_26/0.15)_100%)]"
      />
      {/* Remate de piedra en el borde inferior: separa la portada del resto y las tarjetas montan encima */}
      <div aria-hidden="true" className="absolute inset-x-0 -bottom-2 z-[3] h-9">
        <Image src={HERO_STONE} alt="" fill sizes="100vw" className="object-cover" />
      </div>
    </div>
  );
}
