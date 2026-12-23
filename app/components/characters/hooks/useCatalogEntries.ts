"use client";

import { useEffect, useRef, useState } from "react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref } from "@/lib/rules/types";

type Source = { characterId: string } | { campaignId: string | null };

/** Al rehacer un personaje, sus libros (puede usar uno que su campaña ya no comparte); al crearlo, los de la campaña. */
export const catalogSource = (recreate: { characterId: string } | undefined, campaignId: string | null): Source =>
  recreate ? { characterId: recreate.characterId } : { campaignId };

/* Entradas completas del catálogo pedidas al servidor (descripciones, objetos del equipo…), por `libro:clave`:
   undefined = cargando; null = no disponible. Cada referencia se pide una sola vez.
   Se buscan en los libros del personaje o, al crearlo, en los que se pueden usar en la campaña. */
export default function useCatalogEntries(refs: Ref[], from: Source) {
  const [name, id] = "characterId" in from ? ["character", from.characterId] : ["campaign", from.campaignId];
  const [cache, setCache] = useState<Record<string, CatalogEntry | null>>({});
  const requested = useRef(new Set<string>());
  useEffect(() => {
    const qs = id ? `?${name}=${encodeURIComponent(id)}` : "";
    for (const ref of refs) {
      const k = refKey(ref);
      if (requested.current.has(k)) continue;
      requested.current.add(k);
      // Las claves llevan ":" y "|": van codificadas en la dirección
      fetch(`/api/rules/entries/${encodeURIComponent(ref.book)}/${encodeURIComponent(ref.key)}${qs}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => setCache((c) => ({ ...c, [k]: (data?.entry as CatalogEntry | undefined) ?? null })))
        .catch(() => setCache((c) => ({ ...c, [k]: null })));
    }
  }, [refs, name, id]);
  return cache;
}
