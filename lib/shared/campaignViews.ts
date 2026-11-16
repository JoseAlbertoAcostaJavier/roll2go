// Tipos de datos que las páginas de campañas pasan a sus componentes (los componentes no importan código de servidor).

/** Tu personaje en una campaña, para la tarjeta del listado. */
export type MyCampaignCharacter = { id: string; name: string; summary: string; portraitUrl: string | null; pending: boolean };

/** Una fila de la vista «Grupo» (valores de mesa de un personaje). */
export type PartyRow = {
  id: string;
  name: string;
  portraitUrl: string | null;
  player: string | null;
  /** null: no se puede calcular (otro sistema o una ficha que no se puede leer). */
  stats: {
    level: number;
    hp: { current: number; max: number; temp: number };
    ac: number;
    passivePerception: number;
    passiveInsight: number;
    spellDc: number | null;
    speed: number;
    conditions: string[];
    exhaustion: number;
    inspiration: boolean;
  } | null;
};
