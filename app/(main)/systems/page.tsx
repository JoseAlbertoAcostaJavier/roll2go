import type { Metadata } from "next";
import SystemsGrid from "@/app/components/layout/SystemsGrid";
import { pageTitle } from "@/app/components/ui/formStyles";

export const metadata: Metadata = { title: "Sistemas" };

/* Índice de la sección Sistemas: los sistemas que ya tienen reglas y creador, y los que llegarán. Es pública, como el
   resto del catálogo; la enlazan la portada («Explorar sistemas»), el pie y el menú. */
export default function SystemsIndexPage() {
  return (
    <div className="mx-auto max-w-320 px-5 py-10">
      <h1 className={pageTitle}>Sistemas</h1>
      <p className="mb-8 mt-2 max-w-[60ch] text-muted">
        Consulta las reglas de cada sistema en español: especies, clases y sus rasgos. Para crear un personaje necesitas una
        cuenta.
      </p>
      <SystemsGrid />
    </div>
  );
}
