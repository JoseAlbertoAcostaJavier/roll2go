import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadCreatorPage } from "@/lib/server/characters/queries";
import { coreBookIds } from "@/lib/server/catalog/books";
import { getDraft } from "@/lib/server/characters/drafts";
import { system as rpgSystems } from "@/lib/utils/systems";
import { first } from "@/lib/utils/utils";
import CharacterCreator from "@/app/components/characters/creator/CharacterCreator";
import { loadPortraitCatalog } from "@/lib/server/characters/portraitCatalog";

export const metadata: Metadata = { title: "Nuevo personaje" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function NewCharacterPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const systemId = first(sp.system) ?? "";
  const campaignId = first(sp.campaign) ?? "";
  const booksParam = (first(sp.books) ?? "").slice(0, 2000);
  const draftId = (first(sp.draft) ?? "").slice(0, 40);
  // Sin sistema (enlace antiguo o escrito a mano) no hay creador que abrir: «Mis personajes» con el diálogo de
  // preparación abierto, en vez de un 404 (auditoría UI/UX 30-11, CHAR-07)
  if (!systemId) redirect("/characters?nuevo=1");

  const here = new URLSearchParams({ system: systemId });
  if (campaignId) here.set("campaign", campaignId);
  if (booksParam) here.set("books", booksParam);
  if (draftId) here.set("draft", draftId);
  const user = await requireUser(`/characters/new?${here.toString()}`);

  const system = rpgSystems.find((s) => s.id === systemId);
  if (!system?.creator) notFound();

  // La campaña tiene que ser del mismo sistema y admitir personajes internos; si no eres miembro, 404
  // Sin libros en la dirección (enlaces «Crear personaje»), solo las reglas básicas
  const listed = booksParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  const chosen = listed.length ? listed : await coreBookIds();
  const page = await loadCreatorPage(user.id, { systemId, campaignId, chosenBooks: chosen });
  if (!page) notFound();
  const { campaign } = page;
  // Con `?draft=` se sigue ese borrador (si es tuyo y de este sistema y campaña); sin él, se empieza de cero
  const serverDraft = draftId ? await getDraft(user.id, draftId, systemId, campaign?.id ?? null) : null;
  // Dotes, rasgos opcionales y armas con maestría: para las elecciones de nivel 1 de la clase (las listas de conjuros
  // las pide el creador al elegir la clase)
  const { species, lineages, levelOneSubclasses, classes, backgrounds, feats, optionalFeatures, weapons, languages, choiceItems } = page.lists;

  const back = campaign ? `/campaigns/${campaign.id}/characters` : "/characters";

  return (
    <div className="mx-auto max-w-app px-5 py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-fg">Nuevo personaje</h1>
          {/* Enlaces de la ruta y «Volver»: zona pulsable de unos 36 px de alto con un pseudoelemento invisible */}
          <nav aria-label="Ruta de navegación" className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
            <span className="text-brand-soft">{system.name}</span>
            <span aria-hidden="true">/</span>
            {campaign && (
              <>
                <Link href="/campaigns" className="relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] text-brand-soft hover:underline">Campañas</Link>
                <span aria-hidden="true">/</span>
                <Link href={`/campaigns/${campaign.id}`} className="relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] text-brand-soft hover:underline">{campaign.name}</Link>
                <span aria-hidden="true">/</span>
              </>
            )}
            <Link href={back} className="relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] text-brand-soft hover:underline">Personajes</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Crear personaje</span>
          </nav>
        </div>
        <Link href={back} className="relative after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ChevronLeft size={16} aria-hidden="true" /> Volver
        </Link>
      </header>

      <CharacterCreator
        systemId={systemId}
        campaign={campaign}
        chosenBooks={chosen}
        serverDraft={serverDraft}
        species={species}
        lineages={lineages}
        levelOneSubclasses={levelOneSubclasses}
        classes={classes}
        backgrounds={backgrounds}
        feats={feats}
        optionalFeatures={optionalFeatures}
        weapons={weapons}
        languages={languages}
        choiceItems={choiceItems}
        portraitCatalog={await loadPortraitCatalog()}
      />
    </div>
  );
}
