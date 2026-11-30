import "server-only";
import { getEntries, listNameIndex } from "@/lib/server/catalog/catalog";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { findMentions, type NameRow } from "@/lib/rules/catalog/mentions";
import { classHref, speciesHref } from "@/lib/rules/catalog/slugs";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { markReferences, stripRefTokens, type ChatRef, type RefCandidate } from "@/lib/shared/references";
import type { HelpRoute } from "@/lib/shared/help/routes";

const MAX_REFS = 8;
// Solo se enlazan los tipos que se consultan como entrada propia (no las acciones básicas: «Ataque», «Ayudar»…)
// Tipos cuyo nombre de una sola palabra solo se enlaza si se recuperó para la pregunta
const ONE_WORD_KINDS = new Set(["item", "spell", "feat"]);
const LINKED_KINDS = new Set(["spell", "feat", "class", "subclass", "species", "lineage", "background", "item", "condition", "optionalFeature"]);

/**
 * Referencias de una respuesta del asistente (fase 4): solo entradas reales de `books` (los libros que el usuario puede
 * usar en ese sistema, edición y campaña, los mismos de la búsqueda del catálogo). Primero las recuperadas para la
 * pregunta; después, las que la respuesta nombra. Lo que escribió el modelo entre `[[…]]` se borra.
 */
export async function referencesFor(
  reply: string,
  /** `pages`: páginas reales de Roll2Go de los artículos de ayuda usados (se enlazan por su nombre), con el título del
      artículo del que salen. `navigate`: es una pregunta de ayuda; esas páginas van también como tarjetas de
      navegación aunque la respuesta no las nombre. */
  opts: { books: string[]; systemId: string; retrieved: NameRow[]; pages?: (HelpRoute & { source?: string })[]; navigate?: boolean },
): Promise<{ text: string; refs: ChatRef[] }> {
  const text = stripRefTokens(reply);
  // En las páginas, `book` lleva el título del artículo de ayuda («Referencia: …» en la tarjeta)
  const pages: RefCandidate[] = [...new Map((opts.pages ?? []).map((p) => [p.href, p])).values()].map((p) => ({
    name: p.label, names: [p.label, ...(p.aliases ?? [])], kind: "page", book: p.source ?? "", key: p.href, href: p.href,
  }));
  const done = (r: { text: string; refs: ChatRef[] }) => (opts.navigate ? withNavigation(r, pages) : r);
  return done(await markAll(text, pages, opts));
}

/** Añade al final las páginas que la respuesta no nombra (sin marca en el texto: solo se pintan como tarjeta). */
function withNavigation(r: { text: string; refs: ChatRef[] }, pages: RefCandidate[]): { text: string; refs: ChatRef[] } {
  const have = new Set(r.refs.filter((x) => x.kind === "page").map((x) => x.href));
  const extra = pages.filter((p) => !have.has(p.href)).slice(0, 3)
    .map((p): ChatRef => ({ name: p.name, kind: p.kind, book: p.book, key: p.key, href: p.href }));
  return extra.length ? { text: r.text, refs: [...r.refs, ...extra] } : r;
}

async function markAll(
  text: string,
  pages: RefCandidate[],
  opts: { books: string[]; systemId: string; retrieved: NameRow[] },
): Promise<{ text: string; refs: ChatRef[] }> {
  if (!opts.books.length) return pages.length ? markReferences(text, pages, MAX_REFS) : { text, refs: [] };
  try {
    // Los libros básicos primero: si un nombre está en varios, se enlaza el de las reglas básicas
    const core = new Set(await coreBookIds());
    const rows = (await listNameIndex(opts.books))
      .filter((r) => LINKED_KINDS.has(r.kind))
      .sort((a, b) => Number(core.has(b.ref.book)) - Number(core.has(a.ref.book)));
    const allowed = new Set(opts.books);
    const seen = new Set<string>();
    // Objetos de una sola palabra («Dados», «Cuerda», «Antorcha») solo si se recuperaron para la pregunta: en una
    // respuesta suelen ser palabras corrientes, no la entrada del compendio
    // Lo que solo nombra la respuesta (sin haberse recuperado), solo de los libros básicos: en otros libros hay nombres
    // que chocan con palabras corrientes o con criaturas («goblins» → la especie Goblin de un libro de terceros)
    // Lo mismo con conjuros y dotes de una sola palabra («Silencio», «Resistencia», «Alerta»): en una explicación suelen
    // ser la palabra corriente («sin hacer ruido ni silencio»), no la entrada
    const mentioned = findMentions(text, rows.filter((r) => core.has(r.ref.book)), 12)
      .filter((r) => !ONE_WORD_KINDS.has(r.kind) || /\s/.test((r.nameEs || r.name).trim()));
    const rowsFound = [...opts.retrieved.filter((r) => allowed.has(r.ref.book) && LINKED_KINDS.has(r.kind)), ...mentioned]
      .filter((r) => !seen.has(refKey(r.ref)) && !!seen.add(refKey(r.ref)));
    if (!rowsFound.length && !pages.length) return { text, refs: [] };

    // Página propia: especies y clases (las demás se abren como vista previa)
    const withPage = rowsFound.filter((r) => r.kind === "species" || r.kind === "class");
    const [entries, keys] = await Promise.all([
      withPage.length ? getEntries(withPage.map((r) => r.ref)) : [],
      bookKeysOf(rowsFound.map((r) => r.ref.book)),
    ]);
    const byKey = new Map(entries.map((e) => [refKey(e.ref), e]));
    const candidates: RefCandidate[] = rowsFound.map((r) => {
      const e = byKey.get(refKey(r.ref));
      const href = e ? (r.kind === "species" ? speciesHref(opts.systemId, e, keys) : classHref(opts.systemId, e, keys)) : null;
      return {
        name: r.nameEs || r.name,
        names: [r.nameEs, r.name].filter((n): n is string => !!n),
        kind: r.kind,
        book: r.ref.book,
        key: r.ref.key,
        href,
      };
    });
    return markReferences(text, [...pages, ...candidates], MAX_REFS);
  } catch (err) {
    console.warn("Asistente sin referencias:", err);
    return pages.length ? markReferences(text, pages, MAX_REFS) : { text, refs: [] };
  }
}
