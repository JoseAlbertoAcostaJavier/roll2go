import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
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
      <PageHeader
        title="Asistente de Rol"
        description="Tus conversaciones con el asistente se guardan 30 días desde el último mensaje, una por sistema, personaje o campaña, y vuelven al abrir el asistente en ese sitio."
      />
      <AssistantConversations initial={conversations} />
    </>
  );
}
