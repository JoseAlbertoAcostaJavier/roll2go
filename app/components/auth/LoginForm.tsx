"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LoaderCircle, Lock, User } from "lucide-react";
import { AuthCard, AuthHeading, AuthSwitch, Field, FormNotice, PasswordInput, fieldClass, submitClass, type FieldMessage } from "@/app/components/auth/AuthField";
import LegalNote from "@/app/components/auth/LegalNote";
import { SIGN_IN_FAILED } from "@/lib/shared/authRules";

type Notice =
  | { kind: "credentials" | "server"; text: string }
  | { kind: "network" }
  | null;

// redirectTo: a dónde ir tras entrar (por defecto la portada)
export default function LoginForm({ redirectTo = "/" }: { redirectTo?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // ?reset=success: viene de cambiar la contraseña
  const resetSuccess = searchParams?.get("reset") === "success";

  // "identifier" puede ser el correo o el nombre de usuario
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [empty, setEmpty] = useState<{ identifier?: boolean; password?: boolean }>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [phase, setPhase] = useState<"idle" | "sending" | "done">("idle");
  // Evita un segundo envío si se pulsa dos veces antes de que React desactive el botón
  const inFlight = useRef(false);
  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;

    const missing = { identifier: !identifier.trim(), password: !password };
    setEmpty(missing);
    if (missing.identifier || missing.password) {
      (missing.identifier ? identifierRef : passwordRef).current?.focus();
      return;
    }

    inFlight.current = true;
    setNotice(null);
    setPhase("sending");
    try {
      const res = await fetch("/api/auth/sign_in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password, remember }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Contraseña correcta pero cuenta sin verificar: se lleva al usuario a pedir otro enlace
        if (data.code === "unverified") {
          setPhase("done");
          router.push(`/verify?email=${encodeURIComponent(data.email)}`);
          return;
        }
        if (res.status === 401) {
          // Se conserva lo escrito en el usuario; la contraseña se vacía para volver a escribirla
          setNotice({ kind: "credentials", text: data.error ?? SIGN_IN_FAILED });
          setPassword("");
          passwordRef.current?.focus();
        } else {
          setNotice({ kind: "server", text: data.error ?? "No se pudo iniciar sesión. Inténtalo de nuevo." });
        }
        setPhase("idle");
        return;
      }
      setPhase("done");
      router.push(redirectTo);
      router.refresh();
    } catch {
      // Sin conexión: no se borra nada, basta con volver a pulsar
      setNotice({ kind: "network" });
      setPhase("idle");
    } finally {
      inFlight.current = false;
    }
  }

  const busy = phase !== "idle";
  const identifierMsg: FieldMessage = empty.identifier ? { tone: "error", text: "Escribe tu correo o tu nombre de usuario." } : null;
  const passwordMsg: FieldMessage = empty.password ? { tone: "error", text: "Escribe tu contraseña." } : null;

  return (
    <>
      <AuthHeading title="Inicia sesión en tu cuenta" />
      <AuthCard>
        <form onSubmit={handleSubmit} noValidate aria-busy={busy} className="w-full">
          {resetSuccess && !notice && (
            <FormNotice tone="ok">Contraseña actualizada. Ya puedes iniciar sesión con la nueva.</FormNotice>
          )}
          {notice?.kind === "credentials" && (
            <FormNotice tone="error">
              {notice.text}{" "}
              <Link href="/forgot_password" className="font-semibold text-brand-soft underline-offset-2 hover:underline">
                Recuperar la contraseña
              </Link>
            </FormNotice>
          )}
          {notice?.kind === "server" && <FormNotice tone="error">{notice.text}</FormNotice>}
          {notice?.kind === "network" && (
            <FormNotice tone="error">
              No hemos podido conectar con el servidor. Comprueba tu conexión y vuelve a pulsar «Iniciar sesión»: no hace
              falta escribir nada de nuevo.
            </FormNotice>
          )}

          <div className="space-y-3">
            <Field id="identifier" label="Correo o nombre de usuario" icon={User} message={identifierMsg}>
              {(aria) => (
                <input
                  ref={identifierRef}
                  id="identifier"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (empty.identifier) setEmpty((s) => ({ ...s, identifier: false }));
                  }}
                  className={fieldClass(aria["aria-invalid"])}
                  {...aria}
                />
              )}
            </Field>

            <Field
              id="password"
              label="Contraseña"
              icon={Lock}
              message={passwordMsg}
              aside={
                <Link href="/forgot_password" className="text-sm text-muted transition-colors hover:text-brand-soft">
                  ¿Has olvidado tu contraseña?
                </Link>
              }
            >
              {(aria) => (
                <PasswordInput
                  ref={passwordRef}
                  id="password"
                  name="password"
                  what="contraseña"
                  required
                  autoComplete="current-password"
                  invalid={aria["aria-invalid"]}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (empty.password) setEmpty((s) => ({ ...s, password: false }));
                  }}
                  {...aria}
                />
              )}
            </Field>
          </div>

          {/* «Recuérdame»: con la casilla la sesión dura 30 días aunque se cierre el navegador; sin ella, se cierra con
              el navegador (y como mucho dura un día). La etiqueta entera es el área táctil. */}
          <label htmlFor="remember" className="-mx-1 mb-5 mt-1 flex min-h-11 cursor-pointer items-start gap-3 rounded-md px-1 py-2">
            <input
              id="remember"
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              aria-describedby="remember-hint"
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span className="text-sm leading-snug">
              <span className="text-fg">Mantener la sesión iniciada en este dispositivo</span>
              <span id="remember-hint" className="mt-0.5 block text-xs text-muted">
                Durante 30 días. Mejor no en ordenadores compartidos.
              </span>
            </span>
          </label>

          <button type="submit" disabled={busy} className={submitClass}>
            {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
            {phase === "sending" ? "Iniciando sesión…" : phase === "done" ? "Entrando…" : "Iniciar sesión"}
          </button>
        </form>
      </AuthCard>
      <AuthSwitch href="/sign_up">¿No tienes cuenta? Regístrate gratis</AuthSwitch>
      <LegalNote action="Al iniciar sesión" />
    </>
  );
}
