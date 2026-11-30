"use client";

import { usePathname } from "next/navigation";

/* Marco de la cabecera de una campaña. El banner (la portada de la mesa) solo se enseña en el Resumen: en Diario, Foro,
   Personajes o Participantes empujaba el contenido unos 230 px hacia abajo en cada visita (auditoría UI/UX 30-11,
   CAMP-01). Es un componente de cliente porque el layout no se vuelve a ejecutar al cambiar de pestaña. */
export default function CampaignHeaderFrame({
  base,
  imageUrl,
  children,
}: {
  /** `/campaigns/<id>`: la ruta del Resumen */
  base: string;
  imageUrl: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const banner = Boolean(imageUrl) && (pathname === base || pathname === `${base}/`);
  return (
    <>
      {/* El banner se funde con la mesa (máscara de degradado, el gesto de la marca), pero se deja ver: es la
          presentación de la campaña, no un fondo. El título queda sobre su parte baja. */}
      {banner && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl!}
          alt=""
          className="pointer-events-none absolute inset-x-0 -top-2 h-48 w-full rounded-xl object-cover opacity-75 [mask-image:linear-gradient(to_bottom,black_45%,transparent)] sm:h-56"
        />
      )}
      <div className={`relative flex flex-wrap items-end justify-between gap-4 ${banner ? "pt-28 sm:pt-36" : ""}`}>{children}</div>
    </>
  );
}
