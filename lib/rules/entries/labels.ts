// Textos de las páginas para crear y editar contenido a mano. Módulo puro.
import type { FormKind } from "./form";

export const KIND_LABELS: Record<FormKind, { one: string; add: string; edit: string }> = {
  spell: { one: "Conjuro", add: "Añadir conjuro", edit: "Editar conjuro" },
  item: { one: "Objeto", add: "Añadir objeto", edit: "Editar objeto" },
  monster: { one: "Criatura", add: "Añadir criatura", edit: "Editar criatura" },
  background: { one: "Trasfondo", add: "Añadir trasfondo", edit: "Editar trasfondo" },
};
