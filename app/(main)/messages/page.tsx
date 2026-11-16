import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";

export const metadata: Metadata = { title: "Mensajes" };

// Panel derecho sin conversación abierta (en móvil no se ve: la lista ocupa la pantalla)
export default function MessagesPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand-soft">
        <MessagesSquare size={26} aria-hidden="true" />
      </span>
      <h2 className="font-heading text-lg font-bold text-fg">Elige una conversación</h2>
      <p className="max-w-[36ch] text-sm text-muted">
        Escribe a tus amigos para organizar la próxima sesión. Para empezar una conversación nueva, ve a su perfil o a{" "}
        <Link href="/social" className="font-semibold text-brand-soft hover:underline">Social</Link>.
      </p>
    </div>
  );
}
