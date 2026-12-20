"use client";

import { useMemo } from "react";
import { ChevronDown, CircleCheck, Footprints, Heart, LoaderCircle, Shield, Star, Zap } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { derive } from "@/lib/rules/dnd2024/derive";
import type { Dnd2024Sheet } from "@/lib/rules/dnd2024/sheet/sheet";
import { SKILL_NAMES, fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { requirementsText } from "@/lib/rules/dnd2024/creation/progress";
import RoundIcon from "../../ui/RoundIcon";
import { StepAnchor } from "./CreatorSteps";
import { useLocalizeDistances } from "@/app/components/ui/DistanceUnit";

/** `focusId`: control concreto que falta; sin él, el foco va al primer control de la sección. */
export type MissingItem = {
  label: string;
  href: string;
  focusId?: string;
  /** Clave del aviso junto al campo (la misma que su error del servidor) y su texto, al intentar avanzar sin él. */
  errorKey?: string;
  message?: string;
};

/* Ficha viva del asistente: quién es, sus valores derivados de lo elegido hasta ahora, sus habilidades y su equipo, cuánto
   lleva y lo que falta. En escritorio es una columna pegada al desplazarse; en móvil, un chip plegable encima de los pasos
   que ya enseña «PG · CA» cerrado (auditoría UI/UX 30-11, CRE-07). `entries` son las entradas del catálogo ya cargadas,
   por "libro:clave". */
export default function CharacterSummary(props: {
  name: string;
  /** Identificador de la clase elegida, para su icono. */
  classIcon: string | null;
  /** Vista previa del retrato elegido: sustituye a la inicial o al icono de la clase. */
  portraitUrl?: string | null;
  /** «Especie · Clase · Trasfondo», con lo elegido hasta ahora. */
  line: string;
  sheet: Dnd2024Sheet;
  entries: Map<string, CatalogEntry>;
  hasSpecies: boolean;
  hasClass: boolean;
  /** Mientras se cargan los objetos del equipo, la CA se calcula sin armadura. */
  equipmentLoading: boolean;
  /** Objetos del equipo inicial elegido, ya con su nombre y cantidad. */
  equipment: string[];
  missing: MissingItem[];
  onMissing: (item: MissingItem) => void;
  /** Pasos con requisitos que ya están completos, de todos los que tienen requisitos (Información es opcional). */
  progress: { done: number; total: number };
}) {
  const { name, line, missing, progress, sheet, entries, hasClass } = props;
  const title = name.trim() || "Sin nombre";
  const d = useMemo(() => derive(sheet, entries), [sheet, entries]);
  const stats = `${hasClass ? `PG ${d.hp.max} · ` : ""}CA ${d.ac}`;
  return (
    <>
      <details className="group/sum rounded-xl border border-line bg-panel lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <Avatar url={props.portraitUrl} classIcon={props.classIcon} name={name} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-heading font-extrabold text-fg">
              {title} <span className="font-body text-sm font-semibold text-muted">· {stats}</span>
            </span>
            <span className="block truncate text-xs text-muted">
              {requirementsText(progress, missing.length)}
            </span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/sum:rotate-180" />
        </summary>
        <div className="border-t border-line p-4">
          <SummaryBody {...props} d={d} />
        </div>
      </details>

      <aside aria-label="Resumen del personaje" className="hidden rounded-xl border border-line bg-panel lg:block">
        <div className="flex items-center gap-3 p-5 pb-4">
          <Avatar url={props.portraitUrl} classIcon={props.classIcon} name={name} size={52} />
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-extrabold text-fg">{title}</h2>
            <p className="text-xs text-muted">{line || "Nivel 1"}</p>
            <p className="mt-1 text-xs font-semibold text-brand-soft">En creación</p>
          </div>
        </div>
        <div className="px-5 pb-5">
          <SummaryBody {...props} d={d} />
        </div>
      </aside>
    </>
  );
}

// El retrato si se ha elegido; si no, el icono de la clase o la inicial del nombre
function Avatar({ url, classIcon, name, size }: { url?: string | null; classIcon: string | null; name: string; size: number }) {
  if (!url) return <RoundIcon kind="class" id={classIcon} label={name || "?"} size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" width={size} height={size} className="shrink-0 animate-pop rounded-full border-2 border-line-strong object-cover" style={{ width: size, height: size }} />
  );
}

