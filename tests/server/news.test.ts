import { beforeEach, describe, expect, it, vi } from "vitest";

const ADMIN = "a00000000000000000000001";
const POST = "b00000000000000000000001";
const U1 = "c00000000000000000000001";
const U2 = "c00000000000000000000002";
const U3 = "c00000000000000000000003";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["User", "Notification", "NewsPost", "CampaignImage"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}

const { sendNewsNotification, saveNews, setNewsStatus, getNewsArticle, listPublicNews } = await import(
  "@/lib/server/news/news"
);

const published = (extra: Record<string, unknown> = {}) => ({
  _id: POST,
  title: "Mejoras en el creador",
  body: "[b]Novedades[/b]",
  summary: "",
  status: "published",
  showInNews: true,
  notify: true,
  notification: { startedAt: null, sentAt: null, sent: 0 },
  createdAt: new Date("2026-11-01"),
  updatedAt: new Date("2026-11-01"),
  publishedAt: new Date("2026-11-02"),
  ...extra,
});

beforeEach(() => {
  db.reset();
  db.results["User.find"] = [{ _id: U1 }, { _id: U2 }, { _id: U3 }];
});

describe("envío del aviso de una publicación", () => {
  it("envía una notificación por usuario verificado, enlazada a la publicación", async () => {
    db.results["NewsPost.findById"] = published();
    db.results["NewsPost.updateOne"] = { modifiedCount: 1 };
    db.results["Notification.find"] = [];
    db.results["Notification.countDocuments"] = 3;
    const r = await sendNewsNotification(POST);
    expect(r).toEqual({ ok: true, outcome: { sent: 3, total: 3 } });
    const [docs] = db.callsOf("Notification", "insertMany")[0] as [Record<string, unknown>[]];
    expect(docs.map((d) => d.user)).toEqual([U1, U2, U3]);
    expect(docs[0]).toMatchObject({ type: "system", news: POST, text: "Nueva publicación de Roll2Go: Mejoras en el creador" });
  });

  it("si ya se envió, no vuelve a enviar (editar no notifica otra vez)", async () => {
    db.results["NewsPost.findById"] = published({ notification: { startedAt: new Date(), sentAt: new Date(), sent: 3 } });
    const r = await sendNewsNotification(POST);
    expect(r).toEqual({ ok: true, outcome: { skipped: "already-sent" } });
    expect(db.callsOf("Notification", "insertMany")).toEqual([]);
    expect(db.callsOf("NewsPost", "updateOne")).toEqual([]);
  });

  it("si otra petición ganó la reserva, esta no envía nada", async () => {
    db.results["NewsPost.findById"] = published();
    db.results["NewsPost.updateOne"] = { modifiedCount: 0 };
    const r = await sendNewsNotification(POST);
    expect(r).toEqual({ ok: true, outcome: { skipped: "in-progress" } });
    expect(db.callsOf("Notification", "insertMany")).toEqual([]);
    // La reserva exige que no esté enviada ni en marcha
    expect(db.callsOf("NewsPost", "updateOne")[0][0]).toMatchObject({ _id: POST, "notification.sentAt": null });
  });

  it("al reanudar un envío interrumpido, se salta a quien ya la tiene", async () => {
    db.results["NewsPost.findById"] = published();
    db.results["NewsPost.updateOne"] = { modifiedCount: 1 };
    db.results["Notification.find"] = [{ user: U1 }, { user: U2 }];
    db.results["Notification.countDocuments"] = 3;
    const r = await sendNewsNotification(POST);
    expect(r).toEqual({ ok: true, outcome: { sent: 1, total: 3 } });
    const [docs] = db.callsOf("Notification", "insertMany")[0] as [Record<string, unknown>[]];
    expect(docs.map((d) => d.user)).toEqual([U3]);
  });

  it("si falla a medias, libera la reserva para poder reanudar", async () => {
    db.results["NewsPost.findById"] = published();
    db.results["NewsPost.updateOne"] = { modifiedCount: 1 };
    db.results["Notification.find"] = [];
    db.results["Notification.insertMany"] = () => {
      throw new Error("red");
    };
    const r = await sendNewsNotification(POST);
    expect(r).toMatchObject({ ok: false, status: 500 });
    const release = db.callsOf("NewsPost", "updateOne").at(-1)!;
    expect(release[1]).toEqual({ $set: { "notification.startedAt": null } });
  });
});

describe("publicar y guardar", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };

  it("publicar solo en Noticias no envía notificaciones", async () => {
    db.results["NewsPost.create"] = { _id: POST };
    const r = await saveNews(
      ADMIN,
      null,
      form({ title: "Hola", body: "Texto", showInNews: "true", notify: "false", intent: "publish" }),
    );
    expect(r).toEqual({ ok: true, id: POST, status: "published" });
    expect(db.callsOf("NewsPost", "create")[0][0]).toMatchObject({ status: "published", author: ADMIN, notify: false });
    expect(db.callsOf("Notification", "insertMany")).toEqual([]);
  });

  it("guardar un borrador no exige contenido ni canal, y no envía nada", async () => {
    db.results["NewsPost.create"] = { _id: POST };
    const r = await saveNews(ADMIN, null, form({ title: "Idea", notify: "true", intent: "draft" }));
    expect(r).toEqual({ ok: true, id: POST, status: "draft" });
    expect(db.callsOf("Notification", "insertMany")).toEqual([]);
  });

  it("editar una ya enviada no permite quitar el aviso ni lo repite", async () => {
    db.results["NewsPost.findById"] = published({ notification: { startedAt: new Date(), sentAt: new Date(), sent: 3 } });
    db.results["NewsPost.updateOne"] = { modifiedCount: 1 };
    const r = await saveNews(ADMIN, POST, form({ title: "Título nuevo", body: "Texto", showInNews: "false", notify: "false" }));
    expect(r).toMatchObject({ ok: true, notified: { skipped: "already-sent" } });
    expect(db.callsOf("NewsPost", "updateOne")[0][1]).toMatchObject({ $set: { notify: true, title: "Título nuevo" } });
    expect(db.callsOf("Notification", "insertMany")).toEqual([]);
  });

  it("publicar sin canal ni contenido devuelve los errores", async () => {
    const r = await saveNews(ADMIN, null, form({ title: "Hola", intent: "publish" }));
    expect(r).toMatchObject({ ok: false, status: 400, errors: { body: expect.any(String), channels: expect.any(String) } });
  });

  it("retirar del listado público la archiva", async () => {
    db.results["NewsPost.findById"] = published();
    expect(await setNewsStatus(POST, "archive")).toEqual({ ok: true, id: POST, status: "archived" });
    expect(db.callsOf("NewsPost", "updateOne")[0][1]).toEqual({ $set: { status: "archived" } });
  });
});

describe("lectura pública", () => {
  it("un visitante no ve un borrador; el administrador sí (vista previa)", async () => {
    db.results["NewsPost.findById"] = published({ status: "draft" });
    expect(await getNewsArticle(POST, null)).toBeNull();
    expect(await getNewsArticle(POST, { role: "user" })).toBeNull();
    expect(await getNewsArticle(POST, { role: "admin" })).toMatchObject({ id: POST, status: "draft" });
  });

  it("el listado público solo pide publicadas y visibles, y genera el extracto", async () => {
    db.results["NewsPost.find"] = [published()];
    const items = await listPublicNews(6);
    expect(db.callsOf("NewsPost", "find")[0][0]).toEqual({ status: "published", showInNews: true });
    expect(items[0]).toMatchObject({ id: POST, excerpt: "Novedades", coverUrl: null });
  });
});
