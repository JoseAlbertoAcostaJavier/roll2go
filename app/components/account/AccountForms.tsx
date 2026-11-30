"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle, CircleAlert, CircleCheck, LoaderCircle, MailCheck, X } from "lucide-react";
import PasswordInput from "@/app/components/ui/PasswordInput";
import { cardTitle, errorClass, field, labelClass, primaryButton, successClass } from "@/app/components/ui/formStyles";
import { USERNAME_RULE, type UsernameCheck } from "@/lib/shared/account";
import { PASSWORD_MAX_BYTES, passwordError } from "@/lib/shared/authRules";

/* Cada apartado es un formulario propio, plano y separado del anterior por una línea (sin cajas apiladas). */
const card = "border-t border-line py-8 first:border-t-0 first:pt-0";

// Envía un cambio de cuenta a la API y devuelve el resultado, sin romperse si la respuesta no es JSON
async function send(payload: Record<string, unknown>) {
  try {
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true as const, data: data as Record<string, unknown> | null };
    return { ok: false as const, error: (data?.error as string) ?? `El servidor ha respondido con un error (${res.status}).` };
  } catch {
    return { ok: false as const, error: "No se pudo conectar con el servidor." };
  }
}

function useAction() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function run(payload: Record<string, unknown>, okMessage: string | ((data: Record<string, unknown> | null) => string), after?: () => void) {
    setLoading(true);
    setError("");
    setSuccess("");
    const r = await send(payload);
    setLoading(false);
    if (!r.ok) return setError(r.error);
    setSuccess(typeof okMessage === "function" ? okMessage(r.data) : okMessage);
    after?.();
    router.refresh();
  }
  return { loading, error, success, run };
}

function Feedback({ error, success }: { error: string; success: string }) {
  return (
    <>
      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
      {success && <p className={`mt-3 ${successClass}`} role="status">{success}</p>}
    </>
  );
}

// Disponibilidad del nombre de usuario mientras se escribe (pasados 350 ms sin teclear)
function useUsernameCheck(value: string, current: string) {
  const [check, setCheck] = useState<UsernameCheck | null>(null);
  const [checking, setChecking] = useState(false);
  const term = value.trim();
  useEffect(() => {
    if (term === current) return;
    if (!/^[A-Za-z0-9_]{3,20}$/.test(term)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const res = await fetch(`/api/account/username?u=${encodeURIComponent(term)}`, { signal: controller.signal });
        if (res.ok) setCheck(await res.json());
        else setCheck(null);
      } catch {
        /* sin conexión: se comprobará al enviar */
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, current]);
  // Lo que se puede saber sin preguntar al servidor
  if (term === current) return { check: null, checking: false };
  if (!/^[A-Za-z0-9_]{3,20}$/.test(term)) {
    return { check: term ? ({ status: "invalid", message: USERNAME_RULE } as UsernameCheck) : null, checking: false };
  }
  return { check: check && !checking ? check : null, checking };
}

function UsernameForm({ username }: { username: string }) {
  const [value, setValue] = useState(username);
  const { loading, error, success, run } = useAction();
  const { check, checking } = useUsernameCheck(value, username);
  const blocked = check?.status === "invalid" || check?.status === "taken";
  return (
    <form
      noValidate
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        if (blocked) return;
        run({ kind: "username", username: value.trim() }, "Nombre de usuario actualizado. Úsalo a partir de ahora para iniciar sesión.");
      }}
    >
      <h2 className={cardTitle}>Nombre de usuario</h2>
      <label htmlFor="username" className={labelClass}>Usuario (@)</label>
      <input
        id="username"
        type="text"
        maxLength={20}
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={field}
        aria-invalid={blocked}
        aria-describedby="username-help username-check"
      />
      <p id="username-check" aria-live="polite" className="mt-1 min-h-5 text-xs">
        {checking ? (
          <span className="inline-flex items-center gap-1 text-muted"><LoaderCircle size={12} className="animate-spin" aria-hidden="true" /> Comprobando...</span>
        ) : check?.status === "available" ? (
          <span className="inline-flex items-center gap-1 text-success"><Check size={12} aria-hidden="true" /> {check.message}</span>
        ) : check ? (
          <span className="inline-flex items-center gap-1 text-danger"><X size={12} aria-hidden="true" /> {check.message}</span>
        ) : null}
      </p>
      <p id="username-help" className="text-xs text-muted">
        Entre 3 y 20 caracteres: letras, números y guion bajo. Con él también se inicia sesión y cambia la dirección de tu perfil
        (/users/{value.trim() || username}).
      </p>
      <button type="submit" disabled={loading || value.trim() === username || blocked} className={`${primaryButton} mt-4`}>
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />} Cambiar usuario
      </button>
      <Feedback error={error} success={success} />
    </form>
  );
}

