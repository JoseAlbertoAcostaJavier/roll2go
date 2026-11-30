import Link from "next/link";
import Navbar from "@/app/components/layout/Navbar";
import ChatAssistant from "@/app/components/chat/ChatAssistant";
import { AssistantProvider } from "@/app/components/assistant/AssistantProvider";
import { countUnread } from "@/lib/server/notifications/notify";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { countUnreadMessages } from "@/lib/server/social/messages";
import { cookies } from "next/headers";
import { TimeZoneProvider } from "@/app/components/ui/TimeZone";
import { TIME_ZONE_COOKIE, timeZoneOrDefault } from "@/lib/utils/timeZone";
import { DISTANCE_UNIT_COOKIE, distanceUnitOrDefault } from "@/lib/utils/distance";
import { DistanceUnitProvider } from "@/app/components/ui/DistanceUnit";

/* Layout de la página principal: enlace de salto, Navbar, contenido, pie y asistente de IA.
   El contenedor ocupa al menos toda la altura de la ventana para que el pie quede abajo
   también en páginas cortas. En móvil, main deja espacio inferior para el botón flotante del asistente. */
export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const [unread, unreadMessages] = user ? await Promise.all([countUnread(user.id), countUnreadMessages(user.id)]) : [0, 0];
  const cookieStore = await cookies();
  const timeZone = timeZoneOrDefault(cookieStore.get(TIME_ZONE_COOKIE)?.value);
  const distanceUnit = distanceUnitOrDefault(cookieStore.get(DISTANCE_UNIT_COOKIE)?.value);
  return (
    <TimeZoneProvider zone={timeZone}>
    <DistanceUnitProvider unit={distanceUnit}>
      {/* Las páginas registran su contexto (personaje o campaña) y el asistente lo lee */}
      <AssistantProvider>
        <div data-app-shell className="flex min-h-dvh flex-col print:block print:min-h-0">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-60 focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
          >
            Saltar al contenido
          </a>
          <Navbar user={user} unread={unread} unreadMessages={unreadMessages} />
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-22 focus:outline-none sm:pb-0 print:pb-0">
            {children}
          </main>
          {/* Pie: unos pocos enlaces útiles. Deja sitio abajo para el botón flotante del asistente, que si no taparía el
              último enlace al llegar al final de la página. */}
          <footer className="border-t border-line bg-surface pb-24 pt-8 text-sm text-muted">
            <div className="mx-auto flex max-w-app flex-wrap items-start justify-between gap-x-10 gap-y-6 px-5">
              <div className="max-w-[36ch]">
                <p className="font-heading font-bold text-fg">Roll2Go</p>
                <p className="mt-1">Personajes, campañas y dados para jugar al rol en español.</p>
              </div>
              <nav aria-label="Pie de página" className="flex flex-wrap gap-x-10 gap-y-6">
                <ul className="flex flex-wrap gap-x-6">
                  {footerLinks(!!user).map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="inline-flex min-h-10 items-center underline-offset-4 transition-colors hover:text-fg hover:underline focus-visible:text-fg">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {/* Aquí irá «Aviso legal» (y lo que haga falta junto a él) cuando exista su página */}
              </nav>
            </div>
          </footer>
          <ChatAssistant />
        </div>
      </AssistantProvider>
    </DistanceUnitProvider>
    </TimeZoneProvider>
  );
}

// Enlaces del pie: el catálogo de reglas siempre; con sesión, tus secciones; sin ella, entrar o crear la cuenta
function footerLinks(signedIn: boolean) {
  return [
    { href: "/systems", label: "Sistemas y reglas" },
    ...(signedIn
      ? [
          { href: "/characters", label: "Mis personajes" },
          { href: "/campaigns", label: "Mis campañas" },
          { href: "/social", label: "Social" },
        ]
      : [
          { href: "/sign_in", label: "Iniciar sesión" },
          { href: "/sign_up", label: "Crear cuenta" },
        ]),
  ];
}
