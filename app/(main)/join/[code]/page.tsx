import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import JoinButton from "@/app/components/campaigns/JoinButton";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { loadInviteLanding } from "@/lib/server/campaigns/joinCampaign";
import { system as rpgSystems } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Unirse a una campaña" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  // Sin sesión: al login, y de vuelta aquí al entrar
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) redirect(`/sign_in?next=${encodeURIComponent(`/join/${code}`)}`);

  const campaign = await loadInviteLanding(code, session.id);

  // Si ya eres miembro, directo a la campaña
  if (campaign?.member) redirect(`/campaigns/${campaign.id}`);

  const shell = "mx-auto max-w-lg px-5 py-14";

  if (!campaign) {
    return (
      <div className={shell}>
        <div className="rounded-xl border border-line bg-panel p-6 text-center">
          <h1 className="mb-2 font-heading text-2xl font-extrabold">Enlace no válido</h1>
          <p className="mb-5 text-sm text-muted">
            Este enlace de invitación no existe, ha caducado o el DM lo ha desactivado. Pídele uno nuevo.
          </p>
          <Link href="/campaigns" className="inline-flex min-h-10 items-center font-semibold text-brand-soft hover:underline">
            Ir a Mis campañas
          </Link>
        </div>
      </div>
    );
  }

  const systemName = rpgSystems.find((s) => s.id === campaign.systemId)?.name ?? campaign.systemId;
  const players = Math.max(0, campaign.memberCount - 1);

  return (
    <div className={shell}>
      <div className="overflow-hidden rounded-xl border border-line bg-panel">
        {campaign.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/images/${campaign.imageId}`} alt="" className="h-40 w-full object-cover" />
        )}
        <div className="p-6">
          <p className="mb-1 text-sm text-muted">Te han invitado a la campaña</p>
          <h1 className="mb-1 font-heading text-2xl font-extrabold">{campaign.name}</h1>
          <p className="mb-3 text-sm text-muted">
            {systemName} · DM: <span className="font-semibold text-fg">{campaign.ownerName ?? "cuenta eliminada"}</span> ·{" "}
            {players} {players === 1 ? "jugador" : "jugadores"}
          </p>
          {campaign.shortDescription && <p className="mb-5 text-sm text-muted">{campaign.shortDescription}</p>}
          <JoinButton code={code} />
          <p className="mt-4 text-xs text-muted">
            Al unirte podrás crear tu personaje para la campaña o traer uno que ya tengas de {systemName}.
          </p>
        </div>
      </div>
    </div>
  );
}