"use client";

import { useRef, useState } from "react";
import { Mail, LoaderCircle } from "lucide-react";
import { AuthCard, AuthHeading, AuthSwitch, Field, FormNotice, fieldClass, submitClass, type FieldMessage } from "@/app/components/auth/AuthField";

/* Recuperar contraseña: mismas piezas que el acceso y el registro (`AuthField`). El error de formato va en el campo
   (borde, `aria-invalid`, mensaje asociado y foco); los del servidor, en un aviso de todo el formulario. */
export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [fieldMsg, setFieldMsg] = useState<FieldMessage>(null);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldMsg({ tone: "error", text: email.trim() ? "Escribe un correo electrónico válido." : "Escribe tu correo electrónico." });
      input.current?.focus();
      return;
    }
    setFieldMsg(null);
    setStatus("loading");
    try {
      const res = await fetch("/api/auth/forgot_password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo procesar la solicitud.");
      setStatus("success");
    } catch (err) {
      setStatus("idle");
      setNotice(err instanceof Error ? err.message : "Ocurrió un error inesperado.");
    }
  }

  if (status === "success") {
    return (
      <>
        <AuthHeading title="Revisa tu correo" />
        <AuthCard>
          <p className="text-center text-sm text-muted" role="status">
            Si el correo existe en nuestro sistema, hemos enviado un enlace para recuperar la contraseña. Si no lo ves en
            unos minutos, revisa también la carpeta de spam.
          </p>
        </AuthCard>
        <AuthSwitch href="/sign_in">Volver a iniciar sesión</AuthSwitch>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Recupera tu contraseña" description="Introduce tu correo y te enviaremos un enlace." />
      <AuthCard>
        <form onSubmit={handleSubmit} noValidate className="w-full">
          {notice && <FormNotice tone="error">{notice}</FormNotice>}

          <div className="mb-2">
            <Field id="email" label="Correo electrónico" icon={Mail} message={fieldMsg}>
              {(aria) => (
                <input
                  ref={input}
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldMsg) setFieldMsg(null);
                  }}
                  className={fieldClass(aria["aria-invalid"])}
                  {...aria}
                />
              )}
            </Field>
          </div>

          <button type="submit" disabled={status === "loading"} className={submitClass}>
            {status === "loading" && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
            {status === "loading" ? "Enviando…" : "Enviar enlace"}
          </button>
        </form>
      </AuthCard>
      <AuthSwitch href="/sign_in">¿Te has acordado? Inicia sesión</AuthSwitch>
    </>
  );
}
