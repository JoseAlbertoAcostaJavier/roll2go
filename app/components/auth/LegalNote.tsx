import Link from "next/link";

/* Línea bajo «Crear cuenta» con las condiciones de uso y la política de privacidad.
   Hoy no existen esas páginas (irán en la futura sección de «Aviso legal»), así que no se muestra nada: cuando
   existan, basta con poner aquí sus rutas. No se enlaza a páginas que no existen ni se redactan textos legales. */
const LEGAL_PAGES: { terms: string | null; privacy: string | null } = {
  terms: null, // p. ej. "/legal/condiciones"
  privacy: null, // p. ej. "/legal/privacidad"
};

/** `action`: «Al iniciar sesión» o «Al crear una cuenta». */
export default function LegalNote({ action = "Al crear una cuenta" }: { action?: string }) {
  const { terms, privacy } = LEGAL_PAGES;
  if (!terms || !privacy) return null;
  return (
    <p className="text-center text-xs leading-5 text-muted">
      {action} aceptas las{" "}
      <Link href={terms} className="underline underline-offset-2 hover:text-fg">
        Condiciones de uso
      </Link>{" "}
      y la{" "}
      <Link href={privacy} className="underline underline-offset-2 hover:text-fg">
        Política de privacidad
      </Link>
      .
    </p>
  );
}
