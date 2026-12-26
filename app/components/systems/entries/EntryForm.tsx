"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { ImagePicker } from "@/app/components/campaigns/CampaignForm";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { card, cardTitle, ghostButton, labelClass, primaryButton } from "@/app/components/ui/formStyles";
import type { SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { FormKind } from "@/lib/rules/entries/form";
import type { FormErrors } from "@/lib/rules/entries/formKit";
import { KIND_LABELS } from "@/lib/rules/entries/labels";
import type { BackgroundFields as BackgroundValues } from "@/lib/rules/entries/backgroundForm";
import type { ItemFields as ItemValues } from "@/lib/rules/entries/itemForm";
import type { MonsterFields as MonsterValues } from "@/lib/rules/entries/monsterForm";
import type { SpellFields as SpellValues } from "@/lib/rules/entries/spellForm";
import BackgroundFields from "./BackgroundFields";
import { FieldError, fieldId, FormErrorsContext, SelectField, TextField } from "./FormParts";
import ItemFields from "./ItemFields";
import MonsterFields from "./MonsterFields";
import SpellFields from "./SpellFields";

export type EntryInitial = { id: string; name: string; description: string; lore: string; version: number; imported: boolean; images: { portrait: string | null; image: string | null } };
/** Lo que cada formulario ofrece del catálogo. */
export type EntryOptions = { classes?: SpellListOption[] };

type Fields = Record<string, unknown>;
const IMAGES = [
  { field: "portrait", remove: "removePortrait", label: "Retrato", hint: "Cuadrado. Se ve en la lista del Bestiario.", preview: "size-28" },
  { field: "image", remove: "removeImage", label: "Imagen", hint: "Se ve en la página de la criatura.", preview: "h-28 w-40" },
] as const;
type ImageChange = { file?: File | null; removed?: boolean };

/* Escribir un elemento de un libro propio, o cambiarlo. Los campos de cada tipo van en su componente; el servidor los convierte
   en los datos de la ficha y contesta con el error de cada uno. */
export default function EntryForm({ kind, bookId, books, base, fields: first, options, initial }: {
  kind: FormKind;
  bookId: string;
  /** Libros en los que se puede guardar; al editar, solo el suyo. */
  books: { id: string; name: string; edition: BookEdition }[];
  /** Dirección de la lista de libros. */
  base: string;
  fields: unknown;
  options: EntryOptions;
  initial?: EntryInitial;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const saved = useRef(false);
  const [book, setBook] = useState(bookId);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [fields, setFields] = useState(first as Fields);
  const [images, setImages] = useState<Partial<Record<(typeof IMAGES)[number]["field"], ImageChange>>>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const back = initial ? `${base}/${bookId}/entries/${initial.id}` : `${base}/${bookId}`;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { if (!saved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Al tocar un campo se quita su error (y los de dentro: «time.amount» al cambiar el tiempo)
  function touched(...names: string[]) {
    setDirty(true);
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !names.some((n) => k === n || k.startsWith(`${n}.`)))));
  }
  const set = (patch: Fields) => {
    setFields((f) => ({ ...f, ...patch }));
    touched(...Object.keys(patch));
  };

  const setImage = (field: (typeof IMAGES)[number]["field"], change: ImageChange) => {
    setImages((all) => ({ ...all, [field]: { ...all[field], ...change } }));
    touched(field);
  };

  function showErrors(found: FormErrors) {
    setErrors(found);
    // El primero en el orden de la página. Un error sin campo a la vista se dice al final
    const ids = new Set(Object.keys(found).map(fieldId));
    const shown = [...(form.current?.querySelectorAll<HTMLElement>('[id^="entry-"]') ?? [])].filter((el) => ids.has(el.id));
    if (shown.length < ids.size) {
      const visible = new Set(shown.map((el) => el.id));
      setFormError(Object.entries(found).filter(([k]) => !visible.has(fieldId(k))).map(([, m]) => m).join(" "));
    }
    shown[0]?.focus();
    shown[0]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (loading) return;
    setFormError("");
    if (!name.trim()) return showErrors({ name: "Escribe un nombre de 120 caracteres como máximo." });
    setErrors({});
    const fd = new FormData();
    fd.set("entry", JSON.stringify({ kind, name, description, lore: initial?.lore ?? "", fields, version: initial?.version }));
    for (const { field, remove } of IMAGES) {
      const change = images[field];
      if (change?.file) fd.set(field, change.file);
      else if (change?.removed) fd.set(remove, "true");
    }
    setLoading(true);
    try {
      const url = `/api/books/${book}/entries`;
      const res = await fetch(initial ? `${url}/${initial.id}` : url, { method: initial ? "PUT" : "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) showErrors(data.errors);
        else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      saved.current = true;
      router.push(`${base}/${book}/entries/${initial?.id ?? data.id}`);
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <FormErrorsContext value={errors}>
      <form ref={form} onSubmit={submit} noValidate className="space-y-6">
        {initial?.imported && (
          <p className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-muted">Viene de una importación. Si la repites, se conservará lo tuyo.</p>
        )}
        <section className={card} aria-label="Nombre y libro">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <TextField name="name" label="Nombre" maxLength={120} value={name} onChange={(v) => { setName(v); touched("name"); }} />
            {!initial && <SelectField name="book" label="Libro" value={book} options={books.map((b) => [b.id, b.name] as const)} onChange={(v) => { setBook(v); touched("book"); }} />}
          </div>
        </section>

        {kind === "spell" && <SpellFields fields={fields as unknown as SpellValues} set={set as (p: Partial<SpellValues>) => void} classes={options.classes ?? []} imported={!!initial?.imported} />}

        {kind === "item" && <ItemFields fields={fields as unknown as ItemValues} set={set as (p: Partial<ItemValues>) => void} />}

        {kind === "background" && (
          <BackgroundFields
            fields={fields as unknown as BackgroundValues} set={set as (p: Partial<BackgroundValues>) => void}
            bookId={book} edition={books.find((b) => b.id === book)?.edition ?? "2024"}
          />
        )}

        {kind === "monster" && (
          <>
            <MonsterFields fields={fields as unknown as MonsterValues} set={set as (p: Partial<MonsterValues>) => void} />
            <section className={card} aria-labelledby="entry-images">
              <h2 id="entry-images" className={cardTitle}>Imágenes</h2>
              <div className="grid gap-6 sm:grid-cols-2">
                {IMAGES.map(({ field, label, hint, preview }) => (
                  <div key={field} id={fieldId(field)} tabIndex={-1} className="focus:outline-none">
                    <ImagePicker
                      id={`${fieldId(field)}-file`} label={label} hint={`${hint} PNG, JPG o WebP, máximo 2 MB.`} maxMB={2} previewClass={preview} cropSquare={field === "portrait"}
                      currentUrl={initial?.images[field]} error={errors[field]} onFile={(file) => setImage(field, { file })} onRemove={(removed) => setImage(field, { removed })}
                    />
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        <section className={card} aria-labelledby="entry-text">
          <h2 id="entry-text" className={cardTitle}>Descripción</h2>
          <label htmlFor={fieldId("description")} className={`${labelClass} sr-only`}>Descripción</label>
          <BbcodeEditor id={fieldId("description")} value={description} maxLength={50000} onChange={(v) => { setDescription(v); touched("description"); }} />
          <FieldError name="description" />
        </section>

        {formError && <p role="alert" className="text-sm font-semibold text-brand-soft">{formError}</p>}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href={back} className={ghostButton}>Cancelar</Link>
          <button type="submit" disabled={loading} className={primaryButton}>
            {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {initial ? "Guardar cambios" : KIND_LABELS[kind].add}
          </button>
        </div>
      </form>
    </FormErrorsContext>
  );
}
