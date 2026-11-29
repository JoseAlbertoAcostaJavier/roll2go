"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Lock, MessageCircle, Send, Trash2, X } from "lucide-react";
import { system as rpgSystems } from "@/lib/utils/systems";
import { STAGE_LABELS, requestContextOf, scopeKey, suggestionsFor, type AssistantRequestContext, type AssistantScope } from "@/lib/shared/assistant";
import { useAssistantScope } from "@/app/components/assistant/AssistantProvider";
import ChatText from "./ChatText";
import ChatActionCard from "./ChatActionCard";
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
type Msg = { role: "user" | "model"; text: string; refs?: ChatRef[]; action?: AssistantAction };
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

// Línea de contexto bajo el sistema: qué personaje o campaña y en qué etapa
function contextLine(scope: AssistantScope): string {
  if (scope.mode === "campaign") return `${scope.title} · ${scope.role === "dm" ? "Diriges tú" : "Jugador"}`;
  const parts = [scope.title, STAGE_LABELS[scope.stage]];
  if (scope.stepLabel) parts.push(scope.stepLabel);
  return parts.join(" · ");
}

// Estilos de las burbujas de mensaje (usuario a la derecha en rojo, asistente a la izquierda en gris)
const bubble = "max-w-[88%] rounded-lg px-3.5 py-2.5 text-base";
const userBubble = `${bubble} whitespace-pre-wrap self-end bg-line text-fg`;
// Las respuestas llevan párrafos, listas y negrita (ChatText): con algo más de interlineado para leerse mejor
const modelBubble = `${bubble} self-start border border-line bg-surface leading-relaxed`;
const chip =
  "rounded-full border border-line bg-surface px-3.5 py-1.5 text-left text-sm text-muted transition-colors hover:border-brand hover:text-brand-soft";

