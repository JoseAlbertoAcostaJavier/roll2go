import MessagesShell from "@/app/components/social/MessagesShell";
import { requireUser } from "@/lib/server/auth/currentUser";
import { listConversations } from "@/lib/server/social/messages";

// Mensajes: la lista de conversaciones queda fija a la izquierda mientras se cambia de conversación (la página de
// cada una ocupa el panel derecho)
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser("/messages");
  const { total, conversations } = await listConversations(me.id);
  return <MessagesShell conversations={conversations} total={total}>{children}</MessagesShell>;
}
