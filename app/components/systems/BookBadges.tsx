import { Globe, House, Library, Link2, Lock, Users } from "lucide-react";
import { Seal } from "@/app/components/systems/BasicRulesBadge";
import Tip from "@/app/components/ui/Tip";
import { ACCESS_LABEL } from "@/lib/shared/bookAccess";
import { BOOK_TYPES, type BookSummary, type BookType } from "@/lib/rules/catalog/bookCatalog";

const ACCESS_ICON = { private: Lock, link: Link2, friends: Users, public: Globe };

/* Iconos junto al nombre de un libro, como en Nivel20: su tipo de contenido (sello de oficial, casa de casero, estantería de
   terceros) y su acceso (privado, con enlace, amigos o público). Cada uno se explica al pasar el ratón. */
export default function BookBadges({ book, type, size = 15 }: { book: Pick<BookSummary, "visibility" | "author">; type: BookType; size?: number }) {
  const { label, hint } = BOOK_TYPES[type];
  const access = ACCESS_LABEL[book.visibility];
  const AccessIcon = ACCESS_ICON[book.visibility];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 align-middle">
      <Tip title={label} text={type === "homebrew" && book.author ? `Creado y gestionado por ${book.author.name}, que asume la responsabilidad del mismo.` : hint} className="text-brand-soft">
        {type === "homebrew" ? <House size={size} aria-hidden="true" /> : type === "thirdParty" ? <Library size={size} aria-hidden="true" /> : <Seal size={size} />}
      </Tip>
      <Tip title={access.label} text={access.seen} className="text-muted">
        <AccessIcon size={size - 1} aria-hidden="true" />
      </Tip>
    </span>
  );
}
