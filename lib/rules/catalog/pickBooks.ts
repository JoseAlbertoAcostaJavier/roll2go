/** Sigla del libro de reglas básicas: siempre disponible, lo restrinja o no la campaña o el personaje. */
export const CORE_BOOK_KEY = "XPHB";

/* Libros utilizables: visible ∩ (campaña si restringe) ∩ (chosen si elige algún libro utilizable), más los de `core`.
   Con una campaña que restringe, `chosen` solo elige entre los que permite. Un filtro `chosen` sin ningún libro
   utilizable (ids ajenos o borrados) se ignora.
   Función pura, separada de catalog.ts para poder probarla sin cargar Next. */
export function pickBooks(input: {
  visible: string[];
  campaign: { restrictBooks: boolean; allowedBooks: string[] } | null;
  chosen: string[];
  core?: string[];
}): string[] {
  const { visible, campaign, chosen } = input;
  const core = new Set(input.core ?? []);
  const allowed = campaign?.restrictBooks ? visible.filter((id) => campaign.allowedBooks.includes(id) || core.has(id)) : visible;
  if (chosen.length > 0) {
    const wanted = new Set(chosen);
    if (allowed.some((id) => wanted.has(id))) return allowed.filter((id) => wanted.has(id) || core.has(id));
  }
  return allowed;
}
