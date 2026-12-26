import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { ALIGNMENTS } from "@/lib/rules/dnd2024/sheet/alignments";
import { parsePronouns, pronounsText } from "@/lib/rules/dnd2024/creation/names";
import { ABILITY_NAMES, skillName, toolName } from "@/lib/rules/dnd2024/sheet/labels";
import type { Dnd2024SheetV2 } from "@/lib/rules/dnd2024/sheet/sheet";
import { suggestionsFor } from "@/lib/rules/dnd2024/sheet/backgroundSuggestions";
import { BACKGROUND_SECTION_CHIPS } from "@/lib/rules/dnd2024/sheet/sheetSections";
import type { SheetTextField } from "@/lib/rules/dnd2024/sheet/textFields";
import type { Ability, BackgroundData } from "@/lib/rules/types";
import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { withoutBackgroundFacts } from "@/lib/rules/dnd2024/sheet/backgroundText";
import Bbcode from "@/app/components/ui/Bbcode";
import { SectionBar } from "./statUi";
import { InlineSelect, InlineText } from "./InlineText";
import PanelSearch from "./PanelSearch";
import { ShownFor } from "./SheetTabContext";
import ShowSelect from "./ShowSelect";
import SuggestionsDialog from "./SuggestionsDialog";

type Props = {
  characterId: string;
  isOwner: boolean;
  sheet: Dnd2024SheetV2;
  backstory: string;
  imageUrl: string | null;
  background: CatalogEntry | null;
  feat: CatalogEntry | null;
  /** Tamaño ya traducido («Mediano»), o «—» si no se sabe. */
  size: string;
  /** Pronombres de la creación, para el género. */
  pronouns: string[];
};

const entryName = (e: CatalogEntry) => e.nameEs ?? e.name;
const entryText = (e: CatalogEntry) => e.descriptionEs || e.description;
// Sin los datos que ya salen debajo (mejoras, dote, habilidades, herramientas), que 5etools repite en inglés
const backgroundText = (e: CatalogEntry) => withoutBackgroundFacts(entryText(e));

