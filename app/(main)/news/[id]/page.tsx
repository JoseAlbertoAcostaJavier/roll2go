import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NewsArticle from "@/app/components/news/NewsArticle";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { getNewsArticle } from "@/lib/server/news/news";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const article = await getNewsArticle(id, await getCurrentUser());
  return article ? { title: article.title, description: article.excerpt } : { title: "Noticia no encontrada" };
}

/* Página de una publicación oficial en modo lectura. A quien no puede verla (borrador, archivada o aviso interno sin
   sesión) le da 404, sin revelar que existe; el administrador la ve siempre, con el aviso de vista previa. */
export default async function NewsPage({ params }: Props) {
  const { id } = await params;
  const user = await getCurrentUser();
  const article = await getNewsArticle(id, user);
  if (!article) notFound();
  return <NewsArticle article={article} isAdmin={user?.role === "admin"} />;
}
