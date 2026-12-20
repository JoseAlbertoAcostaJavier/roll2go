import SettingsNav from "@/app/components/layout/SettingsNav";
import { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";

/* Ajustes: columna lateral (quién eres, apartados, borrar cuenta y cerrar sesión) y, a la derecha, el apartado elegido
   con su propia cabecera (cada página pone su H1). En móvil la columna se vuelve una fila desplazable encima.
   El contenedor exterior es el común de la app (1280 px), y el apartado se queda en una columna de lectura de 720 px
   (auditoría UI/UX 30-11, SET-03). */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser("/settings/profile");
  return (
    <PageShell>
      <div className="grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10">
        <SettingsNav user={{ username: me.username, displayName: me.displayName, avatarUrl: me.avatarUrl }} />
        <div className="min-w-0 max-w-[45rem]">{children}</div>
      </div>
    </PageShell>
  );
}
