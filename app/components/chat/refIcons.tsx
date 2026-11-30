import { createElement } from "react";
import {
  Activity, ArrowRight, Award, Backpack, BookOpen, ScrollText, Shield, Sparkles, Swords, Users, WandSparkles, type LucideIcon,
} from "lucide-react";

/** Icono de cada tipo de referencia del asistente (en línea y en las tarjetas). */
export const REF_ICONS: Record<string, LucideIcon> = {
  spell: WandSparkles,
  feat: Award,
  class: Swords,
  subclass: Shield,
  species: Users,
  lineage: Users,
  background: ScrollText,
  item: Backpack,
  condition: Activity,
  optionalFeature: Sparkles,
  page: ArrowRight,
};

export const refIcon = (kind: string): LucideIcon => REF_ICONS[kind] ?? BookOpen;

/** Icono de un tipo de referencia (decorativo). */
export function RefIcon({ kind, size, className }: { kind: string; size: number; className?: string }) {
  return createElement(refIcon(kind), { size, className, "aria-hidden": true });
}
