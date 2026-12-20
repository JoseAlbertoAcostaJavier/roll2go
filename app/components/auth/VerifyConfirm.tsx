"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, LoaderCircle, X } from "lucide-react";
import { NoticeCard } from "@/app/components/auth/AuthLayouts";

type State = { status: "loading" | "ok" | "error"; message?: string; email?: string };

/* Destino del enlace del correo: al cargar, envía el token a la API para verificar la cuenta.
   Se hace con un POST (y no al abrir la página) para que los antivirus de correo, que visitan los enlaces
   por su cuenta, no gasten el token antes de que lo use el usuario. */
export default function VerifyConfirm({ token }: { token: string }) {
  const [state, setState] = useState<State>(
    token ? { status: "loading" } : { status: "error", message: "El enlace no es válido." },
  );
  const started = useRef(false);

  useEffect(() => {
    // En desarrollo React ejecuta los efectos dos veces; esta marca evita gastar el token dos veces
    if (!token || started.current) return;
    started.current = true;

    fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        setState(res.ok ? { status: "ok" } : { status: "error", message: data.error, email: data.email });
      })
      .catch(() => setState({ status: "error", message: "No se pudo conectar con el servidor." }));
  }, [token]);

  const button =
    "inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover";

  if (state.status === "loading") {
    return (
      <NoticeCard>
        <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
          <LoaderCircle size={36} className="animate-spin text-brand-soft" aria-hidden="true" />
          <p className="text-lg text-muted">Verificando tu cuenta…</p>
        </div>
      </NoticeCard>
    );
  }

  if (state.status === "ok") {
    return (
      <NoticeCard>
        <div className="space-y-4">
          <div className="flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
            <Check size={24} aria-hidden="true" />
          </div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">¡Cuenta verificada!</h1>
          <p className="text-lg text-muted">Tu correo está confirmado. Ya puedes iniciar sesión y empezar a jugar.</p>
        </div>
        <Link href="/sign_in" className={`mt-5 ${button}`}>
          Iniciar sesión
        </Link>
      </NoticeCard>
    );
  }

  return (
    <NoticeCard>
      <div className="space-y-4">
        <div className="flex size-12 items-center justify-center rounded-full bg-brand/15 text-brand-soft">
          <X size={24} aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">No se pudo verificar</h1>
        <p className="text-lg text-muted">{state.message}</p>
      </div>

      {state.email ? (
        <Link href={`/verify?email=${encodeURIComponent(state.email)}`} className={`mt-5 ${button}`}>
          Pedir un nuevo enlace
        </Link>
      ) : (
        <p className="mt-5 text-sm text-muted">
          <Link href="/sign_in" className="font-semibold text-fg hover:text-brand-soft">
            Iniciar sesión
          </Link>{" "}
          o{" "}
          <Link href="/sign_up" className="font-semibold text-fg hover:text-brand-soft">
            crear una cuenta
          </Link>
          .
        </p>
      )}
    </NoticeCard>
  );
}