export default function ChatAssistant() {
  const [open, setOpen] = useState(false);
  // Sistema elegido a mano en modo general
  const [systemId, setSystemId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Contexto que registra la página (null = modo general) y su conversación
  const scope = useAssistantScope();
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
  const needsHistory = open && !!historySystem && messages.length === 0;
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
      // El botón de borrar desaparece con la conversación: el foco pasa al campo de texto
      setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      update(key, (c) => ({ ...c, error: "No se pudo borrar la conversación. Inténtalo de nuevo." }));
    }
  }

  // Sistema: el del personaje o la campaña (fijo) o el elegido a mano
  const locked = scope !== null;
  const current = rpgSystems.find((s) => s.id === (scope ? scope.systemId : systemId));

  // Permite abrir el chat desde cualquier botón de la web
  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener("open-assistant", openChat);
    return () => window.removeEventListener("open-assistant", openChat);
  }, []);

  // Al abrir: foco en el campo de texto y cierre con Escape
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    // Si el Escape ya lo atendió una ventana abierta encima (la vista previa de una referencia), el chat sigue abierto
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Bajar al último mensaje
  useEffect(() => {
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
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

  // Elegir sistema: empieza una conversación nueva con él (y se puede escribir enseguida)
  function chooseSystem(id: string) {
    setSystemId(id);
    setGeneral(emptyConversation(GENERAL));
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  // Cambiar de sistema: se borra la conversación, porque las respuestas anteriores eran de otro sistema
  function changeSystem() {
    if (inFlight.current?.key === GENERAL) cancelRequest("context");
    setSystemId(null);
    setGeneral(emptyConversation(GENERAL));
    setInput("");
  }

  async function send(text: string) {
    // Evita enviar preguntas vacías, sin sistema o mientras hay otra en curso
    const question = text.trim();
    if (!question || loading || !current) return;
    const key = activeKey;
    // Si quedaba una petición de otra conversación (la general, al abrir una ficha), se cancela: solo una a la vez
    if (inFlight.current && inFlight.current.key !== key) cancelRequest("context");
    const next: Msg[] = [...messages, { role: "user", text: question }];
    update(key, (c) => ({ ...c, messages: next, error: "" }), true);
    setInput("");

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
      update(key, (c) => ({ ...c, messages: [...next, { role: "model", text: String(data.reply ?? ""), refs, ...(action ? { action } : {}) }] }));
    } catch (e) {
      // Cancelada por cambio de contexto: no se avisa (el usuario ya está en otra conversación)
      if (controller.signal.reason === "context" || inFlight.current?.id !== id) return;
      const message = controller.signal.reason === "timeout"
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

  /* Renderizado del componente, incluyendo el botón flotante para abrir el asistente, la ventana del chat,
     la elección de sistema, el historial de mensajes y el campo de entrada.
  */
  return (
    <>
      {!open && (
        <button
          className="fixed bottom-3 right-3 z-50 flex size-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-brand font-heading text-sm font-bold text-white shadow-overlay transition-all hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft motion-reduce: sm:bottom-5 sm:right-5 sm:size-auto sm:px-4 sm:py-3"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente de rol"
        >
          <MessageCircle size={22} />
          <span className="hidden sm:inline">Asistente</span>
        </button>
      )}

      {open && (
        <section
          className="fixed bottom-3 right-3 z-50 flex h-[min(540px,calc(100dvh-40px))] w-[min(380px,calc(100vw_-_24px))] flex-col overflow-hidden rounded-xl border border-line bg-overlay shadow-overlay sm:bottom-5 sm:right-5"
          role="dialog"
          aria-label="Asistente de rol"
        >
          <header className="flex items-center justify-between border-b border-line bg-surface px-3.5 py-3 font-heading">
            <span className="flex min-w-0 items-baseline gap-2">
              <strong>Asistente de rol</strong>
              <span className="truncate font-sans text-xs text-muted">
                {scope?.mode === "campaign" ? "Campaña" : scope?.mode === "character" ? "Personaje" : "General"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && (
                <button
                  className="flex rounded-md p-1 text-muted transition-colors hover:bg-white/20 hover:text-fg"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Borrar conversación"
                  title="Borrar conversación"
                >
                  <Trash2 size={18} />
                </button>
              )}
              <button
                className="flex rounded-md p-1 text-fg transition-colors hover:bg-white/20"
                onClick={() => setOpen(false)}
                aria-label="Cerrar asistente"
              >
                <X size={20} />
              </button>
            </span>
          </header>

          {/* Confirmación de borrado: la conversación se borra también de la cuenta */}
          {confirmDelete && messages.length > 0 && (
            <div role="alertdialog" aria-label="Borrar conversación" className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3.5 py-2 text-sm">
              <span className="min-w-0 flex-1 text-fg">¿Borrar esta conversación? También se borra de tu cuenta.</span>
              <button autoFocus onClick={deleteConversation} className="rounded-md bg-brand px-3 py-1 font-semibold text-white hover:bg-brand-hover">
                Borrar
              </button>
              <button onClick={() => setConfirmDelete(false)} className="rounded-md border border-line px-3 py-1 hover:border-brand">
                Cancelar
              </button>
            </div>
          )}

          {/* Con personaje o campaña: sistema fijado (candado) y de qué contexto se trata */}
          {scope && current && (
            <div className="border-b border-line bg-surface px-3.5 py-2 text-sm">
              <p className="flex min-w-0 items-center gap-1.5 text-muted" aria-describedby="assistant-lock-help">
                <Lock size={14} className="shrink-0 text-brand-soft" aria-hidden="true" />
                <span className="min-w-0 truncate">
                  Sistema: <strong className="font-semibold text-fg">{current.name}</strong>
                </span>
              </p>
              <p id="assistant-lock-help" className="sr-only">
                Sistema bloqueado: lo fija {scope.mode === "campaign" ? "la campaña" : "el personaje"}. Para preguntar por
                otro sistema, abre el asistente en una página sin personaje ni campaña.
              </p>
              <p className="mt-0.5 truncate text-fg" title={contextLine(scope)}>
                {contextLine(scope)}
                {scope.mode === "character" && scope.stage === "creation" && (
                  <span className="ml-2 rounded-full border border-line-strong px-2 py-px text-xs text-muted">Borrador</span>
                )}
              </p>
              {/* Reglas y libros de la campaña del personaje: activadas por defecto; sin ellas, opciones teóricas (otra
                  conversación, para no mezclar respuestas válidas y teóricas) */}
              {scope.mode === "character" && scope.campaign && (
                <>
                  <label className="mt-1.5 flex min-h-8 cursor-pointer items-center gap-2 text-fg">
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={`Adaptar a la campaña ${scope.campaign.name}`}
                      checked={adapt}
                      onChange={(e) => setTheoreticalFor(e.target.checked ? null : scopeKey(scope))}
                      className="size-4 shrink-0 accent-brand"
                    />
                    <span className="min-w-0 truncate">
                      Adaptar a <strong className="font-semibold">{scope.campaign.name}</strong>
                    </span>
                  </label>
                  {!adapt && (
                    <p className="text-xs text-muted">Opciones teóricas: pueden no estar permitidas en la campaña.</p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Modo general: sistema elegido, con opción de cambiarlo */}
          {!locked && current && (
            <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-3.5 py-2 text-sm">
              <span className="min-w-0 truncate text-muted">
                Sistema: <strong className="font-semibold text-fg">{current.name}</strong>
              </span>
              <button onClick={changeSystem} className="shrink-0 text-brand-soft hover:underline">
                Cambiar
              </button>
            </div>
          )}

          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3.5" ref={boxRef} aria-live="polite">
            {/* Modo general, paso 1: elegir sistema (obligatorio) */}
            {!current && (
              <>
                <p className={modelBubble}>
                  Antes de empezar, ¿a qué sistema de rol te refieres? Las reglas cambian mucho de uno a otro y así
                  te respondo con precisión.
                </p>
                <div className="flex flex-wrap gap-2">
                  {rpgSystems.map((s) => (
                    <button key={s.id} onClick={() => chooseSystem(s.id)} className={chip}>
                      {s.name}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Paso 2: ya hay sistema, todavía sin preguntas */}
            {current && messages.length === 0 && (
              <>
                <p className={modelBubble}>
                  {scope?.mode === "campaign"
                    ? `Te ayudo con la campaña ${scope.title}, en ${current.name}. Pregúntame por sus reglas, el trasfondo o la preparación de la partida.`
                    : scope?.mode === "character"
                      ? `Te ayudo con ${scope.stage === "creation" ? "tu nuevo personaje" : scope.title}, en ${current.name}. Pregúntame por reglas, opciones o cómo jugarlo.`
                      : `Perfecto, hablaremos de ${current.name}. Pregúntame lo que quieras sobre reglas, clases y builds.`}
                </p>
                <div className="flex flex-col items-start gap-2">
                  {suggestionsFor(scope).map((s) => (
                    <button key={s} onClick={() => send(s)} className={chip}>
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            {messages.map((m, i) => (
              m.role === "user" ? (
                <p key={i} className={userBubble}>{m.text}</p>
              ) : (
                <div key={i} className={modelBubble}>
                  <ChatText text={m.text} refs={m.refs} campaignId={refCampaign} />
                  {m.action && <ChatActionCard action={m.action} />}
                </div>
              )
            ))}
            {loading && (
              <p className={`${modelBubble} flex items-center gap-2`}>
                <LoaderCircle size={16} className="shrink-0 animate-spin text-brand-soft" aria-hidden="true" />
                Un momento, estoy seguro que tengo un libro sobre eso en alguna parte...
              </p>
            )}
          </div>

          {error && <p className="px-3.5 pb-2 text-sm text-danger" role="alert">{error}</p>}

          <div className="flex gap-2 border-t border-line p-3">
            <input
              ref={inputRef}
              value={input}
              maxLength={500}
              disabled={!current}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
              aria-label="Tu pregunta"
              placeholder={current ? "Escribe tu pregunta..." : "Elige primero un sistema de rol"}
              className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-surface-inset px-3 text-base text-fg disabled:cursor-not-allowed disabled:opacity-50"
            />
            <button
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brand text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-50"
              onClick={() => send(input)}
              disabled={loading || !current || !input.trim()}
              aria-label="Enviar pregunta"
            >
              {loading ? <LoaderCircle size={20} className="animate-spin" /> : <Send size={20} />}
            </button>
          </div>
        </section>
      )}
    </>
  );
}