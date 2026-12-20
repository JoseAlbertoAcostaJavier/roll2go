
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

import {
  CircleUser,
  Swords,
  Users,
  User,
  House,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";

import UserMenu, {
  type NavUser,
} from "@/app/components/layout/UserMenu";

import NotificationBell from "@/app/components/notifications/NotificationBell";
import MessagesButton from "@/app/components/layout/MessagesButton";
import SystemsMenu from "@/app/components/layout/SystemsMenu";
import logo from "@/assets/logo.png";

// --------------------------------------------------
// TIPOS DE NAVEGACIÓN
// --------------------------------------------------

type NavLinkItem = {
  type: "link";
  label: string;
  icon: LucideIcon;
  href: string;
  /** Solo con sesión: sin ella, el enlace llevaría al formulario de acceso. */
  private?: true;
};

type NavSystemsItem = {
  type: "systems";
};

type NavItem = NavLinkItem | NavSystemsItem;

function subscribeScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}
const isScrolled = () => window.scrollY > 8;
const serverScrolled = () => false;

// --------------------------------------------------
// CONFIGURACIÓN DEL NAVBAR
// --------------------------------------------------

const NAV_ITEMS: NavItem[] = [
  {
    type: "link",
    label: "Inicio",
    icon: House,
    href: "/",
  },
  {
    type: "systems",
  },
  {
    type: "link",
    label: "Mis personajes",
    icon: User,
    href: "/characters",
    private: true,
  },
  {
    type: "link",
    label: "Mis campañas",
    icon: Swords,
    href: "/campaigns",
    private: true,
  },
  {
    type: "link",
    label: "Social",
    icon: Users,
    href: "/social",
    private: true,
  },
];

// --------------------------------------------------
// NAVBAR
// --------------------------------------------------

