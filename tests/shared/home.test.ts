import { describe, expect, it } from "vitest";
import { homeActivity, homeIndicators } from "@/lib/shared/home";

const totals = { characters: 9, activeCharacters: 8, drafts: 3, campaigns: 2, dmCampaigns: 2 };

describe("homeIndicators", () => {
  it("cada indicador lleva a su sección", () => {
    expect(homeIndicators(totals)).toEqual([
      { key: "characters", label: "8 personajes activos", href: "/characters" },
      { key: "drafts", label: "3 borradores", href: "/characters#drafts-title" },
      { key: "campaigns", label: "2 campañas · diriges 2", href: "/campaigns" },
    ]);
  });

  it("singular, sin los que están a cero y sin «diriges» si no diriges ninguna", () => {
    expect(homeIndicators({ characters: 1, activeCharacters: 1, drafts: 0, campaigns: 1, dmCampaigns: 0 }).map((i) => i.label)).toEqual([
      "1 personaje activo",
      "1 campaña",
    ]);
    expect(homeIndicators({ characters: 0, activeCharacters: 0, drafts: 1, campaigns: 0, dmCampaigns: 0 }).map((i) => i.label)).toEqual([
      "0 personajes activos",
      "1 borrador",
    ]);
  });
});

describe("homeActivity", () => {
  const note = (id: string, read: boolean) => ({ id, read, type: "x", createdAt: "", text: "", href: "/", actor: null });
  const quiet = {
    invites: [],
    friendRequests: 0,
    messages: { unread: 0, conversations: [] },
    notifications: { unread: 0, items: [note("a", true), note("b", true)] },
  };

  it("sin nada pendiente está «al día», aunque haya avisos ya leídos", () => {
    expect(homeActivity(quiet)).toEqual({ news: [], count: 0, empty: true });
  });

  it("cuenta invitaciones, solicitudes, conversaciones y avisos sin leer", () => {
    const a = homeActivity({
      invites: [{ id: "i", campaignName: "C", systemName: "S", inviter: null }],
      friendRequests: 2,
      messages: { unread: 5, conversations: [{ pair: "p", username: "ana", displayName: "Ana", avatarUrl: null, mine: false, preview: "", unread: 5, at: "" }] },
      notifications: { unread: 1, items: [note("a", true), note("b", false)] },
    });
    expect(a.count).toBe(5);
    expect(a.empty).toBe(false);
    expect(a.news.map((n) => n.id)).toEqual(["b"]);
  });
});
