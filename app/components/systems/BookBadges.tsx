import { Globe, House, Library, Link2, Lock, Users } from "lucide-react";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import { ACCESS_LABEL } from "@/lib/shared/bookAccess";
import { BOOK_TYPES, type BookSummary, type BookType } from "@/lib/rules/catalog/bookCatalog";

const ACCESS_ICON = { private: Lock, link: Link2, friends: Users, public: Globe };

/* Iconos junto al nombre de un libro, como en Nivel20: su tipo de contenido (sello de oficial, casa de casero) y su acceso
   (privado, con enlace, amigos o público). Cada uno lleva su explicación como título y nombre accesible. */
export default function BookBadges({ book, type, size = 15 }: { book: Pick<BookSummary, "visibility" | "author">; type: BookType; size?: number }) {
  const { label, hint } = BOOK_TYPES[type];
  const typeTitle = type === "homebrew" && book.author ? `${label}: creado y gestionado por ${book.author.name}, que asume la responsabilidad del mismo.` : `${label}: ${hint}`;
  const access = `Acceso: ${ACCESS_LABEL[book.visibility].label.toLowerCase()}. ${ACCESS_LABEL[book.visibility].hint}`;
  const AccessIcon = ACCESS_ICON[book.visibility];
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
