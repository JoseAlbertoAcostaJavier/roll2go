import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_TILES, DEFAULT_PANEL, GENERAL_TILES, PANEL_WIDTH, clampWidth, compendiumHint, compendiumSuggestions,
  groupConversations, modeLabel, parsePanelSize, refCountLabel, refDetailLabel, scopeFromLink, type ConversationRow,
} from "@/lib/shared/assistantPanel";
import { emptyStateFor, requestContextOf, scopeKey, suggestionsFor, type AssistantScope } from "@/lib/shared/assistant";

// Presentación del panel del Asistente de Rol (revisión frente a la propuesta y sus diseños)

const sheet: AssistantScope = { mode: "character", stage: "sheet", characterId: "b1", systemId: "dnd-2024", title: "Boris" };
const creation: AssistantScope = { mode: "character", stage: "creation", systemId: "dnd-2024", title: "Nuevo", step: "caracteristicas" };
const dm: AssistantScope = { mode: "campaign", campaignId: "c1", systemId: "dnd-2024", title: "Strahd", role: "dm" };
const player: AssistantScope = { ...dm, role: "player" };

describe("modos y estado vacío", () => {
  it("la cabecera dice el modo activo", () => {
    expect(modeLabel(null)).toBe("Asistente general");
    expect(modeLabel(creation)).toBe("Creación de personaje");
    expect(modeLabel(sheet)).toBe("Ficha de personaje");
    expect(modeLabel({ ...sheet, stage: "level-up" })).toBe("Subida de nivel");
    expect(modeLabel(dm)).toBe("Modo director");
    expect(modeLabel(player)).toBe("Modo jugador");
  });

  it("estado vacío y sugerencias de las imágenes (98, 99, 100 y 101)", () => {
    expect(emptyStateFor(null).title).toBe("¿En qué puedo ayudarte?");
    expect(emptyStateFor(creation).title).toBe("Construye tu personaje");
    expect(suggestionsFor(null)).toEqual(["¿Cómo funciona el combate?", "¿Qué clase es mejor para principiantes?", "Ayúdame a preparar una partida"]);
    expect(suggestionsFor(creation)).toEqual(["¿Cómo reparto mis características?", "¿Qué método de generación me recomiendas?"]);
    // Cuatro consultas por rol; las de dirección no se ofrecen al jugador
    expect(suggestionsFor(dm)).toHaveLength(4);
    expect(suggestionsFor(player)).toHaveLength(4);
    expect(suggestionsFor(player)).not.toContain("Analiza las capacidades del grupo");
  });
});

describe("conversación por borrador del creador", () => {
  it("dos borradores del mismo sistema no comparten conversación y el id viaja en la petición", () => {
    const a = { ...creation, draftId: "d1" } as AssistantScope;
    const b = { ...creation, draftId: "d2" } as AssistantScope;
    expect(scopeKey(a)).toBe("creation:dnd-2024::d1");
    expect(scopeKey(a)).not.toBe(scopeKey(b));
    expect(scopeKey(creation)).toBe("creation:dnd-2024:");
    expect(requestContextOf(a, null)).toMatchObject({ mode: "character", stage: "creation", draftId: "d1" });
  });
});

describe("vincular en el modo general", () => {
  it("un personaje vinculado es su ficha: bloquea su sistema y pide el contexto por id", () => {
    const s = scopeFromLink({ character: { id: "b9", name: "Aria", systemId: "dnd-2024", summary: "Elfa · Maga · Nivel 3", portraitUrl: null } });
    expect(s).toMatchObject({ mode: "character", stage: "sheet", characterId: "b9", systemId: "dnd-2024", linked: true });
    expect(requestContextOf(s, "pf2")).toEqual({ mode: "character", stage: "sheet", characterId: "b9" });
    expect(scopeKey(s)).toBe("character:b9");
  });

  it("una campaña vinculada manda solo su id: el rol lo decide el servidor", () => {
    const s = scopeFromLink({ campaign: { id: "c9", name: "Strahd", systemId: "dnd-2024", role: "dm", imageUrl: "/api/images/x" } });
    expect(s).toMatchObject({ mode: "campaign", campaignId: "c9", role: "dm", imageUrl: "/api/images/x", linked: true });
    expect(requestContextOf(s, null)).toEqual({ mode: "campaign", campaignId: "c9" });
  });
});

