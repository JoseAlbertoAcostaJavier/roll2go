// Tipos de contenido que se pueden escribir a mano, cada uno con su formulario. Módulo puro.
import { backgroundForm } from "./backgroundForm";
import { itemForm } from "./itemForm";
import { monsterForm } from "./monsterForm";
import { spellForm } from "./spellForm";

export { DICE, type EntryForm, type FormErrors } from "./formKit";

export const ENTRY_FORMS = { spell: spellForm, item: itemForm, monster: monsterForm, background: backgroundForm };
export type FormKind = keyof typeof ENTRY_FORMS;
export const FORM_KINDS = Object.keys(ENTRY_FORMS) as FormKind[];
export const isFormKind = (k: string): k is FormKind => Object.hasOwn(ENTRY_FORMS, k);
