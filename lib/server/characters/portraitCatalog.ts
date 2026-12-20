import "server-only";
// Lee el catálogo de retratos predefinidos de las carpetas de public/assets/default-portraits/ (una por especie).
// Se lee en cada llamada (son unas pocas carpetas): un retrato nuevo aparece sin reiniciar nada.
import { readdir } from "node:fs/promises";
import path from "node:path";
import { PORTRAIT_CATEGORIES, isPortraitPath, type PortraitGroup } from "@/lib/shared/defaultPortraits";

const ROOT = path.join(process.cwd(), "public", "assets", "default-portraits");
const IMAGE = /\.(?:png|webp|jpe?g)$/i;
// «elf-2» antes que «elf-10»
const byName = new Intl.Collator("es", { numeric: true, sensitivity: "base" });

/** Especies con retratos, en el orden de PORTRAIT_CATEGORIES; las carpetas vacías o que no existen no salen. */
export async function loadPortraitCatalog(root = ROOT): Promise<PortraitGroup[]> {
  const groups = await Promise.all(
    PORTRAIT_CATEGORIES.map(async ({ id, label }) => {
      let names: string[] = [];
      try {
        names = await readdir(path.join(root, id));
      } catch {
        // Sin carpeta: esa especie aún no tiene retratos
      }
      const files = names
        .filter((n) => IMAGE.test(n))
        .sort(byName.compare)
        .map((n) => `${id}/${n}`)
        .filter(isPortraitPath);
      return { id, label, files };
    }),
  );
  return groups.filter((g) => g.files.length > 0);
}

/** El retrato existe en el catálogo (lo que llega de un formulario se comprueba siempre contra las carpetas). */
export async function isCatalogPortrait(file: unknown, root = ROOT): Promise<boolean> {
  if (!isPortraitPath(file)) return false;
  const catalog = await loadPortraitCatalog(root);
  return catalog.some((g) => g.files.includes(file));
}
