"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  BookOpen, ChevronDown, Dices, Eye, LoaderCircle, Lock, Plus, ShieldCheck, Swords, Unlink, UserPlus, Users, X,
} from "lucide-react";
import { system as rpgSystems } from "@/lib/utils/systems";
import { STAGE_LABELS, type AssistantScope } from "@/lib/shared/assistant";
import {
  CAMPAIGN_ACCESS, scopeFromLink, type CampaignPanelInfo, type LinkableCampaign, type LinkableCharacter, type LinkableData,
} from "@/lib/shared/assistantPanel";

/* Bloque de contexto del panel del Asistente de Rol (imágenes 98, 99 y 101 de la propuesta).

   - General: sistema elegido con un desplegable y «Vincular personaje» / «Vincular campaña».
   - Personaje: retrato, nombre, especie · clase · nivel, «Borrador», sistema con candado, «Adaptar a campaña» y la
     tarjeta de la campaña con sus libros.
   - Campaña: portada, nombre, sistema, rol y qué información usa el asistente con ese rol.
   Con la conversación empezada se pliega en una línea (`compact`) para dejar sitio a los mensajes. Todo es
   presentación: el servidor vuelve a decidir el contexto con los ids. */

const cardBox = "rounded-xl border border-line bg-panel-raised";
const eyebrow = "text-xs font-bold uppercase tracking-wide text-muted";
const rowButton =
  "flex min-h-10 w-full items-center gap-2.5 rounded-md px-1 text-left text-sm text-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-brand-soft";
const iconSoft = "shrink-0 text-brand-soft";

const systemName = (id: string) => rpgSystems.find((s) => s.id === id)?.name ?? id;

type Props = {
  scope: AssistantScope | null;
  /** Sistema elegido a mano (modo general). */
  systemId: string | null;
  onSystemChange(id: string): void;
  /** «Adaptar a campaña» (personaje con campaña). */
  adapt: boolean;
  onAdaptChange(on: boolean): void;
  /** Vincular a mano (modo general) y desvincular. */
  onLink(scope: AssistantScope): void;
  onUnlink(): void;
  /** Plegado en una línea (con la conversación empezada). */
  compact: boolean;
  /** El detalle está desplegado debajo de la línea. */
  expanded?: boolean;
  onExpand(): void;
};

export default function AssistantContextCard(props: Props) {
  const { scope, compact } = props;
  if (compact) return <CompactLine {...props} />;
  if (!scope) return <GeneralCard {...props} />;
  if (scope.mode === "campaign") return <CampaignCard scope={scope} onUnlink={props.onUnlink} />;
  return <CharacterCard {...props} scope={scope} />;
}

