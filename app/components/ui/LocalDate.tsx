"use client";

import { useSyncExternalStore } from "react";
import { useServerTimeZone } from "@/app/components/ui/TimeZone";

const noop = () => () => {};

function format(iso: string, withTime: boolean, timeOnly: boolean, timeZone?: string) {
  const d = new Date(iso);
  return timeOnly
    ? new Intl.DateTimeFormat("es-ES", { timeStyle: "short", timeZone }).format(d)
    : new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", ...(withTime ? { timeStyle: "short" as const } : {}), timeZone }).format(d);
}

/* Fecha en la hora del navegador. En el servidor se pinta igual pero en la zona guardada del usuario (ver TimeZone.tsx):
   el texto no cambia al hidratar. */
export default function LocalDate({
  iso,
  withTime = true,
  timeOnly = false,
}: {
  iso: string;
  withTime?: boolean;
  timeOnly?: boolean;
}) {
  const zone = useServerTimeZone();
  const text = useSyncExternalStore(
    noop,
    () => format(iso, withTime, timeOnly),
    () => format(iso, withTime, timeOnly, zone),
  );
  return <time dateTime={iso}>{text}</time>;
}
