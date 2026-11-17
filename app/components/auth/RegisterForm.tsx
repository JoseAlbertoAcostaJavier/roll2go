"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Lock, Mail, User } from "lucide-react";
import { AuthHeading, Field, FormNotice, PasswordInput, fieldClass, type FieldMessage } from "@/app/components/auth/AuthField";
import LegalNote from "@/app/components/auth/LegalNote";
import {
  PASSWORD_HINT,
  confirmError,
  emailError,
  passwordError,
  usernameError,
  validateSignUp,
  type SignUpErrors,
  type SignUpField,
} from "@/lib/shared/authRules";
import type { UsernameCheck } from "@/lib/shared/account";

const FIELDS: SignUpField[] = ["username", "email", "password", "confirm"];
const USERNAME_HINT = "3–20 caracteres: letras, números o guion bajo.";
// Versión corta de la regla para que el error quepa en una línea también en móvil
const USERNAME_ERROR = "Usa 3–20 letras, números o guion bajo.";
const EMAIL_HINT = "Te enviaremos un enlace para activar la cuenta.";

type Availability = { name: string; status: "checking" | UsernameCheck["status"] | "unknown" };

/* Validación progresiva: un campo vacío es neutro; mientras se escribe solo se ve la ayuda; el error aparece al salir
   del campo con un valor que no vale o al enviar. El servidor repite todas las comprobaciones. */
