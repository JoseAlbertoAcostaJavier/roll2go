"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { errorClass, field, labelClass, primaryButton } from "@/app/components/ui/formStyles";
import { DEFAULT_CATEGORY, FORUM_CATEGORIES, MAX_CONTENT, MAX_TITLE, type ForumCategory } from "@/lib/shared/forum";

type Props = {
  campaignId: string;
  kind: "post" | "reply"; // mensaje principal (con título) o respuesta
  parent?: string; // respuesta nueva: id del mensaje principal
  replyTo?: string; // respuesta nueva: id de la respuesta concreta a la que se contesta
  editId?: string; // si existe, se edita ese mensaje
  initial?: { title: string; content: string; category?: ForumCategory };
  onDone?: () => void; // cierra el formulario cuando está dentro de un mensaje
  onPosted?: () => void; // respuesta publicada (sin botón «Cancelar»: el editor del hilo sigue abierto)
};

export default function ForumPostForm({ campaignId, kind, parent, replyTo, editId, initial, onDone, onPosted }: Props) {
  const router = useRouter();
  const uid = useId();
  const editing = !!editId;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  // De qué trata el tema (solo en mensajes principales): ayuda al Asistente de Rol a distinguir reglas, lore o resúmenes
  const [category, setCategory] = useState<ForumCategory>(initial?.category ?? DEFAULT_CATEGORY);
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");
    const found: typeof errors = {};
    if (kind === "post" && !title.trim()) found.title = "El título es obligatorio.";
    if (!content.trim()) found.content = "Escribe el mensaje.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      const res = await fetch(
        editing ? `/api/campaigns/${campaignId}/forum/${editId}` : `/api/campaigns/${campaignId}/forum`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editing
              ? { title: title.trim(), content, ...(kind === "post" ? { category } : {}) }
              : { title: title.trim(), content, parent, replyTo, ...(kind === "post" ? { category } : {}) },
          ),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) setErrors(data.errors);
        else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }

      if (editing) {
        onDone?.();
        router.refresh();
      } else if (kind === "post") {
        router.push(`/campaigns/${campaignId}/forum/${data.id}`);
        router.refresh();
      } else {
        // Respuesta: se lleva al autor a la página del hilo donde ha quedado, justo a su mensaje
        setContent("");
        onDone?.();
        onPosted?.();
        router.push(`/campaigns/${campaignId}/forum/${data.rootId}?page=${data.page}#msg-${data.id}`);
        router.refresh();
      }
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {kind === "post" && (
        <div>
          <label htmlFor={`${uid}-title`} className={labelClass}>Título</label>
          <input
            id={`${uid}-title`}
            type="text"
            maxLength={MAX_TITLE}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={field}
          />
          {errors.title && <p className={errorClass} role="alert">{errors.title}</p>}
        </div>
      )}

      {kind === "post" && (
        <div>
          <label htmlFor={`${uid}-category`} className={labelClass}>Tipo de tema</label>
          <select
            id={`${uid}-category`}
            value={category}
            onChange={(e) => setCategory(e.target.value as ForumCategory)}
            aria-describedby={`${uid}-category-help`}
            className={`${field} sm:max-w-xs`}
          >
            {FORUM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <p id={`${uid}-category-help`} className="mt-1 text-xs text-muted">
            Ayuda a encontrarlo y al Asistente de Rol a distinguir reglas, trasfondo y resúmenes. Lo que escribe un jugador no
            es oficial hasta que el DM lo marca.
          </p>
        </div>
      )}

      <div>
        <label htmlFor={`${uid}-content`} className={labelClass}>{kind === "post" ? "Mensaje" : "Tu respuesta"}</label>
        <BbcodeEditor
          id={`${uid}-content`}
          value={content}
          onChange={setContent}
          maxLength={MAX_CONTENT}
          rows={kind === "post" ? 8 : 4}
        />
        {errors.content && <p className={errorClass} role="alert">{errors.content}</p>}
      </div>

      {formError && <p className="text-sm text-danger" role="alert">{formError}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {editing ? "Guardar cambios" : kind === "post" ? "Publicar tema" : "Responder"}
        </button>
        {onDone && (
          <button type="button" onClick={onDone} disabled={loading} className="text-sm text-muted hover:text-fg disabled:opacity-50">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}