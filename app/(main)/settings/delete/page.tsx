import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import DeleteAccountForm from "@/app/components/account/DeleteAccountForm";
import { requireUser } from "@/lib/server/auth/currentUser";
import { deletionImpact } from "@/lib/server/account/settings";

export const metadata: Metadata = { title: "Borrar cuenta" };

export default async function DeleteAccountPage() {
  const me = await requireUser("/settings/delete");
  const impact = await deletionImpact(me.id);
  return (
    <>
      <PageHeader title="Borrar cuenta" description="Borra tu cuenta y todo lo que has creado en Roll2Go. No se puede deshacer." />
      <DeleteAccountForm username={me.username} impact={impact} />
    </>
  );
}
