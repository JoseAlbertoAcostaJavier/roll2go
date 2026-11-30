import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { helpContext, parseHelpArticle, pickHelp, type HelpArticle } from "@/lib/shared/help/articles";

/* Ayuda de Roll2Go para el Asistente de Rol (fase 5): los artículos de content/help, leídos una vez por proceso. */

const HELP_DIR = path.join(process.cwd(), "content", "help");
// Resúmenes de reglas por sistema (content/reglas/<sistema>): mismo formato que la ayuda
const RULES_DIR = path.join(process.cwd(), "content", "reglas");
const caches = new Map<string, Promise<HelpArticle[]>>();

/** Artículos publicados de una carpeta, leídos una vez por proceso en producción (si falla, se reintenta en la siguiente pregunta). */
function loadDir(dir: string, type: string): Promise<HelpArticle[]> {
  // En desarrollo se releen siempre: así un artículo nuevo o corregido se usa sin reiniciar el servidor
  let cached = process.env.NODE_ENV === "production" ? caches.get(dir) : undefined;
  if (!cached) {
    cached = (async () => {
      try {
        const files = (await readdir(dir)).filter((f) => /\.md$/i.test(f) && !/^readme\.md$/i.test(f));
        const parsed = await Promise.all(files.map(async (f) => parseHelpArticle(f, await readFile(path.join(dir, f), "utf8"), type)));
        return parsed.filter((a): a is HelpArticle => a !== null);
      } catch (err) {
        if ((err as { code?: string }).code !== "ENOENT") console.warn(`Asistente sin artículos de ${dir}:`, err);
        caches.delete(dir);
        return [];
      }
    })();
    caches.set(dir, cached);
  }
  return cached;
}

export const loadHelpArticles = () => loadDir(HELP_DIR, "platform-help");

/** Resúmenes de reglas pertinentes para la pregunta en ese sistema (`content/reglas/dnd2024`…), como bloque de datos. */
export async function rulesFor(question: string, systemId: string, max = 2): Promise<string> {
  const folder = systemId.replace(/[^a-z0-9]/gi, "");
  if (!folder) return "";
  return helpContext(pickHelp(await loadDir(path.join(RULES_DIR, folder), "rule-summary"), question, max));
}

/** Artículos pertinentes para la pregunta y su bloque para el prompt (vacío si no hay ninguno). */
export async function helpFor(question: string, max = 2, minScore = 3): Promise<{ articles: HelpArticle[]; context: string }> {
  const articles = pickHelp(await loadHelpArticles(), question, max, minScore);
  return { articles, context: helpContext(articles) };
}
