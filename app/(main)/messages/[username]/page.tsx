import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ChatThread, { type ChatMessage } from "@/app/components/social/ChatThread";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadConversationPage } from "@/lib/server/social/messages";

export const metadata: Metadata = { title: "Mensajes" };

// Conversación abierta: ocupa el panel derecho de Mensajes (en móvil, la pantalla entera)
export default async function ConversationPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const me = await requireUser(`/messages/${username}`);
  const page = await loadConversationPage(me.id, username);
  if (page.status === "missing") notFound();
  if (page.status === "self") redirect("/messages");
  // Sin amistad y sin historial no hay nada que ver aquí
  if (page.status === "nothing") redirect(`/users/${page.username}`);

  const { other, canSend } = page;
  const initial: ChatMessage[] = page.messages;

  return (
    <ChatThread
      key={other.username}
      other={other}
      initial={initial}
      initialReadId={page.lastReadId}
      canSend={canSend}
    />
  );
}
