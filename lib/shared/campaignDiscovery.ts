// Contrato del futuro buscador de campañas (Explorar › Campañas). Aún no hay campos en `Campaign` ni pantalla: este
// módulo fija las reglas para que, cuando se añadan, el servidor y la interfaz decidan lo mismo. Ver
// docs/explorar-y-biblioteca.md.

/** Quién puede encontrar una campaña. Por defecto, privada: ninguna campaña existente se publica sola. */
export type CampaignListing = "private" | "unlisted" | "public";
export const CAMPAIGN_LISTINGS: { id: CampaignListing; label: string; hint: string }[] = [
  { id: "private", label: "Privada", hint: "Solo la ven sus miembros y quien tenga una invitación." },
  { id: "unlisted", label: "No listada", hint: "Accesible con el enlace de invitación, pero no aparece en Explorar." },
  { id: "public", label: "Pública", hint: "Puede aparecer en Explorar si además busca jugadores." },
];
export const DEFAULT_LISTING: CampaignListing = "private";

/** «Busco jugadores»: propiedad de la campaña (distinta de «Busco grupo», que es del jugador). */
export type Recruitment = {
  open: boolean;
  /** Plazas de jugador en total (sin contar al DM); null si el DM no fija un máximo. */
  maxPlayers: number | null;
  mode: "online" | "presencial" | "mixta";
  language: string;
  experience: "principiantes" | "intermedio" | "avanzado" | "todos";
  format: "campaña" | "one-shot";
};

export type DiscoverableCampaign = {
  listing: CampaignListing;
  recruitment: Recruitment | null;
  /** Jugadores actuales (sin el DM). */
  players: number;
};

const isListing = (v: unknown): v is CampaignListing => v === "private" || v === "unlisted" || v === "public";
/** Valor guardado o recibido: lo que no sea válido (o falte, en campañas antiguas) vale «privada». */
export const listingOf = (raw: unknown): CampaignListing => (isListing(raw) ? raw : DEFAULT_LISTING);

/** Plazas libres; null si no hay máximo. Nunca negativas (pueden sobrar jugadores si el DM baja el máximo). */
export function freeSeats(c: Pick<DiscoverableCampaign, "recruitment" | "players">): number | null {
  const max = c.recruitment?.maxPlayers;
  if (max == null) return null;
  return Math.max(0, max - c.players);
}

/* Aparece en Explorar solo si el DM la ha hecho pública Y tiene el reclutamiento abierto Y quedan plazas (o no hay
   máximo). Las tres condiciones son decisiones expresas del DM: ninguna se activa por defecto. */
export function isDiscoverable(c: DiscoverableCampaign): boolean {
  if (c.listing !== "public" || !c.recruitment?.open) return false;
  const free = freeSeats(c);
  return free === null || free > 0;
}
