import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import CampaignForm from "@/app/components/campaigns/CampaignForm";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { system as rpgSystems } from "@/lib/utils/systems";
import { visibleBooksOf } from "@/lib/server/catalog/books";

export const metadata: Metadata = { title: "Crear campaña" };

export default async function NewCampaignPage() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) redirect("/sign_in?next=/campaigns/new");

  const books = await visibleBooksOf(session.id);

  return (
    <div className="mx-auto max-w-read px-5 py-10">
      <PageHeader back={{ href: "/campaigns", label: "Mis campañas" }} title="Crear campaña" />
      <CampaignForm
        systems={rpgSystems.map((s) => ({ id: s.id, name: s.name }))}
        books={books}
      />
    </div>
  );
}