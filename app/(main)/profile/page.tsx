import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProfileView, { PROFILE_TABS, type ProfileTab } from "@/app/components/account/ProfileView";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadProfilePage } from "@/lib/server/account/userProfile";
import { first } from "@/lib/utils/utils";
import { previewOf } from "@/lib/shared/profile";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function MyProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser("/profile");
  const sp = await searchParams;
  // «Ver como visitante» (?as=public|friend): la misma lógica del servidor con el visitante simulado, solo en tu perfil
  const profile = await loadProfilePage(me.id, me.username, { preview: previewOf(first(sp.as)) });
  if (!profile) notFound();
  const tab = PROFILE_TABS.find((t) => t === first(sp.tab)) ?? "resumen";
  return <ProfileView profile={profile} tab={tab as ProfileTab} base="/profile" />;
}