export default function Navbar({
  user,
  unread,
  unreadMessages = 0,
}: {
  user: NavUser | null;
  unread: number;
  /** Mensajes sin leer: el contador del icono de Mensajes. */
  unreadMessages?: number;
}) {
  const pathname = usePathname() ?? "";
  const scrolled = useSyncExternalStore(subscribeScroll, isScrolled, serverScrolled);

  // Guardamos la ruta en la que se abrió el menú.
  // Si la ruta cambia, el menú se cierra automáticamente.
  const [menuPathname, setMenuPathname] = useState<string | null>(null);

  const menuOpen = menuPathname === pathname;

  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // --------------------------------------------------
  // UTILIDADES
  // --------------------------------------------------

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(href + "/");

  const closeMenu = () => setMenuPathname(null);

  // --------------------------------------------------
  // CERRAR CON ESCAPE Y RECUPERAR EL FOCO
  // --------------------------------------------------

  useEffect(() => {
    if (!menuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  // --------------------------------------------------
  // BLOQUEAR EL SCROLL DEL FONDO
  // --------------------------------------------------

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  // --------------------------------------------------
  // RENDERIZADO DE LA NAVEGACIÓN
  // --------------------------------------------------

  const renderNavigation = (mobile = false) =>
    // Sin sesión, solo lo público (Inicio y Sistemas): el resto llevaría al formulario de acceso
    NAV_ITEMS.filter((item) => user || item.type !== "link" || !item.private).map((item) => {
      // Menú especial de sistemas
      if (item.type === "systems") {
        return mobile ? (
          <SystemsMenu
            key="systems"
            mobile
            onNavigate={closeMenu}
          />
        ) : (
          <SystemsMenu key="systems" />
        );
      }

      const Icon = item.icon;
      const active = isActive(item.href);

      // ----------------------------------------------
      // NAVEGACIÓN MÓVIL
      // ----------------------------------------------

      if (mobile) {
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={closeMenu}
            aria-current={active ? "page" : undefined}
            className={`
              flex min-h-12 items-center gap-3
              rounded-md px-4 py-3
              text-meta font-bold uppercase tracking-wide
              transition-colors duration-200
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-inset
              focus-visible:ring-brand-soft
              ${
                active
                  ? "text-fg"
                  : "text-muted hover:text-fg"
              }
            `}
          >
            <Icon
              size={19}
              className={active ? "text-brand-soft" : "text-muted"}
              aria-hidden="true"
            />

            {item.label}
            {active && <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-brand" />}
          </Link>
        );
      }

      // ----------------------------------------------
      // NAVEGACIÓN ESCRITORIO
      // ----------------------------------------------

      return (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`
            group relative flex h-full items-center
            whitespace-nowrap px-3
            transition-colors duration-200
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-inset
            focus-visible:ring-brand-soft
            ${
              active
                ? "text-fg"
                : "text-muted hover:text-fg"
            }
          `}
        >
          <span className="flex items-center gap-2 text-meta font-bold uppercase tracking-wide">
            <Icon
              size={16}
              className={
                active
                  ? "text-brand-soft"
                  : "text-muted transition-colors group-hover:text-fg"
              }
              aria-hidden="true"
            />

            {item.label}
          </span>

          {/* Indicador de sección activa */}
          <span
            className={`
              absolute inset-x-3 bottom-0 h-[3px] rounded-t-full
              origin-center bg-brand
              transition-transform duration-300
              motion-reduce:transition-none
              ${
                active
                  ? "scale-x-100"
                  : "scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100"
              }
            `}
            aria-hidden="true"
          />
        </Link>
      );
    });

  // --------------------------------------------------
  // RENDERIZADO
  // --------------------------------------------------

  /* A partir de 1920 px el contenido de la barra se alinea con el contenedor de la página (max-w-app + px-5): el logo y el
     texto de la portada comparten eje en monitores grandes (auditoría UI/UX 30-11, HOME-09). */
  return (
    <header
      className={`
        sticky top-0 z-50 isolate
        flex h-16 w-full shrink-0 items-center justify-between
        gap-1 border-b border-line
        bg-panel px-2 text-fg uppercase transition-shadow duration-200 motion-reduce:transition-none
        sm:gap-2 sm:px-5 lg:px-8
        min-[120rem]:px-[calc((100%_-_var(--container-app))/2_+_1.25rem)]
        ${scrolled ? "shadow-overlay" : "shadow-none"}
      `}
    >
      {/* ==============================================
          IZQUIERDA: LOGO Y NAVEGACIÓN
      ============================================== */}

      <div className="flex h-full min-w-0 items-center gap-2 nav:gap-8">

        {/* Botón menú móvil */}
        <button
          ref={menuButtonRef}
          type="button"
          className="
            flex size-11 shrink-0 items-center justify-center
            rounded-md text-muted
            transition-colors hover:text-fg
            focus-visible:outline-none
            focus-visible:ring-2 focus-visible:ring-brand-soft
            nav:hidden
          "
          onClick={() =>
            setMenuPathname(menuOpen ? null : pathname)
          }
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
        >
          {menuOpen ? <X size={23} /> : <Menu size={23} />}
        </button>

        {/* Logo */}
        <Link
          href="/"
          className="flex min-h-11 shrink-0 items-center rounded-md py-2 nav:pr-2"
          aria-label="Roll2Go, ir a inicio"
          onClick={closeMenu}
        >
          <Image
            src={logo}
            alt="Roll2Go"
            priority
            className="
              h-auto w-20 min-[360px]:w-28
              transition-opacity duration-200
              hover:opacity-90
              sm:w-32
              2xl:w-36
            "
          />
        </Link>

        {/* Menú escritorio */}
        <nav
          className="hidden h-full items-stretch gap-1 nav:flex"
          aria-label="Menú principal"
        >
          {renderNavigation()}
        </nav>
      </div>

      {/* ==============================================
          DERECHA: NOTIFICACIONES Y USUARIO
      ============================================== */}

      <div className="
        flex shrink-0 items-center
        gap-1 py-2 sm:gap-3
      ">
        {user ? (
          <>
            {/* Mensajes y notificaciones: dos iconos con su contador, junto al menú de usuario */}
            <div className="flex items-center gap-1">
              <MessagesButton initialUnread={unreadMessages} />
              <NotificationBell initialUnread={unread} />
            </div>
            <div className="ml-1 border-l border-line pl-2 sm:ml-2 sm:pl-4">
              <UserMenu user={user} />
            </div>
          </>
        ) : (
          <>
            {/* Iniciar sesión */}
            <Link
              href="/sign_in"
              className="
                flex h-11 min-w-11 items-center justify-center gap-2
                whitespace-nowrap rounded-md
                px-2 sm:px-3 text-meta font-bold tracking-wide
                text-muted transition-colors
                hover:text-fg
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-brand-soft
              "
            >
              <CircleUser size={18} aria-hidden="true" />

              {/* En móvil solo se ve el icono, pero el texto sigue ahí para los lectores de pantalla */}
              <span className="sr-only sm:not-sr-only">
                Iniciar sesión
              </span>
            </Link>

            {/* Crear cuenta */}
            <Link
              href="/sign_up"
              className="
                flex h-11 items-center justify-center
                whitespace-nowrap rounded-md
                border border-brand bg-brand px-3 sm:px-4
                text-meta font-bold tracking-wide
                text-white transition-colors duration-200
                hover:border-brand-hover hover:bg-brand-hover
                focus-visible:outline-none
                focus-visible:ring-2 focus-visible:ring-brand-soft
                focus-visible:ring-offset-2
                focus-visible:ring-offset-surface
              "
            >
              Crear cuenta
            </Link>
          </>
        )}
      </div>

      {/* ==============================================
          OVERLAY DEL MENÚ MÓVIL
      ============================================== */}

      {menuOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Cerrar menú"
          onClick={closeMenu}
          className="
            fixed inset-x-0 bottom-0 top-16
            z-40 cursor-default
            bg-black/55
            nav:hidden
          "
        />
      )}

      {/* ==============================================
          MENÚ DESPLEGABLE MÓVIL
      ============================================== */}

      <nav
        id="mobile-menu"
        aria-label="Menú principal móvil"
        aria-hidden={!menuOpen}
        className={`
          absolute inset-x-3 top-full z-50 mt-2 sm:inset-x-5
          flex max-h-[calc(100dvh-5rem)] flex-col gap-1 overflow-y-auto overscroll-contain
          rounded-xl border border-line
          bg-panel p-2
          shadow-overlay
          transition-[opacity,transform,visibility]
          duration-200 ease-out
          motion-reduce:transition-none
          nav:hidden
          ${
            menuOpen
              ? "visible translate-y-0 opacity-100"
              : "invisible pointer-events-none -translate-y-2 opacity-0"
          }
        `}
      >
        {renderNavigation(true)}
      </nav>
    </header>
  );
}
