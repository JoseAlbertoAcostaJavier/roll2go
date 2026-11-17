/* Layout de las páginas de Auth (Sign In, Sign Up, Verify, Forgot Password…). Fondo de la mesa (surface) con un
   resplandor rojo muy tenue arriba, sin degradados que dominen. En móvil la tarjeta empieza arriba y la página se
   desplaza con normalidad cuando se abre el teclado; desde sm queda centrada. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center bg-surface py-4 sm:justify-center sm:px-4 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_55%_at_50%_-10%,color-mix(in_srgb,var(--color-brand)_16%,transparent),transparent_70%)]"
      />
      {children}
    </main>
  );
}
