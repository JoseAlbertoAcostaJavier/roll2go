"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import type { ItemCounter } from "@/lib/rules/dnd2024/sheet/itemActions";

const LABELS = { uses: "Usos", charges: "Cargas", quantity: "Cantidad" } as const;
const step = "flex size-8 shrink-0 items-center justify-center bg-panel-raised text-fg transition-colors enabled:hover:bg-line disabled:opacity-40";

// Lo que queda de un objeto que se usa, bajo su acción: «Usos − 10/10 +», como los útiles de sanador en la hoja de Roll20.
// Gasta usos o cargas o, si el objeto se consume entero (una poción), unidades. El servidor guarda y la ficha se refresca.
export default function ItemCounterControl({ characterId, lineId, name, counter, isOwner }: {
  characterId: string; lineId: string; name: string; counter: ItemCounter; isOwner: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const { left, max } = counter;
  const busy = saving || refreshing;

  async function set(next: number) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/characters/${characterId}/inventory`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op: "update", id: lineId, ...(max === null ? { quantity: next } : { used: max - next }) }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      startRefresh(() => router.refresh());
    } catch (e) {
      setError((e instanceof Error && e.message) || "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-1">
      <span className="block text-xs text-muted">{LABELS[counter.kind]}</span>
      <span className="mt-0.5 inline-flex items-center overflow-hidden rounded-md border border-line print:border-0">
        {isOwner && (
          <button type="button" className={`${step} print:hidden`} disabled={busy || left <= 0} aria-label={`Gastar: ${name}`} onClick={() => void set(left - 1)}>
            <Minus size={14} aria-hidden="true" />
          </button>
        )}
        <span className="min-w-14 px-2 text-center text-sm font-bold text-fg" aria-live="polite">
          {left}{max !== null && <span className="font-semibold text-muted">/{max}</span>}
        </span>
        {isOwner && (
          <button type="button" className={`${step} print:hidden`} disabled={busy || (max !== null && left >= max)} aria-label={`Recuperar: ${name}`} onClick={() => void set(left + 1)}>
            <Plus size={14} aria-hidden="true" />
          </button>
        )}
      </span>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
