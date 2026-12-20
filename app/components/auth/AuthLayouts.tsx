import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import logo from "@/assets/logo.png";
import AuthBackground from "@/app/components/auth/AuthBackground";

/* Tres formatos para las pantallas de acceso:
   - AuthSplit: ilustración a la izquierda y formulario a la derecha (iniciar sesión, recuperar y nueva contraseña).
     En pantallas estrechas (menos de lg) la ilustración pasa a ser una franja arriba del formulario.
   - AuthCentered: columna centrada sin ilustración (registro y verificación del correo).
   - NoticeCard: tarjeta de aviso para las pantallas de verificación. */

/** Resplandor rojo de la parte superior (sustituye a la ilustración donde no la hay). */
function Glow({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgb(208_48_58/0.2),transparent_65%)] ${className}`}
    />
  );
}

function BrandLink() {
  return (
    <Link href="/" aria-label="Roll2Go — Ir al inicio" className="inline-flex min-h-11 items-center rounded-md">
      <Image src={logo} alt="Roll2Go" className="h-auto w-28" />
    </Link>
  );
}

function BackHome() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-muted transition-colors hover:text-brand-soft"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Volver a Inicio
    </Link>
  );
}

/** Ilustración a la izquierda (en pantallas estrechas, una franja arriba) y columna del formulario a la derecha. */
export function AuthSplit({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(22rem,0.72fr)_minmax(0,1fr)] xl:grid-cols-[minmax(24rem,0.68fr)_minmax(0,1fr)]">
      <aside className="relative overflow-hidden bg-surface-inset" aria-label="Roll2Go">
        <div className="relative h-56 sm:h-72 lg:sticky lg:top-0 lg:h-dvh">
          <AuthBackground />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/80 via-black/5 to-black/30" />
          <div className="relative flex h-full flex-col justify-end p-5 sm:p-8 xl:p-10">
            <p className="max-w-lg font-heading text-2xl font-extrabold leading-tight text-white sm:text-3xl lg:text-4xl xl:text-5xl">
              Tu próxima aventura empieza aquí.
            </p>
          </div>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-col px-5 py-6 sm:px-8 lg:min-h-dvh lg:px-10 xl:px-14">
        <div className="relative flex items-center justify-between gap-4">
          <BrandLink />
          <BackHome />
        </div>
        <div className="relative flex flex-1 items-center justify-center py-8 sm:py-10">
          <div className="w-full max-w-xl space-y-6 lg:space-y-7">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Columna centrada, sin ilustración: logotipo arriba y el contenido debajo. */
export function AuthCentered({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-surface">
      <Glow />
      <header className="relative mx-auto flex w-full max-w-[85rem] items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <BrandLink />
        <BackHome />
      </header>
      <main className="relative mx-auto w-full px-5 pb-16 pt-4 sm:px-6 lg:pt-10">{children}</main>
    </div>
  );
}

/** Tarjeta de aviso (correo enviado, cuenta verificada…): título, texto y acciones. */
export function NoticeCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-6 w-full sm:mt-16 sm:w-md lg:w-[500px]">
      <div className="rounded-xl border border-line bg-panel p-6">{children}</div>
    </div>
  );
}
