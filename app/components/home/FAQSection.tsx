import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { HOME_IMAGES } from "@/app/components/home/homeImages";

// Solo lo que la app hace hoy: nada de precios ni promesas sin fecha
const FAQ = [
  {
    q: "¿Qué es Roll2Go?",
    a: "Una mesa de rol digital en español: creas y guardas tus personajes, organizas campañas con tu grupo y consultas las reglas del sistema, desde el ordenador o el móvil.",
  },
  {
    q: "¿Qué sistemas puedo usar?",
    a: "Ahora mismo, D&D 5.5 (2024), con su creador de personajes y su catálogo de especies, clases, trasfondos y dotes. Otros sistemas, como D&D 5e (2014), Pathfinder 2 o La Llamada de Cthulhu, llegarán más adelante.",
  },
  {
    q: "¿Necesito una cuenta?",
    a: "Para consultar los sistemas y probar los dados, no. Para crear personajes, unirte a campañas o hablar con tu grupo, sí: así se guarda todo y lo tienes en cualquier dispositivo.",
  },
  {
    q: "¿Cómo juego con mi grupo?",
    a: "Quien dirige crea la campaña e invita al resto con un enlace o un código. Dentro tenéis la próxima sesión con asistencia, los personajes del grupo, el diario y un foro.",
  },
  {
    q: "¿Puedo imprimir mi ficha?",
    a: "Sí. La ficha se puede exportar a PDF para imprimirla o llevarla a la mesa en papel.",
  },
];

/* Preguntas frecuentes en acordeones discretos (details/summary: teclado y lector de pantalla de serie). En escritorio,
   a la derecha, un personaje recortado (PNG/WebP con transparencia, sin marco) de pie sobre el borde inferior de la
   sección, más alto que ella: la cabeza asoma por encima del borde superior. Va detrás del texto y no recibe clics; es
   decorativo. Su alto tiene tope para no ampliarlo por encima de su tamaño real (la imagen mide 340 × 699). */
export default function FAQSection() {
  return (
    <section aria-labelledby="faq-title" className="relative isolate mx-auto max-w-320 px-5 py-14 sm:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-[4%] -z-10 hidden h-[calc(100%+8rem)] max-h-[44rem] w-[min(30%,22rem)] lg:block">
        <Image
          src={HOME_IMAGES.faq.src}
          alt=""
          fill
          sizes="352px"
          className="object-contain object-bottom drop-shadow-[0_18px_30px_rgb(0_0_0/0.45)]"
        />
      </div>
      <div className="lg:max-w-[64%]">
        <h2 id="faq-title" className="font-heading text-2xl font-bold sm:text-3xl">Preguntas frecuentes</h2>
        <div className="mt-6 divide-y divide-line border-y border-line">
          {FAQ.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-heading font-bold text-fg marker:hidden hover:text-brand-soft [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-[64ch] pb-5 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
