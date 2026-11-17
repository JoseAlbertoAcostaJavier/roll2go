// Tipos y textos de Ajustes → Cuenta compartidos entre servidor y componentes (sin código de servidor)

export const USERNAME_RULE = "Entre 3 y 20 caracteres: letras, números y guion bajo (sin @ ni espacios).";

/** Resultado de comprobar un nombre de usuario mientras se escribe. */
export type UsernameCheck = { status: "invalid" | "available" | "taken" | "current"; message: string };

/** Lo que se pierde al borrar la cuenta (Ajustes → Borrar cuenta). */
export type DeletionImpact = {
  characters: number;
  /** Campañas que dirige: se borran, y los personajes de sus `players` jugadores se quedan sin campaña. */
  ownedCampaigns: { id: string; name: string; players: number }[];
  memberCampaigns: number;
  books: number;
  friends: number;
};

/** «1 personaje», «3 personajes». */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
