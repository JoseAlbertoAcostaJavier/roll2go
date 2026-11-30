/* Artículos de ayuda de Roll2Go (content/help/*.md) para el Asistente de Rol. Módulo puro: lectura de la cabecera y
   elección de los pertinentes para una pregunta. Ver content/help/README.md. */
import { keywords as wordsOf, relevance } from "@/lib/utils/relevance";
import { HELP_ROUTES, type HelpRoute } from "./routes";

export type HelpArticle = {
  /** `platform-help` (ayuda de Roll2Go) o `rule-summary` (content/reglas). Sin `type`, se da por ayuda. */
  type: string;
  slug: string;
  title: string;
  section: string;
  keywords: string[];
  /** Páginas enlazables (claves de HELP_ROUTES que existen). */
  links: HelpRoute[];
  body: string;
};

/** Lee un artículo: cabecera entre `---` (una clave por línea) y cuerpo en Markdown. Solo los `published` y, si se pide
    un tipo (`expectType`), solo los de ese tipo. */
export function parseHelpArticle(file: string, raw: string, expectType?: string): HelpArticle | null {
  const text = raw.replace(/^﻿/, "").replace(/\r/g, "");
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!fm) return null;
  const meta: Record<string, string> = {};
  for (const line of fm[1].split("\n")) {
    const m = /^\s*([A-Za-z]+)\s*:\s*(.*?)\s*$/.exec(line);
    if (m) meta[m[1].toLowerCase()] = m[2];
  }
  const body = text.slice(fm[0].length).trim();
  if (meta.status !== "published" || !body || !meta.title) return null;
  const type = meta.type || "platform-help";
  if (expectType && type !== expectType) return null;
  const list = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
  return {
    type,
    slug: meta.slug || file.replace(/\.md$/i, ""),
    title: meta.title,
    section: meta.section || "",
    keywords: list(meta.keywords),
    links: list(meta.links).flatMap((k) => (HELP_ROUTES[k] ? [HELP_ROUTES[k]] : [])),
    body,
  };
}

/** Pertinencia de un artículo: las palabras clave y el título pesan el triple que el cuerpo. */
export function helpScore(article: HelpArticle, question: string): number {
  const words = wordsOf(question);
  if (!words.length) return 0;
  return 3 * relevance(`${article.title} ${article.keywords.join(" ")}`, words) + relevance(article.body, words);
}

/** Los `max` artículos más pertinentes con al menos `min` puntos. */
export function pickHelp(articles: HelpArticle[], question: string, max = 2, min = 3): HelpArticle[] {
  return articles
    .map((a) => ({ a, score: helpScore(a, question) }))
    .filter((x) => x.score >= min)
    .sort((x, y) => y.score - x.score)
    .slice(0, max)
    .map((x) => x.a);
}

const clean = (s: string) => s.replace(/[<>]/g, "");

/** Bloque `<ayuda>` para el prompt, con el texto del artículo y sus páginas reales. */
export function helpContext(articles: HelpArticle[]): string {
  if (!articles.length) return "";
  return articles
    .map((a) => {
      // Solo el nombre: las direcciones las pone el chat (tarjetas y enlaces verificados); si las ve, el modelo las copia
      const pages = a.links.map((l) => l.label).join(", ");
      // Como atributo, no como texto del artículo: si va en el cuerpo, el modelo la copia en la respuesta
      const attr = pages ? ` paginas="${pages.replace(/"/g, "")}"` : "";
      return `<articulo titulo="${clean(a.title).replace(/"/g, "")}"${attr}>\n${clean(a.body)}\n</articulo>`;
    })
    .join("\n");
}
