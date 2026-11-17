import Link from "next/link";
import { Clock, Map as MapIcon } from "lucide-react";
import { StatusIcon } from "./sheet/StatusBadge";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { classGlyphSrc } from "@/lib/utils/icons";
import { initialsOf } from "@/lib/utils/initials";
import CharacterCardMenu from "./CharacterCardMenu";

export type CharacterCardData = {
  id: string;
  name: string;
  portraitUrl: string | null;
  /** «Especie (Legado)»; vacío si aún no tiene. */
  species: string;
  /** Todas sus clases, con el identificador de su icono. */
  classes: { name: string; level: number; icon: string | null }[];
  canLevelUp: boolean;
  systemName: string;
  status: "active" | "retired" | "dead" | "npc";
  campaign: { id: string; name: string } | null;
  /** La solicitud para unirse a `campaign` espera a que el DM la acepte. */
  pending: boolean;
};

// Estados fuera de «Activo»: chips neutros que se distinguen por la silueta propia de cada estado (la misma que el
// selector del creador y la ficha) y el texto, no por el color (el rojo es de la marca y el verde, de las confirmaciones)
const STATUS_LABEL = { retired: "Retirado", dead: "Fallecido", npc: "PNJ" } as const;

const badge = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold";

export default function CharacterCard({
  character: c,
  index,
  headingLevel = 2,
}: {
  character: CharacterCardData;
  index: number;
  /** 3 cuando la tarjeta va dentro de una sección con su propio h2 (Inicio). */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    /* El título lleva un enlace "estirado" (after:inset-0) que hace pulsable toda la tarjeta; el enlace a la campaña y
       el menú quedan por encima (la fila de etiquetas deja pasar los clics salvo en ese enlace). Con el menú abierto,
       la tarjeta sube para que no lo tapen las siguientes. */
    <article
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
      className="group relative flex animate-fade-up gap-4 rounded-xl border border-line bg-panel p-4 transition-all duration-200 hover:-translate-y-1 hover:border-brand-soft hover:shadow-lg hover:shadow-brand/5 has-[a:focus-visible]:border-brand has-[[data-menu-open]]:z-30"
    >
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface text-xl font-bold text-muted transition-colors group-hover:bg-line/50 group-hover:text-fg">
        {c.portraitUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.portraitUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          // Sin retrato: el icono de su clase (o las iniciales si aún no tiene) sobre el mismo marco, para que la
          // tarjeta no parezca a medias
          <span aria-hidden="true" className="flex h-full w-full items-center justify-center bg-linear-to-br from-line/60 to-surface">
            {c.classes[0]?.icon ? <MaskIcon src={classGlyphSrc(c.classes[0].icon)} size={44} className="opacity-60" /> : initialsOf(c.name)}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Heading className="line-clamp-2 pr-7 font-heading text-xl font-extrabold leading-tight text-fg wrap-anywhere">
          <Link
            href={`/characters/${c.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-soft"
          >
            {c.name}
          </Link>
        </Heading>

        {/* Clase y nivel primero (es lo que se busca al elegir con quién jugar); la especie, debajo y más discreta */}
        {c.classes.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {c.classes.map((k) => (
              <li key={k.name} className="flex items-center gap-1.5 text-sm font-semibold text-fg">
                <MaskIcon src={classGlyphSrc(k.icon)} size={22} />
                {k.name} {k.level > 0 && <span>· nivel {k.level}</span>}
              </li>
            ))}
          </ul>
        )}
        {c.species && <p title={c.species} className="mt-0.5 truncate text-sm text-muted">{c.species}</p>}

        <div className="pointer-events-none relative z-10 mt-auto flex flex-wrap items-center gap-x-2 gap-y-2 pt-3 text-sm">
          {c.campaign ? (
            <Link
              href={`/campaigns/${c.campaign.id}`}
              className="pointer-events-auto flex min-w-0 items-center gap-1.5 font-semibold text-muted transition-colors hover:text-fg hover:underline"
            >
              <MapIcon size={14} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{c.campaign.name}</span>
            </Link>
          ) : (
            <span className={`${badge} border border-dashed border-line font-medium text-muted`}>Sin campaña</span>
          )}
          {c.campaign && c.pending && (
            <span title="Esperando a que el DM acepte la solicitud" className={`${badge} border-dashed border-line-strong text-fg`}>
              <Clock size={12} aria-hidden="true" /> Pendiente
            </span>
          )}
          {c.status !== "active" && (
            <span className={`${badge} border-line-strong bg-surface text-muted`}>
              <StatusIcon status={c.status} size={12} /> {STATUS_LABEL[c.status]}
            </span>
          )}
          <span className="ml-auto text-xs font-medium text-muted">{c.systemName}</span>
        </div>
      </div>

      <CharacterCardMenu characterId={c.id} characterName={c.name} canLevelUp={c.canLevelUp} />
    </article>
  );
}
