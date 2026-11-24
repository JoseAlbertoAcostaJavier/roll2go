"use client";

import { useSyncExternalStore } from "react";

/** Apartados del perfil en Ajustes, con su ancla (el perfil enlaza a #privacidad). Se muestran de uno en uno. */
export const PROFILE_SECTIONS = [
  { id: "publico", label: "Información pública" },
  { id: "jugador", label: "Perfil de jugador" },
  { id: "portada", label: "Apariencia" },
  { id: "privacidad", label: "Privacidad" },
] as const;
export type ProfileSection = (typeof PROFILE_SECTIONS)[number]["id"];

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

/* Apartado activo según el #ancla de la URL. Lo comparten la navegación lateral de Ajustes y el formulario sin estado
   común: los dos leen la URL. En el servidor vale el primero. */
export function useProfileSection(): ProfileSection {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => "");
  return PROFILE_SECTIONS.find((s) => `#${s.id}` === hash)?.id ?? "publico";
}
