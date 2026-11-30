import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import NotificationList from "@/app/components/notifications/NotificationList";
import { requireUser } from "@/lib/server/auth/currentUser";

export const metadata: Metadata = { title: "Notificaciones" };

export default async function NotificationsPage() {
  await requireUser("/notifications");
  return (
    <div className="mx-auto max-w-read px-5 py-10">
      <PageHeader title="Notificaciones" />
      <NotificationList />
    </div>
  );
}