/** Sigla del libro de reglas básicas: siempre disponible, lo restrinja o no la campaña o el personaje. */
export const CORE_BOOK_KEY = "XPHB";

/* Libros utilizables: visible ∩ (campaña si restringe) ∩ (chosen si elige algún libro utilizable), más los de `core` y los de `shared` (los que comparte el
   director de la campaña, que el usuario puede no ver por su cuenta).
   Con una campaña que restringe, `chosen` solo elige entre los que permite. Un filtro `chosen` sin ningún libro
   utilizable (ids ajenos o borrados) se ignora.
   Función pura, separada de catalog.ts para poder probarla sin cargar Next. */
export function pickBooks(input: {
  visible: string[];
  campaign: { restrictBooks: boolean; allowedBooks: string[] } | null;
  chosen: string[];
  core?: string[];
  shared?: string[];
}): string[] {
  const { campaign, chosen } = input;
  const visible = [...new Set([...input.visible, ...(input.shared ?? [])])];
  const core = new Set([...(input.core ?? []), ...(input.shared ?? [])]);
  const allowed = campaign?.restrictBooks ? visible.filter((id) => campaign.allowedBooks.includes(id) || core.has(id)) : visible;
  if (chosen.length > 0) {
    const wanted = new Set(chosen);
    if (allowed.some((id) => wanted.has(id))) return allowed.filter((id) => wanted.has(id) || core.has(id));
  }
  return allowed;
}
