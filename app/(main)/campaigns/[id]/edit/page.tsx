import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import { notFound, redirect } from "next/navigation";
import CampaignForm from "@/app/components/campaigns/CampaignForm";
import DeleteCampaign from "@/app/components/campaigns/DeleteCampaign";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { campaignForEdit } from "@/lib/server/campaigns/queries";
import { system as rpgSystems } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Ajustes de la campaña" };

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, isDm } = await getCampaignAccess(id);
  if (!isDm) redirect(`/campaigns/${id}`); // los jugadores no pueden editar

  // Aquí sí se cargan las notas privadas: solo las ve el DM. Los libros ya aprobados se mantienen visibles aunque
  // el DM ya no los vea.
  const found = await campaignForEdit(id, session.id);
  if (!found) notFound();
  const { campaign: full, books } = found;

  return (
    <div className="mx-auto max-w-read px-5 py-10">
      <PageHeader back={{ href: `/campaigns/${id}`, label: "Volver a la campaña" }} title="Ajustes de la campaña" />

      <CampaignForm
        mode="edit"
        campaignId={id}
        systems={rpgSystems.map((s) => ({ id: s.id, name: s.name }))}
        books={books}
        initial={{
          name: full.name,
          systemId: full.systemId,
          status: full.status,
          shortDescription: full.shortDescription ?? "",
          description: full.description ?? "",
          privateNotes: full.privateNotes ?? "",
          restrictBooks: !!full.restrictBooks,
          allowedBooks: [...(full.allowedBooks ?? [])],
          sharedBooks: [...(full.sharedBooks ?? [])],
          allowCharacters: full.characters?.allowed ?? true,
          allowInternal: full.characters?.internal ?? true,
          allowExternal: full.characters?.external ?? true,
          imageUrl: full.imageId ? `/api/images/${full.imageId}` : null,
          logoUrl: full.logoId ? `/api/images/${full.logoId}` : null,
          safety: {
            tone: full.safety?.tone ?? "",
            lines: full.safety?.lines ?? "",
            veils: full.safety?.veils ?? "",
          },
        }}
      />

      {/* Lo destructivo, separado y al final: nunca junto a «Guardar» */}
      <div className="mt-12">
        <DeleteCampaign campaignId={id} campaignName={full.name} />
      </div>
    </div>
  );
}
