import { describe, expect, it, vi } from "vitest";

// El módulo importa los modelos para sus accesos reales; aquí se usan accesos falsos inyectados
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/Character", () => ({ Character: {} }));
vi.mock("@/lib/server/campaigns/campaignContext", () => ({ loadCampaignContext: async () => null }));
vi.mock("@/lib/server/characters/characterAccess", () => ({ loadCharacterFor: async () => null }));
vi.mock("@/lib/server/catalog/catalog", () => ({ getEntries: async () => [], usableBooks: async () => [] }));

const { CONTEXT_ERRORS, parseRequestContext, resolveAssistantContext } = await import("@/lib/server/chat/assistantContext");
type Deps = Parameters<typeof resolveAssistantContext>[2];

const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const MEMBER = "a00000000000000000000003";
const STRANGER = "a00000000000000000000004";
const CAMPAIGN = "c00000000000000000000001";
const OTHER_CAMPAIGN = "c00000000000000000000002";
const CHAR = "b00000000000000000000001";
const PENDING_CHAR = "b00000000000000000000002";
const LONE_CHAR = "b00000000000000000000003";

// Campaña de D&D 2024 con DM y dos jugadores; contexto con notas del DM solo para el DM
const campaignOf = (userId: string) =>
  [OWNER, DM, MEMBER].includes(userId)
    ? { systemId: "dnd-2024", isDm: userId === DM, context: userId === DM ? "<notas_del_dm>secreto</notas_del_dm>" : "<resumen>x</resumen>" }
    : null;

const characters: Record<string, { owner: string; systemId: string; name: string; campaign: string | null; campaignStatus?: string | null }> = {
  [CHAR]: { owner: OWNER, systemId: "dnd-2024", name: "Aria", campaign: CAMPAIGN, campaignStatus: "approved" },
  [PENDING_CHAR]: { owner: OWNER, systemId: "dnd-2024", name: "Bram", campaign: CAMPAIGN, campaignStatus: "pending" },
  [LONE_CHAR]: { owner: OWNER, systemId: "dnd-2024", name: "Cora", campaign: null },
};

// Ficha y borrador: se anota con qué se pidieron (la campaña del borrador decide sus libros)
const snapshots = { draftCampaign: [] as (string | undefined)[] };
const deps: Deps = {
  findCharacter: async (id) => characters[id] ?? null,
  loadCampaign: async (userId, campaignId) => (campaignId === CAMPAIGN ? campaignOf(userId) : null),
  characterSnapshot: async (_userId, id, name, stage) => ({
    text: `<personaje>${name} ${id}</personaje>`,
    profile: { classes: [{ names: ["Guerrero"], level: 2 }], ...(stage === "level-up" ? { levelUp: true } : {}) },
  }),
  draftSnapshot: async (_userId, _systemId, campaignId, draft) => {
    snapshots.draftCampaign.push(campaignId);
    return { text: `<personaje estado="borrador">${draft.name}</personaje>`, profile: { classes: [] } };
  },
};

const resolve = (body: Record<string, unknown>, userId: string | null) => {
  const req = parseRequestContext(body);
  if (!req) throw new Error("petición no válida");
  return resolveAssistantContext(req, userId, deps);
};

describe("parseRequestContext", () => {
  it("sin modo es el modo general (clientes anteriores)", () => {
    expect(parseRequestContext({ systemId: "dnd-2024" })).toEqual({ mode: "general", systemId: "dnd-2024" });
  });

  it("rechaza un modo o una etapa inventados", () => {
    expect(parseRequestContext({ mode: "admin" })).toBeNull();
    expect(parseRequestContext({ mode: "character", stage: "god" })).toBeNull();
    expect(parseRequestContext({ mode: "character" })).toBeNull();
  });

  it("ignora isDm, ownerId y permisos del cliente", () => {
    const req = parseRequestContext({ mode: "campaign", campaignId: CAMPAIGN, isDm: true, ownerId: DM, permissions: { all: true } });
    expect(req).toEqual({ mode: "campaign", campaignId: CAMPAIGN });
  });

  it("solo acepta pasos del creador conocidos", () => {
    expect(parseRequestContext({ mode: "character", stage: "creation", step: "clase" })?.step).toBe("clase");
    expect(parseRequestContext({ mode: "character", stage: "creation", step: "<script>" })?.step).toBeUndefined();
  });
});

describe("resolveAssistantContext: modo general", () => {
  it("usa el sistema elegido, sin campaña aunque se mande una", async () => {
    const r = await resolve({ mode: "general", systemId: "pf2", campaignId: CAMPAIGN }, MEMBER);
    expect(r).toMatchObject({ ok: true, context: { mode: "general", systemId: "pf2", locked: false, isDm: false } });
    expect(r.ok && r.context.campaign).toBeUndefined();
  });

  it("sin sistema válido pide elegirlo", async () => {
    expect(await resolve({ mode: "general", systemId: "inventado" }, null)).toEqual({ ok: false, status: 400, error: CONTEXT_ERRORS.noSystem });
  });

  it("sin sistema se puede preguntar en el modo general (dudas de rol o de Roll2Go), sin sistema efectivo", async () => {
    expect(await resolve({ mode: "general" }, null)).toEqual({
      ok: true, context: { mode: "general", systemId: "", systemName: "", locked: false, isDm: false },
    });
  });
});

