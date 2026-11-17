"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import PasswordInput from "@/app/components/ui/PasswordInput";
import { field, labelClass } from "@/app/components/ui/formStyles";
import { plural, type DeletionImpact } from "@/lib/shared/account";

export default function DeleteAccountForm({ username, impact }: { username: string; impact: DeletionImpact }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (typed.trim() !== username || !password) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmUsername: typed.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
      router.push("/");
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-brand/50 bg-brand/5 p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-soft">
          <TriangleAlert size={20} aria-hidden="true" />
        </span>
        <h2 className="font-heading text-xl font-bold text-brand-soft">Borrar cuenta</h2>
      </div>
      <p className="mb-3 text-sm text-fg">Al borrar tu cuenta se borrará, para siempre:</p>
      <ul className="mb-4 list-disc space-y-1.5 pl-5 text-sm text-muted">
        <li>Tu perfil, tu foto y tus preferencias.</li>
        <li>
          {impact.characters > 0 ? <strong className="text-fg">{plural(impact.characters, "personaje", "personajes")}</strong> : "Tus personajes (no tienes ninguno)"}
          {impact.characters > 0 && ", con sus fichas y retratos."}
        </li>
        {impact.friends > 0 && <li>{plural(impact.friends, "amistad", "amistades")}, tus solicitudes y tus mensajes directos.</li>}
        {impact.memberCampaigns > 0 && (
          <li>
            Saldrás de {plural(impact.memberCampaigns, "campaña", "campañas")} en las que juegas, y se borrarán las notas que hayas
            escrito en ellas.
          </li>
        )}
        {impact.books > 0 && <li>{plural(impact.books, "libro de reglas propio", "libros de reglas propios")}, con todas sus entradas.</li>}
        <li>Tus mensajes y reacciones del foro de las campañas.</li>
      </ul>

      {impact.ownedCampaigns.length > 0 && (
        <div className="mb-5 rounded-lg border border-line-strong bg-surface p-4 text-sm">
          <p className="font-semibold text-fg">
            Diriges {plural(impact.ownedCampaigns.length, "campaña", "campañas")}: se borrarán con todo su contenido (notas, foro,
            homebrew e invitaciones).
          </p>
          <ul className="mt-2 space-y-1 text-muted">
            {impact.ownedCampaigns.map((c) => (
              <li key={c.id}>
                <strong className="text-fg">{c.name}</strong>
                {" · "}
                {c.players > 0
                  ? `${plural(c.players, "jugador", "jugadores")}: sus personajes no se borran, pero se quedan sin campaña.`
                  : "sin otros jugadores."}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">Si quieres que alguna siga, pide antes a tu grupo que guarde lo que necesite.</p>
        </div>
      )}

      <p className="mb-5 text-sm"><strong className="text-fg">Esta acción no se puede deshacer.</strong></p>

      <div className="mb-4">
        <label htmlFor="del-pw" className={labelClass}>Tu contraseña</label>
        <PasswordInput id="del-pw" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      <div className="mb-4">
        <label htmlFor="del-user" className={labelClass}>
          Para confirmar, escribe tu nombre de usuario: <strong className="text-fg">{username}</strong>
        </label>
        <input id="del-user" type="text" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} className={field} />
      </div>

      {error && <p className="mb-4 text-sm text-danger" role="alert">{error}</p>}
      <button
        type="submit"
        disabled={loading || !password || typed.trim() !== username}
        className="flex items-center gap-2 rounded-md bg-brand px-5 py-2.5 font-heading font-bold text-fg transition-colors enabled:hover:bg-brand-hover disabled:opacity-50"
      >
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        Borrar mi cuenta definitivamente
      </button>
    </form>
  );
}