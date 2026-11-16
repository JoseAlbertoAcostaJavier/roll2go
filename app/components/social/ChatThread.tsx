"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCheck, ChevronLeft, LoaderCircle, Send } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import LocalDate from "@/app/components/ui/LocalDate";

export type ChatMessage = { id: string; mine: boolean; text: string; createdAt: string };

// Une mensajes nuevos con los que ya hay, sin repetidos y ordenados
const merge = (prev: ChatMessage[], incoming: ChatMessage[]) => {
  const map = new Map(prev.map((m) => [m.id, m] as const));
  for (const m of incoming) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
};

// Mismo día en la zona horaria del navegador
const dayKey = (iso: string) => new Date(iso).toDateString();
function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoy";
  if (d.toDateString() === yesterday.toDateString()) return "Ayer";
  return d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}
// Mensajes seguidos de la misma persona con menos de 5 minutos entre ellos van juntos (la hora, al final del grupo)
const GROUP_MS = 5 * 60_000;
const sameGroup = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
  !!a && !!b && a.mine === b.mine && dayKey(a.createdAt) === dayKey(b.createdAt)
  && Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) < GROUP_MS;

/* Conversación con un amigo, en el panel derecho de Mensajes: cabecera con la otra persona (en móvil, con «volver» a la
   lista), los mensajes por días y agrupados, y el cuadro para escribir, que crece con el texto. Los tuyos van en el rojo
   de marca. Se consultan los nuevos cada 5 segundos con la pestaña visible. */
export default function ChatThread({
  other,
  initial,
  initialReadId,
  canSend: canSendInitial,
}: {
  other: { username: string; displayName: string; avatarUrl: string | null };
  initial: ChatMessage[];
  initialReadId: string | null; // último mensaje TUYO que la otra persona ya ha leído
  canSend: boolean;
}) {
  const { username } = other;
  const [messages, setMessages] = useState(initial);
  const [readId, setReadId] = useState(initialReadId);
  const [canSend, setCanSend] = useState(canSendInitial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastRef = useRef<string | null>(initial[initial.length - 1]?.createdAt ?? null);

  // "Leído" solo en el último mensaje que has enviado, y solo si ya está leído
  const lastMineId = [...messages].reverse().find((m) => m.mine)?.id ?? null;

  useEffect(() => {
    lastRef.current = messages[messages.length - 1]?.createdAt ?? null;
    const box = boxRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages]);

  // El cuadro crece con el texto hasta unas 6 líneas
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  // Pide los mensajes nuevos (y, de paso, marca como leídos los recibidos)
  const poll = useCallback(
    async (announce: boolean) => {
      try {
        const after = lastRef.current ? `?after=${encodeURIComponent(lastRef.current)}` : "";
        const res = await fetch(`/api/messages/${username}${after}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        setCanSend(data.canSend);
        setReadId(data.myLastReadId ?? null);
        if (data.messages.length) setMessages((prev) => merge(prev, data.messages));
        // Avisa al Navbar y a la lista de conversaciones (al abrir, o cuando llega algo de la otra persona)
        if (announce || data.messages.some((m: ChatMessage) => !m.mine)) {
          window.dispatchEvent(new Event("notifications:changed"));
        }
      } catch {
        /* sin conexión: se reintenta en el siguiente ciclo */
      }
    },
    [username],
  );

  // Al abrir se marcan como leídos; después se consulta cada 5 segundos mientras la pestaña esté visible
  useEffect(() => {
    void poll(true);
    const id = setInterval(() => {
      if (!document.hidden) void poll(false);
    }, 5000);
    return () => clearInterval(id);
  }, [poll]);

  async function send() {
    const body = text.trim();
    if (!body || sending || !canSend) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch(`/api/messages/${username}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setMessages((prev) => merge(prev, [data.message]));
      setText("");
      // La lista de conversaciones muestra el último mensaje
      window.dispatchEvent(new Event("notifications:changed"));
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-3 py-3 sm:px-4">
        <Link
          href="/messages"
          aria-label="Volver a las conversaciones"
          className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg md:hidden"
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </Link>
        <Link href={`/users/${username}`} className="group flex min-w-0 items-center gap-3">
          <Avatar url={other.avatarUrl} size={40} />
          <span className="min-w-0">
            <span className="block truncate font-heading font-bold text-fg group-hover:underline">{other.displayName}</span>
            <span className="block truncate text-xs text-muted">@{username} · Ver perfil</span>
          </span>
        </Link>
      </header>

      <div ref={boxRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <Avatar url={other.avatarUrl} size={64} />
            <p className="font-heading font-bold text-fg">Aún no os habéis escrito</p>
            <p className="max-w-[36ch] text-sm text-muted">Escribe a {other.displayName} para organizar la próxima sesión.</p>
          </div>
        ) : (
          <ol className="flex flex-col">
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const next = messages[i + 1];
              const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
              const groupedWithPrev = sameGroup(prev, m);
              const lastOfGroup = !sameGroup(m, next);
              const showRead = m.mine && m.id === lastMineId && m.id === readId;
              return (
                <li key={m.id} className={`flex flex-col ${groupedWithPrev ? "mt-0.5" : "mt-3"}`}>
                  {newDay && (
                    <p className="my-3 flex items-center gap-3 text-xs font-semibold text-muted first:mt-0" suppressHydrationWarning>
                      <span className="h-px flex-1 bg-line" aria-hidden="true" />
                      {dayLabel(m.createdAt)}
                      <span className="h-px flex-1 bg-line" aria-hidden="true" />
                    </p>
                  )}
                  <div
                    className={`max-w-[80%] whitespace-pre-wrap wrap-break-word px-3.5 py-2 text-sm leading-relaxed ${
                      m.mine
                        ? `self-end bg-brand text-white ${groupedWithPrev ? "rounded-2xl rounded-tr-md" : "rounded-2xl"} ${lastOfGroup ? "rounded-br-md" : ""}`
                        : `self-start bg-surface text-fg ${groupedWithPrev ? "rounded-2xl rounded-tl-md" : "rounded-2xl"} ${lastOfGroup ? "rounded-bl-md" : ""}`
                    }`}
                  >
                    {m.text}
                  </div>
                  {lastOfGroup && (
                    <span className={`mt-1 flex items-center gap-1 text-xs text-muted ${m.mine ? "self-end" : "self-start"}`}>
                      <LocalDate iso={m.createdAt} timeOnly />
                      {showRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <CheckCheck size={13} className="text-brand-soft" aria-hidden="true" /> Leído
                        </>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {error && <p className="px-4 pb-2 text-sm text-danger" role="alert">{error}</p>}

      {canSend ? (
        // En móvil deja sitio a la derecha para el botón flotante del asistente
        <div className="flex items-end gap-2 border-t border-line p-3 max-md:pr-16">
          <textarea
            ref={inputRef}
            value={text}
            rows={1}
            maxLength={2000}
            aria-label={`Escribe un mensaje a ${other.displayName}`}
            placeholder="Escribe un mensaje…"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            className="max-h-40 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-muted focus:border-brand focus:outline-none"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || !text.trim()}
            aria-label="Enviar mensaje"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition-colors enabled:hover:bg-brand-hover disabled:bg-surface disabled:text-muted"
          >
            {sending ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true" /> : <Send size={19} aria-hidden="true" />}
          </button>
        </div>
      ) : (
        <p className="border-t border-line p-3 text-center text-sm text-muted">
          Ya no sois amigos: puedes leer la conversación, pero no enviar mensajes nuevos.
        </p>
      )}
    </div>
  );
}