// Línea plegada: qué contexto es y un botón para desplegarlo
function CompactLine({ scope, systemId, expanded = false, onExpand }: Props) {
  const label = !scope ? (systemId ? systemName(systemId) : "Sin sistema elegido") : scope.title;
  // Segunda parte, más tenue: rol, o sistema · etapa / paso
  const detail = !scope
    ? ""
    : scope.mode === "campaign"
      ? `${scope.role === "dm" ? "Director" : "Jugador"} · ${systemName(scope.systemId)}`
      : [systemName(scope.systemId), scope.stage === "creation" ? "Borrador" : STAGE_LABELS[scope.stage], scope.stepLabel].filter(Boolean).join(" · ");
  const Icon = !scope ? Dices : scope.mode === "campaign" ? Swords : UserPlus;
  return (
    <button
      type="button"
      onClick={onExpand}
      aria-expanded={expanded}
      className="flex min-h-10 w-full items-center gap-2 rounded-lg px-1 text-left text-sm transition-colors hover:bg-panel focus-visible:outline-2 focus-visible:outline-brand-soft"
    >
      {scope && scope.mode === "character" && scope.portraitUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={scope.portraitUrl} alt="" className="size-6 shrink-0 rounded object-cover" />
      ) : (
        <Icon size={16} className={iconSoft} aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1 truncate">
        <span className="font-semibold text-fg">{label}</span>
        {detail && <span className="text-muted"> · {detail}</span>}
      </span>
      {scope && <Lock size={14} className="shrink-0 text-muted" aria-label="Sistema bloqueado" />}
      <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      <span className="sr-only">{expanded ? "Ocultar el contexto" : "Mostrar el contexto"}</span>
    </button>
  );
}

// ---------- General ----------

function GeneralCard({ systemId, onSystemChange, onLink }: Props) {
  const selectId = useId();
  const [picker, setPicker] = useState<"character" | "campaign" | null>(null);
  return (
    <div className={`${cardBox} p-3`}>
      <label htmlFor={selectId} className={eyebrow}>Sistema de juego</label>
      <div className="relative mt-1.5">
        <Dices size={18} className={`pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${iconSoft}`} aria-hidden="true" />
        <select
          id={selectId}
          value={systemId ?? ""}
          onChange={(e) => onSystemChange(e.target.value)}
          className="h-11 w-full appearance-none rounded-md border border-line-strong bg-surface-inset pl-9 pr-9 text-base font-semibold text-fg focus-visible:outline-2 focus-visible:outline-brand-soft"
        >
          <option value="">Sin sistema (preguntas generales)</option>
          {rpgSystems.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <ChevronDown size={18} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
      </div>
      <div className="mt-3 border-t border-line pt-2">
        <button type="button" className={rowButton} onClick={() => setPicker(picker === "character" ? null : "character")} aria-expanded={picker === "character"}>
          <UserPlus size={18} className="shrink-0" aria-hidden="true" />
          <span className="flex-1">Vincular personaje</span>
          <Plus size={16} aria-hidden="true" />
        </button>
        <button type="button" className={rowButton} onClick={() => setPicker(picker === "campaign" ? null : "campaign")} aria-expanded={picker === "campaign"}>
          <Swords size={18} className="shrink-0" aria-hidden="true" />
          <span className="flex-1">Vincular campaña</span>
          <Plus size={16} aria-hidden="true" />
        </button>
        {picker && <LinkPicker kind={picker} onClose={() => setPicker(null)} onPick={(s) => { setPicker(null); onLink(s); }} />}
      </div>
    </div>
  );
}

// Lista de personajes propios o de campañas de las que es miembro (se pide una vez por apertura)
function LinkPicker({ kind, onClose, onPick }: { kind: "character" | "campaign"; onClose(): void; onPick(s: AssistantScope): void }) {
  const [state, setState] = useState<{ data?: LinkableData; error?: string }>({});
  useEffect(() => {
    let alive = true;
    fetch("/api/chat/linkable")
      .then(async (r) => {
        if (r.status === 401) throw new Error("Inicia sesión para vincular tus personajes y campañas.");
        if (!r.ok) throw new Error("No se pudo cargar la lista.");
        return (await r.json()) as LinkableData;
      })
      .then((data) => alive && setState({ data }))
      .catch((e: Error) => alive && setState({ error: e.message }));
    return () => {
      alive = false;
    };
  }, []);
  const items: (LinkableCharacter | LinkableCampaign)[] = state.data ? (kind === "character" ? state.data.characters : state.data.campaigns) : [];
  const title = kind === "character" ? "Tus personajes" : "Tus campañas";
  return (
    <div className="mt-1 rounded-lg border border-line bg-surface p-2" role="group" aria-label={title}>
      <div className="flex items-center justify-between px-1 pb-1">
        <span className={eyebrow}>{title}</span>
        <button type="button" onClick={onClose} className="flex rounded p-1 text-muted hover:text-fg" aria-label="Cerrar la lista">
          <X size={14} />
        </button>
      </div>
      {state.error ? (
        <p className="px-1 py-1.5 text-sm text-muted" role="alert">{state.error}</p>
      ) : !state.data ? (
        <p className="flex items-center gap-2 px-1 py-1.5 text-sm text-muted"><LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> Cargando…</p>
      ) : items.length === 0 ? (
        <p className="px-1 py-1.5 text-sm text-muted">
          {kind === "character" ? (
            <>No tienes personajes todavía. <Link href="/characters" className="text-brand-soft underline">Crea uno</Link>.</>
          ) : (
            <>No participas en ninguna campaña activa. <Link href="/campaigns" className="text-brand-soft underline">Ver campañas</Link>.</>
          )}
        </p>
      ) : (
        <ul className="max-h-48 space-y-0.5 overflow-y-auto">
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                onClick={() => onPick(scopeFromLink("role" in it ? { campaign: it } : { character: it }))}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-brand-soft"
              >
                <Thumb url={"role" in it ? it.imageUrl : it.portraitUrl} name={it.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-fg">{it.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {"role" in it
                      ? `${systemName(it.systemId)} · ${it.role === "dm" ? "Director" : "Jugador"}`
                      : [it.summary, systemName(it.systemId)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Thumb({ url, name, size = "size-9" }: { url: string | null | undefined; name: string; size?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={`${size} shrink-0 rounded-md border border-line object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${size} flex shrink-0 items-center justify-center rounded-md border border-line bg-panel-raised font-heading text-base font-bold text-brand-soft`}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function UnlinkButton({ onUnlink }: { onUnlink(): void }) {
  return (
    <button type="button" onClick={onUnlink} className="flex min-h-8 items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-muted transition-colors hover:text-fg">
      <Unlink size={14} aria-hidden="true" /> Desvincular
    </button>
  );
}

// Libros y homebrew de la campaña (solo miembros; si no, no se muestra nada)
function useCampaignInfo(campaignId: string | undefined): CampaignPanelInfo | null | undefined {
  const [info, setInfo] = useState<{ id: string; data: CampaignPanelInfo | null } | null>(null);
  useEffect(() => {
    if (!campaignId) return;
    let alive = true;
    fetch(`/api/chat/campaign-info?campaign=${encodeURIComponent(campaignId)}`)
      .then((r) => (r.ok ? (r.json() as Promise<CampaignPanelInfo>) : null))
      .then((data) => alive && setInfo({ id: campaignId, data }))
      .catch(() => alive && setInfo({ id: campaignId, data: null }));
    return () => {
      alive = false;
    };
  }, [campaignId]);
  return info && info.id === campaignId ? info.data : undefined;
}

function BookChips({ info }: { info: CampaignPanelInfo | null | undefined }) {
  if (info === undefined) return <p className="mt-1.5 text-xs text-muted">Cargando libros…</p>;
  if (info === null) return null;
  const chips = [
    ...(info.restricted ? [] : [{ id: "all", label: "Todos los libros del sistema", title: "" }]),
    ...info.books.map((b) => ({ id: b.id, label: b.label, title: b.name })),
    ...(info.homebrew ? [{ id: "homebrew", label: "Homebrew", title: "Contenido propio de la campaña" }] : []),
  ];
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Libros y contenido permitidos">
      {chips.map((c) => (
        <li key={c.id} title={c.title || undefined} className="rounded-full bg-panel-raised px-2.5 py-0.5 text-xs font-bold text-fg">
          {c.label}
        </li>
      ))}
    </ul>
  );
}

// ---------- Personaje ----------

function CharacterCard({ scope, adapt, onAdaptChange, onUnlink }: Props & { scope: Extract<AssistantScope, { mode: "character" }> }) {
  const draft = scope.stage === "creation";
  const info = useCampaignInfo(scope.campaign && adapt ? scope.campaign.id : undefined);
  const lockHelp = useId();
  return (
    <div className={`${cardBox} p-3`}>
      <div className="flex items-center justify-between gap-2">
        <span className={eyebrow}>Contexto activo</span>
        {scope.linked && <UnlinkButton onUnlink={onUnlink} />}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <Thumb url={scope.portraitUrl} name={scope.title} size="size-12" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-bold text-fg">{scope.title}</p>
          <p className="truncate text-sm text-muted">{scope.summary || STAGE_LABELS[scope.stage]}</p>
        </div>
        {draft && <span className="shrink-0 rounded-full bg-panel-raised px-2.5 py-0.5 text-xs font-bold text-fg">Borrador</span>}
      </div>

      <div className="mt-3 space-y-2.5 border-t border-line pt-3 text-sm">
        <div className="flex items-center gap-2.5" aria-describedby={lockHelp}>
          <Dices size={18} className={iconSoft} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-muted">Sistema</span>
            <span className="block truncate text-fg">{systemName(scope.systemId)}</span>
          </span>
          <Lock size={15} className="shrink-0 text-muted" aria-hidden="true" />
        </div>
        <p id={lockHelp} className="sr-only">
          Sistema bloqueado: lo fija el personaje. {scope.linked ? "Desvincúlalo para elegir otro sistema." : "Para preguntar por otro sistema, abre el asistente en una página sin personaje ni campaña."}
        </p>

        {scope.campaign && (
          <>
            <div className="flex items-center gap-2.5">
              <Swords size={18} className={iconSoft} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">Adaptar a campaña</span>
                <span className="block text-muted">Aplicar reglas y libros permitidos</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={adapt}
                aria-label={`Adaptar a la campaña ${scope.campaign.name}`}
                onClick={() => onAdaptChange(!adapt)}
                className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft ${
                  adapt ? "border-brand bg-brand" : "border-line-strong bg-surface-inset"
                }`}
              >
                <span className={`absolute top-0.5 size-4.5 rounded-full bg-white shadow-sm transition-[left] motion-reduce:transition-none ${adapt ? "left-5.5" : "left-0.5"}`} />
              </button>
            </div>
            {adapt ? (
              <div className="rounded-lg bg-surface p-3">
                <p className="flex items-center gap-2 font-semibold text-fg">
                  <BookOpen size={16} className={iconSoft} aria-hidden="true" />
                  <span className="min-w-0 truncate">{scope.campaign.name}</span>
                </p>
                <p className="mt-0.5 text-muted">Reglas de campaña activas</p>
                <BookChips info={info} />
              </div>
            ) : (
              <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-fg">
                Opciones teóricas: el asistente avisará de lo que no esté permitido en {scope.campaign.name}. El guardado
                sigue comprobando los libros de la campaña.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- Campaña ----------

const ACCESS_ICONS = { lock: Lock, book: BookOpen, shield: ShieldCheck, users: Users, eye: Eye } as const;

function CampaignCard({ scope, onUnlink }: { scope: Extract<AssistantScope, { mode: "campaign" }>; onUnlink(): void }) {
  const info = useCampaignInfo(scope.campaignId);
  const image = scope.imageUrl ?? info?.imageUrl ?? null;
  const dm = scope.role === "dm";
  return (
    <div className={`${cardBox} overflow-hidden`}>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="h-28 w-full object-cover" />
      )}
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-heading text-base font-bold text-fg">{scope.title}</p>
            <p className="truncate text-sm text-muted">{systemName(scope.systemId)}</p>
          </div>
          {scope.linked && <UnlinkButton onUnlink={onUnlink} />}
        </div>
        <span className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${dm ? "bg-brand/15 text-brand-soft" : "bg-panel-raised text-fg"}`}>
          {dm ? "Director" : "Jugador"}
        </span>
        <ul className="mt-3 space-y-2 border-t border-line pt-3 text-sm" aria-label="Información que usa el asistente">
          {CAMPAIGN_ACCESS[scope.role].map((row) => {
            const Icon = ACCESS_ICONS[row.icon];
            return (
              <li key={row.label} className="flex items-start gap-2.5">
                <Icon size={16} className={`mt-0.5 ${row.icon === "eye" ? iconSoft : "shrink-0 text-muted"}`} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-fg">{row.label}</span>
                  <span className="block text-xs text-muted">{row.hint}</span>
                  {row.icon === "book" && <BookChips info={info} />}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
