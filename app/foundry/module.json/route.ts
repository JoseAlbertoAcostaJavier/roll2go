import { access } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import manifest from "@/foundry-module/module.json";
import { requestOrigin } from "@/lib/server/origin";
import { version } from "@/package.json";

const ZIP = "foundry/roll2go-importer.zip";

// El manifiesto que se pega en «Instalar módulo» de FoundryVTT. Público: es solo el programa, sin datos de nadie. El zip lo sirve
// Next desde public/
export async function GET(req: NextRequest) {
  const built = await access(path.join(process.cwd(), "public", ZIP)).then(() => true, () => false);
  if (!built) {
    return NextResponse.json({ error: "El módulo no está construido. Ejecuta npm run build:foundry en el servidor." }, { status: 404 });
  }
  const origin = requestOrigin(req);
  return NextResponse.json(
    { ...manifest, version, url: origin, manifest: `${origin}/foundry/module.json`, download: `${origin}/${ZIP}?v=${version}` },
    { headers: { "Cache-Control": "no-store" } },
  );
}
