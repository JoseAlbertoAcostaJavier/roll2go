import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import logo from "@/assets/logo.png";
/* Para el Jose del futuro, la versión antigua con el panel rojo esta en en google Docs.
   Para el resto de personas leyendo este comentario. Este componente es simplemente un contenedor decorativo
   para las páginas pertenecientes a Auth, como Sign In, Sign Up, Forgot Password, etc.
   Existe exclusivamente para no repetir código y mantener un estilo consistente en todas las páginas.
   Tarjeta de 440 px centrada; en móvil ocupa todo el ancho. El logo, el título y la descripción van a la izquierda. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full sm:max-w-[440px]">
      <Link
        href="/"
        className="mb-3 ml-4 inline-flex items-center gap-1.5 rounded-md py-1.5 text-sm text-muted transition-colors hover:text-brand-soft sm:ml-0"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Volver a Inicio
      </Link>
      <div className="border-y border-line bg-panel px-5 py-7 sm:rounded-xl sm:border sm:p-8">
        <Image src={logo} alt="Roll2Go" priority className="mb-6 h-auto w-28" />
        {children}
      </div>
    </div>
  );
}
