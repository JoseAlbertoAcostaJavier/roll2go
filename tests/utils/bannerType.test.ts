import { describe, expect, it } from "vitest";
import { detectBannerType, detectImageType } from "@/lib/server/account/images";

describe("tipo de la portada propia", () => {
  it("admite GIF solo en la portada; el resto de subidas sigue sin admitirlo", () => {
    const gif = Buffer.from("GIF89a\x01\x00\x01\x00", "binary");
    expect(detectBannerType(gif)).toBe("image/gif");
    expect(detectBannerType(Buffer.from("GIF87a\x01\x00\x01\x00", "binary"))).toBe("image/gif");
    expect(detectImageType(gif)).toBeNull();
  });

  it("rechaza lo que no es imagen (SVG incluido)", () => {
    expect(detectBannerType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });
});
