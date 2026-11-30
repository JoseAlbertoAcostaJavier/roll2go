import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Map as MapIcon, Plus } from "lucide-react";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { campaignCardOf, listMyCampaigns } from "@/lib/server/campaigns/queries";
import CampaignCard from "@/app/components/campaigns/CampaignCard";
import CampaignInvites, { type InviteData } from "@/app/components/campaigns/CampaignInvites";
import JoinByCode from "@/app/components/campaigns/JoinByCode";
import { first } from "@/lib/utils/utils";
import ListFilters from "@/app/components/ui/ListFilters";
import SystemFilterNotice, { withoutSystem } from "@/app/components/ui/SystemFilterNotice";
import { systemParam } from "@/lib/utils/systems";
import { primaryButton } from "@/app/components/ui/formStyles";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { SECTION_ART } from "@/app/components/home/homeImages";

export const metadata: Metadata = { title: "Mis campañas" };

const OWNERS = ["all", "mine", "others"] as const;
const STATUSES = ["active", "inactive", "all"] as const;
const SORTS = ["recent", "new", "name"] as const;
const VIEWS = ["all", "mine", "others", "inactive"] as const;

// Devuelve el valor solo si es uno de los permitidos; si no, el valor por defecto
function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find((a) => a === value) ?? fallback;
}

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  // Valores por defecto: Todas, Activas, Recientes primero
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  // Un solo filtro («Todas · Dirijo · Juego · Inactivas»): antes eran unas pestañas de papel y un desplegable de estado
  // (auditoría UI/UX 30-11, CAMP-06). Se siguen entendiendo los enlaces antiguos con ?owner= y ?status=.
  const legacyOwner = pick(first(sp.owner), OWNERS, "all");
  const legacyStatus = pick(first(sp.status), STATUSES, "active");
  const view = pick(first(sp.view), VIEWS, legacyStatus === "inactive" ? "inactive" : legacyOwner);
  const owner = view === "mine" || view === "others" ? view : view === "inactive" ? legacyOwner : "all";
  const status = view === "inactive" ? "inactive" : legacyStatus === "all" ? "all" : "active";
  const sort = pick(first(sp.sort), SORTS, "recent");
  const system = systemParam(sp.system);
  const hasFilters = q !== "" || view !== "all" || sort !== "recent" || !!system;

  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const session = token ? await verifySession(token) : null;
  if (!session) redirect("/sign_in?next=/campaigns");

  const { campaigns, ownerCards, invites, counts, inactiveCount, characterByCampaign, pendingByCampaign } =
    await listMyCampaigns(session.id, { q, owner, status, sort, system });
  const inviteData: InviteData[] = invites;

  return (
    <>
      <PageHeader
        variant="banner"
        art={SECTION_ART.campaigns}
        title="Mis campañas"
        description="Las mesas que diriges y en las que juegas: fija la próxima sesión, reúne a tu grupo y lleva el diario."
        actions={
          <>
            <Link href="/campaigns/new" className={primaryButton}>
              <Plus size={16} aria-hidden="true" /> Crear campaña
            </Link>
            {campaigns.length > 0 && <JoinByCode />}
          </>
        }
      />
      <PageShell afterBanner>

      <CampaignInvites invites={inviteData} />

      {system && <SystemFilterNotice systemId={system} clearHref={withoutSystem("/campaigns", sp)} />}

      <ListFilters
        // Sin caja alrededor, como «Mis personajes»: el campo y los chips ya delimitan la zona
        className="mb-6 border-b border-line pb-5"
        base="/campaigns"
        q={q}
        searchLabel="Buscar campañas por nombre"
        placeholder="Buscar por nombre"
        selects={[
          {
            name: "view", label: "Mostrar", value: view, defaultValue: "all", tabs: true,
            options: [
              { value: "all", label: "Todas", count: view === "inactive" ? undefined : counts.all },
              { value: "mine", label: "Dirijo", count: view === "inactive" ? undefined : counts.mine },
              { value: "others", label: "Juego", count: view === "inactive" ? undefined : counts.others },
              { value: "inactive", label: "Inactivas", count: counts.inactive },
            ],
          },
          {
            name: "sort", label: "Ordenar por", value: sort, defaultValue: "recent",
            options: [
              { value: "recent", label: "Con actividad reciente" },
              { value: "new", label: "Creadas hace menos" },
              { value: "name", label: "Por nombre" },
            ],
          },
        ]}
      />

      {campaigns.length === 0 ? (
        hasFilters ? (
          <div className="rounded-xl border border-dashed border-line p-10 text-center text-muted">
            <p className="font-medium">No hay campañas con esos filtros.</p>
            <Link href="/campaigns" className="mt-3 inline-block text-sm font-semibold text-brand-soft hover:underline">
              Limpiar filtros
            </Link>
          </div>
        ) : (
          <div className="animate-fade-up rounded-xl border border-dashed border-line p-10 text-center">
            <MapIcon size={48} className="mx-auto mb-5 text-line-strong" aria-hidden="true" />
            <h2 className="mb-3 font-heading text-2xl font-bold text-fg">No tienes campañas activas</h2>
            <p className="mx-auto mb-6 max-w-lg text-sm text-muted">
              Crea una campaña para reunir a tu grupo o, si tu DM te ha enviado una invitación, pégala aquí.
            </p>
            <div className="flex flex-col items-center gap-5">
              <Link href="/campaigns/new" className={primaryButton}>
                <Plus size={16} aria-hidden="true" /> Crear campaña
              </Link>
              <JoinByCode startOpen />
              {inactiveCount > 0 && (
                <Link href="/campaigns?view=inactive" className="text-sm font-semibold text-brand-soft hover:underline">
                  Ver tus campañas inactivas ({inactiveCount})
                </Link>
              )}
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-5">
          {campaigns.map((c, i) => {
            const owner = ownerCards.get(String(c.owner));
            const id = String(c._id);
            return (
              <CampaignCard
                key={id}
                index={i}
                owner={owner ? { username: owner.username, displayName: owner.displayName, avatarUrl: owner.avatarUrl } : null}
                campaign={campaignCardOf(c, session.id, {
                  character: characterByCampaign.get(id) ?? null,
                  pending: pendingByCampaign.get(id) ?? 0,
                })}
              />
            );
          })}
        </div>
      )}
      </PageShell>
    </>
  );
}
