"use client";

import { useState, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import Link from "next/link";
import { ArrowRight, Check, Eye, EyeOff, type LucideIcon } from "lucide-react";

/* Piezas de los formularios de inicio de sesión y registro: etiqueta, campo con icono y una línea de mensaje debajo
   que siempre ocupa su sitio (así la tarjeta no salta cuando aparece o desaparece un error). */

export type FieldMessage = { tone: "error" | "hint" | "ok"; text: string } | null;

const TONE = { error: "text-danger", hint: "text-muted", ok: "text-success" } as const;

/** Clases del campo. `autofill:` evita el fondo amarillo o azul del autocompletado sin cambiar cómo funciona. */
export const fieldClass = (invalid: boolean, withToggle = false) =>
  `w-full rounded-md border bg-surface-inset py-2.5 pl-10 ${withToggle ? "pr-12" : "pr-3"} text-base text-fg placeholder:text-muted transition-colors focus:outline-none sm:text-sm ` +
  `autofill:shadow-[inset_0_0_0_1000px_var(--color-surface-inset)] autofill:[-webkit-text-fill-color:var(--color-fg)] autofill:caret-fg ` +
  (invalid ? "border-danger focus:border-danger" : "border-line-strong focus:border-brand");

type FieldProps = {
  id: string;
  label: string;
  icon: LucideIcon;
  message: FieldMessage;
  /** Algo a la derecha de la etiqueta (p. ej. «¿Has olvidado tu contraseña?») */
  aside?: ReactNode;
  /** Líneas que reserva el mensaje: 2 si la ayuda es larga */
  lines?: 1 | 2;
  children: (aria: { "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
};

/** Etiqueta + campo (render prop, para pasarle los atributos ARIA) + mensaje. */
export function Field({ id, label, icon: Icon, message, aside, lines = 1, children }: FieldProps) {
  const msgId = `${id}-msg`;
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <label htmlFor={id} className="text-sm font-semibold text-fg">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <Icon size={18} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted" aria-hidden="true" />
        {children({ "aria-invalid": message?.tone === "error", "aria-describedby": message ? msgId : undefined })}
      </div>
      {/* aria-live: el lector anuncia el error o la disponibilidad del nombre cuando cambian */}
      <p
        id={msgId}
        aria-live="polite"
        className={`mt-1 flex items-start gap-1 text-xs leading-[1.6] ${lines === 2 ? "min-h-[3.2em]" : "min-h-[1.6em]"} ${message ? TONE[message.tone] : ""}`}
      >
        {message?.tone === "ok" && <Check size={14} className="mt-px shrink-0" aria-hidden="true" />}
        {message?.text}
      </p>
    </div>
  );
}

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  id: string;
  ref?: Ref<HTMLInputElement>;
  invalid: boolean;
  /** Cómo se llama el campo en el botón: «contraseña» o «confirmación» */
  what: string;
};

/** Campo de contraseña oculto por defecto, con un botón accesible para mostrarla u ocultarla. Se puede pegar. */
export function PasswordInput({ id, ref, invalid, what, ...rest }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <input ref={ref} id={id} type={visible ? "text" : "password"} className={fieldClass(invalid, true)} {...rest} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={`Mostrar ${what}`}
        aria-pressed={visible}
        aria-controls={id}
        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:text-fg"
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </>
  );
}

/** Aviso de todo el formulario (error de credenciales, conexión, límite de intentos o éxito). */
export function FormNotice({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`mb-5 rounded-md border px-3 py-2.5 text-sm ${
        tone === "error" ? "border-danger/50 bg-danger/10 text-fg" : "border-success/40 bg-success/10 text-success"
      }`}
    >
      {children}
    </div>
  );
}

/** Título centrado sobre la tarjeta del formulario. */
export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <header className="space-y-2 text-center">
      <h1 className="font-heading text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{title}</h1>
      {description && <p className="text-sm text-muted">{description}</p>}
    </header>
  );
}

/** Tarjeta del formulario en las pantallas de dos columnas. */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-4xl border border-line bg-panel/90 p-5 shadow-[0_20px_70px_-30px_rgb(0_0_0/0.8)] backdrop-blur sm:p-8">
      {children}
    </div>
  );
}

/** Botón ancho bajo la tarjeta para cambiar de pantalla («¿No tienes cuenta? Regístrate gratis»). */
export function AuthSwitch({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-4 py-4 text-center text-sm font-semibold text-fg transition-colors hover:border-brand/60 hover:bg-brand/10 hover:text-brand-soft"
    >
      {children}
      <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/** Botón principal de los formularios. */
export const submitClass =
  "flex w-full items-center justify-center gap-2 rounded-md bg-brand px-5 py-2.5 font-heading font-bold text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-60";
