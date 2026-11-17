"use client";

import { useSyncExternalStore } from "react";
import { useServerTimeZone } from "@/app/components/ui/TimeZone";

const noop = () => () => {};
const OPTIONS: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" };

/** Fecha de una sesión de juego («sáb, 22 nov, 18:00») en la hora del navegador; en el servidor, en la zona guardada
 *  del usuario (ver TimeZone.tsx), para que no cambie al hidratar. */
export default function SessionDate({ iso, long = false }: { iso: string; long?: boolean }) {
  const zone = useServerTimeZone();
  const opts: Intl.DateTimeFormatOptions = long ? { ...OPTIONS, weekday: "long", month: "long" } : OPTIONS;
  const text = useSyncExternalStore(
    noop,
    () => new Intl.DateTimeFormat("es-ES", opts).format(new Date(iso)),
    () => new Intl.DateTimeFormat("es-ES", { ...opts, timeZone: zone }).format(new Date(iso)),
  );
  return <time dateTime={iso}>{text}</time>;
}
