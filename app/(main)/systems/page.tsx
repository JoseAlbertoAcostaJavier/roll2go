import type { Metadata } from "next";
import SystemsGrid from "@/app/components/layout/SystemsGrid";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { SECTION_ART } from "@/app/components/home/homeImages";

export const metadata: Metadata = { title: "Sistemas" };

/* Índice de la sección Sistemas: los sistemas que ya tienen reglas y creador, y los que llegarán. Es pública, como el
   resto del catálogo; la enlazan la portada («Explorar sistemas»), el pie y el menú. */
export default function SystemsIndexPage() {
  return (
    <>
      <PageHeader
        variant="banner"
        art={SECTION_ART.systems}
        title="Sistemas"
        description="Consulta las reglas de cada sistema en español: especies, clases y sus rasgos. Para crear un personaje necesitas una cuenta."
      />
      <PageShell afterBanner>
        <SystemsGrid />
      </PageShell>
    </>
  );
}
