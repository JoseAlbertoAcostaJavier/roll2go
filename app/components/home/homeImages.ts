/* Ilustraciones del Inicio, en un solo sitio. Para cambiar una imagen:
   1. Copia el archivo a `public/` (por ejemplo `public/assets/home/mi-imagen.webp`).
   2. Cambia aquí su `src` por la ruta desde `public/`, empezando por «/» («/assets/home/mi-imagen.webp»).
   3. Si la parte importante queda cortada, ajusta `position` (clases object-position de Tailwind, ver abajo).

   Formatos: WebP, JPG o PNG (WebP pesa menos). Next.js las redimensiona y optimiza solas.
   - Portadas (hero): panorámicas, 1920 × 1080 o más anchas. Rotan solas: cada una hace un zoom lento de `HERO_INTERVAL`
     milisegundos y, al terminar, se funde con la siguiente. Para añadir o quitar una, edita la lista `heroSlides`.
     La izquierda queda bajo el texto y la máscara oscura: mejor con los personajes en el centro o a la derecha.
   - Tarjetas: apaisadas (unas 1136 × 720), con el personaje a la DERECHA y la izquierda lisa del color de fondo (ahí va
     el texto). El color de la tarjeta (`theme`) debería parecerse al fondo de la imagen para que el fundido no se note.

   `position`: qué parte se ve cuando la imagen no cabe entera. Ejemplos: "object-center", "object-top", "object-right",
   o un punto exacto "object-[70%_30%]" (70 % desde la izquierda, 30 % desde arriba). Escríbelo siempre entero (Tailwind
   solo genera las clases que encuentra escritas tal cual en el código).

   `theme` (solo tarjetas): `base` es el color de fondo, `light` el brillo de la esquina superior derecha, `shade` la
   sombra bajo el texto (en «R G B», sin comas) y `accent` el color del enlace y del borde al pasar el ratón. */

export type HeroSlide = { src: string; position: string };

export type CardTheme = { base: string; light: string; shade: string; accent: string };
export type CardImage = { src: string; position: string; theme: CardTheme };

/** Cuánto dura cada imagen de la portada (zoom completo), en milisegundos. El fundido dura 1,2 s más. */
export const HERO_INTERVAL = 7000;

/** Remate de piedra del borde inferior de las portadas (franja de 1920 × 36). */
export const HERO_STONE = "/assets/home/stone.png";

/** Imágenes que rotan en las dos portadas (con y sin sesión), en este orden. */
const heroSlides: HeroSlide[] = [
  { src: "/assets/home/hero/background-2.webp", position: "object-[60%_40%]" },
  { src: "/assets/home/hero/background-1.webp", position: "object-[60%_30%]" },
  { src: "/assets/home/hero/background-3.webp", position: "object-[55%_30%]" },
  { src: "/assets/home/hero/background-4.webp", position: "object-[60%_30%]" },
  { src: "/assets/home/hero/background-5.webp", position: "object-[65%_35%]" },
  { src: "/assets/home/hero/background-6.webp", position: "object-[70%_60%]" },
  { src: "/assets/home/hero/background-7.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-8.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-9.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-10.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-11.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-12.webp", position: "object-[45%_20%]" },
  { src: "/assets/home/hero/background-13.webp", position: "object-[45%_20%]" },
];

const violet: CardTheme = { base: "#120f26", light: "#47368a", shade: "14 11 32", accent: "#d9ccf5" };
const red: CardTheme = { base: "#1c090c", light: "#8c2a22", shade: "26 7 10", accent: "#f5c3b8" };
const green: CardTheme = { base: "#03241d", light: "#167a58", shade: "2 26 20", accent: "#bfead9" };

const character: CardImage = { src: "/assets/home/create-character.webp", position: "object-[right_top]", theme: violet };
const campaign: CardImage = { src: "/assets/home/create-campaign.webp", position: "object-[right_top]", theme: red };
const community: CardImage = { src: "/assets/home/create-community.webp", position: "object-[right_top]", theme: green };

/** Pizarra neutra para las secciones sin tarjeta propia en el Inicio (Sistemas). */
const slate: CardTheme = { base: "#101416", light: "#34433f", shade: "16 20 22", accent: "#f2f4f3" };

/** Bandas de cabecera de las secciones (PageHeader, variante «banner»): cada sección hereda el color y la ilustración de
    su tarjeta del Inicio, para que al entrar se reconozca el mismo mundo. */
export const SECTION_ART = {
  characters: character,
  campaigns: campaign,
  social: community,
  systems: { src: "/assets/home/hero/background-3.webp", position: "object-[60%_35%]", theme: slate } satisfies CardImage,
};

export const HOME_IMAGES = {
  /** Portada del Inicio público (visitantes). */
  publicHero: heroSlides,
  /** Portada del Inicio con sesión. */
  hubHero: heroSlides,

  /** Tarjetas del Inicio con sesión. */
  hubCards: {
    characters: character,
    social: community,
    campaigns: campaign,
  },

  /** Tarjetas del Inicio público. */
  publicCards: {
    characters: character,
    campaigns: campaign,
    community: community,
  },

  /** «Tu aventura, a tu manera» y el personaje de las preguntas frecuentes (Inicio público). El de las preguntas va
      recortado, con fondo transparente y de cuerpo entero (se coloca de pie a la derecha; `position` no se usa). */
  editorial: { src: "/assets/systems/dnd2024.webp", position: "object-[40%_center]" },
  faq: { src: "/assets/home/faq.webp", position: "object-top" },
};
