"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft, ArrowUp, ArrowUpRight, BookOpen, Bot, CalendarDays, Compass, EllipsisVertical, Gavel, History, Square,
  Maximize, Maximize2, MessageCircle, Minimize, Minimize2, ScrollText, Settings, SquarePen, Swords, Trash2, UserPlus, Users,
  Waypoints, X,
} from "lucide-react";
import { system as rpgSystems } from "@/lib/utils/systems";
import { emptyStateFor, requestContextOf, scopeKey, suggestionsFor, type AssistantRequestContext, type AssistantScope } from "@/lib/shared/assistant";
import {
  CAMPAIGN_TILES, DEFAULT_PANEL, GENERAL_TILES, PANEL_WIDTH, clampWidth, compendiumHint, compendiumSuggestions, modeLabel,
  parsePanelSize, type ConversationRow, type PanelSize, type StartTile,
} from "@/lib/shared/assistantPanel";
import { useAssistantScope } from "@/app/components/assistant/AssistantProvider";
import { useFocusTrap } from "@/app/components/ui/useFocusTrap";
import { useMediaQuery } from "@/app/components/ui/useMediaQuery";
import ChatText from "./ChatText";
import ChatActionCard from "./ChatActionCard";
import ChatRefCards from "./ChatRefCards";
import AssistantContextCard from "./AssistantContextCard";
import AssistantHistory from "./AssistantHistory";
import ChatAbilityProposal from "./ChatAbilityProposal";
import ChatFeedback from "./ChatFeedback";
import { validProposal, type AbilityProposal } from "@/lib/rules/dnd2024/creation/abilityProposal";
import { parseAction, type AssistantAction } from "@/lib/shared/assistantActions";
import { splitReferences, type ChatRef } from "@/lib/shared/references";

// Texto de una respuesta sin las marcas `[[ref:N|texto]]` (se queda el texto)
const plainText = (text: string) => splitReferences(text, 0).map((p) => p.text).join("");
/* Componente de asistente de rol
  Este componente es un asistente de rol que permite a los usuarios hacer preguntas sobre reglas, clases 
  y builds de rol de mesa. Antes de preguntar hay que elegir el sistema de rol (D&D 5e, Pathfinder 2...),
  porque las reglas cambian mucho de uno a otro. El asistente mantiene un historial de mensajes entre el
  usuario y la API de Gemini. Además, puede abrirse desde cualquier parte de la aplicación mediante un
  evento personalizado llamado "open-assistant".

  Contexto (fase 1 del asistente contextual): si la página registra un personaje o una campaña
  (`AssistantContextScope`), el sistema queda fijado por esa entidad y el panel lo muestra con un candado. Hay dos
  conversaciones en memoria: la general y la del personaje o campaña actual. Al pasar a otro personaje o campaña, la
  de antes se descarta y su petición en curso se cancela; una respuesta que llegue tarde nunca se pinta en otro
  contexto (cada petición lleva su clave de conversación y su número).
*/
type Msg = { role: "user" | "model"; text: string; refs?: ChatRef[]; action?: AssistantAction; abilities?: AbilityProposal };
type Conversation = { key: string; messages: Msg[]; error: string };
type InFlight = { key: string; id: number; controller: AbortController };

const GENERAL = "general";
const emptyConversation = (key: string): Conversation => ({ key, messages: [], error: "" });

// Contexto en la dirección de /api/chat/history (sin el borrador: no hace falta para saber qué conversación es)
function historyUrl(ctx: AssistantRequestContext): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(ctx)) if (k !== "draft" && v !== undefined) qs.set(k, String(v));
  return `/api/chat/history?${qs.toString()}`;
}

/* Mensajes (rediseño, sección 6): el usuario, en una burbuja a la derecha (hasta el 85 %); el asistente, sin burbuja y a
   todo el ancho, con texto de 15 px e interlineado 1,6. */
const userBubble = "max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-line px-3.5 py-2 text-[15px] leading-relaxed text-fg";
const modelMessage = "w-full self-stretch text-[15px] leading-[1.6] text-fg";
// Sugerencias en filas a todo el ancho con una flecha
const suggestion =
  "flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3.5 py-2 text-left text-sm text-fg transition-colors hover:border-brand-soft/60 hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-brand-soft disabled:opacity-50";
const headerButton =
  "flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-panel hover:text-fg focus-visible:outline-2 focus-visible:outline-brand-soft";
const menuItem = "flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-fg hover:bg-panel-raised disabled:text-muted disabled:hover:bg-transparent";

/* Nombre visible de los botones de icono de la cabecera, al pasar el ratón o al llegar con el teclado. El botón ya lleva su
   `aria-label`, así que la etiqueta es solo visual (auditoría UI/UX 30-11, ASIS-11). */
