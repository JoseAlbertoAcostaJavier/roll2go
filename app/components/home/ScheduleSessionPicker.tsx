"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus } from "lucide-react";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { secondaryButton } from "@/app/components/ui/formStyles";

const sessionHref = (id: string) => `/campaigns/${id}#proxima-sesion`;

/* Acción de «Todavía no hay sesiones programadas» para quien dirige. Con una sola campaña, un enlace directo
   («Fijar sesión en Galatea»); con varias, un desplegable para elegir en cuál (la de actividad más reciente, primero) y
   el botón que lleva a su tarjeta de próxima sesión. Sin campaña elegida de antemano: antes se preseleccionaba la
   primera y era fácil ir a la equivocada (auditoría UI/UX 30-11, HOME-03). La sesión se fija allí: nada de la portada la
   cambia por un toque. */
export default function ScheduleSessionPicker({ campaigns }: { campaigns: { id: string; name: string }[] }) {
  const router = useRouter();
  const uid = useId();
  const [picked, setPicked] = useState("");
  if (!campaigns.length) return null;

  if (campaigns.length === 1) {
    return (
      <Link href={sessionHref(campaigns[0].id)} className={`${secondaryButton} px-4 py-2 text-sm`}>
        <CalendarPlus size={16} aria-hidden="true" /> Fijar sesión en {campaigns[0].name}
      </Link>
    );
  }

  return (
    <form
      className="flex w-full flex-wrap items-center gap-2 sm:w-auto"
      onSubmit={(e) => {
        e.preventDefault();
        if (picked) router.push(sessionHref(picked));
      }}
    >
      <label htmlFor={`${uid}-campaign`} className="sr-only">Campaña en la que fijar la sesión</label>
      <NativeSelect id={`${uid}-campaign`} value={picked} onChange={(e) => setPicked(e.target.value)} className="min-w-0 flex-1 text-sm sm:w-56 sm:flex-none">
        <option value="" disabled>Elige campaña…</option>
        {campaigns.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </NativeSelect>
      <button type="submit" disabled={!picked} className={`${secondaryButton} px-4 py-2 text-sm`}>
        <CalendarPlus size={16} aria-hidden="true" /> Fijar sesión
      </button>
    </form>
  );
}
