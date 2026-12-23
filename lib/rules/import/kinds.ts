// En qué se convierte cada lista de un archivo de 5etools. Aparte del conversor, que es grande, para poder usarlo en el navegador.
import type { EntryKind } from "@/lib/rules/types";
import type { BaseProp } from "./bases";

const KIND_OF_PROP: Partial<Record<BaseProp, EntryKind>> = {
  race: "species", subrace: "lineage", background: "background", feat: "feat", item: "item", itemGroup: "item", baseitem: "item", spell: "spell",
  class: "class", subclass: "subclass", classFeature: "classFeature", subclassFeature: "subclassFeature", optionalfeature: "optionalFeature",
  monster: "monster", action: "action", condition: "condition", disease: "condition", language: "language",
};
export const IMPORTED_PROPS = Object.keys(KIND_OF_PROP) as BaseProp[];
/** Tipo de entrada en el que se convierte cada lista de un archivo. */
export const kindOfProp = (prop: string): EntryKind | undefined => KIND_OF_PROP[prop as BaseProp];
