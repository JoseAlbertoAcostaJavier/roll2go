import Link from "next/link";
import { Sparkles, User as UserIcon } from "lucide-react";
import type { PartyRow } from "@/lib/shared/campaignViews";

/* Vista «Grupo»: una fila por personaje con lo que el DM consulta en la mesa. En el móvil, cada fila es una ficha
   compacta de dos líneas; desde `md`, una tabla. */
export default function PartyTable({ rows }: { rows: PartyRow[] }) {
  const th = "px-3 py-2 text-left text-xs font-semibold text-muted";
  const td = "px-3 py-2.5 tabular-nums";
  return (
    <>
      {/* Escritorio: tabla */}
      <div className="hidden overflow-x-auto rounded-xl border border-line md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Pantalla del DM: valores de los personajes del grupo</caption>
          <thead className="bg-surface">
            <tr>
              <th scope="col" className={th}>Personaje</th>
              <th scope="col" className={th}>Nivel</th>
              <th scope="col" className={th}>PV</th>
              <th scope="col" className={th}>CA</th>
              <th scope="col" className={th}><abbr title="Percepción pasiva" className="no-underline">Perc. pasiva</abbr></th>
              <th scope="col" className={th}><abbr title="Perspicacia pasiva" className="no-underline">Persp. pasiva</abbr></th>
              <th scope="col" className={th}><abbr title="CD de salvación de conjuros" className="no-underline">CD conjuros</abbr></th>
              <th scope="col" className={th}>Estados</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className="bg-panel transition-colors hover:bg-surface/60">
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  <Link href={`/characters/${r.id}`} className="group flex min-w-0 items-center gap-3">
                    <Portrait url={r.portraitUrl} />
                    <span className="min-w-0">
                      <span className="block truncate font-heading font-bold text-fg group-hover:underline">{r.name}</span>
                      <span className="block truncate text-xs text-muted">{r.player ?? "Cuenta eliminada"}</span>
                    </span>
                  </Link>
                </th>
                {r.stats ? (
                  <>
                    <td className={td}>{r.stats.level}</td>
                    <td className={td}><Hp hp={r.stats.hp} /></td>
                    <td className={`${td} font-bold`}>{r.stats.ac}</td>
                    <td className={td}>{r.stats.passivePerception}</td>
                    <td className={td}>{r.stats.passiveInsight}</td>
                    <td className={td}>{r.stats.spellDc ?? <span className="text-muted">—</span>}</td>
                    <td className="px-3 py-2.5"><States stats={r.stats} /></td>
                  </>
                ) : (
                  <td colSpan={7} className="px-3 py-2.5 text-xs text-muted">Sin datos de mesa para este personaje.</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: lista compacta */}
      <ul className="divide-y divide-line rounded-xl border border-line md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/characters/${r.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2.5">
              <Portrait url={r.portraitUrl} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-heading font-bold text-fg">{r.name}</span>
                  {r.stats && <span className="shrink-0 text-xs text-muted">Nv {r.stats.level}</span>}
                </span>
                {r.stats ? (
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted">
                    <span>CA <strong className="text-fg">{r.stats.ac}</strong></span>
                    <span>PV <Hp hp={r.stats.hp} /></span>
                    <span>Perc. <strong className="text-fg">{r.stats.passivePerception}</strong></span>
                    {r.stats.spellDc !== null && <span>CD <strong className="text-fg">{r.stats.spellDc}</strong></span>}
                    <States stats={r.stats} />
                  </span>
                ) : (
                  <span className="text-xs text-muted">{r.player ?? "Cuenta eliminada"}</span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Portrait({ url }: { url: string | null }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface text-muted">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <UserIcon size={18} aria-hidden="true" />
      )}
    </span>
  );
}

// PV actuales / máximos (+ temporales). Por debajo de la mitad, en rojo brasa: es un estado que cambia la mesa.
function Hp({ hp }: { hp: { current: number; max: number; temp: number } }) {
  const low = hp.max > 0 && hp.current <= hp.max / 2;
  return (
    <span className={low ? "font-bold text-brand-soft" : "text-fg"}>
      {hp.current}/{hp.max}
      {hp.temp > 0 && <span className="text-muted"> +{hp.temp}</span>}
      {low && <span className="sr-only"> (menos de la mitad)</span>}
    </span>
  );
}

function States({ stats }: { stats: NonNullable<PartyRow["stats"]> }) {
  const items = [...stats.conditions, ...(stats.exhaustion > 0 ? [`Agotamiento ${stats.exhaustion}`] : [])];
  if (items.length === 0 && !stats.inspiration) return <span className="text-xs text-muted">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {stats.inspiration && (
        <span title="Inspiración heroica" className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-xs text-fg">
          <Sparkles size={11} aria-hidden="true" /> Inspiración
        </span>
      )}
      {items.map((c) => (
        <span key={c} className="rounded-full border border-brand/50 bg-brand/10 px-2 py-0.5 text-xs text-fg">{c}</span>
      ))}
    </span>
  );
}