function SummaryBody({ equipment, d, hasSpecies, hasClass, equipmentLoading, missing, onMissing, progress }: Parameters<typeof CharacterSummary>[0] & { d: ReturnType<typeof derive> }) {
  const skills = d.skills.filter((k) => k.proficiency > 0).map((k) => SKILL_NAMES[k.id] ?? k.id).sort((a, b) => a.localeCompare(b, "es"));
  const items = equipment;
  const localize = useLocalizeDistances();
  const pct = missing.length === 0 ? 100 : progress.total ? (progress.done / progress.total) * 100 : 0;

  return (
    <div className="space-y-5">
      {/* Lo que más se mira en la mesa (PG y CA) en grande; el resto, en una fila de datos. Con requisitos pendientes,
          los valores aún pueden cambiar: se avisa en vez de darlos por definitivos */}
      <div>
        {missing.length > 0 && (
          <p className="mb-2 text-xs text-muted">Valores provisionales: cambiarán al completar los requisitos.</p>
        )}
        <dl className="grid grid-cols-2 gap-2">
          {[
            { label: "Puntos de golpe", short: "PG", value: hasClass ? String(d.hp.max) : "—", icon: Heart },
            { label: "Clase de armadura", short: "CA", value: String(d.ac), icon: Shield },
          ].map((s) => (
            <div key={s.short} className="flex flex-col-reverse items-center rounded-lg bg-surface py-2.5">
              <dt title={s.label} className="flex items-center gap-1.5 text-xs font-bold text-muted">
                <s.icon size={13} className="text-brand-soft" aria-hidden="true" />
                <span className="sr-only">{s.label}</span>
                <span aria-hidden="true">{s.short}</span>
              </dt>
              <dd className={`font-heading text-3xl font-extrabold ${missing.length > 0 ? "text-fg/70" : "text-fg"}`}>{s.value}</dd>
            </div>
          ))}
        </dl>
        <dl className="mt-3 grid grid-cols-3 text-center">
          {[
            { label: "Iniciativa", value: fmtMod(d.initiative), icon: Zap },
            { label: "Velocidad", value: hasSpecies ? localize(`${d.speed} pies`) : "—", icon: Footprints },
            { label: "Competencia", value: fmtMod(d.proficiencyBonus), icon: Star },
          ].map((s) => (
            <div key={s.label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="font-heading text-sm font-bold text-fg">{s.value}</dd>
            </div>
          ))}
        </dl>
        {equipmentLoading && (
          <p className="mt-3 flex items-center justify-center gap-2 text-xs font-medium text-muted">
            <LoaderCircle size={14} className="animate-spin text-brand-soft" aria-hidden="true" /> Cargando el equipo…
          </p>
        )}
      </div>

      {(skills.length > 0 || items.length > 0) && (
        <div className="space-y-3 border-t border-line pt-4 text-sm">
          {skills.length > 0 && <SummaryList title="Habilidades" values={skills} />}
          {items.length > 0 && <SummaryList title="Equipo" values={items} />}
        </div>
      )}

      <div className="border-t border-line pt-4">
        <p className="mb-1.5 flex items-baseline justify-between text-sm">
          <span className="font-semibold text-fg">{requirementsText(progress, missing.length)}</span>
        </p>
        <div role="progressbar" aria-label="Requisitos completados" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} className="h-1.5 overflow-hidden rounded-full bg-surface">
          <div className={`h-full rounded-full transition-[width] duration-300 ${missing.length === 0 ? "bg-success" : "bg-brand"}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {missing.length === 0 ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-success">
          <CircleCheck size={18} className="shrink-0" aria-hidden="true" /> Todo listo para jugar
        </p>
      ) : (
        <div>
          <h3 className="mb-2 flex items-baseline justify-between text-sm font-semibold text-fg">
            Pendiente de completar
            <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-muted">{missing.length}</span>
          </h3>
          {/* Enlaces al campo que falta, con un punto delante: no parecen casillas que se puedan marcar */}
          <ul>
            {missing.map((m) => (
              <li key={m.label}>
                <StepAnchor href={m.href} onGo={() => onMissing(m)} className="group flex min-h-8 items-center gap-2.5 text-sm text-muted transition-colors hover:text-fg">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-line-strong transition-colors group-hover:bg-brand-soft" />
                  <span className="underline-offset-2 group-hover:underline">{m.label}</span>
                </StepAnchor>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Lo elegido en un paso, en una línea corrida: se ve de un vistazo sin alargar la columna
function SummaryList({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-muted">
        {title} <span className="font-semibold">({values.length})</span>
      </h3>
      <p className="mt-0.5 leading-snug text-fg">{values.join(" · ")}</p>
    </div>
  );
}
