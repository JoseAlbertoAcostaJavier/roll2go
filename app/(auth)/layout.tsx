import Image from "next/image";
import Link from "next/link";
import logo from "@/assets/logo.png";

/* Layout de las páginas de Auth (Sign In, Sign Up, Verify, Forgot Password…). Desde 1024 px, pantalla partida como en
   Heart of Daggers: a la izquierda (≈40 %) la ilustración «Todo tu universo rolero en un lugar» a toda la altura, con el
   logo en una píldora arriba; a la derecha, el formulario centrado sobre la mesa. En móvil, solo el formulario, que
   empieza arriba y se desplaza con normalidad cuando se abre el teclado. */
const ART = "/assets/log%20in/inicio.webp";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <aside className="relative hidden overflow-hidden lg:block" aria-label="Roll2Go">
        <div className="sticky top-0 h-dvh">
          <Image
            src={ART}
            alt="Todo tu universo rolero en un lugar"
            fill
            priority
            sizes="40vw"
            // Anclada abajo a la izquierda: el lema de la ilustración se lee siempre entero
            className="object-cover object-[0%_100%]"
          />
          <Link
            href="/"
            className="absolute left-6 top-6 flex items-center gap-3 rounded-full border border-white/15 bg-black/55 py-2 pl-3 pr-4 backdrop-blur-sm transition-colors hover:bg-black/70"
          >
            <span className="leading-tight">
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">Tu mesa de rol</span>
              <Image src={logo} alt="Roll2Go" className="h-auto w-24" />
            </span>
          </Link>
        </div>
      </aside>
      <main className="relative isolate flex min-h-dvh flex-col items-center py-4 sm:justify-center sm:px-4 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,color-mix(in_srgb,var(--color-brand)_12%,transparent),transparent_70%)]"
        />
        {children}
      </main>
    </div>
  );
}
