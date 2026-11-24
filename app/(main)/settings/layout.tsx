import SettingsNav from "@/app/components/layout/SettingsNav";
import { requireUser } from "@/lib/server/auth/currentUser";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/settings/profile");
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-5 sm:py-10">
      <h1 className="mb-6 font-heading text-3xl font-extrabold">Ajustes</h1>
      <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
        <SettingsNav />
        <div>{children}</div>
      </div>
    </div>
  );
}