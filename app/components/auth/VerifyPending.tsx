"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { NoticeCard } from "@/app/components/auth/AuthLayouts";

/* Pantalla "Revisa tu correo": a ella se llega tras registrarse o al intentar entrar con una cuenta sin
   verificar. Permite pedir otro enlace (con espera de 60 s entre envíos). */
export default function VerifyPending({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");

  // Cuenta atrás entre reenvíos
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function resend() {
    setError("");
    setInfo("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Escribe un correo electrónico válido.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo reenviar el correo.");
        return;
      }
      setInfo("Si tu cuenta está pendiente de verificar, recibirás un nuevo correo en unos minutos.");
      setCooldown(60);
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <NoticeCard>
      <div className="space-y-4">
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">¡Ya casi está!</h1>
        {initialEmail ? (
          <p className="text-lg text-muted">
            Hemos enviado un enlace de verificación a{" "}
            <strong className="break-all font-semibold text-fg">{initialEmail}</strong>. Púlsalo para activar tu cuenta:
            caduca a los 30 minutos.
          </p>
        ) : (
          <p className="text-lg text-muted">
            Escribe el correo con el que te registraste y te enviaremos un enlace para activar tu cuenta.
          </p>
        )}
        <p className="text-lg text-muted">Si no te llega en unos minutos, revisa la carpeta de spam o de correo no deseado.</p>
      </div>

      {/* Si no sabemos el correo, se pide */}
      {!initialEmail && (
        <div className="mt-5">
          <label htmlFor="verify-email" className="mb-1.5 block text-sm font-semibold">
            Correo electrónico
          </label>
          <input
            id="verify-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            className="w-full rounded-md border border-line-strong bg-surface-inset px-3 py-2.5 text-fg placeholder:text-muted focus:border-brand focus:outline-none"
          />
        </div>
      )}

      {info && (
        <p className="mt-4 text-sm text-success" role="status">
          {info}
        </p>
      )}
      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
        >
          Volver a Roll2Go
        </Link>
        <button
          type="button"
          onClick={resend}
          disabled={loading || cooldown > 0}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-strong px-4 text-sm font-semibold text-fg transition-colors enabled:hover:border-brand-soft enabled:hover:text-brand-soft disabled:opacity-50"
        >
          {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {cooldown > 0 ? `Reenviar correo (${cooldown} s)` : "Reenviar correo"}
        </button>
      </div>

      <p className="mt-5 text-sm text-muted">
        ¿Ya verificaste tu cuenta?{" "}
        <Link href="/sign_in" className="font-semibold text-fg hover:text-brand-soft">
          Iniciar sesión
        </Link>
      </p>
    </NoticeCard>
  );
}
