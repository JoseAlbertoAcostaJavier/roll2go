import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProfileView, { PROFILE_TABS, type ProfileTab } from "@/app/components/account/ProfileView";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadProfilePage } from "@/lib/server/account/userProfile";
import { first } from "@/lib/utils/utils";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function MyProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser("/profile");
  const profile = await loadProfilePage(me.id, me.username);
  if (!profile) notFound();
  const sp = await searchParams;
  const tab = PROFILE_TABS.find((t) => t === first(sp.tab)) ?? "resumen";
  return <ProfileView profile={profile} tab={tab as ProfileTab} base="/profile" />;
}
