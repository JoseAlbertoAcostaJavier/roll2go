import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ProfileView, { PROFILE_TABS, type ProfileTab } from "@/app/components/account/ProfileView";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadProfilePage } from "@/lib/server/account/userProfile";
import { first } from "@/lib/utils/utils";

export const metadata: Metadata = { title: "Perfil" };

// Perfil de otro jugador: lo que su privacidad deja ver y las acciones sociales (el propio redirige a /profile)
export default async function UserProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { username } = await params;
  const me = await requireUser(`/users/${username}`);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) notFound();
  if (username.toLowerCase() === me.username.toLowerCase()) redirect("/profile");

  const profile = await loadProfilePage(me.id, username);
  if (!profile) notFound();
  const sp = await searchParams;
  const tab = PROFILE_TABS.find((t) => t === first(sp.tab)) ?? "resumen";
  return <ProfileView profile={profile} tab={tab as ProfileTab} base={`/users/${profile.username}`} />;
}
