"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, LoaderCircle, Search, SearchX, ShieldCheck, Swords, UserRoundSearch } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import FriendActions from "@/app/components/social/FriendActions";
import { systemById } from "@/lib/utils/systems";
import type { Relation } from "@/lib/shared/users";

type Result = {
  username: string; displayName: string; avatarUrl: string | null; relation: Relation; lookingForGroup: boolean;
  favoriteSystems?: string[];
};

// Estado de la relación, en texto (no solo color): se lee junto al @usuario
const RELATION_LABEL: Record<Relation, string> = {
  none: "",
  friend: "Ya sois amigos",
  outgoing: "Solicitud enviada",
  incoming: "Te ha enviado una solicitud",
};

/* «Explorar jugadores»: buscador con los resultados en la propia página (no en un desplegable), en tarjetas con avatar,
   nombre, usuario, sus juegos favoritos (públicos en su perfil; los que compartís, marcados) y la acción que toca según
   vuestra relación. Busca por el principio del @usuario o del nombre visible, nunca por correo, y sin texto (mínimo 2
   letras) no lista a nadie: no hay forma de recorrer usuarios. Los bloqueos, en cualquier sentido, los excluye el
   servidor. La disponibilidad para jugar solo se indica de tus amigos (también la filtra el servidor). */
export default function UserSearch({ initialQuery = "", mySystems = [] }: { initialQuery?: string; mySystems?: string[] }) {
  const [q, setQ] = useState(initialQuery);
  const [results, setResults] = useState<Result[]>([]);
  const [searched, setSearched] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const term = q.trim();
  const active = term.length >= 2;

  // La búsqueda se refleja en la URL (sin recargar): volver atrás o compartir el enlace la conserva
  useEffect(() => {
    const url = new URL(location.href);
    if (term) url.searchParams.set("q", term);
    else url.searchParams.delete("q");
    history.replaceState(history.state, "", url);
  }, [term]);

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(term)}`, { signal: controller.signal });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setError(data?.error ?? "No se pudo buscar.");
          setResults([]);
          return;
        }
        setResults(data.users);
        setSearched(term);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("No se pudo conectar con el servidor.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const stale = searched !== term; // los resultados mostrados son de una búsqueda anterior

  return (
    <div>
      <form role="search" onSubmit={(e) => e.preventDefault()} className="rounded-xl border border-line bg-panel p-4 sm:p-5">
        <label htmlFor="user-search" className="mb-2 block font-heading text-base font-bold text-fg">
          Buscar por usuario o nombre
        </label>
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="user-search"
            type="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            value={q}
            placeholder="@usuario o nombre visible"
            aria-describedby="user-search-help"
            aria-controls="user-search-results"
            onChange={(e) => setQ(e.target.value)}
            className="h-12 w-full rounded-md border border-line-strong bg-surface-inset pl-10 pr-10 text-fg placeholder:text-muted focus:border-brand focus:outline-none"
          />
          {loading && (
            <LoaderCircle size={18} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted" aria-hidden="true" />
          )}
        </div>
        <p id="user-search-help" className="mt-2 flex gap-1.5 text-sm text-muted">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Escribe al menos 2 letras. Nunca se busca por correo y no aparece nadie con quien haya un bloqueo.
        </p>
      </form>

      <div id="user-search-results" aria-live="polite" aria-busy={loading} className="mt-6">
        {!active ? (
          <Hint
            icon={UserRoundSearch}
            title="Encuentra a tu grupo"
            text="Pide a tus compañeros de mesa su nombre de usuario y búscalo aquí. Al aceptar tu solicitud podréis escribiros y ver vuestros personajes, según la privacidad de cada uno."
          />
        ) : error ? (
          <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm text-danger">{error}</p>
        ) : (loading || stale) && results.length === 0 ? (
          <p className="text-sm text-muted">Buscando…</p>
        ) : results.length === 0 && !stale ? (
          <Hint icon={SearchX} title={`Nadie coincide con «${term}»`} text="Comprueba cómo se escribe o prueba con el principio de su nombre visible." />
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">
              {results.length === 1 ? "1 jugador" : `${results.length} jugadores`}
              {results.length === 8 && " (los 8 primeros: escribe más para afinar)"}
            </p>
            <ul className={`grid gap-3 sm:grid-cols-2 ${stale ? "opacity-70" : ""}`}>
              {results.map((u) => <ResultCard key={u.username} u={u} mySystems={mySystems} />)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function ResultCard({ u, mySystems }: { u: Result; mySystems: string[] }) {
  const systems = (u.favoriteSystems ?? []).flatMap((id) => {
    const s = systemById(id);
    return s ? [{ id, name: s.name, shared: mySystems.includes(id) }] : [];
  });
  // Los compartidos, primero
  systems.sort((a, b) => Number(b.shared) - Number(a.shared));
  const status = RELATION_LABEL[u.relation];

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4 transition-colors hover:border-line-strong">
      <div className="flex items-start gap-3">
        <Avatar url={u.avatarUrl} size={52} />
        <div className="min-w-0 flex-1">
          <Link href={`/users/${u.username}`} className="block truncate font-heading font-bold text-fg hover:underline">
            {u.displayName}
          </Link>
          <p className="truncate text-sm text-muted">@{u.username}</p>
          {(status || u.lookingForGroup) && (
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
              {status && <span className="text-muted">{status}</span>}
              {u.lookingForGroup && (
                <span className="inline-flex items-center gap-1 text-brand-soft">
                  <Swords size={12} aria-hidden="true" /> Busca grupo
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {systems.length > 0 ? (
        <ul aria-label="Juegos favoritos" className="flex flex-wrap gap-1.5">
          {systems.map((s) => (
            <li
              key={s.id}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.shared ? "border-brand bg-brand/10 text-fg" : "border-line text-muted"}`}
            >
              {s.shared && <Check size={11} strokeWidth={3} className="text-brand-soft" aria-hidden="true" />}
              {s.name}
              {s.shared && <span className="sr-only"> (en común)</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">Sin juegos favoritos públicos.</p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <Link href={`/users/${u.username}`} className="text-sm font-semibold text-muted hover:text-fg hover:underline">
          Ver perfil
        </Link>
        <FriendActions username={u.username} initialRelation={u.relation} hideRemove align="start" />
      </div>
    </li>
  );
}

function Hint({ icon: Icon, title, text }: { icon: typeof Search; title: string; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-8 text-center">
      <Icon size={28} className="mx-auto text-brand-soft" aria-hidden="true" />
      <p className="mt-3 font-heading text-lg font-bold text-fg">{title}</p>
      <p className="mx-auto mt-1 max-w-[52ch] text-sm text-muted">{text}</p>
    </div>
  );
}
