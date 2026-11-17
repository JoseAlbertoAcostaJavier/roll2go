import Link from "next/link";

/* Línea bajo «Crear cuenta» con las condiciones de uso y la política de privacidad.
   Hoy no existen esas páginas (irán en la futura sección de «Aviso legal»), así que no se muestra nada: cuando
   existan, basta con poner aquí sus rutas. No se enlaza a páginas que no existen ni se redactan textos legales. */
const LEGAL_PAGES: { terms: string | null; privacy: string | null } = {
  terms: null, // p. ej. "/legal/condiciones"
  privacy: null, // p. ej. "/legal/privacidad"
};

export default function LegalNote() {
  const { terms, privacy } = LEGAL_PAGES;
  if (!terms || !privacy) return null;
  return (
    <p className="mt-3 text-center text-xs text-muted">
      Al crear una cuenta aceptas las{" "}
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
