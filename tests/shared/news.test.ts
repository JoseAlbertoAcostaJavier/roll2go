import { describe, expect, it } from "vitest";
import {
  NOTIFY_STALE_MS,
  canReadNews,
  canWriteNews,
  isPublicNews,
  newsExcerpt,
  notifyDecision,
  validateNews,
} from "@/lib/shared/news";
import { describeNotification } from "@/lib/shared/notificationText";

describe("extracto de una noticia", () => {
  it("usa el resumen escrito, sin espacios de más", () => {
    expect(newsExcerpt("[b]cuerpo[/b]", "  Un   resumen\nbreve ")).toBe("Un resumen breve");
  });

  it("sin resumen, quita las etiquetas, imágenes, vídeos y viñetas", () => {
    const body =
      "[b]Novedades[/b] del [i]creador[/i].\n[img=mapa]https://x.es/a.png[/img][video]https://youtu.be/abcdefghijk[/video]\n[list][*] Dotes [*] Conjuros [/list] [url=https://x.es]Más info[/url]";
    expect(newsExcerpt(body, "")).toBe("Novedades del creador. Dotes Conjuros Más info");
  });

  it("no deja pasar HTML como marcado: se queda como texto", () => {
    expect(newsExcerpt("<script>alert(1)</script> hola", null)).toBe("<script>alert(1)</script> hola");
  });

  it("corta por una palabra entera y añade puntos suspensivos", () => {
    const body = "palabra ".repeat(60);
    const out = newsExcerpt(body, "", 50);
    expect(out.length).toBeLessThanOrEqual(50);
    expect(out.endsWith("palabra…")).toBe(true);
  });

  it("un resumen más largo que el límite también se recorta", () => {
    expect(newsExcerpt("", "a ".repeat(150), 20).length).toBeLessThanOrEqual(20);
  });
});

describe("permisos", () => {
  const draft = { status: "draft" as const, showInNews: true, notify: false };
  const published = { status: "published" as const, showInNews: true, notify: false };
  const internal = { status: "published" as const, showInNews: false, notify: true };
  const archived = { status: "archived" as const, showInNews: true, notify: true };

  it("solo escribe el administrador", () => {
    expect(canWriteNews({ role: "admin" })).toBe(true);
    expect(canWriteNews({ role: "user" })).toBe(false);
    expect(canWriteNews(null)).toBe(false);
  });

  it("los visitantes solo leen lo publicado y visible en Noticias", () => {
    expect(canReadNews(published, null)).toBe(true);
    expect(canReadNews(draft, null)).toBe(false);
    expect(canReadNews(archived, null)).toBe(false);
    expect(canReadNews(internal, null)).toBe(false);
  });

  it("con sesión, también el aviso interno publicado; nunca borradores ni archivadas", () => {
    expect(canReadNews(internal, { role: "user" })).toBe(true);
    expect(canReadNews(draft, { role: "user" })).toBe(false);
    expect(canReadNews(archived, { role: "user" })).toBe(false);
  });

  it("el administrador lo lee todo (vista previa)", () => {
    expect(canReadNews(draft, { role: "admin" })).toBe(true);
    expect(canReadNews(archived, { role: "admin" })).toBe(true);
  });

  it("solo sale en el listado público si está publicada y en Noticias", () => {
    expect(isPublicNews(published)).toBe(true);
    expect(isPublicNews(internal)).toBe(false);
    expect(isPublicNews(archived)).toBe(false);
  });
});

describe("decisión de enviar el aviso", () => {
  const now = new Date("2026-11-24T12:00:00Z");
  const base = { status: "published" as const, showInNews: true, notify: true };

  it("publicar sin pedir el aviso no envía nada", () => {
    expect(notifyDecision({ ...base, notify: false }, now)).toBe("not-requested");
  });

  it("un borrador no se envía", () => {
    expect(notifyDecision({ ...base, status: "draft" }, now)).toBe("not-published");
  });

  it("se envía una sola vez: editar después no lo repite", () => {
    expect(notifyDecision(base, now)).toBe("send");
    expect(notifyDecision({ ...base, notification: { startedAt: now, sentAt: now, sent: 3 } }, now)).toBe("already-sent");
  });

  it("un envío en marcha no se duplica; uno interrumpido se puede reanudar", () => {
    const recent = new Date(now.getTime() - 60_000);
    const stale = new Date(now.getTime() - NOTIFY_STALE_MS - 1);
    expect(notifyDecision({ ...base, notification: { startedAt: recent } }, now)).toBe("in-progress");
    expect(notifyDecision({ ...base, notification: { startedAt: stale } }, now)).toBe("send");
  });
});

describe("validación", () => {
  it("el título es obligatorio siempre; un borrador puede no tener contenido ni canal", () => {
    expect(validateNews({ title: "  " }, false).errors.title).toBeTruthy();
    expect(validateNews({ title: "Hola" }, false).errors).toEqual({});
  });

  it("para publicar hace falta contenido y al menos un canal", () => {
    const { errors } = validateNews({ title: "Hola", showInNews: "false", notify: "false" }, true);
    expect(errors.body).toBeTruthy();
    expect(errors.channels).toBeTruthy();
  });

  it("limita el resumen a 200 caracteres y normaliza el encuadre", () => {
    const r = validateNews({ title: "Hola", summary: "x".repeat(201), coverFocus: "raro" }, false);
    expect(r.errors.summary).toBeTruthy();
    expect(r.input.coverFocus).toBe("center");
  });
});

describe("notificación de una publicación", () => {
  it("enlaza a su página; los avisos antiguos de solo texto siguen yendo a notificaciones", () => {
    expect(describeNotification({ type: "system", text: "Nueva", news: "abc" }, null, null).href).toBe("/news/abc");
    expect(describeNotification({ type: "system", text: "Mantenimiento" }, null, null)).toEqual({
      text: "Mantenimiento",
      href: "/notifications",
    });
  });
});
