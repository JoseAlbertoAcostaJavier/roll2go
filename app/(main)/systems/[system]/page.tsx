import type { Metadata } from "next";
import Image from "next/image";
import { Construction } from "lucide-react";
import { SYSTEM_QUICK_LINKS, systemById } from "@/lib/utils/systems";
import QuickLinks from "@/app/components/systems/QuickLinks";
import { pageTitle } from "@/app/components/ui/formStyles";

type Props = { params: Promise<{ system: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { system } = await params;
  return { title: systemById(system)?.name ?? "Sistemas" };
}

// Portada de un sistema disponible: presentación en el centro y, a la derecha (debajo en móvil), «Jugar» y «Compendio»
export default async function SystemPage({ params }: Props) {
  const { system: id } = await params;
  const system = systemById(id)!;
  const links = SYSTEM_QUICK_LINKS(id);
  const pending = links.filter((l) => l.group === "compendium" && !l.href).map((l) => l.label);
  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <h1 className={`mb-6 ${pageTitle}`}>{system.name}</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article className="animate-fade-up overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
          <div className="relative aspect-[16/8]">
            <Image src={system.image} alt="" fill priority sizes="(min-width: 1024px) 50rem, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent" aria-hidden="true" />
            {system.logo && (
              // eslint-disable-next-line @next/next/no-img-element -- logotipo SVG sin tamaño propio, como en Inicio
              <img src={system.logo} alt="" className="absolute bottom-4 left-5 h-12 w-auto drop-shadow-lg sm:h-16" />
            )}
          </div>
          <div className="space-y-4 p-5 sm:p-6">
            {(system.about ?? []).map((p) => <p key={p.slice(0, 24)} className="leading-relaxed text-fg">{p}</p>)}
            <aside className="rounded-lg border border-line bg-surface p-4" aria-labelledby="in-progress-title">
              <h2 id="in-progress-title" className="flex items-center gap-2 font-heading text-sm font-bold text-fg">
                <Construction size={16} className="text-brand-soft" aria-hidden="true" /> Contenido en desarrollo
              </h2>
              <p className="mt-2 text-sm text-muted">Todavía faltan algunas secciones de esta edición. Estamos preparando:</p>
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-muted">
                {pending.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </aside>
          </div>
        </article>
        <div className="animate-fade-up lg:sticky lg:top-6 lg:self-start">
          <QuickLinks links={links} />
        </div>
      </div>
    </div>
  );
}
