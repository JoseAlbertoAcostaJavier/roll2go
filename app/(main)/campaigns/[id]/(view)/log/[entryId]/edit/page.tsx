import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import LogEntryForm from "@/app/components/campaigns/LogEntryForm";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { logEntryForEdit, nextSessionNumber, sessionOptions } from "@/lib/server/campaigns/queries";

export default async function EditLogEntryPage({ params }: { params: Promise<{ id: string; entryId: string }> }) {
  const { id, entryId } = await params;
  const { session, campaign, isDm } = await getCampaignAccess(id);

  // Solo el autor puede editar su nota
  const entry = await logEntryForEdit(id, entryId, session.id);
  if (!entry) notFound();

  return (
    <section aria-labelledby="edit-log-title">
      <Link href={`/campaigns/${id}/log`} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft size={16} aria-hidden="true" /> Diario
      </Link>
      <h2 id="edit-log-title" className="mb-5 font-heading text-xl font-bold">Editar nota</h2>
      <LogEntryForm
        campaignId={id}
        entryId={entryId}
        suggestedNumber={await nextSessionNumber(campaign)}
        // Un resumen no puede ligarse a sí mismo
        sessions={(await sessionOptions(campaign, session.id, isDm)).filter((o) => o.id !== entryId)}
        initialSession={entry.relatedSession ? String(entry.relatedSession) : ""}
        initial={{
          title: entry.title,
          content: entry.content,
          visibility: entry.visibility,
          kind: entry.kind === "session" ? "session" : "note",
          sessionNumber: typeof entry.sessionNumber === "number" ? entry.sessionNumber : null,
          playedAt: entry.playedAt ? new Date(entry.playedAt).toISOString().slice(0, 10) : "",
        }}
      />
    </section>
  );
}
