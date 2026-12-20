import type { Metadata } from "next";
import { Source_Sans_3, Rokkitt } from "next/font/google";
import "./globals.css";

// Source Sans 3 para interfaz y lectura; Rokkitt para titulares, próxima al carácter del logo.
const sans = Source_Sans_3({ subsets: ["latin", "latin-ext"], variable: "--font-sans-face" });
const display = Rokkitt({ subsets: ["latin", "latin-ext"], variable: "--font-display-face" });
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
      <body className={`${sans.variable} ${display.variable}`}>
        {children}
      </body>
    </html>
  );
}