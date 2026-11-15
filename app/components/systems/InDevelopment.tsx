import Image from "next/image";
import Link from "next/link";
import { Hammer } from "lucide-react";
import type { System } from "@/lib/utils/systems";

// Página de un sistema que aún no se puede usar
export default function InDevelopment({ system }: { system: System }) {
  return (
    <div className="mx-auto max-w-3xl animate-fade-up px-5 py-12 text-center">
      <div className="relative mx-auto mb-8 aspect-[16/7] overflow-hidden rounded-xl border border-line">
        <Image src={system.image} alt="" fill sizes="(min-width: 768px) 48rem, 100vw" className="object-cover opacity-60" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-transparent" aria-hidden="true" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold text-white">{system.name}</h1>
      <p className="mx-auto mt-4 flex max-w-lg items-start justify-center gap-2 text-muted">
        <Hammer size={18} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
        Este sistema aún está en desarrollo, espera próximas actualizaciones.
      </p>
      <Link href="/" className="mt-8 inline-block font-semibold text-brand-soft hover:underline">Volver a Inicio</Link>
    </div>
  );
}
