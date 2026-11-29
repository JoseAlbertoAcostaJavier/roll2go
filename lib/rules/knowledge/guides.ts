// Guías propias en Markdown (carpeta knowledge/) para el Asistente de Rol. Módulo puro: lectura de la cabecera,
// paso a texto plano y troceado. Ver knowledge/README.md.
import { splitText } from "@/lib/rules/knowledge/chunks";

/** Tipo con el que se guardan los fragmentos de las guías (las entradas del catálogo usan su EntryKind). */
export const GUIDE_KIND = "guide";
/** Libro al que se asocia una guía que no dice otro: el Manual del Jugador 2024 (siempre disponible en D&D 2024). */
export const DEFAULT_GUIDE_BOOK = "XPHB";

export type Guide = {
  /** Ruta dentro de knowledge/, con barras normales: identifica la guía («guias/bardo-2024.md»). */
  path: string;
  title: string;
  /** Sigla del libro al que se refiere («XPHB», «PHB»): la guía solo se usa si el usuario puede usar ese libro. */
  book: string;
  body: string;
};

/**
 * Lee una guía: cabecera opcional entre `---` con `title:` y `book:` (una clave por línea) y el cuerpo en Markdown.
 * Sin título se usa el nombre del archivo. Devuelve null si el cuerpo está vacío.
 */
export function parseGuide(path: string, raw: string): Guide | null {
  const text = raw.replace(/^﻿/, "").replace(/\r/g, "");
  const meta: Record<string, string> = {};
  let body = text;
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (fm) {
    body = text.slice(fm[0].length);
    for (const line of fm[1].split("\n")) {
      const m = /^\s*([A-Za-z]+)\s*:\s*(.*?)\s*$/.exec(line);
      if (m) meta[m[1].toLowerCase()] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  if (!body.trim()) return null;
  const file = path.split("/").pop()!.replace(/\.md$/i, "");
  return { path, title: meta.title || file, book: (meta.book || DEFAULT_GUIDE_BOOK).toUpperCase(), body: body.trim() };
}

/** Fórmula LaTeX sencilla a texto: «$1\text{d}4$» → «1d4», «8 + \text{mod.} \times 2» → «8 + mod. × 2». */
export function latexToText(tex: string): string {
  return tex
    .replace(/\\(?:text|mathrm|textbf|mathbf)\{([^}]*)\}/g, "$1")
    .replace(/\\times/g, "×")
    .replace(/\\cdot/g, "·")
    .replace(/\\le(?:q)?\b/g, "≤")
    .replace(/\\ge(?:q)?\b/g, "≥")
    .replace(/\\[,;: ]/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Markdown a texto plano: sin títulos `#`, énfasis, código ni citas `>`; las fórmulas `$…$` y `$$…$$` pasan a texto;
 * los enlaces quedan como «texto (url)»; las listas se quedan.
 */
export function markdownToText(md: string): string {
  return md
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => latexToText(tex))
    .replace(/\$([^$\n]+)\$/g, (_, tex: string) => latexToText(tex))
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*---+\s*$/gm, "")
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*\n?/g, ""))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^\s*[*+]\s+/gm, "- ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Fragmentos de una guía. Se corta por sus títulos (`#`, `##`, `###`…): cada apartado, por ejemplo una pregunta con su
 * respuesta, va en sus propios fragmentos, con la ruta de títulos en la cabecera («Guía: Preguntas frecuentes ›
 * Combate › ¿Cómo estabilizo a un aliado?»). Así un fragmento no mezcla dos preguntas y la búsqueda encuentra justo
 * la que se parece a la pregunta del usuario.
 */
export function guideChunks(g: Guide): string[] {
  const sections: { path: string[]; lines: string[] }[] = [{ path: [], lines: [] }];
  const trail: string[] = [];
  let inCode = false;
  for (const line of g.body.replace(/\r/g, "").split("\n")) {
    if (/^\s*```/.test(line)) inCode = !inCode;
    const h = inCode ? null : /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      trail.length = h[1].length - 1;
      trail[h[1].length - 1] = markdownToText(h[2]);
      sections.push({ path: trail.filter(Boolean), lines: [] });
    } else sections[sections.length - 1].lines.push(line);
  }
  return sections.flatMap(({ path, lines }) => {
    const text = markdownToText(lines.join("\n"));
    if (!text) return [];
    const header = `Guía: ${[g.title, ...path].join(" › ")} — Roll2Go`;
    return splitText(text).map((p) => `${header}\n${p}`);
  });
}
