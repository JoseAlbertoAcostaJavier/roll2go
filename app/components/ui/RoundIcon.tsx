"use client";

import { useState } from "react";
import { iconSrc, type IconKind } from "@/lib/utils/icons";

// La insignia de clase se amplía para llenar el círculo; la escuela conserva el cuadrado completo.
const BADGE_ZOOM = 1.1;

/* Icono decorativo. Las escuelas usan esquinas redondeadas; el resto conserva el círculo.
   Si no carga la imagen, muestra la inicial del nombre. */
export default function RoundIcon({ kind, id, label, size = 44, className = "" }: {
  kind: Exclude<IconKind, "status">;
  /** Identificador (clase, especie) o letra de escuela de 5etools. */
  id: string | null | undefined;
  label?: string;
  size?: number;
  className?: string;
}) {
  const src = iconSrc(kind, id);
  // La escuela conserva su ilustración cuadrada completa; solo se amplía la clase.
  const badge = kind === "class";
  // Ruta cuya imagen falló (al cambiar de icono se vuelve a intentar)
  const [failed, setFailed] = useState<string | null>(null);
  const show = !!src && failed !== src;
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden ${kind === "school" ? "rounded-lg bg-white" : "rounded-full border-2 border-white bg-surface"} font-heading font-bold text-muted shadow-sm ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          className={`animate-fade-in h-full w-full ${badge ? "object-contain" : "object-cover"}`}
          style={badge ? { transform: `scale(${BADGE_ZOOM})` } : undefined}
          onError={() => setFailed(src)}
        />
      ) : (
        label?.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}
