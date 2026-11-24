import HomeHub from "@/app/components/home/HomeHub";
import PublicHero from "@/app/components/home/PublicHero";
import FeatureCards from "@/app/components/home/FeatureCards";
import SystemsCarousel from "@/app/components/home/SystemsCarousel";
import EditorialSection from "@/app/components/home/EditorialSection";
import DiceDemo from "@/app/components/home/DiceDemo";
import PlatformUpdates from "@/app/components/home/PlatformUpdates";
import FAQSection from "@/app/components/home/FAQSection";
import FinalCTA from "@/app/components/home/FinalCTA";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { loadHome } from "@/lib/server/home/hub";
import { listPublicNews } from "@/lib/server/news/news";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Inicio" };

/* Inicio. Con sesión, el tablero personal (portada con el saludo, tus personajes, borradores y campañas, tu próxima
   sesión, lo pendiente de ti solo si hay algo y las noticias oficiales); sin
   sesión, la portada pública: portada panorámica, las tres áreas en tarjetas ilustradas, el carrusel de sistemas, el
   bloque editorial, el lanzador de dados, las noticias oficiales (solo si hay alguna publicada), las preguntas
   frecuentes y la llamada final. */
export default async function Page() {
  const user = await getCurrentUser();
  if (user) {
    const [home, news] = await Promise.all([loadHome(user.id), listPublicNews(9)]);
    return <HomeHub user={user} home={home} news={news} />;
  }

  const news = await listPublicNews(9);
  return (
    <>
      <PublicHero />
      <FeatureCards />
      <SystemsCarousel />
      <EditorialSection />
      <DiceDemo />
      <PlatformUpdates items={news} />
      <FAQSection />
      <FinalCTA />
    </>
  );
}
