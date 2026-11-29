import type { Metadata } from "next";
import AssistantConversations from "@/app/components/account/AssistantConversations";
import { requireUser } from "@/lib/server/auth/currentUser";
import { listConversations } from "@/lib/server/chat/history";

export const metadata: Metadata = { title: "Asistente de Rol" };

/* Ajustes > Asistente de Rol: las conversaciones guardadas, para borrarlas una a una o todas. */
export default async function AssistantSettingsPage() {
  const me = await requireUser("/settings/assistant");
  const conversations = await listConversations(me.id);
  return (
    <>
      <p className="mb-6 text-sm text-muted">
        Tus conversaciones con el asistente se guardan 30 días desde el último mensaje, una por sistema, personaje o
        campaña, y vuelven al abrir el asistente en ese sitio.
      </p>
      <AssistantConversations initial={conversations} />
    </>
  );
}