// Trasfondo en tres secciones (Trasfondo, Características, Aspecto) con chips de filtro. Lo que el filtro oculta sigue en
// el DOM (`hidden print:block`) para que la impresión lo saque todo. Las características se editan en el sitio.
export default function BackgroundTab({ characterId, isOwner, sheet, backstory, imageUrl, background, feat, size, pronouns }: Props) {
  const sectionIds = BACKGROUND_SECTION_CHIPS.map((c) => c.id);
  const bg = background?.data as BackgroundData | undefined;
  const bonuses = (Object.entries(sheet.background.abilities) as [Ability, number][])
    .map(([a, v]) => `${ABILITY_NAMES[a]} +${v}`);
  const text = (name: SheetTextField, label: string, multiline?: boolean, boxed?: boolean) => (
    <InlineText
      characterId={characterId}
      field={name}
      label={label}
      value={sheet[name] ?? ""}
      multiline={multiline}
      boxed={boxed}
      editable={isOwner}
    />
  );
  // Un texto largo con las ideas del trasfondo, si las trae
  const withIdeas = (name: SheetTextField, label: string, multiline = true) => {
    const ideas = isOwner ? suggestionsFor(bg, name) : null;
    return (
      <div className="min-w-0">
        {text(name, label, multiline)}
        {ideas && <SuggestionsDialog characterId={characterId} field={name} value={sheet[name] ?? ""} suggestions={ideas} />}
      </div>
    );
  };
  const specialty = bg?.suggestions?.specialty?.name;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 print:hidden">
        <PanelSearch label="Buscar en el trasfondo" />
        <ShowSelect
          label="Mostrar en el trasfondo"
          param="seccion"
          options={BACKGROUND_SECTION_CHIPS.map((c) => ({ id: c.id, label: c.label }))}
        />
      </div>
      <div className="space-y-5">
        <ShownFor aria-label="Trasfondo" data-search={`Trasfondo ${background ? entryName(background) : sheet.background.name} ${background ? entryText(background) : ""}`} param="seccion" values={["todo", "trasfondo"]} known={sectionIds} className="animate-fade-up space-y-3">
          <SectionBar title="Trasfondo" />
          <p className="px-1 font-heading text-lg font-bold text-fg">{background ? entryName(background) : sheet.background.name}</p>
          {background ? (
            backgroundText(background) ? <div className="rounded-md border border-line p-3"><Bbcode source={backgroundText(background)} className="text-sm" /></div> : null
          ) : (
            <p className="text-sm text-muted">Contenido no disponible.</p>
          )}
          <dl className="grid px-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {bonuses.length > 0 && (
              <>
                <dt className="font-semibold">Mejoras de característica</dt>
                <dd className="text-muted">{bonuses.join(", ")}</dd>
              </>
            )}
            <dt className="font-semibold">Dote de origen</dt>
            <dd className="text-muted">{feat ? entryName(feat) : "—"}</dd>
            <dt className="font-semibold">Habilidades</dt>
            <dd className="text-muted">{bg?.skills.map(skillName).join(", ") || "—"}</dd>
            <dt className="font-semibold">Herramientas</dt>
            <dd className="text-muted">{bg?.tools.map(toolName).join(", ") || "—"}</dd>
          </dl>
        </ShownFor>

        <ShownFor aria-label="Características" data-search={`Características alineamiento género ojos tamaño altura fe pelo piel edad peso personalidad ideales vínculos defectos ${[sheet.alignment, sheet.eyes, sheet.height, sheet.faith, sheet.hair, sheet.skin, sheet.age, sheet.weight, sheet.personality, sheet.ideals, sheet.bonds, sheet.flaws, sheet.specialty].filter(Boolean).join(" ")}`} param="seccion" values={["todo", "caracteristicas"]} known={sectionIds} className="animate-fade-up space-y-3" style={{ animationDelay: "50ms" }}>
          <SectionBar title="Características" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-md bg-surface/40 p-3 sm:grid-cols-5">
            <InlineSelect
              characterId={characterId}
              field="alignment"
              label="Alineamiento"
              value={sheet.alignment}
              options={ALIGNMENTS}
              editable={isOwner}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-muted">Género</div>
              <p className="text-sm text-fg">{pronounsText(parsePronouns(pronouns.join(",")) ?? []) || "—"}</p>
            </div>
            {text("eyes", "Ojos", false, true)}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-muted">Tamaño</div>
              <p className="text-sm text-fg">{size}</p>
            </div>
            {text("height", "Altura", false, true)}
            {text("faith", "Fe", false, true)}
            {text("hair", "Pelo", false, true)}
            {text("skin", "Piel", false, true)}
            {text("age", "Edad", false, true)}
            {text("weight", "Peso", false, true)}
          </div>
          <div className="grid gap-4 px-1 md:grid-cols-2">
            {(specialty || sheet.specialty) && <div className="md:col-span-2">{withIdeas("specialty", specialty || "Especialidad", false)}</div>}
            {withIdeas("personality", "Rasgos de personalidad")}
            {withIdeas("ideals", "Ideales")}
            {withIdeas("bonds", "Vínculos")}
            {withIdeas("flaws", "Defectos")}
          </div>
        </ShownFor>

        <ShownFor aria-label="Aspecto" data-search={`Aspecto apariencia historia ${sheet.appearance ?? ""} ${backstory}`} param="seccion" values={["todo", "aspecto"]} known={sectionIds} className="animate-fade-up space-y-3" style={{ animationDelay: "100ms" }}>
          <SectionBar title="Aspecto" />
          {/* Dos columnas parejas: la descripción física y la historia a la izquierda, la imagen a la derecha (arriba en móvil) */}
          <div className="grid gap-6 px-1 md:grid-cols-2">
            <div className="md:order-2">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt="Imagen del personaje" className="mx-auto max-h-96 w-full rounded-lg border border-line object-contain md:max-h-[32rem]" />
              ) : (
                <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted print:hidden">
                  <ImageIcon size={28} aria-hidden="true" className="text-line-strong" />
                  Sin imagen de cuerpo entero.
                  {isOwner && <Link href={`/characters/${characterId}/edit`} className="font-semibold text-brand-soft hover:underline">Añadir una</Link>}
                </div>
              )}
            </div>
            <div className="min-w-0 space-y-5 md:order-1">
              {text("appearance", "Apariencia", true)}
              {backstory && (
                <div>
                  <h4 className="mb-2 font-semibold">Historia</h4>
                  <Bbcode source={backstory} className="text-sm" variant="user" />
                </div>
              )}
            </div>
          </div>
        </ShownFor>
      </div>
    </div>
  );
}
