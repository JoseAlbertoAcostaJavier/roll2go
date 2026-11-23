"use client";

import { createContext, useContext, useState } from "react";
import { CornerDownRight, X } from "lucide-react";
import ForumPostForm from "@/app/components/forum/ForumPostForm";

type Target = { id: string; label: string };
type Ctx = { target: Target | null; replyTo: (t: Target | null) => void };

const ReplyContext = createContext<Ctx>({ target: null, replyTo: () => {} });

/* Un solo editor de respuesta por hilo: «Responder» en cualquier mensaje no abre otro formulario, sino que apunta el
   editor del final a ese mensaje (con un aviso que se puede quitar) y lleva allí el foco. Así no se acumulan
   formularios a medio escribir y lo escrito no se pierde al cambiar de destinatario. */
export function ForumReplyProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);

  function replyTo(t: Target | null) {
    setTarget(t);
    if (!t) return;
    const box = document.getElementById("responder");
    // Primero el foco (sin desplazar) y después el desplazamiento: al revés, el foco corta la animación
    box?.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true });
    box?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return <ReplyContext.Provider value={{ target, replyTo }}>{children}</ReplyContext.Provider>;
}

export const useForumReply = () => useContext(ReplyContext);

export default function ForumComposer({ campaignId, parent }: { campaignId: string; parent: string }) {
  const { target, replyTo } = useForumReply();
  return (
    <section id="responder" aria-labelledby="responder-title" className="mt-8 scroll-mt-24 rounded-xl border border-line bg-surface p-5">
      <h3 id="responder-title" className="mb-3 font-heading text-lg font-bold">Responder</h3>
      {target && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted" aria-live="polite">
          <CornerDownRight size={14} aria-hidden="true" />
          <span>
            Respondiendo a <a href={`#msg-${target.id}`} className="font-semibold text-fg hover:underline">{target.label}</a>
          </span>
          <button
            type="button"
            onClick={() => replyTo(null)}
            className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-muted hover:bg-panel hover:text-fg"
          >
            <X size={12} aria-hidden="true" /> Responder al tema
          </button>
        </p>
      )}
      <ForumPostForm campaignId={campaignId} kind="reply" parent={parent} replyTo={target?.id} onPosted={() => replyTo(null)} />
    </section>
  );
}