export default function RegisterForm() {
  const router = useRouter();
  const [values, setValues] = useState<Record<SignUpField, string>>({ username: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState<Partial<Record<SignUpField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<SignUpErrors>({});
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [formError, setFormError] = useState("");
  const [phase, setPhase] = useState<"idle" | "sending" | "done">("idle");

  const inFlight = useRef(false);
  const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkAbort = useRef<AbortController | null>(null);
  const refs = {
    username: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
    confirm: useRef<HTMLInputElement>(null),
  };

  // Disponibilidad del nombre: se pregunta 450 ms después de la última tecla y se cancela la consulta anterior
  function scheduleUsernameCheck(raw: string) {
    if (checkTimer.current) clearTimeout(checkTimer.current);
    checkAbort.current?.abort();
    const name = raw.trim();
    if (usernameError(name)) {
      setAvailability(null);
      return;
    }
    setAvailability({ name, status: "checking" });
    checkTimer.current = setTimeout(async () => {
      const ctrl = new AbortController();
      checkAbort.current = ctrl;
      try {
        const res = await fetch(`/api/auth/username?u=${encodeURIComponent(name)}`, { signal: ctrl.signal });
        const data = (await res.json()) as Partial<UsernameCheck>;
        setAvailability({ name, status: res.ok && data.status ? data.status : "unknown" });
      } catch (err) {
        if ((err as Error).name !== "AbortError") setAvailability({ name, status: "unknown" });
      }
    }, 450);
  }

  function update(field: SignUpField, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    if (serverErrors[field]) setServerErrors((e) => ({ ...e, [field]: undefined }));
    if (field === "username") scheduleUsernameCheck(value);
  }

  const blur = (field: SignUpField) => () => setTouched((t) => ({ ...t, [field]: true }));
  const showError = (field: SignUpField) => submitted || !!touched[field];

  const { username, email, password, confirm } = values;
  const currentAvailability = availability && availability.name === username.trim() ? availability.status : null;

  // Mensaje de cada campo
  function usernameMsg(): FieldMessage {
    if (serverErrors.username) return { tone: "error", text: serverErrors.username };
    if (!username.trim()) return submitted ? { tone: "error", text: "Elige un nombre de usuario." } : null;
    if (usernameError(username)) {
      return showError("username") ? { tone: "error", text: USERNAME_ERROR } : { tone: "hint", text: USERNAME_HINT };
    }
    if (currentAvailability === "taken") return { tone: "error", text: "Ese nombre de usuario ya está en uso." };
    if (currentAvailability === "available") return { tone: "ok", text: "Disponible." };
    if (currentAvailability === "checking") return { tone: "hint", text: "Comprobando si está libre…" };
    return { tone: "hint", text: USERNAME_HINT };
  }

  function emailMsg(): FieldMessage {
    if (serverErrors.email) return { tone: "error", text: serverErrors.email };
    if (!email.trim()) return submitted ? { tone: "error", text: "Escribe tu correo electrónico." } : { tone: "hint", text: EMAIL_HINT };
    const err = emailError(email);
    if (err && showError("email")) return { tone: "error", text: err };
    return { tone: "hint", text: EMAIL_HINT };
  }

  function passwordMsg(): FieldMessage {
    if (serverErrors.password) return { tone: "error", text: serverErrors.password };
    if (!password) return submitted ? { tone: "error", text: "Elige una contraseña." } : { tone: "hint", text: PASSWORD_HINT };
    const err = passwordError(password, { username, email });
    if (err && showError("password")) return { tone: "error", text: err };
    return { tone: "hint", text: PASSWORD_HINT };
  }

  // La coincidencia se comprueba en vivo; mientras se va escribiendo el principio de la contraseña, es neutra
  function confirmMsg(): FieldMessage {
    if (serverErrors.confirm) return { tone: "error", text: serverErrors.confirm };
    if (!confirm) return submitted ? { tone: "error", text: "Repite la contraseña." } : null;
    if (!confirmError(password, confirm)) return { tone: "ok", text: "Las contraseñas coinciden." };
    if (password.startsWith(confirm) && !showError("confirm")) return null;
    return { tone: "error", text: "Las contraseñas no coinciden." };
  }

  const messages: Record<SignUpField, FieldMessage> = {
    username: usernameMsg(),
    email: emailMsg(),
    password: passwordMsg(),
    confirm: confirmMsg(),
  };

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (inFlight.current) return;
    setFormError("");
    setSubmitted(true);

    const found: SignUpErrors = validateSignUp({ username, email, password, confirm });
    if (currentAvailability === "taken") found.username = "Ese nombre de usuario ya está en uso.";
    const first = FIELDS.find((f) => found[f]);
    if (first) {
      refs[first].current?.focus();
      return;
    }

    inFlight.current = true;
    setPhase("sending");
    try {
      const res = await fetch("/api/auth/sign_up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Se conserva todo lo escrito; solo se marca el campo que ha fallado
        if (data.errors) {
          setServerErrors(data.errors);
          const failed = FIELDS.find((f) => data.errors[f]);
          if (failed) refs[failed].current?.focus();
        } else {
          setFormError(data.error ?? "No se pudo crear la cuenta. Inténtalo de nuevo.");
        }
        setPhase("idle");
        return;
      }
      setPhase("done");
      router.push(`/verify?email=${encodeURIComponent(email.trim())}`);
    } catch {
      setFormError("No hemos podido conectar con el servidor. Comprueba tu conexión y vuelve a pulsar «Crear cuenta».");
      setPhase("idle");
    } finally {
      inFlight.current = false;
    }
  }

  const busy = phase !== "idle";

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={busy} className="w-full">
      <AuthHeading
        title="Crear cuenta"
        description="Únete a Roll2Go para crear tus personajes y campañas. Todos los campos son obligatorios."
      />

      {formError && <FormNotice tone="error">{formError}</FormNotice>}
      {phase === "done" && <FormNotice tone="ok">Listo. Te llevamos a la pantalla para verificar tu correo…</FormNotice>}

      <div className="space-y-3">
        <Field id="username" label="Nombre de usuario" icon={User} message={messages.username}>
          {(aria) => (
            <input
              ref={refs.username}
              id="username"
              name="username"
              type="text"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              value={username}
              onChange={(e) => update("username", e.target.value)}
              onBlur={blur("username")}
              className={fieldClass(aria["aria-invalid"])}
              {...aria}
            />
          )}
        </Field>

        <Field id="email" label="Correo electrónico" icon={Mail} message={messages.email}>
          {(aria) => (
            <input
              ref={refs.email}
              id="email"
              name="email"
              type="email"
              inputMode="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => update("email", e.target.value)}
              onBlur={blur("email")}
              className={fieldClass(aria["aria-invalid"])}
              {...aria}
            />
          )}
        </Field>

        <Field id="password" label="Contraseña" icon={Lock} message={messages.password} lines={2}>
          {(aria) => (
            <PasswordInput
              ref={refs.password}
              id="password"
              name="password"
              what="contraseña"
              required
              autoComplete="new-password"
              invalid={aria["aria-invalid"]}
              value={password}
              onChange={(e) => update("password", e.target.value)}
              onBlur={blur("password")}
              {...aria}
            />
          )}
        </Field>

        <Field id="confirm" label="Repite la contraseña" icon={Lock} message={messages.confirm}>
          {(aria) => (
            <PasswordInput
              ref={refs.confirm}
              id="confirm"
              name="confirm"
              what="confirmación"
              required
              autoComplete="new-password"
              invalid={aria["aria-invalid"]}
              value={confirm}
              onChange={(e) => update("confirm", e.target.value)}
              onBlur={blur("confirm")}
              {...aria}
            />
          )}
        </Field>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-brand px-5 py-2.5 font-heading font-bold text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-60"
      >
        {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        {phase === "sending" ? "Creando cuenta…" : phase === "done" ? "Redirigiendo…" : "Crear cuenta"}
      </button>
      <LegalNote />

      <p className="mt-6 text-center text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href="/sign_in" className="font-semibold text-fg hover:text-brand-soft">
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
