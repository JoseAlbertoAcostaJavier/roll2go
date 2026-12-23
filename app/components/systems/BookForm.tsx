"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { ImagePicker } from "@/app/components/campaigns/CampaignForm";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { card, cardTitle, errorClass, field, ghostButton, labelClass, primaryButton } from "@/app/components/ui/formStyles";
import type { BookEdition } from "@/lib/rules/catalog/types";
import { ACCESS_LABEL, BOOK_ACCESS, hasBookEdition, type BookAccess } from "@/lib/shared/bookAccess";

type Field = "name" | "edition" | "visibility" | "image" | "description";
// Libro con contenido y sin edición: elegirla la fija
const EDITION_ERROR = "Elige para qué reglas es el libro.";
type Errors = Partial<Record<Field, string>>;
// Orden de los campos en la página: el primero con error recibe el foco
const FIELDS: Field[] = ["name", "edition", "visibility", "image", "description"];

export type BookInitial = {
  id: string; name: string; description: string; visibility: BookAccess; edition: BookEdition | null; imageUrl: string | null;
  /** Con contenido importado solo puede ser privado. */
  imported: boolean;
  /** Con contenido ya no cambia de edición. */
  hasEntries: boolean;
};

const EDITIONS: [BookEdition, string, string][] = [
  ["2024", "Reglas de 2024", "D&D 5.5, las del Manual del Jugador de 2024."],
  ["2014", "Reglas de 2014", "D&D 5e, las anteriores."],
];

/* Crear un libro de reglas propio o cambiar sus datos. El sistema es el de la sección en la que se está. */
export default function BookForm({ systemId, base, initial }: { systemId: string; /** Dirección de la lista de libros. */ base: string; initial?: BookInitial }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const saved = useRef(false);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [visibility, setVisibility] = useState<BookAccess>(initial?.visibility ?? "private");
  const [edition, setEdition] = useState<BookEdition | null>(initial?.edition ?? (initial?.hasEntries ? null : "2024"));
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const back = initial ? `${base}/${initial.id}` : base;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { if (!saved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function showErrors(found: Errors) {
    setErrors(found);
    const first = FIELDS.find((f) => found[f]);
    const el = first && form.current?.querySelector<HTMLElement>(`#book-${first}`);
    if (!el) return;
    el.focus();
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (loading) return;
    setFormError("");
    if (!name.trim()) return showErrors({ name: "Escribe un nombre de 120 caracteres como máximo." });
    if (hasBookEdition(systemId) && !edition) return showErrors({ edition: EDITION_ERROR });
    setErrors({});
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name, systemId, description, visibility, edition: edition ?? "", removeImage: String(removeImage) })) fd.set(k, v);
    if (image) fd.set("image", image);
    setLoading(true);
    try {
      const res = await fetch(initial ? `/api/books/${initial.id}` : "/api/books", { method: initial ? "PUT" : "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) showErrors(data.errors);
        else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      saved.current = true;
      router.push(`${base}/${initial?.id ?? data.id}`);
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} onChange={() => setDirty(true)} noValidate className="space-y-6">
      <section className={card} aria-labelledby="book-basic">
        <h2 id="book-basic" className={cardTitle}>Lo básico</h2>
        <div className="mb-5">
          <label htmlFor="book-name" className={labelClass}>Nombre <span className="font-normal text-muted">(obligatorio)</span></label>
          <input
            id="book-name" type="text" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={field}
            aria-invalid={!!errors.name} aria-describedby={errors.name ? "book-name-error" : undefined}
          />
          <FieldError name="name" errors={errors} />
        </div>

        {hasBookEdition(systemId) && (
          <Choices
            name="edition" legend="Reglas" errors={errors} value={edition} onChange={setEdition}
            options={EDITIONS.map(([value, title, hint]) => ({ value, title, hint, disabled: !!initial?.hasEntries && !!initial.edition && value !== initial.edition }))}
            note={!initial?.hasEntries ? undefined : initial.edition ? "No se puede cambiar: el libro ya tiene contenido." : "Elige la edición; después no se podrá cambiar."}
          />
        )}
        <Choices
          name="visibility" legend="Quién puede verlo" errors={errors} value={visibility} onChange={setVisibility}
          options={BOOK_ACCESS.map((value) => ({ value, title: ACCESS_LABEL[value].label, hint: ACCESS_LABEL[value].hint, disabled: !!initial?.imported && value !== "private" }))}
          note={initial?.imported ? "Tiene contenido importado, así que solo puede ser privado." : "Verlo no permite usarlo: en sus personajes solo lo usan tú y los jugadores de las campañas en las que lo compartas."}
        />
      </section>

      <section className={card} aria-labelledby="book-look">
        <h2 id="book-look" className={cardTitle}>Presentación</h2>
        <div id="book-image" tabIndex={-1} className="mb-5">
          <ImagePicker
            id="book-image-file" label="Imagen" hint="PNG, JPG o WebP, máximo 2 MB. Se ve en la lista y en la página del libro." maxMB={2}
            previewClass="h-28 w-28" currentUrl={initial?.imageUrl} error={errors.image}
            onFile={(f) => { setImage(f); setDirty(true); }} onRemove={(r) => { setRemoveImage(r); setDirty(true); }}
          />
        </div>
        <label htmlFor="book-description" className={labelClass}>Descripción</label>
        <BbcodeEditor id="book-description" value={description} maxLength={20000} onChange={(v) => { setDescription(v); setDirty(true); }} />
        <FieldError name="description" errors={errors} />
      </section>

      {formError && <p role="alert" className="text-sm font-semibold text-brand-soft">{formError}</p>}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href={back} className={ghostButton}>Cancelar</Link>
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {initial ? "Guardar cambios" : "Crear libro"}
        </button>
      </div>
    </form>
  );
}

function FieldError({ name, errors }: { name: Field; errors: Errors }) {
  return errors[name] ? <p id={`book-${name}-error`} role="alert" className={errorClass}>{errors[name]}</p> : null;
}

// Opciones excluyentes con su explicación, dos por fila
function Choices<T extends string>({ name, legend, options, value, onChange, note, errors }: {
  name: Field; legend: string; options: { value: T; title: string; hint: string; disabled: boolean }[];
  value: T | null; onChange: (v: T) => void; note?: string; errors: Errors;
}) {
  const describedBy = [note && `book-${name}-note`, errors[name] && `book-${name}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset id={`book-${name}`} tabIndex={-1} aria-describedby={describedBy} className="mb-5 last:mb-0 focus:outline-none">
      <legend className={labelClass}>{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex gap-3 rounded-md border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
              o.disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${value === o.value ? "border-brand bg-brand/10" : "border-line hover:border-line-strong"}`}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} className="mt-1 accent-brand" />
            <span>
              <span className="block font-semibold">{o.title}</span>
              <span className="block text-sm text-muted">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {note && <p id={`book-${name}-note`} className="mt-2 text-xs text-muted">{note}</p>}
      <FieldError name={name} errors={errors} />
    </fieldset>
  );
}
