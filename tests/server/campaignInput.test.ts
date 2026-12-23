import { describe, expect, it } from "vitest";
import type { BookOption } from "@/lib/rules/catalog/types";
import { parseCampaignForm } from "@/lib/server/campaigns/campaignInput";

const book = (id: string, license: BookOption["license"], systemId = "dnd-2024"): BookOption => ({ id, key: "", systemId, name: id, license, attribution: "" });
const visibleBooks = [book("oficial", "official"), book("mio", "own"), book("otro-sistema", "own", "pf2")];

const parse = (sharedBooks: unknown, ownBooks = visibleBooks.filter((b) => b.license === "own")) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ name: "La cripta", systemId: "dnd-2024", status: "active", sharedBooks: JSON.stringify(sharedBooks) })) fd.set(k, v);
  return parseCampaignForm(fd, { visibleBooks, ownBooks });
};

describe("libros que comparte el director", () => {
  it("guarda los suyos de ese sistema, sin repetir y sin necesidad de limitar los libros", async () => {
    const r = await parse(["mio", "mio"]);
    expect(r.errors).toEqual({});
    expect(r.value).toMatchObject({ restrictBooks: false, sharedBooks: ["mio"] });
  });

  it("rechaza los de otro, los oficiales y los de otro sistema", async () => {
    for (const id of ["ajeno", "oficial", "otro-sistema"]) {
      expect((await parse([id])).errors.sharedBooks).toBe("Solo puedes compartir tus propios libros de ese sistema.");
    }
  });

  it("una lista mal formada se trata como vacía", async () => {
    expect((await parse({ a: 1 })).value.sharedBooks).toEqual([]);
  });
});
