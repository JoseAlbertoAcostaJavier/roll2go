"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Trash2, TriangleAlert } from "lucide-react";
import Dialog, { dialogDanger, dialogSecondary, WarningIcon } from "@/app/components/ui/Dialog";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";

/* Borrar un libro propio. Al abrir la ventana se cuentan los personajes que lo usan, para decir qué va a pasar: si hay
   alguno, o depende de él otro libro, el libro se archiva en vez de borrarse. */
export default function DeleteBook({ bookId, name, listHref }: { bookId: string; name: string; listHref: string }) {
  const router = useRouter();
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [characters, setCharacters] = useState<number | null>(null);
  const [dependents, setDependents] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const archives = characters !== null && (characters > 0 || dependents > 0);

  async function request<T>(url: string, method: "GET" | "DELETE"): Promise<T | null> {
    try {
      const res = await fetch(url, { method });
      const data = await res.json().catch(() => null);
      if (res.ok) return data as T;
      setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
    } catch {
      setError("No se pudo conectar con el servidor.");
    }
    return null;
  }

  async function open(button: HTMLElement) {
    setOpener(button);
    setCharacters(null);
    setError("");
    const usage = await request<{ characters: number; dependents: number }>(`/api/books/${bookId}/usage`, "GET");
    if (!usage) return;
    setCharacters(usage.characters);
    setDependents(usage.dependents);
  }

  async function remove() {
    if (loading) return;
    setLoading(true);
    setError("");
    const done = await request<{ archived: boolean }>(`/api/books/${bookId}${archives ? "?archive=1" : ""}`, "DELETE");
    setLoading(false);
    if (!done) return;
    setOpener(null);
    if (!done.archived) router.push(listHref);
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={(e) => open(e.currentTarget)} aria-haspopup="dialog" className={secondaryButtonSm}>
        <Trash2 size={14} aria-hidden="true" /> Borrar
      </button>
      {opener && (
        <Dialog
          title={archives ? "¿Archivar el libro?" : "¿Borrar el libro?"} opener={opener} size="md"
          onClose={() => !loading && setOpener(null)}
          icon={<WarningIcon><TriangleAlert size={20} aria-hidden="true" /></WarningIcon>}
        >
          <div aria-live="polite" className="text-sm text-muted">
            <p className="mb-2 font-semibold text-fg wrap-anywhere">{name}</p>
            {characters === null && !error && <p>Comprobando si lo usa algún personaje…</p>}
            {characters === 0 && !archives && <p>No lo usa ningún personaje. Se borrará con todo su contenido y no se puede deshacer.</p>}
            {archives && (
              <p>
                {characters === 0 ? "Otro de tus libros depende de él" : characters === 1 ? "Lo usa 1 personaje" : `Lo usan ${characters} personajes`}, así
                que se archivará: dejará de ofrecerse y de compartirse en tus campañas, y lo que lo usa seguirá funcionando. Podrás recuperarlo.
              </p>
            )}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-brand-soft">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" data-autofocus onClick={() => setOpener(null)} disabled={loading} className={dialogSecondary}>Cancelar</button>
            <button type="button" onClick={remove} disabled={characters === null || loading} className={dialogDanger}>
              {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {archives ? "Archivar" : "Borrar definitivamente"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
