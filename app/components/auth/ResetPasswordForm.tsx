"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, LoaderCircle } from "lucide-react";
import { passwordError, PASSWORD_HINT } from "@/lib/shared/authRules";
import { AuthCard, AuthHeading, AuthSwitch, Field, FormNotice, PasswordInput, submitClass, type FieldMessage } from "@/app/components/auth/AuthField";

/* Nueva contraseña (destino del enlace de recuperación): mismas piezas que el acceso y el registro. */
export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  if (!token) {
    return (
      <>
        <AuthHeading title="Enlace no válido" />
        <AuthCard>
          <p className="text-center text-sm text-muted">
            Este enlace está incompleto. Pide uno nuevo desde la pantalla de recuperación.
          </p>
        </AuthCard>
        <AuthSwitch href="/forgot_password">Pedir un enlace nuevo</AuthSwitch>
      </>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    const invalid = passwordError(password); // las mismas reglas que el registro y el servidor
    const mismatch = password !== confirm ? "Las contraseñas no coinciden." : undefined;
    setErrors({ password: invalid ?? undefined, confirm: invalid ? undefined : mismatch });
    if (invalid || mismatch) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset_password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo cambiar la contraseña.");
      router.push("/sign_in?reset=success");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Ocurrió un error inesperado.");
      setLoading(false);
    }
  }

  const passwordMsg: FieldMessage = errors.password ? { tone: "error", text: errors.password } : { tone: "hint", text: PASSWORD_HINT };
  const confirmMsg: FieldMessage = errors.confirm ? { tone: "error", text: errors.confirm } : null;

  return (
    <>
      <AuthHeading title="Elige una contraseña nueva" description="La usarás a partir de ahora para iniciar sesión." />
      <AuthCard>
        <form onSubmit={handleSubmit} noValidate className="w-full">
          {notice && <FormNotice tone="error">{notice}</FormNotice>}

          <div className="mb-2 space-y-3">
            <Field id="password" label="Nueva contraseña" icon={Lock} message={passwordMsg} lines={2}>
              {(aria) => (
                <PasswordInput
                  id="password"
                  what="contraseña"
                  autoComplete="new-password"
                  invalid={aria["aria-invalid"]}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((s) => ({ ...s, password: undefined }));
                  }}
                  {...aria}
                />
              )}
            </Field>
            <Field id="confirm" label="Repite la contraseña" icon={Lock} message={confirmMsg}>
              {(aria) => (
                <PasswordInput
                  id="confirm"
                  what="confirmación"
                  autoComplete="new-password"
                  invalid={aria["aria-invalid"]}
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    if (errors.confirm) setErrors((s) => ({ ...s, confirm: undefined }));
                  }}
                  {...aria}
                />
              )}
            </Field>
          </div>

          <button type="submit" disabled={loading} className={submitClass}>
            {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
            {loading ? "Actualizando…" : "Actualizar contraseña"}
          </button>
        </form>
      </AuthCard>
    </>
  );
}