describe("resolveAssistantContext: campaña", () => {
  it("el DM la usa con su rol y sus datos; el sistema es el de la campaña, no el del cliente", async () => {
    const r = await resolve({ mode: "campaign", campaignId: CAMPAIGN, systemId: "pf2" }, DM);
    expect(r).toMatchObject({ ok: true, context: { mode: "campaign", systemId: "dnd-2024", locked: true, isDm: true, campaignId: CAMPAIGN } });
  });

  it("un jugador la usa como jugador aunque mande isDm", async () => {
    const r = await resolve({ mode: "campaign", campaignId: CAMPAIGN, isDm: true }, MEMBER);
    expect(r).toMatchObject({ ok: true, context: { isDm: false } });
    expect(r.ok && r.context.campaign?.context).not.toContain("notas_del_dm");
  });

  it("ajena, inexistente o con id manipulado: el mismo 404 sin datos", async () => {
    const expected = { ok: false, status: 404, error: CONTEXT_ERRORS.notFound };
    expect(await resolve({ mode: "campaign", campaignId: CAMPAIGN }, STRANGER)).toEqual(expected);
    expect(await resolve({ mode: "campaign", campaignId: OTHER_CAMPAIGN }, DM)).toEqual(expected);
    expect(await resolve({ mode: "campaign", campaignId: "../../admin" }, DM)).toEqual(expected);
    expect(await resolve({ mode: "campaign", campaignId: { $ne: null } }, DM)).toEqual(expected);
  });

  it("sin sesión pide iniciarla", async () => {
    expect(await resolve({ mode: "campaign", campaignId: CAMPAIGN }, null)).toMatchObject({ ok: false, status: 401 });
  });
});

describe("resolveAssistantContext: personaje", () => {
  it("el dueño lo usa en todas las etapas, con el sistema del personaje y las reglas de su campaña", async () => {
    for (const stage of ["sheet", "edition", "level-up"]) {
      const r = await resolve({ mode: "character", stage, characterId: CHAR, systemId: "pf2" }, OWNER);
      expect(r).toMatchObject({
        ok: true,
        context: { mode: "character", systemId: "dnd-2024", locked: true, isDm: false, campaignId: CAMPAIGN, character: { id: CHAR, name: "Aria", stage, draft: false } },
      });
    }
  });

  it("un miembro de su campaña ve la ficha, pero no edita ni sube de nivel", async () => {
    expect(await resolve({ mode: "character", stage: "sheet", characterId: CHAR }, MEMBER)).toMatchObject({ ok: true });
    expect(await resolve({ mode: "character", stage: "edition", characterId: CHAR }, MEMBER)).toMatchObject({ ok: false, status: 404 });
    expect(await resolve({ mode: "character", stage: "level-up", characterId: CHAR }, MEMBER)).toMatchObject({ ok: false, status: 404 });
  });

  it("el DM ve la ficha con su rol de DM, decidido por el servidor", async () => {
    expect(await resolve({ mode: "character", stage: "sheet", characterId: CHAR }, DM)).toMatchObject({ ok: true, context: { isDm: true } });
  });

  it("pendiente de aprobación: lo ve el DM, no otro jugador, y no aplica las reglas de la campaña", async () => {
    expect(await resolve({ mode: "character", stage: "sheet", characterId: PENDING_CHAR }, DM)).toMatchObject({ ok: true });
    expect(await resolve({ mode: "character", stage: "sheet", characterId: PENDING_CHAR }, MEMBER)).toMatchObject({ ok: false, status: 404 });
    const own = await resolve({ mode: "character", stage: "sheet", characterId: PENDING_CHAR }, OWNER);
    expect(own.ok && own.context.campaign).toBeUndefined();
  });

  it("ajeno, inexistente o manipulado: el mismo 404", async () => {
    const expected = { ok: false, status: 404, error: CONTEXT_ERRORS.notFound };
    expect(await resolve({ mode: "character", stage: "sheet", characterId: CHAR }, STRANGER)).toEqual(expected);
    expect(await resolve({ mode: "character", stage: "sheet", characterId: LONE_CHAR }, MEMBER)).toEqual(expected);
    expect(await resolve({ mode: "character", stage: "sheet", characterId: "b00000000000000000000009" }, OWNER)).toEqual(expected);
    expect(await resolve({ mode: "character", stage: "sheet", characterId: "nada" }, OWNER)).toEqual(expected);
    expect(await resolve({ mode: "character", stage: "sheet" }, OWNER)).toEqual(expected);
  });

  it("sin sesión pide iniciarla", async () => {
    expect(await resolve({ mode: "character", stage: "sheet", characterId: CHAR }, null)).toMatchObject({ ok: false, status: 401 });
  });
});

