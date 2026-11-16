import { describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";

describe("modelo User en desarrollo", () => {
  it("si ya había un User compilado con un esquema antiguo, se recompila con el actual", async () => {
    // Lo que deja un `next dev` arrancado antes de añadir campos al esquema
    if (mongoose.models.User) mongoose.deleteModel("User");
    mongoose.model("User", new mongoose.Schema({ displayName: String }));
    expect(mongoose.models.User.schema.path("lookingForGroup")).toBeUndefined();

    vi.resetModules();
    const { User } = await import("@/lib/models/User");
    for (const path of ["lookingForGroup", "favoriteSystems", "playingSince", "privacy.characters", "banner"]) {
      expect(User.schema.path(path), path).toBeDefined();
    }
    // Y los valores llegan al documento (antes Mongoose los descartaba sin avisar)
    const doc = new User({ username: "x", usernameLower: "x", email: "x@x.x", passwordHash: "h", lookingForGroup: true, favoriteSystems: ["dnd-2024"], playingSince: 2015 });
    expect([doc.lookingForGroup, [...doc.favoriteSystems], doc.playingSince]).toEqual([true, ["dnd-2024"], 2015]);
  });

  it("con el mismo esquema reutiliza el modelo (cada parte del servidor lo importa; borrarlo dejaba el otro sin conexión)", async () => {
    vi.resetModules();
    const first = (await import("@/lib/models/User")).User;
    vi.resetModules();
    const second = (await import("@/lib/models/User")).User;
    expect(second).toBe(first);
  });
});
