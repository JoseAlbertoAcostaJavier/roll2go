import { beforeEach, describe, expect, it, vi } from "vitest";

// Borrar una cuenta no deja datos suyos: borradores de personajes ni respuestas a sesiones de campañas ajenas
const USER = "a00000000000000000000001";
const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

const MODELS = [
  "Campaign", "CampaignImage", "CampaignLogEntry", "HomebrewEntry", "Character", "CharacterDraft", "Friendship", "User",
  "Message", "Notification", "Block", "CampaignInvite", "ForumPost", "ForumReaction", "Book", "BookEntry",
  "AssistantConversation", "AssistantFeedback",
];
for (const name of MODELS) vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));

const { deleteUserData, deleteCampaignData } = await import("@/lib/server/account/accountCleanup");

beforeEach(() => {
  db.reset();
  for (const op of ["Campaign.find", "Character.find", "ForumPost.find", "Book.find"]) db.results[op] = [];
});

describe("borrado de la cuenta", () => {
  it("borra sus borradores de personajes", async () => {
    await deleteUserData(USER);
    expect(db.callsOf("CharacterDraft", "deleteMany")).toEqual([[{ owner: USER }]]);
  });

  it("borra su historial del Asistente de Rol", async () => {
    await deleteUserData(USER);
    expect(db.callsOf("AssistantConversation", "deleteMany")).toEqual([[{ user: USER }]]);
    // …y sus valoraciones 👍/👎
    expect(db.callsOf("AssistantFeedback", "deleteMany")).toEqual([[{ user: USER }]]);
  });

  it("borrar una campaña borra las conversaciones del Asistente de Rol que la usaban", async () => {
    await deleteCampaignData({ _id: "c1" });
    expect(db.callsOf("AssistantConversation", "deleteMany")).toEqual([[{ campaign: "c1" }]]);
  });

  it("quita su respuesta a la próxima sesión de cualquier campaña", async () => {
    await deleteUserData(USER);
    expect(db.callsOf("Campaign", "updateMany")).toContainEqual([
      { "nextSession.rsvp.user": USER },
      { $pull: { "nextSession.rsvp": { user: USER } } },
    ]);
  });

  it("la cuenta se borra la última, para poder repetir el borrado si algo falla", async () => {
    db.results["CharacterDraft.deleteMany"] = () => {
      throw new Error("caída");
    };
    await expect(deleteUserData(USER)).rejects.toThrow("caída");
    expect(db.callsOf("User", "deleteOne")).toEqual([]);
  });
});
