"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ImagePlus, LoaderCircle, X } from "lucide-react";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import ImageCropper from "@/app/components/ui/ImageCropper";
import BookPicker from "@/app/components/campaigns/BookPicker";
import type { BookOption } from "@/lib/rules/catalog/types";

type Option = { id: string; name: string };
type Errors = Partial<
  Record<
    | "name" | "systemId" | "status" | "shortDescription" | "description" | "privateNotes" | "books" | "sharedBooks" | "characters" | "image" | "logo"
    | "safetyTone" | "safetyLines" | "safetyVeils",
    string
  >
>;
// Orden de los campos en la página: el primer error de esta lista recibe el foco
const FIELD_ORDER: (keyof Errors)[] = [
  "systemId", "name", "status", "image", "logo", "shortDescription", "description", "books", "sharedBooks", "characters",
  "safetyTone", "safetyLines", "safetyVeils", "privateNotes",
];
// Campos que, al crear, quedan plegados hasta pulsar «Configurar ahora»
const LATER_FIELDS = new Set<keyof Errors>([
  "description", "books", "sharedBooks", "characters", "safetyTone", "safetyLines", "safetyVeils", "privateNotes",
]);
const FIELD_ID: Partial<Record<keyof Errors, string>> = { books: "restrictBooks", characters: "allowCharacters" };

// Valores de partida al editar una campaña que ya existe
export type CampaignInitial = {
  name: string;
  systemId: string;
  status: "active" | "inactive";
  shortDescription: string;
  description: string;
  privateNotes: string;
  restrictBooks: boolean;
  allowedBooks: string[];
  sharedBooks: string[];
  allowCharacters: boolean;
  allowInternal: boolean;
  allowExternal: boolean;
  imageUrl: string | null;
  logoUrl: string | null;
  safety: { tone: string; lines: string; veils: string };
};

const field =
  "w-full rounded-md border border-line-strong bg-surface-inset px-3 py-2.5 text-fg placeholder:text-muted focus:border-brand focus:outline-none";
const labelClass = "mb-1.5 block text-sm font-semibold";
const sectionClass = "scroll-mt-24 rounded-xl border border-line bg-panel p-5 sm:p-6";
const sectionTitle = "mb-4 font-heading text-xl font-bold";
// Rojo brasa: el rojo legible como texto pequeño sobre el panel (DESIGN.md)
const errorClass = "mt-1 text-xs font-semibold text-brand-soft";
const linkButton = "mt-2 flex items-center gap-1 text-sm text-brand-soft hover:underline";

/* Selector de imagen con vista previa y validación de tipo y tamaño.
   currentUrl: imagen que ya tiene la campaña (al editar). onRemove(true) = hay que borrar la actual. */
