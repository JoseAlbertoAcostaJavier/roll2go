import Image from "next/image";
import { Check } from "lucide-react";
import { HOME_IMAGES } from "@/app/components/home/homeImages";

const POINTS = [
  "Un creador guiado con las reglas de D&D 5.5: si lo dejas a medias, se guarda como borrador.",
  "Una ficha viva para jugar desde el móvil o el portátil, y exportarla a PDF cuando quieras.",
  "Campañas con próxima sesión, asistencia, diario y foro para todo el grupo.",
  "Amigos, mensajes y un perfil donde enseñar tus personajes.",
];

/* «Tu aventura, a tu manera»: bloque editorial con el texto a la izquierda y una ilustración grande a la derecha, sobre
   un fondo algo más claro que la página (#22292c, pizarra; nunca blanco) para cambiar de ritmo entre secciones. */
export default function EditorialSection() {
  return (
    <section aria-labelledby="editorial-title" className="mt-16 bg-[#22292c] sm:mt-20">
      <div className="mx-auto grid max-w-320 items-center gap-10 px-5 py-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:py-20">
        <div>
          <p className="text-meta font-bold uppercase tracking-[0.16em] text-brand-soft">Tu aventura, a tu manera</p>
          <h2 id="editorial-title" className="mt-3 max-w-[18ch] font-heading text-[clamp(1.9rem,3.6vw,2.75rem)] font-extrabold leading-tight text-fg">
            De la primera ficha a una campaña inolvidable.
          </h2>
          <p className="mt-4 max-w-[52ch] text-muted">
            Roll2Go acompaña a cada jugador y a cada máster en todo el camino: preparar, jugar y recordar lo que pasó en la
            mesa.
          </p>
          <ul className="mt-6 grid gap-3">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3 text-fg/90">
                <Check size={18} aria-hidden="true" className="mt-1 shrink-0 text-brand-soft" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line lg:aspect-[5/4]">
          <Image
            src={HOME_IMAGES.editorial.src}
            alt=""
            fill
            sizes="(min-width: 1024px) 55vw, 100vw"
            className={`object-cover ${HOME_IMAGES.editorial.position}`}
          />
        </div>
      </div>
    </section>
  );
}
