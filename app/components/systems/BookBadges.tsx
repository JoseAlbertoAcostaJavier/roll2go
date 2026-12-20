import { Globe, House, Library, Lock } from "lucide-react";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import { BOOK_TYPES, type BookSummary, type BookType } from "@/lib/rules/catalog/bookCatalog";

/* Iconos junto al nombre de un libro, como en Nivel20: su tipo de contenido (sello de oficial, casa de casero) y su acceso
   (público o privado). Cada uno lleva su explicación como título y nombre accesible. */
export default function BookBadges({ book, type, size = 15 }: { book: Pick<BookSummary, "visibility" | "author">; type: BookType; size?: number }) {
  const { label, hint } = BOOK_TYPES[type];
  const typeTitle = type === "homebrew" && book.author ? `${label}: creado y gestionado por ${book.author.name}, que asume la responsabilidad del mismo.` : `${label}: ${hint}`;
  const access = book.visibility === "public" ? "Acceso: público" : "Acceso: privado (solo tú)";
  const AccessIcon = book.visibility === "public" ? Globe : Lock;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 align-middle">
      <span title={typeTitle} role="img" aria-label={typeTitle} className="inline-flex text-brand-soft">
        {type === "homebrew" ? <House size={size} aria-hidden="true" /> : type === "thirdParty" ? <Library size={size} aria-hidden="true" /> : <BasicRulesBadge size={size} />}
      </span>
      <span title={access} role="img" aria-label={access} className="inline-flex text-muted">
        <AccessIcon size={size - 1} aria-hidden="true" />
      </span>
    </span>
  );
}
