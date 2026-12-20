import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";

const USER = "a00000000000000000000001";
const OLD_IMG = "d00000000000000000000001";
const NEW_IMG = "d00000000000000000000002";
const HASH = bcrypt.hashSync("secreto123", 4);

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const state = vi.hoisted(() => ({ mailFails: false, deleted: [] as string[], forgotten: [] as string[] }));

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["User", "CampaignImage", "Character", "Campaign", "Book", "Friendship"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
vi.mock("@/lib/server/notifications/mail", () => ({
  sendVerificationEmail: async () => {
    if (state.mailFails) throw new Error("smtp");
  },
}));
vi.mock("@/lib/server/auth/ban", () => ({
  forgetBan: (id: string) => void state.forgotten.push(id),
  sessionsValidNow: () => new Date(Math.floor(Date.now() / 1000) * 1000),
}));
vi.mock("@/lib/server/account/accountCleanup", () => ({ deleteUserData: async (id: string) => void state.deleted.push(id) }));
vi.mock("@/lib/server/campaigns/campaignInput", () => ({ storeImage: async () => NEW_IMG }));
vi.mock("@/lib/server/catalog/books", () => ({ officialBookIds: async (ids: string[]) => ids.filter((id) => id !== "ajeno") }));

const { updateAccount, deleteAccount, accountEmails, usernameAvailability, deletionImpact } = await import(
  "@/lib/server/account/settings"
);
const { updateProfile, setOwnedBooks, setLookingForGroup } = await import("@/lib/server/account/profile");
const { loadImage } = await import("@/lib/server/account/images");

beforeEach(() => {
  db.reset();
  state.mailFails = false;
  state.deleted = [];
  state.forgotten = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("cuenta", () => {
  it("nombre de usuario no válido (400) o en uso (409)", async () => {
    expect(await updateAccount(USER, "username", { username: "a b" })).toMatchObject({ ok: false, status: 400 });
    db.results["User.exists"] = { _id: "otro" };
    expect(await updateAccount(USER, "username", { username: "Ana_2" })).toEqual({
      ok: false, status: 409, error: "Ese nombre de usuario ya está en uso.",
    });
    db.results["User.exists"] = null;
    expect(await updateAccount(USER, "username", { username: "Ana_2" })).toEqual({ ok: true, username: "Ana_2" });
  });

  it("las preferencias de correo se guardan solo con true", async () => {
    expect(await updateAccount(USER, "notifications", { messages: true, social: "sí" })).toEqual({ ok: true });
    const set = (db.callsOf("User", "updateOne")[0][1] as { $set: { emailPrefs: Record<string, unknown> } }).$set;
    expect(set.emailPrefs).toMatchObject({ campaigns: false, messages: true, social: false, messagePreview: true });
  });

  it("el correo de mensajes puede no incluir el texto (solo si se desactiva explícitamente)", async () => {
    await updateAccount(USER, "notifications", { messages: true, messagePreview: false });
    const set = (db.callsOf("User", "updateOne")[0][1] as { $set: { emailPrefs: Record<string, unknown> } }).$set;
    expect(set.emailPrefs.messagePreview).toBe(false);
  });

  it("contraseña y correo exigen la contraseña actual", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", email: "ana@x.es", passwordHash: HASH };
    expect(await updateAccount(USER, "password", { currentPassword: "mal", newPassword: "nueva1234" })).toEqual({
      ok: false, status: 403, error: "La contraseña actual no es correcta.",
    });
    expect(await updateAccount(USER, "password", { currentPassword: "secreto123", newPassword: "nueva1234" })).toEqual({
      ok: true, sessionsClosed: true,
    });
  });

  it("la contraseña nueva sigue las reglas del registro: 72 bytes como mucho y nada de contraseñas muy usadas", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", email: "ana@x.es", passwordHash: HASH };
    // 37 caracteres pero 73 bytes: bcrypt ignoraría el último
    const long = await updateAccount(USER, "password", { currentPassword: "secreto123", newPassword: "é".repeat(36) + "A" });
    expect(long).toMatchObject({ ok: false, status: 400 });
    const common = await updateAccount(USER, "password", { currentPassword: "secreto123", newPassword: "password1" });
    expect(common).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("User", "updateOne")).toEqual([]);
  });

  it("cambiar la contraseña cierra las demás sesiones: guarda desde cuándo valen y olvida la caché", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", email: "ana@x.es", passwordHash: HASH };
    const before = Date.now();
    await updateAccount(USER, "password", { currentPassword: "secreto123", newPassword: "nueva1234" });
    const set = (db.callsOf("User", "updateOne")[0][1] as { $set: { sessionsValidFrom: Date; passwordHash: string } }).$set;
    expect(set.sessionsValidFrom.getTime()).toBeLessThanOrEqual(before);
    expect(set.sessionsValidFrom.getTime()).toBeGreaterThan(before - 1000);
    expect(set.sessionsValidFrom.getMilliseconds()).toBe(0); // un segundo exacto, como el `iat` de los tokens
    expect(state.forgotten).toEqual([USER]);
  });

  it("la contraseña nueva no puede ser la actual", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", email: "ana@x.es", passwordHash: HASH };
    expect(await updateAccount(USER, "password", { currentPassword: "secreto123", newPassword: "secreto123" })).toEqual({
      ok: false, status: 400, error: "La contraseña nueva es igual que la actual.",
    });
    expect(db.callsOf("User", "updateOne")).toHaveLength(0);
  });

  it("nombre de usuario en vivo: no válido, libre, el tuyo o de otro", async () => {
    expect(await usernameAvailability(USER, "a b")).toMatchObject({ status: "invalid" });
    db.results["User.findOne"] = null;
    expect(await usernameAvailability(USER, "Nuevo_1")).toEqual({ status: "available", message: "Disponible." });
    db.results["User.findOne"] = { _id: USER };
    expect(await usernameAvailability(USER, "ANA")).toMatchObject({ status: "current" });
    db.results["User.findOne"] = { _id: "otro" };
    expect(await usernameAvailability(USER, "luis")).toEqual({ status: "taken", message: "Ese nombre de usuario ya está en uso." });
    expect(db.callsOf("User", "findOne").at(-1)?.[0]).toEqual({ usernameLower: "luis" });
  });

  it("impacto del borrado: personajes, campañas que dirige con sus jugadores, campañas en las que juega, libros y amigos", async () => {
    db.results["Character.countDocuments"] = 3;
    db.results["Campaign.find"] = [{ _id: "k1", name: "La Marca", members: [USER, "j1", "j2"] }];
    db.results["Campaign.countDocuments"] = 2;
    db.results["Book.countDocuments"] = 1;
    db.results["Friendship.countDocuments"] = 4;
    expect(await deletionImpact(USER)).toEqual({
      characters: 3, ownedCampaigns: [{ id: "k1", name: "La Marca", players: 2 }], memberCampaigns: 2, books: 1, friends: 4,
    });
    expect(db.callsOf("Campaign", "countDocuments")[0][0]).toEqual({ members: USER, owner: { $ne: USER } });
  });

  it("cambiar el correo lo deja pendiente; si el correo no sale, se deshace (502)", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", email: "ana@x.es", passwordHash: HASH };
    db.results["User.exists"] = null;
    const body = { currentPassword: "secreto123", newEmail: "Nuevo@X.es" };
    expect(await updateAccount(USER, "email", body)).toEqual({ ok: true, pendingEmail: "nuevo@x.es" });
    state.mailFails = true;
    expect(await updateAccount(USER, "email", body)).toMatchObject({ ok: false, status: 502 });
    expect(db.callsOf("User", "updateOne").at(-1)?.[1]).toHaveProperty("$unset");
  });

  it("un dato repetido en la base de datos: 409", async () => {
    db.results["User.exists"] = null;
    db.results["User.updateOne"] = () => {
      throw Object.assign(new Error("dup"), { code: 11000 });
    };
    expect(await updateAccount(USER, "username", { username: "Ana_2" })).toEqual({ ok: false, status: 409, error: "Ese dato ya está en uso." });
  });

  it("borrar la cuenta exige la contraseña y el nombre exacto", async () => {
    db.results["User.findById"] = { _id: USER, username: "Ana", passwordHash: HASH };
    expect(await deleteAccount(USER, "mal", "Ana")).toMatchObject({ status: 403 });
    expect(await deleteAccount(USER, "secreto123", "ana")).toEqual({
      ok: false, status: 400, error: "El nombre de usuario escrito no coincide.",
    });
    expect(await deleteAccount(USER, "secreto123", " Ana ")).toEqual({ ok: true });
    expect(state.deleted).toEqual([USER]);
  });

  it("correo y correo pendiente para la página de la cuenta", async () => {
    db.results["User.findById"] = null;
    expect(await accountEmails(USER)).toEqual({ email: "", pendingEmail: null });
  });
});