describe("resolveAssistantContext: creador", () => {
  it("sin campaña: el sistema pedido, si tiene creador; es un borrador con su paso", async () => {
    const r = await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", step: "clase" }, OWNER);
    expect(r).toMatchObject({ ok: true, context: { mode: "character", systemId: "dnd-2024", locked: true, character: { stage: "creation", stepLabel: "Clase", draft: true } } });
    expect(await resolve({ mode: "character", stage: "creation", systemId: "pf2" }, OWNER)).toMatchObject({ ok: false, status: 400 });
  });

  it("con campaña: hay que ser miembro, y manda el sistema de la campaña", async () => {
    const r = await resolve({ mode: "character", stage: "creation", systemId: "pf2", campaignId: CAMPAIGN }, MEMBER);
    expect(r).toMatchObject({ ok: true, context: { systemId: "dnd-2024", campaignId: CAMPAIGN } });
    expect(await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", campaignId: CAMPAIGN }, STRANGER)).toEqual({
      ok: false, status: 404, error: CONTEXT_ERRORS.notFound,
    });
  });

  it("no admite un id de personaje (aún no existe)", async () => {
    expect(await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", characterId: CHAR }, OWNER)).toMatchObject({ ok: false, status: 400 });
  });
});

describe("resolveAssistantContext: ficha, borrador y «Adaptar a campaña» (fase 2)", () => {
  it("la ficha guardada llega calculada por el servidor", async () => {
    const r = await resolve({ mode: "character", stage: "sheet", characterId: CHAR }, OWNER);
    expect(r.ok && r.context.character?.snapshot).toBe(`<personaje>Aria ${CHAR}</personaje>`);
    // Clases y niveles para filtrar el catálogo; en la subida de nivel, también el siguiente
    expect(r.ok && r.context.character?.profile).toEqual({ classes: [{ names: ["Guerrero"], level: 2 }] });
    const up = await resolve({ mode: "character", stage: "level-up", characterId: CHAR }, OWNER);
    expect(up.ok && up.context.character?.profile?.levelUp).toBe(true);
  });

  it("sin adaptación: sin datos ni libros de la campaña y marcado como teórico", async () => {
    const r = await resolve({ mode: "character", stage: "sheet", characterId: CHAR, adaptToCampaign: false }, OWNER);
    expect(r.ok && r.context.campaign).toBeUndefined();
    expect(r.ok && r.context.campaignId).toBeUndefined();
    expect(r.ok && r.context.character?.campaignOff).toBe(true);
  });

  it("un personaje sin campaña no se marca como teórico", async () => {
    const r = await resolve({ mode: "character", stage: "sheet", characterId: LONE_CHAR, adaptToCampaign: false }, OWNER);
    expect(r.ok && r.context.character?.campaignOff).toBeUndefined();
  });

  it("el borrador se valida y usa los libros de la campaña solo si se adapta", async () => {
    snapshots.draftCampaign.length = 0;
    const draft = { name: "Nueva", klass: { book: "xphb", key: "class:wizard|xphb" }, base: { str: 8 } };
    const on = await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", campaignId: CAMPAIGN, draft }, MEMBER);
    expect(on).toMatchObject({ ok: true, context: { campaignId: CAMPAIGN, character: { draft: true, name: "Nueva" } } });
    expect(on.ok && on.context.character?.snapshot).toContain("borrador");
    const off = await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", campaignId: CAMPAIGN, draft, adaptToCampaign: false }, MEMBER);
    expect(off.ok && off.context.campaign).toBeUndefined();
    expect(off.ok && off.context.character?.campaignOff).toBe(true);
    expect(snapshots.draftCampaign).toEqual([CAMPAIGN, undefined]);
  });

  it("un borrador demasiado grande o con forma rara se descarta (sin ficha), sin romper la pregunta", async () => {
    const huge = { name: "x", missing: Array.from({ length: 500 }, () => "a".repeat(30)) };
    const r = await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", draft: huge }, OWNER);
    expect(r).toMatchObject({ ok: true });
    expect(r.ok && r.context.character?.snapshot).toBeUndefined();
    const weird = await resolve({ mode: "character", stage: "creation", systemId: "dnd-2024", draft: [1, 2] }, OWNER);
    expect(weird.ok && weird.context.character?.snapshot).toBeUndefined();
  });

  it("el borrador solo se acepta en el creador", () => {
    expect(parseRequestContext({ mode: "character", stage: "sheet", characterId: CHAR, draft: { name: "x" } })?.draft).toBeUndefined();
  });
});
