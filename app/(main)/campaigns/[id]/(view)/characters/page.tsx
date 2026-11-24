import Link from "next/link";
import { LayoutGrid, MessageSquare, Plus, Table2 } from "lucide-react";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { listCampaignCharacters } from "@/lib/server/campaigns/queries";
import { partyOf } from "@/lib/server/campaigns/party";
import { system as rpgSystems } from "@/lib/utils/systems";
import { first } from "@/lib/utils/utils";
import { primaryButton } from "@/app/components/ui/formStyles";
import CampaignCharacterCard, { type CampaignCharacterData } from "@/app/components/campaigns/CampaignCharacterCard";
import AddCharacterDialog, { type AddableCharacter } from "@/app/components/campaigns/AddCharacterDialog";
import { CharacterNoticeArea, CharacterNotices } from "@/app/components/campaigns/CharacterActions";
import PartyTable from "@/app/components/campaigns/PartyTable";

const grid = "grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-3";

export default async function CampaignCharactersPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { session, campaign, isDm } = await getCampaignAccess(id);
  const system = rpgSystems.find((s) => s.id === campaign.systemId);
  const systemName = system?.name ?? campaign.systemId;

  // Personajes de la campaña (las solicitudes pendientes, solo el DM y su dueño) y los propios que se pueden añadir
  const data = await listCampaignCharacters(campaign, session.id, isDm);
  const { rules, canAdd } = data;
  const characters: CampaignCharacterData[] = data.characters;
  const addable: AddableCharacter[] = data.addable;
  const pending = characters.filter((c) => c.pending);
  // Los tuyos primero: es lo que busca un jugador al entrar
  const approved = characters.filter((c) => !c.pending).sort((a, b) => Number(b.isOwn) - Number(a.isOwn));

  // El DM ve por defecto la vista «Grupo» (valores de mesa); puede cambiar a tarjetas
  const view = isDm && first(sp.vista) !== "tarjetas" ? "grupo" : "tarjetas";
  const party = isDm ? await partyOf(campaign, session.id) : null;
  const canCreate = rules.allowed && rules.internal && !!system?.creator;
  const hasOwn = characters.some((c) => c.isOwn);

  const help = !rules.allowed
    ? "Esta campaña no admite personajes."
    : rules.internal && rules.external
      ? "Crea un personaje nuevo para esta campaña o vincula uno que ya tengas."
      : rules.internal
        ? "Crea tu personaje desde aquí: la campaña no admite personajes creados fuera de ella."
        : "Vincula un personaje que ya tengas: la campaña no admite crearlos desde aquí.";
  const reviewed = rules.allowed && rules.external && !isDm ? " El DM tiene que aceptar los que se vinculan." : "";

  // Tabla o tarjetas son dos formas de ver lo mismo, no dos categorías: un selector de icono basta
  const viewClass = (active: boolean) =>
    `flex size-9 items-center justify-center rounded-md transition-colors ${
      active ? "bg-panel text-fg shadow-sm" : "text-muted hover:text-fg"
    }`;

  return (
    <CharacterNotices>
      <section aria-labelledby="chars-title">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 id="chars-title" className="font-heading text-xl font-bold">Personajes</h2>
          <div className="flex flex-wrap gap-2">
            {canAdd && (
              <AddCharacterDialog campaignId={id} characters={addable} isDm={isDm} systemName={systemName} />
            )}
            {canCreate && (
              <Link
                href={`/characters/new?${new URLSearchParams({ system: campaign.systemId, campaign: id })}`}
                // Rojo solo si es lo que toca hacer: un jugador sin personaje
                className={!isDm && !hasOwn ? primaryButton : "flex min-h-10 items-center gap-2 rounded-md border border-line-strong bg-panel px-4 py-2 text-sm font-bold text-fg transition-colors hover:border-fg"}
              >
                <Plus size={14} aria-hidden="true" /> Crear personaje nuevo
              </Link>
            )}
          </div>
        </div>
        {(!hasOwn || !rules.allowed) && <p className="mb-5 text-sm text-muted">{help}{reviewed}</p>}

        <CharacterNoticeArea />

        {pending.length > 0 && (
          <section aria-labelledby="pending-title" className="mb-8 mt-4">
            <h3 id="pending-title" className="mb-3 flex items-center gap-2 font-heading text-base font-bold">
              {isDm ? "Por aprobar" : "Tus solicitudes"}
              <span className="rounded-full bg-brand px-2 text-xs font-bold leading-5 text-white">{pending.length}</span>
            </h3>
            <ul className={grid}>
              {pending.map((c) => (
                <CampaignCharacterCard key={c.id} character={c} campaignId={id} isDm={isDm} />
              ))}
            </ul>
          </section>
        )}

        {isDm && approved.length > 0 && (
          <div className="mb-3 mt-4 flex items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {view === "grupo" ? "Valores de mesa de todo el grupo" : `${approved.length} ${approved.length === 1 ? "personaje" : "personajes"}`}
            </p>
            <div className="flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Vista de los personajes">
              <Link
                href={`/campaigns/${id}/characters`}
                aria-current={view === "grupo" ? "true" : undefined}
                aria-label="Tabla (pantalla del DM)"
                title="Tabla (pantalla del DM)"
                className={viewClass(view === "grupo")}
              >
                <Table2 size={16} aria-hidden="true" />
              </Link>
              <Link
                href={`/campaigns/${id}/characters?vista=tarjetas`}
                aria-current={view === "tarjetas" ? "true" : undefined}
                aria-label="Tarjetas"
                title="Tarjetas"
                className={viewClass(view === "tarjetas")}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        {approved.length === 0 ? (
          pending.length === 0 && (
            <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
              Aún no hay personajes en esta campaña.
              {isDm && " Comparte el enlace de invitación desde Participantes para que tus jugadores traigan los suyos."}
            </div>
          )
        ) : view === "grupo" && party ? (
          <PartyTable rows={party.rows} />
        ) : (
          <ul className={grid}>
            {approved.map((c) => (
              <CampaignCharacterCard key={c.id} character={c} campaignId={id} isDm={isDm} />
            ))}
          </ul>
        )}

        {party && party.without.length > 0 && (
          <section aria-labelledby="without-title" className="mt-8 border-t border-line pt-5">
            <h3 id="without-title" className="mb-1 font-heading text-base font-bold">Pendientes de personaje</h3>
            <p className="mb-3 text-sm text-muted">Aún no han creado ni vinculado su personaje. Puedes escribirles para recordárselo.</p>
            <ul className="flex flex-wrap gap-2">
              {party.without.map((u) => (
                <li key={u.id} className="flex items-center gap-2 rounded-full border border-line py-1 pl-3 pr-1 text-sm">
                  {u.displayName}
                  <Link
                    href={`/messages/${encodeURIComponent(u.username)}`}
                    aria-label={`Escribir a ${u.displayName}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg"
                  >
                    <MessageSquare size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </section>
    </CharacterNotices>
  );
}
