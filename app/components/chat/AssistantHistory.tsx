"use client";

import { useEffect, useState } from "react";
import { EllipsisVertical, LoaderCircle, MessagesSquare, Search, SquarePen, Swords, Trash2, User } from "lucide-react";
import { groupConversations, type ConversationRow } from "@/lib/shared/assistantPanel";
import { timeAgo } from "@/lib/utils/timeAgo";

/* Historial de conversaciones dentro del panel del asistente (imagen 105 de la propuesta): buscador, grupos Personajes,
   Campañas y Generales, la conversación actual destacada, menú por conversación (borrar) y «Nueva conversación».
   El servidor vuelve a autorizar al listar: las de un personaje o una campaña sin acceso no llegan. Abrir una lleva a
   su contexto (la ficha, la campaña o el creador), donde el panel recupera sus mensajes; las generales se abren aquí. */

const GROUP_ICONS = { character: User, campaign: Swords, general: MessagesSquare } as const;

export default function AssistantHistory({
  currentKey, onOpen, onNew,
}: {
  /** Clave del servidor de la conversación que se está viendo (para destacarla). */
  currentKey: string | null;
  onOpen(row: ConversationRow): void;
  onNew(): void;
}) {
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/chat/conversations")
      .then(async (r) => {
        if (r.status === 401) throw new Error("Inicia sesión para guardar y ver tus conversaciones.");
        if (!r.ok) throw new Error("No se pudieron cargar las conversaciones.");
        return ((await r.json()) as { conversations: ConversationRow[] }).conversations;
      })
      .then((c) => alive && setRows(c))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  async function remove(key: string) {
    setConfirm(null);
    setMenu(null);
    try {
      const res = await fetch("/api/chat/conversations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (!res.ok) throw new Error();
      setRows((r) => r?.filter((x) => x.key !== key) ?? r);
    } catch {
      setError("No se pudo borrar la conversación. Inténtalo de nuevo.");
    }
  }

  const groups = rows ? groupConversations(rows, query) : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-base font-bold text-fg">Conversaciones</h3>
        <button
          type="button"
          onClick={onNew}
          className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-brand-soft transition-colors hover:bg-panel-raised"
        >
          <SquarePen size={16} aria-hidden="true" /> Nueva
        </button>
      </div>
      <label className="relative block">
        <span className="sr-only">Buscar conversaciones</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar conversaciones…"
          className="h-10 w-full rounded-md border border-line-strong bg-surface-inset pl-9 pr-3 text-sm text-fg"
        />
      </label>

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      {!rows && !error && (
        <p className="flex items-center gap-2 text-sm text-muted"><LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> Cargando…</p>
      )}
      {rows && groups.length === 0 && (
        <p className="text-sm text-muted">{query ? "Ninguna conversación coincide con la búsqueda." : "Todavía no tienes conversaciones guardadas."}</p>
      )}

      {groups.map((g, gi) => {
        const Icon = GROUP_ICONS[g.id];
        return (
          <section key={g.id} aria-label={g.label} className={gi > 0 ? "border-t border-line pt-3" : ""}>
            <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{g.label}</h4>
            <ul className="space-y-1">
              {g.rows.map((r) => {
                const current = r.key === currentKey;
                return (
                  <li key={r.key} className={`relative rounded-lg border ${current ? "border-brand/60 bg-brand/10" : "border-transparent"}`}>
                    <button
                      type="button"
                      onClick={() => onOpen(r)}
                      aria-current={current ? "true" : undefined}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 pr-10 text-left transition-colors hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-brand-soft"
                    >
                      <Icon size={16} className={`mt-0.5 shrink-0 ${current ? "text-brand-soft" : "text-muted"}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className={`block truncate text-sm ${current ? "font-bold" : "font-semibold"} text-fg`}>{r.title}</span>
                        <span className="block truncate text-xs text-muted">{r.detail} · {timeAgo(r.updatedAt)}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMenu(menu === r.key ? null : r.key)}
                      aria-expanded={menu === r.key}
                      aria-label={`Opciones de la conversación ${r.title}`}
                      className="absolute right-1 top-1.5 flex size-8 items-center justify-center rounded-md text-muted hover:bg-panel-raised hover:text-fg"
                    >
                      <EllipsisVertical size={16} />
                    </button>
                    {menu === r.key && (
                      <div className="flex flex-wrap items-center gap-2 px-2.5 pb-2 text-sm">
                        {confirm === r.key ? (
                          <>
                            <span className="text-fg">¿Borrarla? No se puede deshacer.</span>
                            <button autoFocus onClick={() => remove(r.key)} className="rounded-md bg-brand px-2.5 py-1 font-semibold text-white hover:bg-brand-hover">Borrar</button>
                            <button onClick={() => setConfirm(null)} className="rounded-md border border-line px-2.5 py-1 hover:border-brand">Cancelar</button>
                          </>
                        ) : (
                          <button onClick={() => setConfirm(r.key)} className="flex items-center gap-1.5 rounded-md px-1.5 py-1 text-muted hover:text-fg">
                            <Trash2 size={14} aria-hidden="true" /> Borrar conversación
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
