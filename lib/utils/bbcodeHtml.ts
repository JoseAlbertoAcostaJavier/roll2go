// BBCode a HTML seguro, para llevar las descripciones fuera de Roll2Go (exportación a FoundryVTT). En la web se usa
// `Bbcode.tsx`. Solo salen etiquetas de una lista fija y todo el texto va escapado: un libro lo puede escribir cualquiera.
import { parseBbcode, plainText, safeUrl, type BbNode } from "./bbcode";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/** Etiqueta en línea abierta: se aplica a cada trozo de texto, así queda bien cerrada aunque abarque varios párrafos. */
type Wrapper = (html: string) => string;

const INLINE: Record<string, Wrapper> = { b: (h) => `<strong>${h}</strong>`, i: (h) => `<em>${h}</em>` };

function linkWrapper(node: Extract<BbNode, { type: "el" }>): Wrapper | null {
  const url = safeUrl(node.arg || plainText(node.children));
  return url ? (h) => `<a href="${escapeHtml(url)}" rel="noopener">${h}</a>` : null;
}

/** Bloques de nivel superior: los párrafos, con su contenido sin la etiqueta, y el resto (títulos y listas) ya montado. */
type Block = { paragraph: boolean; html: string };

function toBlocks(nodes: BbNode[], outer: Wrapper[] = []): Block[] {
  const blocks: Block[] = [];
  let line = "";
  const endParagraph = () => {
    const html = line.replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, "");
    if (html) blocks.push({ paragraph: true, html });
    line = "";
  };
  const text = (src: string, wrappers: Wrapper[]) => {
    src.split(/\n{2,}/).forEach((part, i) => {
      if (i > 0) endParagraph();
      if (!part) return;
      const html = escapeHtml(part).replaceAll("\n", "<br>");
      line += part.trim() ? wrappers.reduceRight((h, w) => w(h), html) : html;
    });
  };
  // Contenido de un título o de un elemento de lista: en línea si es un solo párrafo
  const inner = (children: BbNode[], wrappers: Wrapper[]) => {
    const content = toBlocks(children, wrappers);
    return content.length === 1 && content[0].paragraph ? content[0].html : join(content);
  };
  const walk = (list: BbNode[], wrappers: Wrapper[]) => {
    for (const n of list) {
      if (n.type === "text") text(n.text, wrappers);
      else if (n.type === "ref") walk(n.children, wrappers);
      else if (n.tag === "img" || n.tag === "video") continue;
      else if (n.tag === "h") {
        endParagraph();
        const title = escapeHtml(plainText(n.children).trim());
        if (title) blocks.push({ paragraph: false, html: `<h3>${title}</h3>` });
      } else if (n.tag === "list") {
        endParagraph();
        const items = n.children.filter((c) => c.type === "el" && c.tag === "*") as Extract<BbNode, { type: "el" }>[];
        if (items.length) {
          blocks.push({ paragraph: false, html: `<ul>${items.map((c) => `<li>${inner(c.children, wrappers)}</li>`).join("")}</ul>` });
        }
      } else {
        const wrapper = n.tag === "url" ? linkWrapper(n) : INLINE[n.tag];
        walk(n.children, wrapper ? [...wrappers, wrapper] : wrappers);
      }
    }
  };
  walk(nodes, outer);
  endParagraph();
  return blocks;
}

const join = (blocks: Block[]) => blocks.map((b) => (b.paragraph ? `<p>${b.html}</p>` : b.html)).join("");

export const bbcodeToHtml = (src: string): string => join(toBlocks(parseBbcode(src)));
