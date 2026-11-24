import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import LogEntryForm from "@/app/components/campaigns/LogEntryForm";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { nextSessionNumber, sessionOptions } from "@/lib/server/campaigns/queries";
import { first } from "@/lib/utils/utils";

export default async function NewLogEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { session, campaign, isDm } = await getCampaignAccess(id); // cualquier miembro puede escribir notas
  const isSession = first(sp.tipo) === "sesion";
  const [suggested, sessions] = await Promise.all([nextSessionNumber(campaign), sessionOptions(campaign, session.id, isDm)]);

  return (
    <section aria-labelledby="new-log-title">
      <Link href={`/campaigns/${id}/log`} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft size={16} aria-hidden="true" /> Diario
      </Link>
      <h2 id="new-log-title" className="mb-5 font-heading text-xl font-bold">
        {isSession ? "Nuevo resumen de sesión" : "Nueva nota"}
      </h2>
      <LogEntryForm
        campaignId={id}
        initialKind={isSession ? "session" : "note"}
        suggestedNumber={suggested}
        sessions={sessions}
        initialSession={first(sp.sesion) ?? ""}
      />
    </section>
  );
}
