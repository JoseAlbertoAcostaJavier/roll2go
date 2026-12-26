"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useDistanceUnit } from "@/app/components/ui/DistanceUnit";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { card, cardTitle, errorClass, field, labelClass, secondaryButtonSm } from "@/app/components/ui/formStyles";
import type { FormErrors } from "@/lib/rules/entries/formKit";
import { fromFeet, toFeetInput } from "@/lib/rules/entries/distanceField";

/* Campos de los formularios de contenido. Cada uno tiene un `name`, que es también el de su error: el servidor contesta
   `{ "time.amount": "…" }` y el mensaje sale debajo de ese campo. */
export const FormErrorsContext = createContext<FormErrors>({});
export const fieldId = (name: string) => `entry-${name}`;

function useField(name: string, hint?: ReactNode) {
  const error = useContext(FormErrorsContext)[name];
  const id = fieldId(name);
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return { id, error, aria: { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy } as const };
}

export function FieldError({ name }: { name: string }) {
  const error = useContext(FormErrorsContext)[name];
  return error ? <p id={`${fieldId(name)}-error`} role="alert" className={errorClass}>{error}</p> : null;
}

type Common = { name: string; label: string; hint?: ReactNode; className?: string };

function Wrap({ name, label, hint, className = "", children }: Common & { children: ReactNode }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={fieldId(name)} className={labelClass}>{label}</label>
      {children}
      {hint && <p id={`${fieldId(name)}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={card} aria-labelledby={id}>
      <h2 id={id} className={cardTitle}>{title}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

/** Campos en fila, que pasan a dos o a una columna según el ancho. */
export const Row = ({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 }) => (
  <div className={`grid items-start gap-4 ${{ 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "grid-cols-2 lg:grid-cols-4" }[cols]}`}>{children}</div>
);

export function TextField({ value, onChange, maxLength = 300, rows, placeholder, ...common }: Common & {
  value: string; onChange: (v: string) => void; maxLength?: number; /** Con filas, un cuadro de varias líneas. */ rows?: number; placeholder?: string;
}) {
  const { id, aria } = useField(common.name, common.hint);
  const props = { id, value, maxLength, placeholder, className: field, onChange: (e: { target: { value: string } }) => onChange(e.target.value), ...aria };
  return <Wrap {...common}>{rows ? <textarea rows={rows} {...props} /> : <input type="text" autoComplete="off" {...props} />}</Wrap>;
}

/** Número entero o decimal. Vacío es `NaN`, que el servidor rechaza donde haga falta un número. */
export function NumberField({ value, onChange, min, max, step, ...common }: Common & {
  value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number | "any";
}) {
  const { id, aria } = useField(common.name, common.hint);
  return (
    <Wrap {...common}>
      <input
        id={id} type="number" inputMode={step === "any" ? "decimal" : "numeric"} min={min} max={max} step={step} className={field} {...aria}
        value={Number.isFinite(value) ? value : ""} onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      />
    </Wrap>
  );
}

export type Option = readonly [id: string, label: string];

export function SelectField({ value, onChange, options, empty, ...common }: Common & {
  value: string; onChange: (v: string) => void; options: readonly Option[]; /** Texto de la opción vacía, si puede quedarse sin elegir. */ empty?: string;
}) {
  const { id, aria } = useField(common.name, common.hint);
  return (
    <Wrap {...common}>
      <NativeSelect id={id} value={value} filled={!!value} onChange={(e) => onChange(e.target.value)} {...aria}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </NativeSelect>
    </Wrap>
  );
}

export function CheckField({ name, label, checked, onChange, hint }: Omit<Common, "className"> & { checked: boolean; onChange: (v: boolean) => void }) {
  const { id, aria } = useField(name, hint);
  return (
    <div>
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4.5 accent-brand" {...aria} />
        {label}
      </label>
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

/** Una opción de unas pocas, todas a la vista. */
export function ChoiceField({ name, label, value, onChange, options }: Omit<Common, "hint" | "className"> & { value: string; onChange: (v: string) => void; options: readonly Option[] }) {
  const { id, aria } = useField(name);
  return (
    <fieldset id={id} tabIndex={-1} className="min-w-0 focus:outline-none" aria-describedby={aria["aria-describedby"]}>
      <legend className={labelClass}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <label
            key={v}
            className={`inline-flex min-h-11 cursor-pointer items-center rounded-md border px-4 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
              value === v ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`}
          >
            <input type="radio" name={id} className="sr-only" checked={value === v} onChange={() => onChange(v)} />
            {text}
          </label>
        ))}
      </div>
      <FieldError name={name} />
    </fieldset>
  );
}

/** Varias opciones de una lista, todas a la vista. Lo que ya tenía y no está en la lista se conserva como una opción más. */
export function ChipsField({ name, label, hint, value, onChange, options, className = "", hide }: Common & {
  value: string[]; onChange: (v: string[]) => void; options: readonly Option[]; /** Valores que se conservan sin enseñarlos. */ hide?: (v: string) => boolean;
}) {
  const { id, aria } = useField(name, hint);
  const known = new Set(options.map(([v]) => v));
  const all = [...options, ...value.filter((v) => !known.has(v) && !hide?.(v)).map((v) => [v, v] as const)];
  return (
    <fieldset id={id} tabIndex={-1} className={`min-w-0 focus:outline-none ${className}`} aria-describedby={aria["aria-describedby"]}>
      <legend className={labelClass}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {all.map(([v, text]) => {
          const on = value.includes(v);
          return (
            <label
              key={v}
              className={`inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                on ? "border-brand bg-brand/10 font-semibold text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])} />
              {text}
            </label>
          );
        })}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
      <FieldError name={name} />
    </fieldset>
  );
}