describe("perfil", () => {
  const fields = { displayName: "Ana", pronouns: "", location: "", bio: "" };

  it("sin cuenta: 401", async () => {
    db.results["User.findById"] = null;
    expect(await updateProfile(USER, fields, undefined, false)).toEqual({ ok: false, status: 401, error: "Inicia sesión." });
  });

  it("una foto nueva sustituye a la antigua, que se borra después", async () => {
    db.results["User.findById"] = { _id: USER, avatarId: OLD_IMG };
    expect(await updateProfile(USER, fields, { data: Buffer.from("x"), contentType: "image/png" }, false)).toEqual({ ok: true });
    expect(db.callsOf("User", "updateOne")[0][1]).toEqual({
      $set: { displayName: "Ana", displayNameLower: "ana", pronouns: "", location: "", bio: "", avatarId: NEW_IMG },
    });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: OLD_IMG }]]);
  });

  it("si no se puede guardar, se borra la foto nueva", async () => {
    db.results["User.findById"] = { _id: USER };
    db.results["User.updateOne"] = () => {
      throw new Error("db");
    };
    expect(await updateProfile(USER, fields, { data: Buffer.from("x"), contentType: "image/png" }, false)).toMatchObject({
      status: 500,
    });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: NEW_IMG }]]);
  });

  it("portada propia: una imagen nueva (GIF) sustituye a la anterior, que se borra después", async () => {
    db.results["User.findById"] = { _id: USER, bannerImageId: OLD_IMG };
    const gif = { data: Buffer.from("GIF89a"), contentType: "image/gif", animated: true };
    expect(await updateProfile(USER, { ...fields, banner: "custom" }, undefined, false, { image: gif })).toEqual({ ok: true });
    expect(db.callsOf("User", "updateOne")[0][1]).toMatchObject({ $set: { banner: "custom", bannerImageId: NEW_IMG, bannerAnimated: true } });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: OLD_IMG }]]);
  });

  it("portada propia: no se puede elegir sin imagen, ni quitándola", async () => {
    db.results["User.findById"] = { _id: USER };
    expect(await updateProfile(USER, { ...fields, banner: "custom" }, undefined, false)).toMatchObject({ ok: false, status: 400 });
    db.results["User.findById"] = { _id: USER, bannerImageId: OLD_IMG };
    expect(await updateProfile(USER, { ...fields, banner: "custom" }, undefined, false, { remove: true })).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("User", "updateOne")).toEqual([]);
  });

  it("destacados: se guardan si todos son personajes suyos (no PNJ)", async () => {
    const ids = ["c00000000000000000000001", "c00000000000000000000002"];
    db.results["User.findById"] = { _id: USER };
    db.results["Character.countDocuments"] = 2;
    expect(await updateProfile(USER, { ...fields, featuredCharacters: ids }, undefined, false)).toEqual({ ok: true });
    expect(db.callsOf("Character", "countDocuments")[0][0]).toEqual({ _id: { $in: ids }, owner: USER, status: { $ne: "npc" } });
    expect(db.callsOf("User", "updateOne")[0][1]).toMatchObject({ $set: { featuredCharacters: ids } });
  });

  it("destacados: con un personaje ajeno o PNJ no se guarda nada (400)", async () => {
    db.results["User.findById"] = { _id: USER };
    db.results["Character.countDocuments"] = 1;
    expect(await updateProfile(USER, { ...fields, featuredCharacters: ["c00000000000000000000001", "c00000000000000000000009"] }, undefined, false))
      .toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("User", "updateOne")).toEqual([]);
  });

  it("quitar la imagen propia la borra y desmarca la animación", async () => {
    db.results["User.findById"] = { _id: USER, bannerImageId: OLD_IMG };
    expect(await updateProfile(USER, { ...fields, banner: "rotate" }, undefined, false, { remove: true })).toEqual({ ok: true });
    expect(db.callsOf("User", "updateOne")[0][1]).toEqual({
      $set: { displayName: "Ana", displayNameLower: "ana", pronouns: "", location: "", bio: "", banner: "rotate", bannerAnimated: false },
      $unset: { bannerImageId: "" },
    });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: OLD_IMG }]]);
  });

  it("«Buscando grupo» desde Social solo cambia ese dato", async () => {
    await setLookingForGroup(USER, true);
    expect(db.callsOf("User", "updateOne")[0]).toEqual([{ _id: USER }, { $set: { lookingForGroup: true } }]);
  });

  it("solo se guardan libros oficiales", async () => {
    expect(await setOwnedBooks(USER, ["phb", "ajeno"])).toEqual(["phb"]);
    expect(db.callsOf("User", "updateOne")[0]).toEqual([{ _id: USER }, { $set: { ownedBooks: ["phb"] } }]);
  });

  it("una imagen con un id no válido o que no existe no se encuentra", async () => {
    expect(await loadImage("x")).toBeNull();
    db.results["CampaignImage.findById"] = null;
    expect(await loadImage(OLD_IMG)).toBeNull();
  });
});
