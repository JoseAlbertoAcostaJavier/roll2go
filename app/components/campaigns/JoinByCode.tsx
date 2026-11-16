"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { errorClass, field, secondaryButtonSm } from "@/app/components/ui/formStyles";
import { inviteCodeFrom } from "@/lib/shared/campaignSession";

/* «¿Tienes un código?»: el DM suele mandar el enlace por WhatsApp o Discord y a veces llega roto o solo el código.
   No une a nadie: lleva a la página de la invitación, donde se ve la campaña antes de aceptar. */
export default function JoinByCode({ startOpen = false }: { startOpen?: boolean }) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(startOpen);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const code = inviteCodeFrom(value);
    if (!code) {
      setError("Pega el enlace de invitación completo o solo su código.");
      input.current?.focus();
      return;
    }
    router.push(`/join/${encodeURIComponent(code)}`);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        className={`${secondaryButtonSm} min-h-10`}
      >
        <KeyRound size={14} aria-hidden="true" /> Unirme con un código
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-md">
      <label htmlFor={`${uid}-code`} className="mb-1.5 block text-sm font-semibold">
        Enlace o código de invitación
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          id={`${uid}-code`}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError("");
          }}
          autoComplete="off"
          spellCheck={false}
          placeholder="Pega aquí lo que te ha enviado tu DM"
          aria-invalid={!!error}
          aria-describedby={error ? `${uid}-error` : undefined}
          className={`${field} min-w-0 flex-1`}
        />
        <button type="submit" className={`${secondaryButtonSm} min-h-10`}>Ver campaña</button>
      </div>
      {error && <p id={`${uid}-error`} role="alert" className={errorClass}>{error}</p>}
    </form>
  );
}
