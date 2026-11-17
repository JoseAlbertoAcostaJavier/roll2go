"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, MessageSquare, UserCheck, UserPlus, X } from "lucide-react";
import PersonMenu from "@/app/components/social/PersonMenu";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import { primaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";
import type { Relation } from "@/lib/shared/users";

const STATUS: Record<Relation, string> = {
  none: "",
  friend: "Sois amigos",
  outgoing: "Solicitud enviada",
  incoming: "Te ha enviado una solicitud de amistad",
};

/* Acciones en la cabecera del perfil de otro jugador: una sola acción principal según la relación (enviar mensaje a un
   amigo, enviar o aceptar una solicitud), el estado como texto secundario y lo demás (eliminar, cancelar, bloquear) en
   el menú «⋯». Con un bloqueo tuyo, solo desbloquear; con uno suyo, nada. */
export default function ProfileActions({
  username, displayName, relation: initialRelation, blockedByMe, blockedByThem,
}: {
  username: string; displayName: string; relation: Relation; blockedByMe: boolean; blockedByThem: boolean;
}) {
  const router = useRouter();
  const [relation, setRelation] = useState(initialRelation);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (blockedByThem) return null;
  if (blockedByMe) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted">Has bloqueado a {displayName}.</p>
        <ConfirmAction
          url={`/api/blocks/${username}`}
          method="DELETE"
          label="Desbloquear"
          question="¿Desbloquear a este usuario?"
          confirmLabel="Sí, desbloquear"
        />
      </div>
    );
  }

  async function call(url: string, method: string, body: unknown, next: Relation) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
      setRelation((data?.relation as Relation | undefined) ?? next);
      window.dispatchEvent(new Event("notifications:changed"));
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  const spinner = loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : null;

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {relation === "friend" && (
          <Link href={`/messages/${username}`} className={primaryButton}>
            <MessageSquare size={16} aria-hidden="true" /> Enviar mensaje
          </Link>
        )}
        {relation === "none" && (
          <button type="button" onClick={() => call("/api/friends", "POST", { username }, "outgoing")} disabled={loading} className={primaryButton}>
            {spinner ?? <UserPlus size={16} aria-hidden="true" />} Enviar solicitud
          </button>
        )}
        {relation === "incoming" && (
          <>
            <button type="button" onClick={() => call(`/api/friends/${username}`, "PATCH", { action: "accept" }, "friend")} disabled={loading} className={primaryButton}>
              {spinner ?? <UserCheck size={16} aria-hidden="true" />} Aceptar solicitud
            </button>
            <button type="button" onClick={() => call(`/api/friends/${username}`, "PATCH", { action: "decline" }, "none")} disabled={loading} className={secondaryButtonSm}>
              <X size={14} aria-hidden="true" /> Rechazar
            </button>
          </>
        )}
        <PersonMenu username={username} displayName={displayName} isFriend={relation === "friend"} sentRequest={relation === "outgoing"} />
      </div>
      {STATUS[relation] && <p className="text-sm text-muted" role="status">{STATUS[relation]}</p>}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
