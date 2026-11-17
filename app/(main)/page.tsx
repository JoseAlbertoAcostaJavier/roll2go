import DiceRoller from "@/app/components/ui/DiceRoller";
import SystemsGrid from "@/app/components/layout/SystemsGrid";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import HomeHub from "@/app/components/home/HomeHub";
import LandingFeatures from "@/app/components/home/LandingFeatures";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { loadHome } from "@/lib/server/home/hub";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Inicio" };

/* Inicio. Con sesión, el tablero personal (próxima sesión, lo último que has tocado, campañas y tu actividad); sin
   sesión, la portada: la propuesta con sus dos llamadas (crear cuenta y explorar sistemas), el lanzador de dados, los
   sistemas, lo que hace la app con maquetas de ejemplo y una llamada final. */
export default async function Page() {
  const user = await getCurrentUser();
  if (user) return <HomeHub user={user} home={await loadHome(user.id)} />;

  return (
    <div className="mx-auto max-w-320 px-5">
      <section className="grid items-center gap-10 py-9 md:grid-cols-[1.1fr_1fr] md:py-14">
        <div>
          <h1 className="mb-4 font-heading text-[clamp(2rem,4.5vw,3.2rem)] font-extrabold leading-[1.1]">
            Tus personajes. Tus campañas. Una sola aventura.
          </h1>
          <p className="max-w-[48ch] text-base text-muted">
            Crea personajes de D&D 5.5 paso a paso con las reglas a mano, organiza las sesiones de tu campaña y juega con tu
            grupo desde el ordenador o el móvil.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/sign_up" className={primaryButton}>
              Empieza a crear <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/systems" className={secondaryButton}>Explorar sistemas</Link>
          </div>
          <p className="mt-4 text-sm text-muted">
            ¿Ya tienes cuenta?{" "}
            <Link href="/sign_in" className="font-semibold text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
              Inicia sesión
            </Link>
          </p>
        </div>
        <DiceRoller />
      </section>
      <SystemsGrid />
      <LandingFeatures />
    </div>
  );
}
