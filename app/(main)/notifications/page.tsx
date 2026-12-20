import type { Metadata } from "next";
import Link from "next/link";
import { Settings } from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";
import NotificationList from "@/app/components/notifications/NotificationList";
import { requireUser } from "@/lib/server/auth/currentUser";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  await requireUser("/notifications");
  return (
    <div className="mx-auto max-w-read px-5 py-10">
      <PageHeader
        title="Notificaciones"
        actions={
          <Link href="/settings/notifications" className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-muted transition-colors hover:bg-panel hover:text-fg">
            <Settings size={16} aria-hidden="true" /> Configurar avisos
          </Link>
        }
      />
      <NotificationList />
    </div>
  );
}