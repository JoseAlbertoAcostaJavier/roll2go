"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { HOME_IMAGES } from "@/app/components/home/homeImages";

const slides = HOME_IMAGES.publicHero;
// Encuadres del panel de acceso: priorizan los protagonistas en el recorte vertical.
// La coordenada vertical conserva las caras cuando el panel pasa a ser una franja móvil.
const authPositions: Record<string, string> = {
  "/assets/home/hero/background-1.webp": "object-[88%_40%]", // Grupo de aventureros.
  "/assets/home/hero/background-2.webp": "object-[58%_40%]", // Conjuradora y llama.
  "/assets/home/hero/background-3.webp": "object-[52%_35%]", // Duelo en el aire.
  "/assets/home/hero/background-4.webp": "object-[87%_40%]", // Gigante y hechizo.
  "/assets/home/hero/background-7.webp": "object-[50%_30%]", // Guerrero con escudo.
  "/assets/home/hero/background-8.webp": "object-[82%_35%]", // Artista marcial.
  "/assets/home/hero/background-9.webp": "object-[72%_30%]", // Explorador del bosque.
  "/assets/home/hero/background-10.webp": "object-[50%_30%]", // Conjuradora alada.
  "/assets/home/hero/background-11.webp": "object-[50%_35%]", // Personaje entre ojos.
  "/assets/home/hero/background-12.webp": "object-[50%_35%]", // Guerrero del hacha.
  "/assets/home/hero/background-13.webp": "object-[85%_35%]", // Criatura acuática.
};
const storageKey = "roll2go:auth-background";
// Una elección por documento: ni Strict Mode ni navegar entre formularios la cambian.
let current: number | null = null;

function subscribe(onChange: () => void) {
  if (current === null) {
    let previous: string | null = null;
    try { previous = sessionStorage.getItem(storageKey); } catch { /* Almacenamiento bloqueado. */ }
    const candidates = slides.map((_, index) => index).filter((index) => slides[index].src !== previous);
    current = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
    try { sessionStorage.setItem(storageKey, slides[current].src); } catch { /* Funciona sin persistencia. */ }
    onChange();
  }
  return () => {};
}

export default function AuthBackground() {
  const index = useSyncExternalStore(subscribe, () => current, () => null);
  if (index === null) return null;
  const slide = slides[index];

  /* Calidad: en escritorio el panel es estrecho pero ocupa toda la altura, así que con `object-cover` la imagen (16:9)
     se pinta a unas 1,78 veces el alto de la ventana, mucho más ancha que el panel. Con `sizes` en «42vw» Next elegía
     una versión de ~800 px y el navegador la estiraba al doble: de ahí el emborronado. `max(42vw, 178vh)` pide el
     ancho real; en pantallas estrechas es una franja a todo el ancho de hasta 18rem de alto (≥ 32rem de imagen).
     `quality={90}` (permitida en next.config.ts) evita volver a comprimir de más imágenes que ya vienen en WebP. */
  return (
    <Image
      src={slide.src}
      alt=""
      fill
      loading="eager"
      fetchPriority="high"
      quality={90}
      sizes="(min-width: 64rem) max(42vw, 178vh), max(100vw, 32rem)"
      className={`object-cover ${authPositions[slide.src] ?? "object-center"}`}
    />
  );
}
