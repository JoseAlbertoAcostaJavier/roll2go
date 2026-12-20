"use client";

import { useState } from "react";
import { Check, LayoutGrid } from "lucide-react";
import { ImagePicker } from "@/app/components/campaigns/CampaignForm";
import Dialog from "@/app/components/ui/Dialog";
import { defaultPortraitSrc, portraitCategoryOf, type PortraitGroup } from "@/lib/shared/defaultPortraits";
import { IMAGE_MB } from "./constants";

/* Retrato e imagen del personaje. El retrato se sube o se elige del catálogo de retratos predefinidos
   (lib/shared/defaultPortraits.ts), filtrando por especie, como en D&D Beyond; la imagen elegida se pone también
   como ilustración. Subida y catálogo se excluyen: elegir una descarta el archivo subido y subir uno descarta la
   elegida. En la edición se pasan las imágenes actuales y las
   marcas de quitar. */
export default function ImageFields({
  errors, portraitUrl, imageUrl, onPortrait, onImage, onRemovePortrait, onRemoveImage,
  preset = null, onPreset, presetImage = null, onPresetImage, catalog = [], species,
}: {
  errors: Record<string, string>;
  /** Retrato subido actual (edición). */
  portraitUrl?: string | null;
  imageUrl?: string | null;
  onPortrait: (f: File | null) => void;
  onImage: (f: File | null) => void;
  onRemovePortrait?: (remove: boolean) => void;
  onRemoveImage?: (remove: boolean) => void;
  /** Retrato del catálogo elegido («elf/elf-1.png») o null. */
  preset?: string | null;
  onPreset?: (file: string | null) => void;
  /** Ilustración del catálogo (la misma imagen del retrato elegido) o null. */
  presetImage?: string | null;
  onPresetImage?: (file: string | null) => void;
  /** Retratos por especie (solo las que tienen alguno). */
  catalog?: PortraitGroup[];
  /** Especie del personaje: el catálogo se abre filtrado por ella. */
  species?: string | null;
}) {
  // Cambia al elegir del catálogo: vuelve a montar los selectores de archivo para descartar lo que hubiera
  const [pickerKey, setPickerKey] = useState(0);
  // Botón que abrió el catálogo (recibe el foco al cerrar); null = cerrado
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  // Especie del filtro; null = todas
  const [filter, setFilter] = useState<string | null>(null);
  const hasCatalog = !!onPreset && catalog.length > 0;

  function open(button: HTMLElement) {
    // Abre en la especie del retrato elegido; si no hay, en la del personaje; si no tiene retratos, en «Todas»
    const wanted = preset ? preset.slice(0, preset.indexOf("/")) : portraitCategoryOf(species);
    setFilter(catalog.some((g) => g.id === wanted) ? wanted : null);
    setOpener(button);
  }

  // La imagen elegida va al retrato y a la ilustración (cada una se puede cambiar después por separado)
  function choose(file: string) {
    onPortrait(null);
    onRemovePortrait?.(false);
    onPreset?.(file);
    if (onPresetImage) {
      onImage(null);
      onRemoveImage?.(false);
      onPresetImage(file);
    }
    setPickerKey((k) => k + 1);
    setOpener(null);
  }

  const shown = filter ? catalog.filter((g) => g.id === filter) : catalog;
  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors ${
      active ? "border-brand-soft bg-brand/15 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
    }`;

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <ImagePicker
          key={pickerKey}
          id="portrait"
          label="Retrato"
          hint={`Su cara en las tarjetas, la cabecera de la ficha y las campañas. Lo recortarás en cuadrado. PNG, JPG o WebP de hasta ${IMAGE_MB} MB.`}
          maxMB={IMAGE_MB}
          previewClass="h-28 w-28"
          cropSquare
          currentUrl={preset ? defaultPortraitSrc(preset) : portraitUrl}
          onFile={(f) => {
            onPortrait(f);
            if (f) onPreset?.(null);
          }}
          onRemove={(remove) => {
            onRemovePortrait?.(remove);
            if (remove) onPreset?.(null);
          }}
          error={errors.portrait}
        />
        {hasCatalog && (
          <button
            type="button"
            onClick={(e) => open(e.currentTarget)}
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line-strong bg-panel px-3 py-1.5 text-sm font-semibold text-fg transition-colors hover:border-fg"
          >
            <LayoutGrid size={14} aria-hidden="true" /> Elegir del catálogo
          </button>
        )}
      </div>
      <ImagePicker
        key={`image-${pickerKey}`}
        id="image"
        label="Ilustración"
        hint={`De cuerpo entero, junto a su historia en la pestaña Trasfondo de la ficha. Conserva sus proporciones. PNG, JPG o WebP de hasta ${IMAGE_MB} MB.`}
        maxMB={IMAGE_MB}
        previewClass="h-28 w-auto min-w-24 max-w-36"
        keepRatio
        currentUrl={presetImage ? defaultPortraitSrc(presetImage) : imageUrl}
        onFile={(f) => {
          onImage(f);
          if (f) onPresetImage?.(null);
        }}
        onRemove={(remove) => {
          onRemoveImage?.(remove);
          if (remove) onPresetImage?.(null);
        }}
        error={errors.image}
      />
      {opener && (
        <Dialog title="Elige un retrato" onClose={() => setOpener(null)} opener={opener} size="lg">
          <div role="group" aria-label="Filtrar por especie" className="mb-4 flex flex-wrap gap-2">
            <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)} className={chip(filter === null)}>
              Todas
            </button>
            {catalog.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={filter === g.id}
                onClick={() => setFilter(g.id)}
                className={chip(filter === g.id)}
              >
                {g.label}
                <span className="text-xs font-normal text-muted">{g.files.length}</span>
              </button>
            ))}
          </div>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {shown.flatMap((g) =>
              g.files.map((file, i) => {
                const selected = file === preset;
                return (
                  <li key={file}>
                    <button
                      type="button"
                      onClick={() => choose(file)}
                      aria-pressed={selected}
                      aria-label={`${g.label}, retrato ${i + 1}`}
                      {...(selected ? { "data-autofocus": true } : {})}
                      className={`relative block aspect-square w-full overflow-hidden rounded-md border-2 transition-colors ${
                        selected ? "border-brand-soft" : "border-line hover:border-line-strong"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={defaultPortraitSrc(file)} alt="" loading="lazy" className="h-full w-full object-cover" />
                      {selected && (
                        <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-brand text-white">
                          <Check size={14} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              }),
            )}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
