export type System = {
  id: string;
  name: string;
  /** Descripción breve de su tarjeta en Inicio. */
  text: string;
  creator: boolean;
  /** Ilustración de la tarjeta, sin degradado (lo aplica la tarjeta). */
  image: string;
  /** Logotipo; sin él, la tarjeta muestra `title`. */
  logo?: string;
  /** Texto principal de la tarjeta si no hay logotipo. */
  title?: string;
  /** Línea bajo el logotipo o el título: la edición. */
  edition: string;
  /** Presentación de su página en la sección Sistemas (párrafos propios); solo en los disponibles. */
  about?: string[];
};

export const system: System[] = [
  { id: "pf2", name: "Pathfinder 2", text: "Fantasía medieval épica donde las opciones son infinitas y tu destino está en tus manos.", creator: false, image: "/assets/systems/pathfinder2e.webp", logo: "/assets/systems/logos/PF2Logo.svg", edition: "2.ª edición" },
  { id: "dnd-2024", name: "D&D 5.5 (2024)", text: "La edición revisada de Dungeons & Dragons, ahora con nuevos hechizos y reglas mejoradas.", creator: true, image: "/assets/systems/dnd2024.webp", logo: "/assets/systems/logos/dndfull.svg", edition: "5.5 (2024)",
    about: [
      "Dungeons & Dragons es un juego de rol de fantasía en el que un grupo de amigos crea una historia en común. Cada jugador da vida a un personaje, un aventurero con su pasado, sus virtudes y sus defectos, y decide qué hace y qué dice en cada momento.",
      "Una de las personas de la mesa hace de máster: describe el mundo, interpreta a quienes lo habitan y plantea los retos. Cuando el resultado de una acción no está claro, los dados deciden: un d20 y los modificadores del personaje marcan si logra lo que intenta o si la historia toma otro rumbo.",
      "Esta edición revisada mantiene la esencia de siempre y pule las reglas para que crear un personaje, subir de nivel y jugar una partida sean más claros. En Roll2Go puedes consultar sus especies y clases, crear personajes con el asistente y llevar tus campañas.",
    ] },
  { id: "dnd-5", name: "D&D 5e (2014)", text: "Sumérgete en el mundo que cautivó a miles y revolucionó el género.", creator: false, image: "/assets/systems/dnd2014.webp", logo: "/assets/systems/logos/dndfull.svg", edition: "5e (2014)" },
  { id: "Vampiro-5", name: "Vampiro La Mascarada 5e", text: "Terror e intriga en las noches de un mundo gobernado por vampiros.", creator: false, image: "/assets/systems/vampire.webp", title: "Vampiro", edition: "La Mascarada 5e" },
  { id: "coc-7e", name: "La Llamada de Cthulhu 7e", text: "Desvela secretos prohibidos y enfréntate a los horrores cósmicos de los mitos de Lovecraft.", creator: false, image: "/assets/systems/coc7e.webp", title: "La Llamada de Cthulhu", edition: "7.ª edición" },
  { id: "dcc", name: "Daggerheart", text: "El juego de rol de los creadores de Critical Role.", creator: false, image: "/assets/systems/daggertheart.webp", title: "Daggerheart", edition: "1.ª edición" },
];

/* Disponibilidad de un sistema: solo se puede crear personaje en los que tienen creador. */
export function isSystemAvailable(s: System): boolean {
  return s.creator;
}

/* Destino de la tarjeta de un sistema en Inicio («Explorar sistema»): su página de la sección Sistemas; null si aún no
   está disponible. */
export function systemHref(s: System): string | null {
  return isSystemAvailable(s) ? `/systems/${encodeURIComponent(s.id)}` : null;
}

export type SystemPageKind = "available" | "inDevelopment" | "missing";

/** Sistema de la lista por su id; null si no existe. */
export const systemById = (id: string): System | null => system.find((s) => s.id === id) ?? null;

/** Qué muestra la sección Sistemas para un id de la dirección. */
export function systemPageKind(id: string): SystemPageKind {
  const s = systemById(id);
  return !s ? "missing" : isSystemAvailable(s) ? "available" : "inDevelopment";
}

/** El id de sistema de un parámetro de búsqueda (`?system=`), o null si falta, se repite o no es de la lista. */
export function systemParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" && systemById(value) ? value : null;
}

/** Acceso rápido de la página de un sistema; sin `href`, aún no está construido («Próximamente»). `icon`: nombre de lucide-react. */
export type QuickLink = { label: string; href: string | null; icon: string };

export function SYSTEM_QUICK_LINKS(systemId: string): QuickLink[] {
  const id = encodeURIComponent(systemId);
  return [
    { label: "Especies", href: `/systems/${id}/species`, icon: "Users" },
    { label: "Clases", href: `/systems/${id}/classes`, icon: "Swords" },
    { label: "Trasfondos", href: `/systems/${id}/backgrounds`, icon: "ScrollText" },
    { label: "Dotes", href: `/systems/${id}/feats`, icon: "Award" },
    { label: "Conjuros", href: null, icon: "Sparkles" },
    { label: "Bestiario", href: null, icon: "Skull" },
    { label: "Estados", href: null, icon: "HeartPulse" },
    { label: "Libros de reglas", href: null, icon: "BookOpen" },
    { label: "Mis personajes", href: `/characters?system=${id}`, icon: "User" },
    { label: "Campañas", href: `/campaigns?system=${id}`, icon: "Map" },
    { label: "Crear personaje", href: `/characters/new?system=${id}`, icon: "UserPlus" },
  ];
}
