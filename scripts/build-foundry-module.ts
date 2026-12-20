// Construye el módulo de FoundryVTT: foundry-module/dist (para enlazarlo) y public/foundry/roll2go-importer.zip (para instalarlo).
// Uso: npm run build:foundry
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildSync } from "esbuild";
import { zipStore } from "./lib/zipStore";

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE = path.join(ROOT, "foundry-module");
const DIST = path.join(SOURCE, "dist");
const ZIP = path.join(ROOT, "public", "foundry", "roll2go-importer.zip");

const { version } = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { version: string };

// Se vacía en lugar de borrarla: FoundryVTT puede tenerla enlazada
mkdirSync(DIST, { recursive: true });
for (const name of readdirSync(DIST)) rmSync(path.join(DIST, name), { recursive: true });

buildSync({
  entryPoints: [path.join(SOURCE, "src", "main.ts")], outfile: path.join(DIST, "main.js"), bundle: true, format: "esm", target: "es2022",
  charset: "utf8", tsconfig: path.join(ROOT, "tsconfig.json"), logLevel: "warning",
});
for (const folder of ["assets", "lang", "styles", "templates"]) cpSync(path.join(SOURCE, folder), path.join(DIST, folder), { recursive: true });
const manifest = JSON.parse(readFileSync(path.join(SOURCE, "module.json"), "utf8")) as Record<string, unknown>;
writeFileSync(path.join(DIST, "module.json"), `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);

const files = readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => {
  const full = path.join(f.parentPath, f.name);
  return { name: path.relative(DIST, full).replaceAll("\\", "/"), data: readFileSync(full) };
});
mkdirSync(path.dirname(ZIP), { recursive: true });
writeFileSync(ZIP, zipStore(files));
console.log(`Roll2Go Importer ${version}: ${files.length} archivos en foundry-module/dist y public/foundry/roll2go-importer.zip`);
