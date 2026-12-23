"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, LoaderCircle } from "lucide-react";
import CollectionBrowser from "@/app/components/systems/import/CollectionBrowser";
import ImportReview, { type ImportChoice } from "@/app/components/systems/import/ImportReview";
import { card, cardTitle, ghostButton, secondaryButton } from "@/app/components/ui/formStyles";
import type { ImportPreview } from "@/lib/shared/bookImport";

const MAX_BYTES = 8 * 1024 * 1024;
const NO_SERVER = "No se pudo conectar con el servidor.";

/** De dónde sale lo que se importa: un archivo, que se envía entero, o un libro de la colección, que descarga el servidor. */
type Source = { file: Blob; fileName: string } | { path: string };
const pathOf = (s: Source | null) => (s && "path" in s ? s.path : "");

const TABS = [["collection", "Explorar la colección"], ["file", "Subir un archivo"]] as const;
type Tab = (typeof TABS)[number][0];

// Comprimido ocupa unas ocho veces menos; el servidor admite los dos
async function compress(file: File): Promise<Blob> {
  if (typeof CompressionStream === "undefined") return file;
  return new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

/* Importar de 5etools en dos pasos: elegir de dónde y revisar lo que trae. `bookId`: el libro elegido al abrir, si se viene de uno.
   `path`: el de la colección que se abre directamente, para revisar una versión nueva. */
export default function ImportWizard({ base, bookId, path }: { /** Dirección de la lista de libros. */ base: string; bookId: string; path: string }) {
  const router = useRouter();
  const [source, setSource] = useState<Source | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [target, setTarget] = useState(bookId);
  const [busy, setBusy] = useState<"analyze" | "save" | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const [over, setOver] = useState(false);
  const [tab, setTab] = useState<Tab>("collection");
  // El de la colección que se está abriendo o ha fallado
  const [opening, setOpening] = useState(path);
  // Solo cuenta la respuesta de la última petición
  const last = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (round) title.current?.focus(); }, [round]);

  const formOf = (from: Source, book: string) => {
    const fd = new FormData();
    if ("path" in from) fd.set("path", from.path);
    else fd.set("file", from.file, from.fileName);
    fd.set("bookId", book);
    return fd;
  };

  async function analyze(from: Source, book: string) {
    const request = ++last.current;
    setBusy("analyze");
    setError("");
    setOpening(pathOf(from));
    try {
      const res = await fetch("/api/books/import/analyze", { method: "POST", body: formOf(from, book) });
      const data = await res.json().catch(() => null);
      if (request !== last.current) return;
      if (!res.ok || !data?.preview) return setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
      setSource(from);
      setTarget(book);
      setPreview(data.preview);
      setRound((n) => n + 1);
    } catch {
      if (request === last.current) setError(NO_SERVER);
    } finally {
      if (request === last.current) setBusy(null);
    }
  }

  // Se viene de «Revisar cambios»: se abre sin pulsar nada
  const opened = useRef(false);
  const openFirst = useEffectEvent(() => { if (path && !opened.current) analyze({ path }, bookId); opened.current = true; });
  useEffect(() => openFirst(), []);

  async function pick(file: File | undefined) {
    if (!file || busy) return;
    if (file.size > MAX_BYTES) return setError("El archivo no puede pesar más de 8 MB.");
    setBusy("analyze");
    const packed = await compress(file).catch(() => file);
    await analyze({ file: packed, fileName: file.name }, target);
  }

  async function save(choice: ImportChoice) {
    if (!source || busy) return;
    setBusy("save");
    setError("");
    const fd = formOf(source, target);
    for (const [k, v] of Object.entries({ name: choice.name, edition: choice.edition, hash: preview?.hash ?? "", selected: JSON.stringify(choice.selected), useNew: JSON.stringify(choice.useNew) })) fd.set(k, v);
    try {
      const res = await fetch("/api/books/import", { method: "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.id) {
        router.push(`${base}/${data.id}`);
        router.refresh();
        return; // sigue ocupado hasta que cambia la página, para no enviarlo dos veces
      }
      setError(data?.error ?? (data?.errors ? Object.values(data.errors as Record<string, string>).join(" ") : `El servidor ha respondido con un error (${res.status}).`));
    } catch {
      setError(NO_SERVER);
    }
    setBusy(null);
  }

  function onTabKey(e: React.KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = tab === "file" ? "collection" : "file";
    setTab(next);
    document.getElementById(`import-tab-${next}`)?.focus();
  }

  return (
    <>
      {preview && (
        <div className="space-y-6">
          <button type="button" className={ghostButton} disabled={!!busy} onClick={() => { setPreview(null); setSource(null); setError(""); }}>Elegir otro</button>
          <ImportReview key={round} preview={preview} target={target} titleRef={title} busy={busy} error={error} onTarget={(id) => source && analyze(source, id)} onSave={save} />
        </div>
      )}
      {/* Se queda montado durante la revisión: al volver, la lista sigue donde estaba */}
      <div hidden={!!preview}>
        <div role="tablist" aria-label="De dónde importar" className="mb-6 flex gap-2 border-b border-line">
          {TABS.map(([id, label]) => (
            <button
              key={id} id={`import-tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls={`import-panel-${id}`} tabIndex={tab === id ? 0 : -1}
              onClick={() => { setTab(id); setError(""); }} onKeyDown={onTabKey}
              className={`-mb-px min-h-11 border-b-[3px] px-3 py-2.5 font-heading text-sm font-bold transition-colors ${tab === id ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div id="import-panel-collection" role="tabpanel" aria-labelledby="import-tab-collection" hidden={tab !== "collection"}>
          {/* El que se abre desde un libro puede no estar a la vista en la lista */}
          {path && opening === path && !preview && (busy || error) && (
            <p role={error ? "alert" : "status"} className="mb-4 text-sm font-semibold text-brand-soft">{error || "Abriendo la versión nueva…"}</p>
          )}
          <CollectionBrowser
            opening={busy ? opening : ""} failed={error && opening && tab === "collection" ? { path: opening, error } : null} busy={!!busy}
            onPick={(p) => analyze({ path: p }, target)}
          />
        </div>
        <section id="import-panel-file" role="tabpanel" aria-labelledby="import-tab-file" hidden={tab !== "file"} className={card}>
          <h2 className={cardTitle}>Subir un archivo</h2>
          <p className="mb-4 max-w-[70ch] text-sm text-muted">
            Un archivo JSON con el formato de 5etools, de 8 MB como máximo. Antes de guardar nada verás lo que trae y podrás elegir qué importar.
          </p>
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
            className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${over ? "border-brand bg-brand/10" : "border-line-strong hover:border-fg"}`}
          >
            <input
              type="file" accept=".json,.gz,application/json" disabled={!!busy} className="sr-only" aria-describedby={error ? "import-error" : undefined}
              onChange={(e) => { const [file] = e.target.files ?? []; e.target.value = ""; pick(file); }}
            />
            <span className={secondaryButton}>
              {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <FileUp size={18} aria-hidden="true" />}
              {busy ? "Leyendo el archivo…" : "Elegir archivo"}
            </span>
            <span className="text-sm text-muted">o arrástralo aquí</span>
          </label>
          {error && tab === "file" && <p id="import-error" role="alert" className="mt-4 text-sm font-semibold text-brand-soft">{error}</p>}
        </section>
      </div>
    </>
  );
}