/** Distancia: se escribe en la unidad del usuario y su valor va siempre en pies (`NaN` si está vacía o no se entiende). */
export function DistanceField({ value, onChange, ...common }: Common & { value: number; onChange: (feet: number) => void }) {
  const unit = useDistanceUnit();
  const { id, aria } = useField(common.name, common.hint);
  const [text, setText] = useState(() => fromFeet(value, unit));
  return (
    <Wrap {...common} label={`${common.label} (${unit === "m" ? "m" : "pies"})`}>
      <input
        id={id} type="text" inputMode="decimal" autoComplete="off" className={field} {...aria} value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(toFeetInput(e.target.value, unit) ?? NaN);
        }}
      />
    </Wrap>
  );
}

/** Una lista de textos, uno por línea. */
export function LinesField({ value, onChange, rows = 4, ...common }: Common & { value: string[]; onChange: (v: string[]) => void; rows?: number }) {
  const { id, aria } = useField(common.name, common.hint);
  const [text, setText] = useState(() => value.join("\n"));
  return (
    <Wrap {...common}>
      <textarea id={id} rows={rows} className={field} {...aria} value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split("\n")); }} />
    </Wrap>
  );
}

const rowButton = "inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg disabled:opacity-40";

/** Lista de filas que se añaden, se quitan y se ordenan. Al añadir, el foco va a la fila nueva; al quitar, a la anterior o a «Añadir». */
export function RowsField<T>({ name, label, addLabel, rowLabel, value, onChange, blank, max, children, sortable = true, hideLabel = false }: {
  name: string; label: string; addLabel: string; /** «Rasgo 2», para los lectores de pantalla. */ rowLabel: (i: number) => string;
  value: T[]; onChange: (v: T[]) => void; blank: () => T; max: number; sortable?: boolean; /** Si ya lo dice el título de la sección. */ hideLabel?: boolean;
  children: (row: T, set: (patch: Partial<T>) => void, i: number) => ReactNode;
}) {
  const { id } = useField(name);
  const box = useRef<HTMLFieldSetElement>(null);
  // Identidad de cada fila: sus campos guardan lo que se está escribiendo y no deben pasar de una a otra al borrar
  const [ids, setIds] = useState(() => value.map((_, i) => i));
  const next = useRef(value.length);

  const focusRow = (key: number | undefined) => requestAnimationFrame(() => {
    const row = key === undefined ? null : box.current?.querySelector<HTMLElement>(`[data-row="${id}:${key}"]`);
    (row?.querySelector<HTMLElement>("input, select, textarea") ?? box.current?.querySelector<HTMLElement>(`[data-add="${id}"]`))?.focus();
  });
  function add() {
    const key = next.current++;
    setIds([...ids, key]);
    onChange([...value, blank()]);
    focusRow(key);
  }
  function remove(i: number) {
    setIds(ids.filter((_, j) => j !== i));
    onChange(value.filter((_, j) => j !== i));
    focusRow(ids[i - 1]);
  }
  function move(i: number, to: number) {
    const swap = <X,>(list: X[]) => list.map((x, j) => (j === i ? list[to] : j === to ? list[i] : x));
    setIds(swap(ids));
    onChange(swap(value));
  }

  return (
    <fieldset ref={box} id={id} tabIndex={-1} className="min-w-0 focus:outline-none">
      <legend className={hideLabel ? "sr-only" : labelClass}>{label}</legend>
      <ul className="space-y-3">
        {value.map((row, i) => (
          <li key={ids[i]} data-row={`${id}:${ids[i]}`} className="flex flex-col gap-2 rounded-md border border-line p-3 sm:flex-row sm:items-start">
            <div className="min-w-0 sm:flex-1">{children(row, (patch) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r))), i)}</div>
            <div className="flex shrink-0 self-end sm:self-auto">
              {sortable && value.length > 1 && (
                <>
                  <button type="button" className={rowButton} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Subir ${rowLabel(i)}`}><ArrowUp size={16} aria-hidden="true" /></button>
                  <button type="button" className={rowButton} disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label={`Bajar ${rowLabel(i)}`}><ArrowDown size={16} aria-hidden="true" /></button>
                </>
              )}
              <button type="button" className={rowButton} onClick={() => remove(i)} aria-label={`Quitar ${rowLabel(i)}`}><Trash2 size={16} aria-hidden="true" /></button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" data-add={id} onClick={add} disabled={value.length >= max} className={`${secondaryButtonSm} ${value.length ? "mt-3" : ""}`}>
        <Plus size={14} aria-hidden="true" /> {addLabel}
      </button>
      <FieldError name={name} />
    </fieldset>
  );
}
