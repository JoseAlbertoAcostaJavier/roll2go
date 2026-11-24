import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Literata, Lilita_One } from "next/font/google";
import "./globals.css";

// Tipografías (DESIGN.md): Plus Jakarta Sans (variable, 200-800) para la interfaz, los títulos y los números; Literata
// para leer reglas, la crónica y el foro; Lilita One solo para el logotipo y los nombres de sistema. Las tres con
// `latin-ext` por las tildes y la ñ.
const sans = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-sans-face" });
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
      <body className={`${sans.variable} ${literata.variable} ${display.variable}`}>
        {children}
      </body>
    </html>
  );
}