describe("referencias", () => {
  it("detalle de la tarjeta y recuento", () => {
    expect(refDetailLabel("spell", "XPHB", 1)).toBe("Conjuro de nivel 1 · XPHB");
    expect(refDetailLabel("spell", "XPHB", 0)).toBe("Truco · XPHB");
    expect(refDetailLabel("feat", "XPHB")).toBe("Dote · XPHB");
    expect(refDetailLabel("rara", "")).toBe("Entrada");
    expect(refCountLabel(1)).toBe("1 referencia del compendio");
    expect(refCountLabel(3)).toBe("3 referencias del compendio");
  });
});

describe("historial agrupado", () => {
  const row = (key: string, group: ConversationRow["group"], title: string, detail: string): ConversationRow => ({
    key, group, kind: "", title, detail, href: null, systemId: "dnd-2024", messages: 2, updatedAt: "2026-11-29T10:00:00Z",
  });
  const rows = [
    row("general:dnd-2024", "general", "D&D 5.5 (2024)", "Sin personaje ni campaña"),
    row("character:b1", "character", "Optimización de Boris", "Guerrero · D&D 5.5 (2024)"),
    row("campaign:c1", "campaign", "Curse of Strahd", "D&D 5.5 (2024) · Director"),
  ];

  it("Personajes, Campañas y Generales, en ese orden", () => {
    expect(groupConversations(rows).map((g) => [g.label, g.rows.length])).toEqual([["Personajes", 1], ["Campañas", 1], ["Generales", 1]]);
  });

  it("el buscador mira título y subtítulo, sin tildes ni mayúsculas, y quita los grupos vacíos", () => {
    expect(groupConversations(rows, "DIRECTOR").map((g) => g.id)).toEqual(["campaign"]);
    expect(groupConversations(rows, "optimizacion").map((g) => g.id)).toEqual(["character"]);
    expect(groupConversations(rows, "nada que ver")).toEqual([]);
  });
});

describe("rediseño del panel", () => {
  const ids = ["dnd-2024", "pf2"];

  it("detecta el sistema y la entrada del compendio que se está viendo", () => {
    expect(compendiumHint("/systems/dnd-2024", ids)).toEqual({ systemId: "dnd-2024" });
    expect(compendiumHint("/systems/dnd-2024/species/tiefling", ids)).toEqual({ systemId: "dnd-2024", kind: "species", name: "Tiefling" });
    expect(compendiumHint("/systems/dnd-2024/classes/mago", ids)).toMatchObject({ kind: "class", name: "Mago" });
    expect(compendiumHint("/systems/inventado/species/x", ids)).toBeNull();
    expect(compendiumHint("/characters", ids)).toBeNull();
    expect(compendiumHint(null, ids)).toBeNull();
  });

  it("sugerencias de la entrada: especies y clases con nombre; nada más", () => {
    expect(compendiumSuggestions({ systemId: "dnd-2024", kind: "species", name: "Aasimar" })[0]).toBe("¿Qué clases combinan bien con Aasimar?");
    expect(compendiumSuggestions({ systemId: "dnd-2024", kind: "class", name: "Mago" })).toHaveLength(2);
    expect(compendiumSuggestions({ systemId: "dnd-2024" })).toEqual([]);
    expect(compendiumSuggestions(null)).toEqual([]);
  });

  it("tarjetas de inicio: cuatro en general y por rol, cada una con su pregunta", () => {
    expect(GENERAL_TILES.map((t) => t.title)).toEqual(["Reglas de juego", "Personajes", "Encuentros", "Roll2Go"]);
    for (const tiles of [CAMPAIGN_TILES.dm, CAMPAIGN_TILES.player]) {
      expect(tiles).toHaveLength(4);
      expect(tiles.every((t) => t.question.length > 5)).toBe(true);
    }
  });

  it("tamaño del panel guardado: valores no válidos vuelven a los de por defecto y el ancho se acota", () => {
    expect(parsePanelSize(null)).toEqual(DEFAULT_PANEL);
    expect(parsePanelSize("{roto")).toEqual(DEFAULT_PANEL);
    expect(parsePanelSize(JSON.stringify({ mode: "expanded", width: 500 }))).toEqual({ mode: "expanded", width: 500 });
    expect(parsePanelSize(JSON.stringify({ mode: "gigante", width: 5000 }))).toEqual({ mode: "floating", width: PANEL_WIDTH.max });
    expect(clampWidth(10)).toBe(PANEL_WIDTH.min);
  });
});