export function ImagePicker({
  id, label, hint, maxMB, previewClass, currentUrl, onFile, onRemove, error, cropSquare = false, keepRatio = false,
}: {
  id: string; label: string; hint: string; maxMB: number; previewClass: string;
  currentUrl?: string | null;
  onFile: (f: File | null) => void;
  onRemove: (remove: boolean) => void;
  error?: string;
  /** Pide elegir una zona cuadrada antes de aceptar el archivo. */
  cropSquare?: boolean;
  /** Muestra la imagen entera, con sus proporciones. */
  keepRatio?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(null); // vista previa del archivo nuevo
  const [cropping, setCropping] = useState<{ src: string; name: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const [localError, setLocalError] = useState("");
  const [dragging, setDragging] = useState(false);
  const urlRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Al desmontar, se libera la vista previa
  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  // Descarta el archivo nuevo (si lo hay)
  function clearFile() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setUrl(null);
    onFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function setRemove(value: boolean) {
    setRemoved(value);
    onRemove(value);
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    take(e.target.files?.[0]);
  }

  // Archivo soltado sobre la zona de la vista previa: pasa por las mismas comprobaciones que el elegido
  function drop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) take(file);
  }

  function take(file: File | undefined) {
    if (!file) return clearFile();
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      clearFile();
      setLocalError("Usa una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > maxMB * 1024 * 1024) {
      clearFile();
      setLocalError(`La imagen no puede pesar más de ${maxMB} MB.`);
      return;
    }
    setLocalError("");
    if (cropSquare) {
      clearCrop();
      setCropping({ src: URL.createObjectURL(file), name: file.name });
      return;
    }
    accept(file);
  }

  function clearCrop() {
    if (cropping) URL.revokeObjectURL(cropping.src);
    setCropping(null);
  }

  function accept(file: File) {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(file);
    setUrl(urlRef.current);
    onFile(file);
    setRemove(false); // si había marcado quitar la actual, la nueva la sustituye
  }

  // Lo que se muestra: el archivo nuevo, o la imagen actual si no se ha quitado
  const shown = url ?? (removed ? null : currentUrl ?? null);

  return (
    <div>
      {cropping && (
        <ImageCropper
          src={cropping.src}
          fileName={cropping.name}
          opener={inputRef.current}
          onCancel={() => {
            clearCrop();
            if (inputRef.current) inputRef.current.value = "";
          }}
          onDone={(file) => {
            clearCrop();
            accept(file);
          }}
        />
      )}
      <p className={labelClass} id={`${id}-label`}>{label}</p>
      <div className="flex items-start gap-4" role="group" aria-labelledby={`${id}-label`}>
        {/* La vista previa abre el selector al pulsarla y admite soltar un archivo encima */}
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          title="Pulsa o suelta aquí una imagen"
          aria-hidden="true"
          className={`flex shrink-0 cursor-pointer flex-col items-center justify-center gap-1 overflow-hidden rounded-md border-2 border-dashed text-muted transition-colors hover:border-line-strong hover:text-fg ${
            dragging ? "border-brand-soft bg-brand-soft/10 text-fg" : "border-line bg-surface"
          } ${previewClass}`}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="" className={keepRatio ? "h-full w-auto max-w-full object-contain" : "h-full w-full object-cover"} />
          ) : (
            <>
              <ImagePlus size={24} aria-hidden="true" />
              <span aria-hidden="true" className="px-1 text-center text-xs font-semibold leading-tight">{dragging ? "Suéltala" : "Pulsa o arrastra"}</span>
            </>
          )}
        </label>
        <div className="min-w-0">
          {/* El campo nativo queda oculto: lo sustituyen la vista previa y este botón, que muestran el foco */}
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={pick}
            aria-describedby={`${id}-hint${localError || error ? ` ${id}-error` : ""}`}
            aria-invalid={!!(localError || error)}
            className="peer sr-only"
          />
          <label
            htmlFor={id}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-panel px-3 py-1.5 text-sm font-semibold text-fg transition-colors hover:border-fg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft"
          >
            <ImagePlus size={14} aria-hidden="true" /> {shown ? "Cambiar imagen" : "Elegir imagen"}
          </label>
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">{hint}</p>
          {url && (
            <button type="button" onClick={clearFile} className={linkButton}>
              <X size={14} aria-hidden="true" /> {currentUrl ? "Descartar la imagen nueva" : "Quitar imagen"}
            </button>
          )}
          {!url && shown && (
            <button type="button" onClick={() => setRemove(true)} className={linkButton}>
              <X size={14} aria-hidden="true" /> Quitar imagen
            </button>
          )}
          {!url && removed && currentUrl && (
            <button type="button" onClick={() => setRemove(false)} className={linkButton}>
              Restaurar la imagen actual
            </button>
          )}
          {(localError || error) && <p id={`${id}-error`} className={errorClass} role="alert">{localError || error}</p>}
        </div>
      </div>
    </div>
  );
}

/* Ayuda y error de un campo, enlazados con aria-describedby (los lee el lector de pantalla al llegar al campo). */
function describedBy(id: string, hint: boolean, error?: string) {
  return [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
}
function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? <p id={`${id}-error`} className={errorClass}>{text}</p> : null;
}

