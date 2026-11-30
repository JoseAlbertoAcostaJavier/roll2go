import type { Metadata } from "next";
import Link from "next/link";
import { Eye } from "lucide-react";
import ProfileForm from "@/app/components/account/ProfileForm";
import PageHeader from "@/app/components/ui/PageHeader";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";
import { requireUser } from "@/lib/server/auth/currentUser";
import { profileFields } from "@/lib/server/account/settings";

export const metadata: Metadata = { title: "Editar perfil" };

export default async function ProfileSettingsPage() {
  const me = await requireUser("/settings/profile");
  const fields = await profileFields(me.id);

  return (
    <>
      <PageHeader
        className="!mb-6"
        title="Tu perfil"
        description="Cómo te ven los demás jugadores: tu nombre, lo que te gusta jugar, la portada y quién puede ver cada cosa."
        actions={
          <Link href="/profile?as=public" className={`${secondaryButtonSm} min-h-10`}>
            <Eye size={15} aria-hidden="true" /> Ver como visitante
          </Link>
        }
      />
      <ProfileForm username={me.username} avatarUrl={me.avatarUrl} initial={fields} />
    </>
  );
}
