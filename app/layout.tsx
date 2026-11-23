import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Literata, Lilita_One } from "next/font/google";
import "./globals.css";

// Tipografías (DESIGN.md): Atkinson Hyperlegible Next para la interfaz y los números, Literata para leer reglas y
// Lilita One solo para el logotipo y los nombres de sistema. Las tres variables, con `latin-ext` por las tildes y la ñ.
// Next no tiene las métricas de Atkinson para generar la fuente de reserva ajustada (avisaba en cada compilación): sin
// ella, mientras carga se usa la del sistema que ya indica `--font-heading`/`--font-body`
const atkinson = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-atkinson", adjustFontFallback: false });
const literata = Literata({ subsets: ["latin", "latin-ext"], variable: "--font-literata" });
const display = Lilita_One({ subsets: ["latin", "latin-ext"], weight: "400", variable: "--font-display-face" });
export const metadata: Metadata = {
  // Plantilla: una página con title "Inicio" se muestra como "Inicio - Roll2Go"
  title: {
    default: "Roll2Go - Tu mesa de rol, en cualquier sitio",
    template: "%s - Roll2Go",
  },
  description: "Crea personajes, organiza campañas y tira dados con tu grupo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${atkinson.variable} ${literata.variable} ${display.variable}`}>
        {children}
      </body>
    </html>
  );
}