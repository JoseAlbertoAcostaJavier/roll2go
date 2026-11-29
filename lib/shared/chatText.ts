// Formato de las respuestas del Asistente de Rol: párrafos, listas y negrita. Módulo puro (servidor y navegador).
// El servidor las deja así con tidyReply (lib/server/chat/providers.ts) y el chat las pinta con ChatText.

export type Inline = { text: string; bold: boolean };
export type Block =
  | { type: "p"; lines: Inline[][] }
  | { type: "ul" | "ol"; items: Inline[][] };

const BULLET = /^\s*-\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

/** Texto con **negrita** → trozos. Un `**` sin cerrar se deja como texto. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*([^*\n]+?)\*\*/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1], bold: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out;
}

/**
 * Respuesta → bloques: los párrafos van separados por una línea en blanco; dentro de un bloque, las líneas que
 * empiezan por «- » forman una lista y las que empiezan por «1. » una numerada. Una lista pegada a un párrafo (sin
 * línea en blanco, como suelen escribir los modelos) se separa igualmente.
 */
export function parseChatText(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    let para: string[] = [];
    let list: { type: "ul" | "ol"; items: string[] } | null = null;
    const flushPara = () => {
      if (para.length) blocks.push({ type: "p", lines: para.map(parseInline) });
      para = [];
    };
    const flushList = () => {
      if (list) blocks.push({ type: list.type, items: list.items.map(parseInline) });
      list = null;
    };
    for (const raw of chunk.split("\n")) {
      const line = raw.trimEnd();
      if (!line.trim()) continue;
      const type = BULLET.test(line) ? "ul" : NUMBER.test(line) ? "ol" : null;
      if (type) {
        flushPara();
        if (list && list.type !== type) flushList();
        list ??= { type, items: [] };
        list.items.push(line.replace(type === "ul" ? BULLET : NUMBER, ""));
      } else {
        flushList();
        para.push(line.trim());
      }
    }
    flushPara();
    flushList();
  }
  return blocks;
}
