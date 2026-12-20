import { describe, expect, it } from "vitest";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";

describe("bbcodeToHtml", () => {
  it("párrafos, saltos, negrita y cursiva", () => {
    expect(bbcodeToHtml("Uno [b]dos[/b]\ntres\n\n[i]Cuatro[/i]")).toBe("<p>Uno <strong>dos</strong><br>tres</p><p><em>Cuatro</em></p>");
  });
  it("títulos y listas, fuera de los párrafos", () => {
    expect(bbcodeToHtml("[h]Furia[/h]\nTexto\n[list][*]Uno[*]Dos[/list]"))
      .toBe("<h3>Furia</h3><p>Texto</p><ul><li>Uno</li><li>Dos</li></ul>");
  });
  it("las referencias a reglas quedan como texto", () => {
    expect(bbcodeToHtml("Lanza [ref=spell:shield|xphb]Escudo[/ref].")).toBe("<p>Lanza Escudo.</p>");
  });
  it("escapa el HTML escrito por un usuario", () => {
    expect(bbcodeToHtml('<img src=x onerror="a()">')).toBe("<p>&lt;img src=x onerror=&quot;a()&quot;&gt;</p>");
  });
  it("solo enlaza http(s) y descarta imágenes y vídeos", () => {
    expect(bbcodeToHtml("[url=javascript:a()]x[/url]")).toBe("<p>x</p>");
    expect(bbcodeToHtml("[url=https://a.es/?b=1&c=2]x[/url]")).toBe('<p><a href="https://a.es/?b=1&amp;c=2" rel="noopener">x</a></p>');
    expect(bbcodeToHtml("[img]https://a.es/x.png[/img]")).toBe("");
  });
  it("una negrita que abarca dos párrafos queda bien cerrada en cada uno", () => {
    expect(bbcodeToHtml("[b]Uno\n\nDos[/b]")).toBe("<p><strong>Uno</strong></p><p><strong>Dos</strong></p>");
  });
  it("vacío", () => expect(bbcodeToHtml("  \n ")).toBe(""));
});
