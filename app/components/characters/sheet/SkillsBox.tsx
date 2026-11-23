"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { ABILITY_ABBR, fmtMod, skillName } from "@/lib/rules/dnd2024/sheet/labels";
import type { SkillLevel } from "@/lib/rules/dnd2024/sheet/sheet";
import useDismiss from "@/app/components/ui/useDismiss";
import MobileCollapse from "./MobileCollapse";
import { customOp } from "./OrderedSection";
import { abbrChip, sheetSideBox, statButton } from "./statUi";
import type { SheetData, ShowStat } from "./types";

type Skill = SheetData["skills"][number];
type Mark = SkillLevel | "auto";

const levelOf = (s: Skill): SkillLevel =>
  s.proficiency === 2 ? "expertise" : s.proficiency === 1 ? "proficient" : s.half ? "half" : "none";

const LEVEL_LABEL: Record<SkillLevel, string> = {
  none: "Sin competencia", half: "Media competencia", proficient: "Competencia", expertise: "Pericia",
};
const OPTIONS: { id: Mark; label: string }[] = [
  { id: "auto", label: "Automático" },
  { id: "none", label: LEVEL_LABEL.none },
  { id: "half", label: LEVEL_LABEL.half },
  { id: "proficient", label: LEVEL_LABEL.proficient },
  { id: "expertise", label: LEVEL_LABEL.expertise },
];

// Marca del nivel: anillo discontinuo sin competencia, medio círculo con media, punto rojo con competencia y punto con
// halo con pericia. «Automático» (en el menú) es un anillo con una A.
function LevelDot({ level }: { level: Mark }) {
  if (level === "auto") return <span aria-hidden="true" className="grid size-3.5 place-items-center rounded-full border border-muted/60 text-[8px] font-bold leading-none text-muted">A</span>;
  if (level === "none") return <span aria-hidden="true" className="size-3.5 rounded-full border border-dashed border-muted/60" />;
  if (level === "half") return <span aria-hidden="true" className="size-3.5 rounded-full border border-brand-soft bg-[linear-gradient(90deg,var(--color-brand)_50%,transparent_50%)]" />;
  if (level === "proficient") return <span aria-hidden="true" className="size-3.5 rounded-full border border-brand-soft bg-brand" />;
  return <span aria-hidden="true" className="grid size-3.5 place-items-center rounded-full border border-brand-soft bg-brand"><span className="size-1.5 rounded-full bg-white" /></span>;
}

// La marca de una habilidad: para el dueño, un botón que abre el menú para fijar su nivel a mano o volver al automático
function LevelControl({ skill: s, characterId, isOwner }: { skill: Skill; characterId: string; isOwner: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false));
  const level = levelOf(s);
  const label = `${LEVEL_LABEL[level]}${s.manual ? " (a mano)" : ""}`;

  if (!isOwner) return <span title={label} className="grid size-7 shrink-0 place-items-center"><LevelDot level={level} /><span className="sr-only">{label}</span></span>;

  async function pick(mark: Mark) {
    setOpen(false);
    setBusy(true);
    const message = await customOp(characterId, { op: "skill", id: s.id, level: mark });
    setBusy(false);
    setError(message ?? "");
    if (!message) router.refresh();
  }

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Competencia en ${skillName(s.id)}: ${label}. Cambiar`}
        title={label}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className={`relative grid size-7 place-items-center rounded-md transition-colors hover:bg-surface disabled:opacity-50 print:hidden ${open ? "bg-surface" : ""}`}
      >
        <LevelDot level={level} />
        {s.manual && <span aria-hidden="true" className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-warning" />}
      </button>
      {error && <p role="alert" className="absolute right-0 top-full z-10 mt-1 w-48 rounded-md border border-line bg-surface px-2 py-1 text-xs text-danger">{error}</p>}
      {open && (
        <ul role="menu" aria-label={`Competencia en ${skillName(s.id)}`} className="absolute right-0 top-full z-40 mt-1 w-52 animate-pop rounded-lg border border-line-strong bg-overlay p-1 shadow-overlay">
          {OPTIONS.map((o) => {
            const current = o.id === "auto" ? !s.manual : s.manual && o.id === level;
            return (
              <li key={o.id} role="none">
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={current}
                  onClick={() => pick(o.id)}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm font-semibold transition-colors ${
                    current ? "bg-brand text-white" : "text-fg hover:bg-surface"
                  }`}
                >
                  <LevelDot level={o.id} />
                  <span className="flex-1">{o.label}</span>
                  {current && <Check size={14} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Habilidades en orden alfabético: nombre, característica, bonificador (en rojo con competencia) y la marca del nivel, que
// el dueño puede fijar a mano (Automático, sin competencia, media, competencia o pericia). Cada fila abre su desglose.
export default function SkillsBox({ skills, show, characterId, isOwner, className = "" }: {
  skills: SheetData["skills"]; show: ShowStat; characterId: string; isOwner: boolean; className?: string;
}) {
  const sorted = [...skills].sort((a, b) => skillName(a.id).localeCompare(skillName(b.id), "es"));
  return (
    <section className={`${sheetSideBox} ${className}`}>
      <MobileCollapse title="Habilidades">
        <ul className="space-y-0.5">
          {sorted.map((s) => (
            <li key={s.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-haspopup="dialog"
                data-print="text"
                onClick={show({ kind: "skill", id: s.id, ability: s.ability })}
                className={`${statButton} flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-sm`}
              >
                <span className="min-w-0 flex-1 font-semibold leading-tight text-fg">{skillName(s.id)}</span>
                <span className={abbrChip}>{ABILITY_ABBR[s.ability]}</span>
                <span
                  className={`flex h-7 w-9 shrink-0 items-center justify-center rounded-md border font-heading text-sm font-bold ${
                    s.proficiency > 0
                      ? "border-brand-soft/70 bg-brand/25 text-white"
                      : s.half ? "border-brand/40 bg-brand/10 text-fg" : "border-transparent bg-surface text-fg"
                  }`}
                >
                  {fmtMod(s.total)}
                </span>
              </button>
              <LevelControl skill={s} characterId={characterId} isOwner={isOwner} />
            </li>
          ))}
        </ul>
      </MobileCollapse>
    </section>
  );
}
