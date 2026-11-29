/* Referencias del Asistente de Rol al compendio (fase 4). Módulo puro: el servidor marca, el chat pinta.

   El modelo no escribe enlaces. Un modelo de 8B no sigue de forma fiable un formato como `[[ref:id]]`, y no debe poder
   inventar uno. Así que:
   1. Se borra de la respuesta cualquier `[[…]]` que haya escrito el modelo (no hay referencias inventadas).
   2. El servidor busca en la respuesta los nombres de entradas reales de los libros que el usuario puede usar en ese
      sistema y edición (las recuperadas para la pregunta primero) y marca la primera aparición de cada una con
      `[[ref:N|texto tal cual]]`, donde N es su posición en `refs`.
   3. El chat pinta cada marca válida como un enlace a su página o un botón de vista previa; una marca que no corresponde
      a ninguna referencia se queda en texto. */

/** Referencia validada por el servidor. `href`: página del compendio (solo especies y clases la tienen). */
export type ChatRef = { name: string; kind: string; book: string; key: string; href: string | null };

export type RefCandidate = Omit<ChatRef, "name"> & { names: string[]; name: string };

const TOKEN = /\[\[ref:(\d{1,2})\|([^\]\n|]{1,80})\]\]/g;
const ANY_BRACKETS = /\[\[[^\]\n]{0,200}\]\]/g;

/** Quita los `[[…]]` que haya escrito el modelo (enlaces o referencias inventadas). */
export const stripRefTokens = (text: string) => text.replace(ANY_BRACKETS, "").replace(/[ \t]{2,}/g, " ");

// Minúsculas sin tildes conservando la longitud (un carácter por carácter): así las posiciones valen en el original
// (un carácter fuera del plano básico, como un emoji, ocupa dos unidades y se deja tal cual; si pasar a minúsculas
// cambiara la longitud, también)
const foldChar = (c: string) => {
  if (c.length > 1) return c;
  const lower = (c.normalize("NFD")[0] ?? c).toLowerCase();
  return lower.length === 1 ? lower : c;
};
const fold = (s: string) => [...s].map(foldChar).join("");
const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/**
 * Marca en `text` la primera aparición de cada candidato (por su nombre en español o en inglés, como palabra o frase
 * completa), sin solapar marcas y como mucho `max`. Primero los nombres más largos («Bola de fuego» antes que
 * «Fuego»). Devuelve el texto con marcas y las referencias en el orden de su índice.
 */
export function markReferences(text: string, candidates: RefCandidate[], max = 8): { text: string; refs: ChatRef[] } {
  const hay = fold(text);
  const taken: [number, number][] = [];
  const hits: { start: number; end: number; cand: RefCandidate }[] = [];
  const names = candidates
    .flatMap((cand) => cand.names.filter((n) => n.trim().length >= 4).map((n) => ({ n: fold(n.trim()), cand })))
    .sort((a, b) => b.n.length - a.n.length);
  const used = new Set<RefCandidate>();
  for (const { n, cand } of names) {
    if (used.has(cand) || hits.length >= max) continue;
    let from = 0;
    while (from <= hay.length) {
      const i = hay.indexOf(n, from);
      if (i < 0) break;
      const end = i + n.length;
      // Palabra completa (se admite el plural en -s/-es) y sin pisar otra marca
      const plural = hay.slice(end, end + 2) === "es" ? 2 : hay[end] === "s" ? 1 : 0;
      const realEnd = end + (isWordChar(text[end]) ? plural : 0);
      const whole = !isWordChar(text[i - 1]) && !isWordChar(text[realEnd]);
      const overlaps = taken.some(([a, b]) => i < b && realEnd > a);
      if (whole && !overlaps) {
        hits.push({ start: i, end: realEnd, cand });
        taken.push([i, realEnd]);
        used.add(cand);
        break;
      }
      from = i + 1;
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const refs: ChatRef[] = [];
  let out = "";
  let last = 0;
  for (const h of hits) {
    const shown = text.slice(h.start, h.end).replace(/[|\]\n]/g, "");
    out += `${text.slice(last, h.start)}[[ref:${refs.length}|${shown}]]`;
    refs.push({ name: h.cand.name, kind: h.cand.kind, book: h.cand.book, key: h.cand.key, href: h.cand.href });
    last = h.end;
  }
  return { text: out + text.slice(last), refs };
}

export type RefPart = { text: string; ref?: number };

/** Trozo de texto → texto normal y marcas `[[ref:N|texto]]` (solo con N < `count`; las demás, como texto). */
export function splitReferences(text: string, count: number): RefPart[] {
  const out: RefPart[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const n = Number(m[1]);
    if (n >= count) continue;
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[2], ref: n });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  // Las marcas no válidas se muestran solo con su texto
  return out.map((p) => (p.ref === undefined ? { text: p.text.replace(TOKEN, "$2") } : p));
}

/** Tipo de entrada en español, para la vista previa. */
export const REF_KIND_LABELS: Record<string, string> = {
  spell: "Conjuro", feat: "Dote", class: "Clase", subclass: "Subclase", species: "Especie", lineage: "Legado",
  background: "Trasfondo", item: "Objeto", condition: "Estado", action: "Acción", optionalFeature: "Rasgo opcional",
  monster: "Criatura", classFeature: "Rasgo de clase", subclassFeature: "Rasgo de subclase", page: "Página de Roll2Go",
};