function PasswordForm({ username, email }: { username: string; email: string }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const { loading, error, success, run } = useAction();
  const [localError, setLocalError] = useState("");
  const tooLong = new TextEncoder().encode(next).length > PASSWORD_MAX_BYTES; // bcrypt cuenta bytes, no letras
  const mismatch = confirm.length > 0 && next !== confirm;
  // Requisitos que se van marcando mientras escribes (las mismas reglas que comprueba el servidor)
  const rule = next ? passwordError(next, { username, email }) : "x";
  const requirements = [
    { label: "Al menos 8 caracteres", ok: next.length >= 8 && !tooLong },
    { label: "Que no sea tu usuario, tu correo ni una de las más usadas", ok: next.length >= 8 && !tooLong && !rule },
    { label: "Las dos contraseñas coinciden", ok: confirm.length > 0 && next === confirm },
  ];
  return (
    <form
      noValidate
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        setLocalError("");
        if (!current) return setLocalError("Escribe tu contraseña actual.");
        const invalid = passwordError(next, { username, email }); // las mismas reglas que el registro y el servidor
        if (invalid) return setLocalError(invalid);
        if (next !== confirm) return setLocalError("Las contraseñas nuevas no coinciden.");
        run(
          { kind: "password", currentPassword: current, newPassword: next },
          "Contraseña actualizada. Hemos cerrado la sesión en tus otros dispositivos; aquí sigues dentro.",
          () => {
            setCurrent("");
            setNext("");
            setConfirm("");
          },
        );
      }}
    >
      <h2 className={cardTitle}>Contraseña</h2>
      <p className="-mt-2 mb-4 text-sm text-muted">
        Al cambiarla, se cierra la sesión en tus otros dispositivos y navegadores. En este seguirás dentro.
      </p>
      <div className="mb-4">
        <label htmlFor="pw-current" className={labelClass}>Contraseña actual</label>
        <PasswordInput id="pw-current" value={current} onChange={setCurrent} autoComplete="current-password" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pw-new" className={labelClass}>Contraseña nueva</label>
          <PasswordInput id="pw-new" value={next} onChange={setNext} autoComplete="new-password" describedBy="pw-rules" invalid={tooLong} />
        </div>
        <div>
          <label htmlFor="pw-confirm" className={labelClass}>Confirma la contraseña nueva</label>
          <PasswordInput id="pw-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" describedBy="pw-rules" invalid={mismatch} />
        </div>
      </div>
      {tooLong && <p className={`${errorClass} text-sm`}>Como mucho 72 caracteres (menos si lleva tildes o emojis).</p>}
      <ul id="pw-rules" className="mt-4 space-y-2 text-sm">
        {requirements.map((r) => (
          <li key={r.label} className={`flex items-center gap-2 ${r.ok ? "text-fg" : "text-muted"}`}>
            {r.ok ? (
              <CircleCheck size={16} className="shrink-0 text-success" aria-hidden="true" />
            ) : (
              <Circle size={16} className="shrink-0 text-line-strong" aria-hidden="true" />
            )}
            {r.label}
            <span className="sr-only">{r.ok ? "(cumplido)" : "(pendiente)"}</span>
          </li>
        ))}
      </ul>
      <button type="submit" disabled={loading || !current || !next || !confirm} className={`${primaryButton} mt-4`}>
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />} Cambiar contraseña
      </button>
      <Feedback error={localError || error} success={success} />
    </form>
  );
}

function EmailForm({ email, pendingEmail }: { email: string; pendingEmail: string | null }) {
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const { loading, error, success, run } = useAction();
  const emailInvalid = value.trim().length > 3 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  return (
    <form
      noValidate
      className={card}
      onSubmit={(e) => {
        e.preventDefault();
        run({ kind: "email", newEmail: value.trim(), currentPassword: password }, "Te hemos enviado un enlace de verificación al correo nuevo. El cambio no se aplica hasta que lo pulses.", () => {
          setValue("");
          setPassword("");
        });
      }}
    >
      <h2 className={cardTitle}>Correo electrónico</h2>
      <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        Correo actual: <strong className="break-all text-fg">{email}</strong>
        <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-fg">
          <MailCheck size={12} aria-hidden="true" /> Verificado
        </span>
      </p>
      {pendingEmail && (
        <div className="mb-4 rounded-lg border border-line-strong bg-surface p-3 text-sm text-muted" role="status">
          <p className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-brand-soft/60 px-2 py-0.5 text-xs font-semibold text-fg">
              <CircleAlert size={12} className="text-brand-soft" aria-hidden="true" /> Pendiente de verificar
            </span>
            <strong className="break-all text-fg">{pendingEmail}</strong>
          </p>
          <p className="mt-2">
            Pulsa el enlace que te hemos enviado a esa dirección para completar el cambio (caduca a los 30 minutos). Hasta
            entonces, tu correo sigue siendo el actual. Si no te llega, vuelve a pedir el cambio.
          </p>
        </div>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2">
      <div>
        <label htmlFor="new-email" className={labelClass}>Correo nuevo</label>
        <input id="new-email" type="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} className={field} aria-invalid={emailInvalid} aria-describedby="new-email-check" />
        <p id="new-email-check" aria-live="polite" className="mt-1 min-h-5 text-xs text-danger">
          {emailInvalid ? "Escribe un correo electrónico válido." : value.trim().toLowerCase() === email ? "Ese ya es tu correo actual." : ""}
        </p>
      </div>
      <div>
        <label htmlFor="email-pw" className={labelClass}>Contraseña actual</label>
        <PasswordInput id="email-pw" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      </div>
      <button type="submit" disabled={loading || !value || !password || emailInvalid || value.trim().toLowerCase() === email} className={`${primaryButton} mt-4`}>
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />} Cambiar correo
      </button>
      <Feedback error={error} success={success} />
    </form>
  );
}

export default function AccountForms({
  username, email, pendingEmail,
}: {
  username: string; email: string; pendingEmail: string | null;
}) {
  return (
    <div>
      <UsernameForm username={username} />
      <EmailForm email={email} pendingEmail={pendingEmail} />
      <PasswordForm username={username} email={email} />
    </div>
  );
}