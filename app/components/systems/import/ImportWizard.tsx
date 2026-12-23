"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, LoaderCircle } from "lucide-react";
import ImportReview, { type ImportChoice } from "@/app/components/systems/import/ImportReview";
import { card, cardTitle, ghostButton, secondaryButton } from "@/app/components/ui/formStyles";
import type { ImportPreview } from "@/lib/shared/bookImport";

const MAX_BYTES = 8 * 1024 * 1024;
const NO_SERVER = "No se pudo conectar con el servidor.";

/** De dónde sale lo que se importa, como se envía al servidor. */
type Source = { file: Blob; fileName: string };

// Comprimido ocupa unas ocho veces menos; el servidor admite los dos
async function compress(file: File): Promise<Blob> {
  if (typeof CompressionStream === "undefined") return file;
  return new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

/* Importar de 5etools en dos pasos: elegir de dónde y revisar lo que trae. `bookId`: el libro elegido al abrir, si se viene de uno. */
export default function ImportWizard({ base, bookId }: { /** Dirección de la lista de libros. */ base: string; bookId: string }) {
  const router = useRouter();
  const [source, setSource] = useState<Source | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [target, setTarget] = useState(bookId);
  const [busy, setBusy] = useState<"analyze" | "save" | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const [over, setOver] = useState(false);
  // Solo cuenta la respuesta de la última petición
  const last = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (round) title.current?.focus(); }, [round]);

  const formOf = (from: Source, book: string) => {
    const fd = new FormData();
    fd.set("file", from.file, from.fileName);
    fd.set("bookId", book);
    return fd;
  };

  async function analyze(from: Source, book: string) {
    const request = ++last.current;
    setBusy("analyze");
    setError("");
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
    for (const [k, v] of Object.entries({ name: choice.name, edition: choice.edition, selected: JSON.stringify(choice.selected), useNew: JSON.stringify(choice.useNew) })) fd.set(k, v);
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

  if (preview)
    return (
      <div className="space-y-6">
        <button type="button" className={ghostButton} disabled={!!busy} onClick={() => { setPreview(null); setSource(null); setError(""); }}>Elegir otro archivo</button>
        <ImportReview key={round} preview={preview} target={target} titleRef={title} busy={busy} error={error} onTarget={(id) => source && analyze(source, id)} onSave={save} />
      </div>
    );

  return (
    <section className={card} aria-labelledby="import-file">
      <h2 id="import-file" className={cardTitle}>Subir un archivo</h2>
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
      {error && <p id="import-error" role="alert" className="mt-4 text-sm font-semibold text-brand-soft">{error}</p>}
    </section>
  );
}