export default function CampaignForm({
  systems, books, mode = "create", campaignId, initial,
}: {
  systems: Option[]; books: BookOption[];
  mode?: "create" | "edit"; campaignId?: string; initial?: CampaignInitial;
}) {
  const router = useRouter();
  const editing = mode === "edit";

  const [name, setName] = useState(initial?.name ?? "");
  const [systemId, setSystemId] = useState(initial?.systemId ?? "");
  const [status, setStatus] = useState<"active" | "inactive">(initial?.status ?? "active");
  const [image, setImage] = useState<File | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [shortDescription, setShortDescription] = useState(initial?.shortDescription ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [privateNotes, setPrivateNotes] = useState(initial?.privateNotes ?? "");
  const [restrictBooks, setRestrictBooks] = useState(initial?.restrictBooks ?? false);
  const [selectedBooks, setSelectedBooks] = useState<string[]>(initial?.allowedBooks ?? []);
  const [sharedBooks, setSharedBooks] = useState<string[]>(initial?.sharedBooks ?? []);
  const [allowCharacters, setAllowCharacters] = useState(initial?.allowCharacters ?? true);
  const [allowInternal, setAllowInternal] = useState(initial?.allowInternal ?? true);
  const [allowExternal, setAllowExternal] = useState(initial?.allowExternal ?? true);
  const [tone, setTone] = useState(initial?.safety.tone ?? "");
  const [lines, setLines] = useState(initial?.safety.lines ?? "");
  const [veils, setVeils] = useState(initial?.safety.veils ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  // Hay cambios sin guardar: se avisa antes de salir. `saved` evita el aviso al irse tras guardar.
  const [dirty, setDirty] = useState(false);
  // Al crear solo se pide lo imprescindible; el resto se configura ahora (si se quiere) o después, desde Ajustes
  const [showMore, setShowMore] = useState(false);
  const quick = !editing && !showMore;
  const saved = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Enlaces como …/edit#sec-safety (desde el resumen): la página llega tras la pantalla de carga, cuando el navegador
  // ya ha intentado saltar al ancla sin encontrarla, así que se hace aquí
  useEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    target?.closest("section")?.scrollIntoView({ block: "start" });
  }, []);

  // Libros del sistema elegido que el usuario puede ver (oficiales y propios)
  const ofSystem = books.filter((b) => b.systemId === systemId);
  const ownBooks = ofSystem.filter((b) => b.license === "own");
  // Los propios no se aprueban: se comparten aparte
  const available = ofSystem.filter((b) => b.license !== "own");

  function changeSystem(id: string) {
    setSystemId(id);
    setSelectedBooks([]); // los libros elegidos eran de otro sistema
    setSharedBooks([]);
  }

  function validate(): Errors {
    const e: Errors = {};
    if (name.trim().length < 3 || name.trim().length > 80) e.name = "El nombre debe tener entre 3 y 80 caracteres.";
    if (!systemId) e.systemId = "Elige un sistema de rol.";
    if (allowCharacters && !allowInternal && !allowExternal) {
      e.characters = "Elige si se admiten personajes internos, externos o ambos.";
    }
    return e;
  }

  // Lleva el foco (y la vista) al primer campo con error, en el orden de la página
  function focusFirstError(found: Errors) {
    const key = FIELD_ORDER.find((k) => found[k]);
    if (!key) return;
    if (quick && LATER_FIELDS.has(key)) flushSync(() => setShowMore(true));
    const el = formRef.current?.querySelector<HTMLElement>(`#${FIELD_ID[key] ?? key}`);
    el?.focus();
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setFormError("");
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(found);

    const fd = new FormData();
    fd.set("name", name.trim());
    fd.set("systemId", systemId);
    fd.set("status", status);
    fd.set("shortDescription", shortDescription.trim());
    fd.set("description", description);
    fd.set("privateNotes", privateNotes);
    fd.set("restrictBooks", String(restrictBooks));
    fd.set("allowedBooks", JSON.stringify(restrictBooks ? selectedBooks : []));
    fd.set("sharedBooks", JSON.stringify(sharedBooks));
    fd.set("allowCharacters", String(allowCharacters));
    fd.set("allowInternal", String(allowInternal));
    fd.set("allowExternal", String(allowExternal));
    fd.set("safetyTone", tone);
    fd.set("safetyLines", lines);
    fd.set("safetyVeils", veils);
    fd.set("removeImage", String(removeImage));
    fd.set("removeLogo", String(removeLogo));
    if (image) fd.set("image", image);
    if (logo) fd.set("logo", logo);

    setLoading(true);
    try {
      // Sin cabecera Content-Type: el navegador la añade con el límite del formulario multipart
      const res = await fetch(editing ? `/api/campaigns/${campaignId}` : "/api/campaigns", {
        method: editing ? "PATCH" : "POST",
        body: fd,
      });
      // Si el servidor responde con algo que no es JSON (una página de error), no se rompe
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) {
          setErrors(data.errors);
          focusFirstError(data.errors);
        } else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      saved.current = true;
      router.push(`/campaigns/${editing ? campaignId : data.id}`);
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  const shortDescriptionField = (
    <div className={editing ? "mb-5" : ""}>
      <label htmlFor="shortDescription" className={labelClass}>Descripción corta</label>
      <textarea
        id="shortDescription"
        rows={2}
        maxLength={300}
        value={shortDescription}
        onChange={(e) => setShortDescription(e.target.value)}
        aria-invalid={!!errors.shortDescription}
        aria-describedby={describedBy("shortDescription", true, errors.shortDescription)}
        className={field}
      />
      <p id="shortDescription-hint" className="mt-1 flex justify-between gap-3 text-xs text-muted">
        <span>Una o dos frases: salen en la tarjeta del listado y en la invitación.</span>
        <span aria-hidden="true">{shortDescription.length}/300</span>
      </p>
      <FieldError id="shortDescription" text={errors.shortDescription} />
    </div>
  );

  const cancelHref = editing ? `/campaigns/${campaignId}` : "/campaigns";
  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <form ref={formRef} onSubmit={handleSubmit} onChange={() => setDirty(true)} noValidate className="space-y-6">
      {errorCount > 1 && (
        <p role="alert" className="rounded-md border border-brand-soft/40 bg-brand/10 px-4 py-3 text-sm">
          Revisa {errorCount} campos marcados antes de guardar.
        </p>
      )}

      {/* Lo básico */}
      <section className={sectionClass} aria-labelledby="sec-basic">
        <h2 id="sec-basic" className={sectionTitle}>Lo básico</h2>

        <div className="mb-4">
          <label htmlFor="systemId" className={labelClass}>Sistema de rol</label>
          <select
            id="systemId"
            value={systemId}
            disabled={editing}
            onChange={(e) => changeSystem(e.target.value)}
            aria-invalid={!!errors.systemId}
            aria-describedby={describedBy("systemId", editing, errors.systemId)}
            className={`${field} disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <option value="">Elige un sistema…</option>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {editing && (
            <p id="systemId-hint" className="mt-1 text-xs text-muted">El sistema no se puede cambiar una vez creada la campaña.</p>
          )}
          <FieldError id="systemId" text={errors.systemId} />
        </div>

        <div className="mb-4">
          <label htmlFor="name" className={labelClass}>
            Nombre de la campaña <span className="font-normal text-muted">(obligatorio)</span>
          </label>
          <input
            id="name"
            type="text"
            maxLength={80}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={!!errors.name}
            aria-describedby={describedBy("name", false, errors.name)}
            className={field}
          />
          <FieldError id="name" text={errors.name} />
        </div>

        {editing ? (
          <fieldset>
            <legend className={labelClass}>Estado</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ["active", "Activa", "Se muestra en el listado principal de campañas."],
                ["inactive", "Inactiva", "En pausa o terminada: solo aparece al filtrar por inactivas."],
              ] as const).map(([value, title, desc]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer gap-3 rounded-md border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                    status === value ? "border-brand bg-brand/10" : "border-line hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    id={value === "active" ? "status" : undefined}
                    name="status"
                    value={value}
                    checked={status === value}
                    onChange={() => setStatus(value)}
                    className="mt-1 accent-brand"
                  />
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-muted">{desc}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          shortDescriptionField
        )}
      </section>

      {/* Presentación: lo que ven los jugadores */}
      <section className={sectionClass} aria-labelledby="sec-presentation">
        <h2 id="sec-presentation" className={quick ? "mb-1 font-heading text-xl font-bold" : sectionTitle}>
          {quick ? "Portada" : "Presentación"}
        </h2>
        {quick && (
          <p className="mb-4 text-sm text-muted">Opcional. Se ve en el listado y en la cabecera de la campaña.</p>
        )}
        <div className={`grid gap-6 sm:grid-cols-2 ${quick ? "" : "mb-6"}`}>
          <ImagePicker
            id="image"
            label="Banner"
            hint="PNG, JPG o WebP, máximo 2 MB. Se muestra en la cabecera de la campaña."
            maxMB={2}
            previewClass="h-24 w-36"
            currentUrl={initial?.imageUrl}
            onFile={(f) => { setImage(f); setDirty(true); }}
            onRemove={(r) => { setRemoveImage(r); setDirty(true); }}
            error={errors.image}
          />
          <ImagePicker
            id="logo"
            label="Icono"
            hint="PNG, JPG o WebP, máximo 1 MB. Mejor cuadrado: se usa como icono de la campaña."
            maxMB={1}
            previewClass="h-24 w-24"
            currentUrl={initial?.logoUrl}
            onFile={(f) => { setLogo(f); setDirty(true); }}
            onRemove={(r) => { setRemoveLogo(r); setDirty(true); }}
            error={errors.logo}
          />
        </div>

        {editing && shortDescriptionField}

        {!quick && (
          <div>
            <label htmlFor="description" className={labelClass}>Sobre la campaña</label>
            <BbcodeEditor id="description" value={description} onChange={(v) => { setDescription(v); setDirty(true); }} />
            <FieldError id="description" text={errors.description} />
          </div>
        )}
      </section>

      {quick && (
        <div className="rounded-xl border border-dashed border-line-strong p-5">
          <p className="text-sm text-muted">
            Con esto basta para crear la campaña. Mientras no lo cambies, se permiten todos los libros y personajes
            creados en la campaña o traídos de fuera (los de fuera los aceptas tú). La historia, las reglas de mesa, la
            sesión 0 y tus notas puedes prepararlas después desde la propia campaña.
          </p>
          <button
            type="button"
            onClick={() => setShowMore(true)}
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline"
          >
            <ChevronDown size={16} aria-hidden="true" /> Configurarlo todo ahora
          </button>
        </div>
      )}

      {!quick && (
        <>

          {/* Reglas de mesa */}
          <section className={sectionClass} aria-labelledby="sec-rules">
            <h2 id="sec-rules" className={sectionTitle}>Reglas de mesa</h2>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id="restrictBooks"
                type="checkbox"
                checked={restrictBooks}
                onChange={(e) => setRestrictBooks(e.target.checked)}
                aria-describedby={describedBy("restrictBooks", true, errors.books)}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <span>
                <span className="block font-semibold">Limitar los libros de reglas</span>
                <span id="restrictBooks-hint" className="block text-sm text-muted">
                  Al crear un personaje en la campaña, los jugadores solo verán los libros que apruebes. Sin límite, pueden
                  usar cualquier libro.
                </span>
              </span>
            </label>

            {restrictBooks && (
              <div className="mt-4 rounded-md border border-line bg-surface p-4">
                {!systemId ? (
                  <p className="text-sm text-muted">Elige primero un sistema de rol.</p>
                ) : available.length === 0 ? (
                  <p className="text-sm text-muted">No hay libros disponibles de este sistema.</p>
                ) : (
                  <BookPicker books={available} selected={selectedBooks} onChange={(ids) => { setSelectedBooks(ids); setDirty(true); }} />
                )}
              </div>
            )}
            <FieldError id="restrictBooks" text={errors.books} />

            <fieldset id="sharedBooks" tabIndex={-1} aria-describedby={describedBy("sharedBooks", true, errors.sharedBooks)} className="mt-6 border-t border-line pt-5 focus:outline-none">
              <legend className="float-left w-full font-semibold">Tus libros en esta campaña</legend>
              <p id="sharedBooks-hint" className="clear-both text-sm text-muted">
                Tus jugadores podrán verlos y usarlos en los personajes de esta campaña, aunque sean privados.
              </p>
              {ownBooks.length > 0 ? (
                <div className="mt-3 max-h-72 overflow-y-auto rounded-md border border-line bg-surface-inset px-3 py-2">
                  {ownBooks.map((b) => (
                    <label key={b.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={sharedBooks.includes(b.id)}
                        onChange={() => setSharedBooks((s) => (s.includes(b.id) ? s.filter((id) => id !== b.id) : [...s, b.id]))}
                        className="h-4 w-4 shrink-0 accent-brand"
                      />
                      <span className="min-w-0 wrap-anywhere">{b.name}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  {systemId ? (
                    <>
                      Aún no tienes libros de este sistema.{" "}
                      <Link href={`/systems/${encodeURIComponent(systemId)}/books/new`} target="_blank" className="font-semibold text-brand-soft hover:underline">Crear libro (se abre en otra pestaña)</Link>
                    </>
                  ) : "Elige primero un sistema de rol."}
                </p>
              )}
              <FieldError id="sharedBooks" text={errors.sharedBooks} />
            </fieldset>

            <div className="mt-6 border-t border-line pt-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="allowCharacters"
                  type="checkbox"
                  checked={allowCharacters}
                  onChange={(e) => setAllowCharacters(e.target.checked)}
                  aria-describedby={describedBy("allowCharacters", true, errors.characters)}
                  className="mt-1 h-4 w-4 accent-brand"
                />
                <span>
                  <span className="block font-semibold">Permitir añadir personajes</span>
                  <span id="allowCharacters-hint" className="block text-sm text-muted">Elige de dónde pueden venir los personajes.</span>
                </span>
              </label>

              {allowCharacters && (
                <div className="mt-4 space-y-3 rounded-md border border-line bg-surface p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={allowInternal} onChange={(e) => setAllowInternal(e.target.checked)} className="mt-1 h-4 w-4 accent-brand" />
                    <span>
                      <span className="block text-sm font-semibold">Creados en la campaña</span>
                      <span className="block text-sm text-muted">Se crean desde la campaña, con los libros que hayas aprobado.</span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={allowExternal} onChange={(e) => setAllowExternal(e.target.checked)} className="mt-1 h-4 w-4 accent-brand" />
                    <span>
                      <span className="block text-sm font-semibold">Traídos de fuera</span>
                      <span className="block text-sm text-muted">
                        Personajes que el jugador ya tenía; pueden usar libros que no hayas aprobado. Tendrás que aceptarlos.
                      </span>
                    </span>
                  </label>
                </div>
              )}
              <FieldError id="allowCharacters" text={errors.characters} />
            </div>
          </section>

          {/* Sesión 0 */}
          <section className={sectionClass} aria-labelledby="sec-safety">
            <h2 id="sec-safety" className="mb-1 font-heading text-xl font-bold">Sesión 0</h2>
            <p className="mb-4 text-sm text-muted">
              Lo que se acuerda antes de empezar a jugar. Lo ven todos los participantes en el resumen de la campaña. Todo es opcional.
            </p>
            {([
              ["safetyTone", "Tono", "Por ejemplo: terror gótico, poco humor, combates duros.", tone, setTone, 300, 2],
              ["safetyLines", "Líneas", "Temas que no aparecerán nunca en la partida.", lines, setLines, 1000, 3],
              ["safetyVeils", "Velos", "Temas que pueden existir, pero pasan «fuera de cámara», sin describirse.", veils, setVeils, 1000, 3],
            ] as const).map(([id, label, hint, value, set, max, rows]) => (
              <div key={id} className="mb-4 last:mb-0">
                <label htmlFor={id} className={labelClass}>{label}</label>
                <textarea
                  id={id}
                  rows={rows}
                  maxLength={max}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  aria-invalid={!!errors[id]}
                  aria-describedby={describedBy(id, true, errors[id])}
                  className={field}
                />
                <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>
                <FieldError id={id} text={errors[id]} />
              </div>
            ))}
          </section>

          {/* Notas del DM */}
          <section className={sectionClass} aria-labelledby="sec-notes">
            <h2 id="sec-notes" className="mb-1 font-heading text-xl font-bold">Notas del DM</h2>
            <p id="privateNotes-hint" className="mb-3 text-sm text-muted">
              Solo las ves tú. También puedes editarlas desde el resumen de la campaña.
            </p>
            <textarea
              id="privateNotes"
              rows={6}
              maxLength={20000}
              value={privateNotes}
              onChange={(e) => setPrivateNotes(e.target.value)}
              aria-labelledby="sec-notes"
              aria-invalid={!!errors.privateNotes}
              aria-describedby={describedBy("privateNotes", true, errors.privateNotes)}
              className={field}
            />
            <FieldError id="privateNotes" text={errors.privateNotes} />
          </section>
        </>
      )}

      {formError && <p className="text-sm text-brand-soft" role="alert">{formError}</p>}

      {/* Barra de acciones: fija abajo cuando el formulario es largo, para tener «Guardar» siempre a mano */}
      <div
        className={`${quick ? "" : "sticky bottom-0 z-20 "}-mx-5 flex flex-wrap items-center gap-4 border-t border-line bg-surface px-5 py-3 sm:mx-0 sm:rounded-xl sm:border sm:px-4`}
      >
        <button
          type="submit"
          disabled={loading}
          className="flex min-h-11 items-center gap-2 rounded-md bg-brand px-6 py-2.5 font-heading font-bold text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-50"
        >
          {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {editing ? (loading ? "Guardando…" : "Guardar cambios") : loading ? "Creando…" : "Crear campaña"}
        </button>
        <Link
          href={cancelHref}
          onClick={(e) => {
            if (dirty && !window.confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) e.preventDefault();
          }}
          className="inline-flex min-h-11 items-center text-sm text-muted hover:text-fg"
        >
          Cancelar
        </Link>
        {dirty && !loading && <span className="ml-auto text-xs text-muted">Cambios sin guardar</span>}
      </div>
    </form>
  );
}