function Tip({ label, align = "center", hidden = false, className = "flex", children }: {
  label: string; align?: "center" | "end"; hidden?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <span className={`group/tip relative ${className}`}>
      {children}
      {!hidden && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-full z-30 mt-1 whitespace-nowrap rounded-md border border-line bg-overlay px-2 py-1 text-xs font-semibold text-fg opacity-0 shadow-overlay transition-opacity delay-300 group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:opacity-100 group-has-[:focus-visible]/tip:delay-0 motion-reduce:transition-none ${
            align === "end" ? "right-0" : "left-1/2 -translate-x-1/2"
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}

const TILE_ICONS: Record<StartTile["icon"], typeof BookOpen> = {
  rules: BookOpen, character: UserPlus, encounter: Swords, help: Compass, session: CalendarDays, threads: Waypoints,
  party: Users, lore: ScrollText, house: Gavel,
};
const PANEL_KEY = "roll2go:asistente-tamano";

// Tarjetas de inicio (modo general y campaña): icono, título y una línea; envían su pregunta
function Tiles({ tiles, onPick, disabled }: { tiles: StartTile[]; onPick(q: string): void; disabled?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {tiles.map((t) => {
        const Icon = TILE_ICONS[t.icon];
        return (
          <li key={t.title}>
            <button
              type="button"
              onClick={() => onPick(t.question)}
              disabled={disabled}
              className="flex h-full w-full flex-col items-start gap-1 rounded-lg border border-line bg-surface p-3 text-left transition-colors hover:border-brand-soft/60 hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-brand-soft disabled:opacity-50"
            >
              <Icon size={17} className="text-brand-soft" aria-hidden="true" />
              <span className="text-sm font-semibold text-fg">{t.title}</span>
              <span className="text-xs text-muted">{t.text}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function ChatAssistant() {
  const [open, setOpen] = useState(false);
  // Página del compendio que se está viendo: da el sistema por defecto del modo general y sugerencias de la entrada
  const pathname = usePathname();
  const hint = compendiumHint(pathname, rpgSystems.map((s) => s.id));
  // Sistema elegido a mano en modo general (al entrar en el compendio de un sistema sin haber elegido, ese)
  const [systemId, setSystemId] = useState<string | null>(() => hint?.systemId ?? null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    if (!systemId && hint) setSystemId(hint.systemId);
  }
  // Nombre de la entrada del compendio que se está viendo (su título), leído al abrir el panel: el slug de la dirección
  // puede llevar el libro delante («xphb-aasimar»)
  const [pageName, setPageName] = useState<string | null>(null);
  function openPanel() {
    setPageName(document.querySelector("main h1")?.textContent?.trim().slice(0, 60) || null);
    setOpen(true);
  }
  // Tamaño del panel en escritorio (flotante con ancho ajustable, ampliado o pantalla completa), recordado en el navegador
  const [size, setSize] = useState<PanelSize>(() =>
    typeof window === "undefined" ? DEFAULT_PANEL : parsePanelSize(window.localStorage.getItem(PANEL_KEY)),
  );
  function changeSize(next: PanelSize) {
    setSize(next);
    try {
      window.localStorage.setItem(PANEL_KEY, JSON.stringify(next));
    } catch {}
  }
  const [input, setInput] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const router = useRouter();
  // Contexto que registra la página; si no hay, el vinculado a mano en el modo general (null = modo general)
  const pageScope = useAssistantScope();
  const [linked, setLinked] = useState<AssistantScope | null>(null);
  const scope = pageScope ?? linked;
  // Vista del panel (chat o historial), menú de la cabecera y bloque de contexto desplegado con la conversación empezada
  const [view, setView] = useState<"chat" | "history">("chat");
  const [menuOpen, setMenuOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  /* Conversación recuperada del historial: cuántos mensajes vienen de antes, para marcar el corte en el hilo. Se avisa una
     vez por conversación y pestaña (sessionStorage), no en cada recarga (auditoría UI/UX 30-11, ASIS-10) */
  const [restored, setRestored] = useState<{ key: string; count: number } | null>(null);
  // «Adaptar a campaña» (por defecto, sí): guarda el contexto en el que se ha quitado; otro personaje vuelve a tenerla
  const [theoreticalFor, setTheoreticalFor] = useState<string | null>(null);
  const adapt = theoreticalFor === null || theoreticalFor !== scopeKey(scope);
  const entityKey = scopeKey(scope, adapt);
  const activeKey = entityKey ?? GENERAL;
  const [general, setGeneral] = useState<Conversation>(() => emptyConversation(GENERAL));
  const [entity, setEntity] = useState<Conversation | null>(null);
  // Petición en curso: solo una a la vez. `pending` la pinta; la ref permite cancelarla y descartar respuestas viejas
  const [pending, setPending] = useState<{ key: string; id: number } | null>(null);
  const inFlight = useRef<InFlight | null>(null);
  const seq = useRef(0);

  /* Otro personaje u otra campaña: la conversación anterior se descarta (ajuste durante el render, sin efecto). Volver a
     una página sin contexto (o pasar por la de carga entre dos páginas del mismo personaje) no la borra. */
  const [lastEntity, setLastEntity] = useState(entityKey);
  if (entityKey !== lastEntity) {
    setLastEntity(entityKey);
    if (entityKey && entity && entity.key !== entityKey) setEntity(null);
  }
  // ...y su petición en curso se cancela (la respuesta, si llega, ya no se pinta en ningún sitio)
  useEffect(() => {
    const r = inFlight.current;
    if (entityKey && r && r.key !== GENERAL && r.key !== entityKey) r.controller.abort("context");
  }, [entityKey]);

  // Campaña para la vista previa de las referencias (sus libros permitidos)
  const refCampaign = scope?.mode === "campaign" ? scope.campaignId : scope?.campaign && adapt ? scope.campaign.id : undefined;

  const conversation = activeKey === GENERAL ? general : entity?.key === activeKey ? entity : emptyConversation(activeKey);
  const { messages, error } = conversation;
  const loading = pending?.key === activeKey;

  /* Historial guardado (fase 6): al abrir un contexto con la conversación vacía se pide la guardada. El servidor vuelve a
     autorizar el contexto; sin sesión (401) o sin acceso (404) no hay nada que cargar. Una vez por contexto y sistema. */
  const [confirmDelete, setConfirmDelete] = useState(false);
  const loadedHistory = useRef(new Set<string>());
  const historySystem = scope ? scope.systemId : systemId;
  const historyId = `${activeKey}|${historySystem ?? ""}`;
  // En el modo general también sin sistema (la conversación «general:» de las preguntas sin sistema)
  const needsHistory = open && messages.length === 0 && (!scope || !!historySystem);
  // Conversación que se está viendo ahora (para no meter el historial que llega tarde en otra)
  const currentHistory = useRef(historyId);
  useEffect(() => {
    currentHistory.current = historyId;
  }, [historyId]);
  useEffect(() => {
    if (!needsHistory || loadedHistory.current.has(historyId)) return;
    loadedHistory.current.add(historyId);
    const id = historyId;
    const key = activeKey;
    /* No se cancela al enviar una pregunta mientras llega: si ya se ha escrito algo, lo guardado va delante (es
       anterior). Si para entonces se ve otra conversación (otro personaje, otro sistema), se descarta y se volverá a
       pedir al volver a esta. */
    fetch(historyUrl(requestContextOf(scope, systemId, adapt)))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { messages?: Msg[] } | null) => {
        const saved = Array.isArray(data?.messages) ? data.messages : [];
        if (currentHistory.current !== id) {
          loadedHistory.current.delete(id);
          return;
        }
        if (!saved.length) return;
        let firstTime = true;
        try {
          const seen = `roll2go:asistente-recuperada:${key}`;
          firstTime = !sessionStorage.getItem(seen);
          sessionStorage.setItem(seen, "1");
        } catch {
          // Sin sessionStorage (modo privado estricto): se avisa siempre
        }
        if (firstTime) setRestored({ key, count: saved.length });
        const merge = (c: Conversation): Conversation => ({ ...c, messages: [...saved, ...c.messages] });
        if (key === GENERAL) setGeneral(merge);
        else setEntity((c) => (c?.key === key ? merge(c) : c ? c : merge(emptyConversation(key))));
      })
      .catch(() => loadedHistory.current.delete(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se pide al cambiar de conversación, no en cada render
  }, [needsHistory, historyId]);

  // Borrar la conversación: en la cuenta y en el panel (y la petición en curso de esa conversación, si la hay)
  async function deleteConversation() {
    setConfirmDelete(false);
    const key = activeKey;
    if (inFlight.current?.key === key) cancelRequest("context");
    try {
      const res = await fetch(historyUrl(requestContextOf(scope, systemId, adapt)), { method: "DELETE" });
      if (!res.ok && res.status !== 401) throw new Error();
      update(key, () => emptyConversation(key));
      setRestored(null);
      // El botón de borrar desaparece con la conversación: el foco pasa al campo de texto
      setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      update(key, (c) => ({ ...c, error: "No se pudo borrar la conversación. Inténtalo de nuevo." }));
    }
  }

  // Sistema: el del personaje o la campaña (fijo) o el elegido a mano
  const current = rpgSystems.find((s) => s.id === (scope ? scope.systemId : systemId));
  // Clave del servidor de la conversación que se ve (la misma que calcula history.ts), para destacarla en el historial
  const serverKey = scope ? scopeKey(scope, adapt) : `general:${systemId ?? ""}`;
  // Se puede preguntar sin sistema en el modo general; con personaje o campaña, cuando se conoce su sistema
  const canAsk = scope ? !!current : true;

  // Vincular a mano un personaje o una campaña (modo general): su sistema queda fijo hasta desvincularlo
  function link(s: AssistantScope) {
    if (inFlight.current?.key === GENERAL) cancelRequest("context");
    setLinked(s);
    setContextOpen(false);
  }
  function unlink() {
    if (inFlight.current && inFlight.current.key !== GENERAL) cancelRequest("context");
    // El sistema del personaje o la campaña queda elegido en el modo general
    if (linked && !systemId) setSystemId(linked.systemId);
    setLinked(null);
  }

  // Abrir una conversación del historial: las generales, aquí; las demás, en su página (la ficha, la campaña o el creador)
  function openConversation(row: ConversationRow) {
    setView("chat");
    if (row.group === "general") {
      if (!pageScope) {
        setLinked(null);
        if ((row.systemId || null) !== systemId) chooseSystem(row.systemId);
      }
      return;
    }
    if (row.href) {
      setLinked(null);
      router.push(row.href);
    }
  }

  // Permite abrir el chat desde cualquier botón de la web
  useEffect(() => {
    const openChat = () => openPanel();
    window.addEventListener("open-assistant", openChat);
    return () => window.removeEventListener("open-assistant", openChat);
  }, []);

  // Al abrir: foco en el campo de texto
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  // Escape por capas: primero el menú, luego el historial y, por último, el panel (auditoría UI/UX 30-11, ASIS-09).
  // Si el Escape ya lo atendió una ventana abierta encima (la vista previa de una referencia), el chat sigue abierto.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (menuOpen) setMenuOpen(false);
      else if (view === "history") setView("chat");
      else setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, menuOpen, view]);
  // Al cerrar, el foco vuelve al botón flotante (no se pierde en el <body>)
  const fabRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) fabRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  /* Acoplado (auditoría UI/UX 30-11, ASIS-01): desde 1280 px el panel ocupa una columna a la derecha, de altura completa
     bajo la cabecera, y la página se estrecha para dejarle sitio (variables --assistant-dock en <html>, ver globals.css).
     Por debajo flota como antes; en móvil ocupa la pantalla y es modal (foco atrapado y sin desplazar el fondo). */
  const wide = useMediaQuery("(min-width: 80rem)");
  const mobile = useMediaQuery("(max-width: 39.99rem)");
  const docked = open && wide && size.mode !== "full";
  const dockWidth = size.mode === "expanded" ? PANEL_WIDTH.expanded : size.width;
  const panelRef = useRef<HTMLElement>(null);
  useFocusTrap(panelRef, open && mobile);
  useEffect(() => {
    const root = document.documentElement;
    if (!docked) return;
    root.dataset.assistantDocked = "";
    root.style.setProperty("--assistant-dock", `${dockWidth}px`);
    // El panel empieza bajo la barra de navegación (64 px) y sube con ella al desplazar la página
    const place = () => root.style.setProperty("--assistant-top", `${Math.max(0, 64 - window.scrollY)}px`);
    place();
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      window.removeEventListener("scroll", place);
      delete root.dataset.assistantDocked;
      root.style.removeProperty("--assistant-dock");
      root.style.removeProperty("--assistant-top");
    };
  }, [docked, dockWidth]);
  useEffect(() => {
    if (!(open && mobile)) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, mobile]);

  // Bajar al último mensaje
  useEffect(() => {
    const box = boxRef.current;
    // Sin mensajes, arriba: el bloque de contexto y las sugerencias se leen desde el principio
    if (box) box.scrollTop = messages.length ? box.scrollHeight : 0;
  }, [messages, loading, open, systemId, activeKey]);

  /* Cambia la conversación `key`. La general siempre existe; la del personaje o campaña solo si sigue siendo la misma
     (`create` la empieza al enviar la primera pregunta). Si ya no está, el cambio se descarta. */
  function update(key: string, change: (c: Conversation) => Conversation, create = false) {
    if (key === GENERAL) setGeneral(change);
    else setEntity((c) => (c?.key === key ? change(c) : create ? change(emptyConversation(key)) : c));
  }

  // Cancela la petición en curso (cambio de sistema); su respuesta ya no se pinta
  function cancelRequest(reason: string) {
    inFlight.current?.controller.abort(reason);
  }

  /* Elegir o cambiar de sistema (desplegable): otra conversación, porque las respuestas anteriores eran de otro sistema
     (la del sistema anterior sigue guardada en la cuenta y se recupera al volver a él). */
  function chooseSystem(id: string) {
    if (inFlight.current?.key === GENERAL) cancelRequest("context");
    setSystemId(id || null);
    setGeneral(emptyConversation(GENERAL));
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  async function send(text: string) {
    // Evita enviar preguntas vacías, sin sistema o mientras hay otra en curso
    const question = text.trim();
    if (!question || loading || !canAsk) return;
    const key = activeKey;
    // Si quedaba una petición de otra conversación (la general, al abrir una ficha), se cancela: solo una a la vez
    if (inFlight.current && inFlight.current.key !== key) cancelRequest("context");
    const next: Msg[] = [...messages, { role: "user", text: question }];
    update(key, (c) => ({ ...c, messages: next, error: "" }), true);
    setInput("");
    // Al conversar, el contexto se pliega en su línea fija
    setContextOpen(false);

    // Si el servidor tarda más de 65 s (su límite es 60 s, por si responde un modelo propio y luego la reserva), se
    // corta la espera
    const controller = new AbortController();
    const id = ++seq.current;
    inFlight.current = { key, id, controller };
    setPending({ key, id });
    const timer = setTimeout(() => controller.abort("timeout"), 65000);
    // El contexto se pide; el servidor comprueba el personaje o la campaña y decide el sistema
    const context = requestContextOf(scope, systemId, adapt);
    // Una respuesta solo vale si sigue siendo la última petición (no se canceló ni hay otra más nueva)
    const stillMine = () => inFlight.current?.id === id && !controller.signal.aborted;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Al servidor, el texto sin las marcas de referencia (y sin las referencias)
        body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, text: plainText(m.text) })), ...context }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!stillMine()) return;
      if (!res.ok) throw new Error(data.error || "No se pudo obtener respuesta.");
      const refs = Array.isArray(data.refs) ? (data.refs as ChatRef[]) : [];
      // Cambio en la ficha propuesto por el servidor (solo se aplica si el usuario lo confirma en la tarjeta)
      const action = parseAction(data.action) ?? undefined;
      // Reparto de características propuesto en el creador (solo cambia el borrador si el usuario lo confirma)
      const abilities = validProposal(data.abilities) ? data.abilities : undefined;
      update(key, (c) => ({
        ...c,
        messages: [...next, { role: "model", text: String(data.reply ?? ""), refs, ...(action ? { action } : {}), ...(abilities ? { abilities } : {}) }],
      }));
    } catch (e) {
      // Cancelada por cambio de contexto: no se avisa (el usuario ya está en otra conversación)
      if (controller.signal.reason === "context" || inFlight.current?.id !== id) return;
      // Detenida a mano (botón «Detener»): no es un error, se dice sin alarma
      const message = controller.signal.reason === "stop"
        ? "Has detenido la respuesta."
        : controller.signal.reason === "timeout"
        ? "El asistente tarda demasiado. Inténtalo de nuevo."
        : e instanceof Error ? e.message : "No se pudo obtener respuesta.";
      update(key, (c) => ({ ...c, error: message }));
    } finally {
      clearTimeout(timer);
      if (inFlight.current?.id === id) {
        inFlight.current = null;
        setPending(null);
      }
    }
  }

  const empty = emptyStateFor(scope);
  const hasMessages = messages.length > 0;
  // Sugerencias de la entrada del compendio que se está viendo (modo general)
  const pageHint = hint && hint.systemId === systemId ? { ...hint, ...(hint.kind && pageName ? { name: pageName } : {}) } : null;
  const pageSuggestions = !scope ? compendiumSuggestions(pageHint) : [];

  // Arrastrar el borde izquierdo (o las flechas con el foco en él) cambia el ancho del panel flotante
  function startResize(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const right = window.innerWidth - e.currentTarget.parentElement!.getBoundingClientRect().right;
    let width = size.width;
    const move = (ev: PointerEvent) => {
      width = clampWidth(window.innerWidth - right - ev.clientX);
      setSize({ mode: "floating", width });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      changeSize({ mode: "floating", width });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  function resizeKey(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 80 : 24;
    if (e.key === "ArrowLeft") changeSize({ mode: "floating", width: clampWidth(size.width + step) });
    else if (e.key === "ArrowRight") changeSize({ mode: "floating", width: clampWidth(size.width - step) });
    else return;
    e.preventDefault();
  }

  // Posición y tamaño: en móvil, toda la pantalla; en escritorio, según el modo
  const frame = docked
    ? "sm:inset-auto sm:right-0 sm:bottom-0 sm:top-(--assistant-top) sm:h-auto sm:w-(--assistant-dock) sm:rounded-none sm:border-y-0 sm:border-r-0 sm:border-l sm:shadow-none"
    : size.mode === "full"
      ? "sm:inset-4 sm:top-20"
      : `sm:inset-x-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[min(760px,calc(100dvh-40px))] ${size.mode === "expanded" ? "sm:w-[min(720px,calc(100vw-40px))]" : "sm:w-[min(var(--assistant-w),calc(100vw-40px))]"}`;

  // Bloque de contexto (personaje, campaña o sistema), completo o en una línea
  const contextCard = (compact: boolean) => (
    <AssistantContextCard
      scope={scope}
      systemId={systemId}
      onSystemChange={chooseSystem}
      adapt={adapt}
      onAdaptChange={(on) => setTheoreticalFor(on ? null : scopeKey(scope))}
      onLink={link}
      onUnlink={unlink}
      compact={compact}
      expanded={contextOpen}
      onExpand={() => setContextOpen((o) => !o)}
    />
  );

  // Contexto en una línea que se despliega al pulsarla: fijo bajo la cabecera con la conversación empezada y, en el modo
  // ficha, también al abrir (la tarjeta entera ocupaba ~170 px y empujaba las sugerencias; ASIS-07)
  const collapsibleContext = (
    <>
      {contextCard(true)}
      <div className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${contextOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="min-h-0 overflow-hidden">
          {contextOpen && (
            <div className="max-h-[45dvh] overflow-y-auto pb-1.5 pt-1">
              {contextCard(false)}
              <button onClick={() => setContextOpen(false)} className="mt-1.5 text-xs font-semibold text-muted hover:text-fg">
                Ocultar el contexto
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );

  /* Renderizado: botón flotante y panel con cabecera, contexto, conversación (o historial) y campo de texto. */
  return (
    <>
      {!open && (
        <button
          ref={fabRef}
          className="fixed bottom-3 right-3 z-50 flex size-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-brand font-heading text-sm font-bold text-white shadow-overlay transition-all hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft sm:bottom-5 sm:right-5 sm:size-auto sm:px-4 sm:py-3"
          onClick={openPanel}
          aria-label="Abrir asistente de rol"
        >
          <MessageCircle size={22} />
          <span className="hidden sm:inline">Asistente</span>
        </button>
      )}

      {open && (
        <section
          ref={panelRef}
          aria-modal={mobile ? true : undefined}
          className={`fixed inset-0 z-50 flex ${docked ? "" : "animate-fade-up"} flex-col overflow-hidden border-line bg-panel shadow-overlay motion-reduce:animate-none sm:rounded-xl sm:border ${frame}`}
          style={{ "--assistant-w": `${size.width}px` } as React.CSSProperties}
          role="dialog"
          aria-label="Asistente de Rol"
        >
          {/* Borde para cambiar el ancho (panel flotante o acoplado en escritorio) */}
          {size.mode === "floating" && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Ancho del asistente"
              aria-valuemin={PANEL_WIDTH.min}
              aria-valuemax={PANEL_WIDTH.max}
              aria-valuenow={size.width}
              tabIndex={0}
              onPointerDown={startResize}
              onKeyDown={resizeKey}
              onDoubleClick={() => changeSize(DEFAULT_PANEL)}
              className="absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-ew-resize transition-colors hover:bg-brand-soft/40 focus-visible:bg-brand-soft/60 focus-visible:outline-none sm:block"
            />
          )}

          {/* Cabecera: nombre y modo; nueva conversación, historial, ampliar, más opciones y cerrar */}
          <header className="flex items-center gap-2.5 border-b border-line bg-panel-raised px-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-soft" aria-hidden="true">
              <Bot size={19} className={loading ? "animate-pulse motion-reduce:animate-none" : ""} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block truncate font-heading text-[15px] text-fg">Asistente de Rol</strong>
              <span className="block truncate text-xs text-muted">{view === "history" ? "Conversaciones" : modeLabel(scope)}</span>
            </span>
            <span className="flex shrink-0 items-center">
              {view === "history" ? (
                <Tip label="Volver a la conversación">
                  <button className={headerButton} onClick={() => setView("chat")} aria-label="Volver a la conversación">
                    <ArrowLeft size={18} />
                  </button>
                </Tip>
              ) : (
                <>
                  <Tip label="Nueva conversación">
                    <button
                      className={headerButton}
                      onClick={() => (hasMessages ? setConfirmDelete(true) : inputRef.current?.focus())}
                      aria-label="Nueva conversación"
                    >
                      <SquarePen size={17} />
                    </button>
                  </Tip>
                  <Tip label="Historial">
                    <button className={headerButton} onClick={() => { setMenuOpen(false); setView("history"); }} aria-label="Historial de conversaciones">
                      <History size={18} />
                    </button>
                  </Tip>
                </>
              )}
              <Tip label={size.mode === "floating" ? "Ampliar" : "Reducir"} className="hidden sm:flex">
                <button
                  className={headerButton}
                  onClick={() => changeSize({ ...size, mode: size.mode === "floating" ? "expanded" : "floating" })}
                  aria-label={size.mode === "floating" ? "Ampliar asistente" : "Reducir asistente"}
                >
                  {size.mode === "floating" ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
                </button>
              </Tip>
              <span className="relative">
                <Tip label="Más opciones" hidden={menuOpen}>
                  <button className={headerButton} onClick={() => setMenuOpen((o) => !o)} aria-label="Más opciones" aria-expanded={menuOpen} aria-haspopup="menu">
                    <EllipsisVertical size={18} />
                  </button>
                </Tip>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 top-10 z-20 w-60 animate-fade-in rounded-lg border border-line bg-panel p-1 text-sm shadow-overlay motion-reduce:animate-none">
                    <button role="menuitem" onClick={() => { setMenuOpen(false); setView("chat"); setConfirmDelete(true); }} disabled={!hasMessages} className={menuItem}>
                      <Trash2 size={16} aria-hidden="true" /> Borrar esta conversación
                    </button>
                    <button
                      role="menuitem"
                      onClick={() => { setMenuOpen(false); changeSize({ ...size, mode: size.mode === "full" ? "floating" : "full" }); }}
                      className={`${menuItem} hidden sm:flex`}
                    >
                      {size.mode === "full" ? <Minimize size={16} aria-hidden="true" /> : <Maximize size={16} aria-hidden="true" />}
                      {size.mode === "full" ? "Salir de pantalla completa" : "Pantalla completa"}
                    </button>
                    <Link role="menuitem" href="/settings/assistant" onClick={() => setMenuOpen(false)} className={menuItem}>
                      <Settings size={16} aria-hidden="true" /> Ajustes del asistente
                    </Link>
                  </div>
                )}
              </span>
              <Tip label="Cerrar" align="end">
                <button className={headerButton} onClick={() => setOpen(false)} aria-label="Cerrar asistente">
                  <X size={19} />
                </button>
              </Tip>
            </span>
          </header>

          {/* Confirmación: hay una conversación por contexto, así que empezar otra borra esta */}
          {confirmDelete && hasMessages && (
            <div role="alertdialog" aria-label="Nueva conversación" className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3.5 py-2 text-sm">
              <span className="min-w-0 flex-1 text-fg">¿Empezar de cero? Se borra esta conversación, también de tu cuenta.</span>
              <button autoFocus onClick={deleteConversation} className="rounded-md bg-brand px-3 py-1 font-semibold text-white hover:bg-brand-hover">
                Borrar
              </button>
              <button onClick={() => setConfirmDelete(false)} className="rounded-md border border-line px-3 py-1 hover:border-brand">
                Cancelar
              </button>
            </div>
          )}

          {view === "history" ? (
            <AssistantHistory
              currentKey={serverKey}
              onOpen={openConversation}
              onNew={() => { setView("chat"); if (hasMessages) setConfirmDelete(true); else inputRef.current?.focus(); }}
            />
          ) : (
            <>
              {/* Con la conversación empezada, el contexto queda fijo bajo la cabecera en una línea y se despliega al pulsarlo */}
              {hasMessages && (
                <div className="border-b border-line bg-panel-raised/60 px-3 py-1.5">
                  {collapsibleContext}
                </div>
              )}

              <div className="relative flex min-h-0 flex-1 flex-col">
                <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 [&>*]:shrink-0" ref={boxRef} aria-live="polite">
                  {/* Estado inicial de cada modo */}
                  {!hasMessages && (
                    <div className="flex flex-col gap-4">
                      {!scope && (
                        <div className="pt-2 text-center">
                          <h2 className="font-heading text-xl font-bold text-fg">{empty.title}</h2>
                          <p className="mt-1 text-sm text-muted">Tu compañero de aventuras dentro y fuera de la mesa.</p>
                        </div>
                      )}
                      {scope?.mode === "character" ? (
                        <div className="rounded-xl border border-line bg-panel-raised/60 px-2 py-1">{collapsibleContext}</div>
                      ) : contextCard(false)}
                      {scope && (
                        <div className="text-center">
                          <h2 className="font-heading text-lg font-bold text-fg">{empty.title}</h2>
                          <p className="mt-1 text-sm text-muted">{empty.text}</p>
                        </div>
                      )}
                      {scope?.mode === "campaign" ? (
                        <Tiles tiles={CAMPAIGN_TILES[scope.role]} onPick={send} disabled={!canAsk} />
                      ) : !scope ? (
                        <>
                          {pageSuggestions.length > 0 && (
                            <ul className="space-y-2" aria-label="Sobre esta página">
                              {pageSuggestions.map((q) => (
                                <li key={q}>
                                  <button onClick={() => send(q)} className={suggestion}>
                                    <span>{q}</span>
                                    <ArrowUpRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                          <Tiles tiles={GENERAL_TILES} onPick={send} />
                        </>
                      ) : (
                        <ul className="space-y-2">
                          {suggestionsFor(scope).map((q) => (
                            <li key={q}>
                              <button onClick={() => send(q)} className={suggestion} disabled={!canAsk}>
                                <span>{q}</span>
                                <ArrowUpRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {messages.map((m, i) => (
                    <Fragment key={i}>
                    {m.role === "user" ? (
                      <p className={userBubble}>{m.text}</p>
                    ) : (
                      <div className={modelMessage}>
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                          <Bot size={14} className="text-brand-soft" aria-hidden="true" /> Asistente de Rol
                        </p>
                        <ChatText text={m.text} refs={m.refs} campaignId={refCampaign} />
                        {m.refs && m.refs.length > 0 && <ChatRefCards refs={m.refs} campaignId={refCampaign} />}
                        {m.action && <ChatActionCard action={m.action} />}
                        {m.abilities && <ChatAbilityProposal proposal={m.abilities} />}
                        {/* Copiar y valorar (se guarda en el servidor). La pregunta es la burbuja anterior */}
                        {m.text && serverKey && <ChatFeedback conversationKey={serverKey} question={messages[i - 1]?.role === "user" ? messages[i - 1].text : ""} answer={m.text} />}
                      </div>
                    )}
                    {/* Corte tras lo recuperado: un separador en el hilo, no un aviso encima del campo de texto */}
                    {restored?.key === activeKey && i === restored.count - 1 && (
                      <div role="status" className="flex items-center gap-2 text-xs text-muted">
                        <span aria-hidden="true" className="h-px flex-1 bg-line" />
                        <History size={13} className="shrink-0" aria-hidden="true" />
                        <span>Conversación anterior</span>
                        <span aria-hidden="true">·</span>
                        <button onClick={() => { setRestored(null); setConfirmDelete(true); }} className="font-semibold text-muted underline-offset-2 hover:text-fg hover:underline">
                          Empezar de cero
                        </button>
                        <span aria-hidden="true" className="h-px flex-1 bg-line" />
                      </div>
                    )}
                    </Fragment>
                  ))}
                  {loading && (
                    <p className="flex items-center gap-2 text-sm text-muted" role="status">
                      <Bot size={15} className="text-brand-soft" aria-hidden="true" />
                      Consultando los libros
                      <span className="flex gap-1" aria-hidden="true">
                        {[0, 150, 300].map((d) => (
                          <span key={d} className="size-1.5 animate-bounce rounded-full bg-brand-soft motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />
                        ))}
                      </span>
                    </p>
                  )}
                </div>

              </div>

              {error && <p className="px-4 pb-2 text-sm text-danger" role="alert">{error}</p>}

              {/* Campo de texto con el botón dentro y el aviso de errores */}
              <div className="border-t border-line px-3 pb-2.5 pt-2.5">
                <div className="flex items-center gap-2 rounded-xl border border-line-strong bg-surface py-1.5 pl-3.5 pr-1.5 transition-colors focus-within:border-brand-soft">
                  <input
                    ref={inputRef}
                    value={input}
                    maxLength={500}
                    disabled={!canAsk}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send(input)}
                    aria-label="Tu pregunta"
                    placeholder={scope?.mode === "campaign" ? "Pregunta sobre la campaña…" : scope?.mode === "character" ? "Pregunta sobre tu personaje…" : "Pregunta al Asistente de Rol…"}
                    className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  {/* Mientras responde, el botón de enviar pasa a «Detener» (auditoría UI/UX 30-11, ASIS-04) */}
                  {loading ? (
                    <button
                      className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-surface text-fg transition-colors hover:bg-panel-raised active:scale-95"
                      onClick={() => cancelRequest("stop")}
                      aria-label="Detener la respuesta"
                      title="Detener"
                    >
                      <Square size={14} className="fill-current" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white transition-colors enabled:hover:bg-brand-hover enabled:active:scale-95 disabled:opacity-50"
                      onClick={() => send(input)}
                      disabled={!canAsk || !input.trim()}
                      aria-label="Enviar pregunta"
                    >
                      <ArrowUp size={18} />
                    </button>
                  )}
                </div>
                <p className="mt-1.5 text-center text-xs text-muted">Las respuestas pueden contener errores: comprueba las referencias.</p>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
