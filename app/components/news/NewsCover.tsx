import Image from "next/image";
import MaskIcon from "@/app/components/ui/MaskIcon";
import logo from "@/assets/logo.png";
import { coverFocusClass, type CoverFocus } from "@/lib/shared/news";

/* Portada 16:9 de una publicación. Sin imagen, una presentación de marca (pizarra, el d20 en trazo y el logotipo):
   siempre la misma, nunca una imagen al azar. Es decorativa: el título va al lado, en HTML. */
export default function NewsCover({
  url,
  focus = "center",
  className = "",
  eager = false,
}: {
  url: string | null;
  focus?: CoverFocus;
  className?: string;
  /** Portada de la página de la noticia: se carga sin esperar. */
  eager?: boolean;
}) {
  return (
    <div className={`relative aspect-video overflow-hidden bg-panel ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading={eager ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-cover ${coverFocusClass[focus]}`}
        />
      ) : (
        <BrandCover />
      )}
    </div>
  );
}

function BrandCover() {
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-linear-to-br from-panel-raised via-panel to-surface">
      {/* Trama de mesa muy tenue: líneas de la cuadrícula de combate */}
      <div className="absolute inset-0 opacity-[0.07] bg-[linear-gradient(var(--color-fg)_1px,transparent_1px),linear-gradient(90deg,var(--color-fg)_1px,transparent_1px)] bg-size-[2rem_2rem]" />
      <MaskIcon src="/assets/icons/dice/d20.svg" size={160} className="absolute -right-6 -bottom-8 text-line-strong/50" />
      <span className="absolute bottom-0 left-0 h-1 w-16 bg-brand" />
      <Image src={logo} alt="" className="absolute left-[8%] top-1/2 h-auto w-[38%] max-w-44 -translate-y-1/2 opacity-90" sizes="176px" />
    </div>
  );
}
