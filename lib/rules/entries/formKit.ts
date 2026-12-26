// Piezas comunes de los formularios para crear contenido a mano: leer campos que llegan de fuera sin fiarse de su forma
// y repartirlos en grupos. Un grupo que no ha cambiado conserva los datos guardados tal cual, así que lo importado que
// el formulario no sabe enseñar ni se pierde ni da error. Módulo puro.
import { validateEntryData } from "@/lib/rules/schemas";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryData, EntryKind, Ref } from "@/lib/rules/types";
import { parseDice } from "@/lib/shared/dice";
import { cleanText } from "@/lib/utils/utils";

/** Mensaje de cada campo: su nombre o, en las listas, `actions.2.name`. */
export type FormErrors = Record<string, string>;
export type FormContext = { edition: BookEdition };
export type EntryForm<K extends EntryKind, F> = {
  /** Campos con los que se abre el formulario; sin datos, los de un elemento nuevo. */
  fields(data: EntryData[K] | null, ctx: FormContext): F;
  data(fields: unknown, prev: EntryData[K] | null, ctx: FormContext): { ok: true; data: EntryData[K] } | { ok: false; errors: FormErrors };
  /** Entradas de reglas que citan estos campos, con el nombre del campo de cada una. */
  refs?(fields: unknown, ctx: FormContext): [field: string, ref: Ref][];
};

export const MAX_SHORT_TEXT = 300;
const FLAT = /^\d{1,4}$/;

// ---------- leer ----------

type Reader<T> = (v: unknown) => T;
type Read<R> = R extends Reader<infer T> ? T : never;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lectores: devuelven siempre el tipo pedido; un número que falta o no lo es queda en `NaN`, que ninguna comprobación acepta. */
export const read = {
  text: ((v) => (typeof v === "string" ? cleanText(v) : "")) as Reader<string>,
  num: ((v) => (typeof v === "number" && Number.isFinite(v) ? v : NaN)) as Reader<number>,
  bool: ((v) => v === true) as Reader<boolean>,
  list: <T,>(item: Reader<T>): Reader<T[]> => (v) => (Array.isArray(v) ? v.map(item) : []),
  obj: <S extends Record<string, Reader<unknown>>>(shape: S): Reader<{ [K in keyof S]: Read<S[K]> }> => (v) => {
    const from = isObj(v) ? v : {};
    return Object.fromEntries(Object.entries(shape).map(([k, r]) => [k, r(Object.hasOwn(from, k) ? from[k] : undefined)])) as { [K in keyof S]: Read<S[K]> };
  },
  nullable: <T,>(item: Reader<T>): Reader<T | null> => (v) => (v === null || v === undefined ? null : item(v)),
};

// ---------- comprobar ----------

export class Checker {
  readonly errors: FormErrors = {};
  /** Apunta el error de un campo; si ya tenía uno, se queda el primero. */
  add(field: string, message: string) {
    this.errors[field] ??= message;
  }
  text(field: string, value: string, max = MAX_SHORT_TEXT, required = false): string {
    const v = value.trim();
    if (required && !v) this.add(field, "Rellena este campo.");
    if (v.length > max) this.add(field, `No puede pasar de ${max.toLocaleString("es-ES")} caracteres.`);
    return v;
  }
  int(field: string, value: number, min: number, max: number): number {
    if (!Number.isInteger(value) || value < min || value > max) this.add(field, `Escribe un número entre ${min} y ${max}.`);
    return value;
  }
  num(field: string, value: number, min: number, max: number): number {
    if (!(value >= min && value <= max)) this.add(field, `Escribe un número entre ${min} y ${max}.`);
    return value;
  }
  /** Dados que la ficha sabe tirar («8d6», «2d8+4») o un número suelto (el daño de una cerbatana es 1). Lo que ya estaba guardado
      (`kept`) vale tal cual. `bare`: solo el dado, sin sumar nada. */
  dice(field: string, value: string, { required = false, kept = [], bare = false }: { required?: boolean; kept?: readonly string[]; bare?: boolean } = {}): string {
    if (value.trim() && kept.includes(value)) return value;
    const v = value.replace(/\s/g, "");
    const dice = parseDice(v);
    if (v ? !FLAT.test(v) && (!dice || (bare && dice.modifier !== 0)) : required) this.add(field, bare ? "Escribe solo sus dados, como 1d8 o 2d6." : "Escribe los dados así: 8d6 o 2d8+4.");
    return v;
  }
  oneOf<T extends string>(field: string, value: T, options: readonly string[]): T {
    if (!options.includes(value)) this.add(field, "Elige una de las opciones.");
    return value;
  }
  /** Valores sin repetir, cada uno de la lista cerrada o de los que ya estaban guardados. */
  someOf(field: string, values: string[], options: readonly string[], kept: readonly string[] = []): string[] {
    if (values.some((v) => !options.includes(v) && !kept.includes(v))) this.add(field, "Hay una opción que no es válida.");
    return [...new Set(values)];
  }
  /** Textos cortos sin repetir ni vacíos. */
  texts(field: string, values: string[], max: number, length = 80, kept: readonly string[] = []): string[] {
    const out = [...new Set(values.map((v) => (kept.includes(v) ? v : v.trim())).filter(Boolean))];
    if (out.length > max) this.add(field, `Como máximo, ${max}.`);
    if (out.some((v) => v.length > length && !kept.includes(v))) this.add(field, `Cada uno puede tener ${length} caracteres como máximo.`);
    return out;
  }
}

// ---------- montar ----------

/** Lo guardado antes de editar y sus campos; `null` en un elemento nuevo. */
export type Before<F, D> = { data: D; fields: F } | null;
/** Campos que se leen juntos (`uses`) y datos que salen solo de ellos (`writes`). */
export type FieldGroup<F, D> = {
  uses: readonly (keyof F)[];
  writes: readonly (keyof D)[];
  build(fields: F, check: Checker, before: Before<F, D>, ctx: FormContext): Partial<D>;
};

const sameFields = <F,>(a: F, b: F, keys: readonly (keyof F)[]) => keys.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

export function defineForm<K extends EntryKind, F extends object>(kind: K, def: {
  read: Reader<F>;
  fields(data: EntryData[K] | null, ctx: FormContext): F;
  groups: readonly FieldGroup<F, EntryData[K]>[];
  refs?(fields: F, ctx: FormContext): [field: string, ref: Ref][];
}): EntryForm<K, F> {
  const fields = (data: EntryData[K] | null, ctx: FormContext) => def.read(def.fields(data, ctx));
  return {
    fields,
    ...(def.refs ? { refs: (raw: unknown, ctx: FormContext) => def.refs!(def.read(raw), ctx) } : {}),
    data(raw, prev, ctx) {
      const now = def.read(raw);
      const before = prev && { data: prev, fields: fields(prev, ctx) };
      const check = new Checker();
      const out: Partial<EntryData[K]> = { ...prev };
      for (const group of def.groups) {
        if (before && sameFields(now, before.fields, group.uses)) continue;
        const built = group.build(now, check, before, ctx);
        for (const key of group.writes) {
          delete out[key];
          if (built[key] !== undefined) out[key] = built[key];
        }
      }
      if (Object.keys(check.errors).length) return { ok: false, errors: check.errors };
      const valid = validateEntryData(kind, out);
      // No debería pasar: las comprobaciones de cada campo son más estrictas que el esquema
      return valid.ok ? { ok: true, data: valid.value } : { ok: false, errors: { form: `Datos no válidos (${valid.errors[0]}).` } };
    },
  };
}
