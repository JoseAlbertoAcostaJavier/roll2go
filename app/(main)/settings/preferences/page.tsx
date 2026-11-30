import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import DistanceUnitForm from "@/app/components/account/DistanceUnitForm";
import { requireUser } from "@/lib/server/auth/currentUser";

export const metadata: Metadata = { title: "Preferencias" };

// Preferencias de presentación (auditoría UI/UX 30-11, SET-02). De momento, la unidad de las distancias.
export default async function PreferencesSettingsPage() {
  await requireUser("/settings/preferences");
  return (
    <>
      <PageHeader title="Preferencias" description="Cómo quieres ver la información de las fichas y las reglas." />
      <DistanceUnitForm />
    </>
  );
}
