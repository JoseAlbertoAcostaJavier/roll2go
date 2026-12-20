"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { HitDicePool } from "@/lib/rules/dnd2024/sheet/rest";

// Dados de golpe de una clase, como en Roll20: la etiqueta «D8 (Pícaro)» pegada a una caja con «[9] / 10». El dueño escribe
// cuántos le quedan
export default function HitDiceField({ characterId, pool, isOwner }: { characterId: string; pool: HitDicePool; isOwner: boolean }) {
  const router = useRouter();
  const free = pool.total - pool.used;
  const [draft, setDraft] = useState(String(free));
  const [shown, setShown] = useState(free);
  const [error, setError] = useState("");
  // Tras un descanso (u otro cambio del servidor), el campo adopta lo guardado
  if (shown !== free) {
    setShown(free);
    setDraft(String(free));
  }

  async function commit() {
    const value = Math.min(pool.total, Math.max(0, Math.trunc(Number(draft)) || 0));
    setDraft(String(value));
    if (value === free) return;
    setError("");
    try {
      const res = await fetch(`/api/characters/${characterId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "hitDice", key: pool.classKey, used: pool.total - value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudieron guardar los dados.");
      router.refresh();
    } catch (e) {
      setDraft(String(free));
      setError(e instanceof Error ? e.message : "No se pudieron guardar los dados.");
    }
  }

  return (
    <span className="flex items-center text-sm">
      <span className="flex h-8 items-center rounded-l-md bg-panel-raised px-2 text-xs font-semibold text-fg">D{pool.die} ({pool.name})</span>
      <span className="flex h-8 items-center gap-1 rounded-r-md border border-line-strong bg-surface-inset pr-2 print:border-0">
      {isOwner ? (
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={pool.total}
          value={draft}
          aria-label={`Dados de golpe que quedan de ${pool.name}`}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          className="h-full w-9 rounded-l-none rounded-r-sm bg-transparent text-center font-heading font-bold text-fg focus:outline-2 focus:-outline-offset-2 focus:outline-brand [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
      ) : <span className="pl-2 font-heading font-bold text-fg">{free}</span>}
      <span className="font-heading font-bold text-muted">/ {pool.total}</span>
      </span>
      {error && <span role="alert" className="ml-2 text-xs text-danger">{error}</span>}
    </span>
  );
}
