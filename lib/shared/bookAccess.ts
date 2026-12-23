// Quién puede ver un libro de reglas propio. Módulo puro: lo usan el servidor y el formulario.

export const BOOK_ACCESS = ["private", "link", "friends", "public"] as const;
export type BookAccess = (typeof BOOK_ACCESS)[number];

export const isBookAccess = (v: unknown): v is BookAccess => (BOOK_ACCESS as readonly unknown[]).includes(v);

/** `hint` se lo explica a su autor al elegirlo; `seen`, a cualquiera que vea el libro. */
export const ACCESS_LABEL: Record<BookAccess, { label: string; hint: string; seen: string }> = {
  private: { label: "Privado", hint: "Solo tú, y los jugadores de las campañas en las que lo compartas.", seen: "Solo lo ven su autor y los jugadores de las campañas en las que lo comparte." },
  link: { label: "Solo con enlace", hint: "Cualquiera que tenga la dirección. No sale en ninguna lista.", seen: "Lo ve cualquiera que tenga la dirección." },
  friends: { label: "Amigos o enlace", hint: "Lo ve quien tenga la dirección y, cuando tenga contenido, sale en la lista de tus amigos.", seen: "Lo ven los amigos de su autor y quien tenga la dirección." },
  public: { label: "Público", hint: "Lo ve cualquiera y, cuando tenga contenido, sale en la lista de todo el mundo.", seen: "Lo puede ver todo el mundo." },
};

/** Si se puede leer con la dirección. Que salga en una lista lo decide `listedBookIds`. */
export function canReadBook(
  book: { access: BookAccess; ownerId: string | null },
  viewer: { id: string | null; sharedWithMe: boolean },
): boolean {
  if (book.access !== "private") return true;
  return (!!viewer.id && viewer.id === book.ownerId) || viewer.sharedWithMe;
}

/** Sistemas en los que un libro propio puede ser de una edición u otra: D&D 2024 admite también material de 2014. */
export const hasBookEdition = (systemId: string) => systemId === "dnd-2024";
