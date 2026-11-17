"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing } from "lucide-react";
import SaveBar from "@/app/components/account/SaveBar";
import useUnsavedChanges from "@/app/components/account/useUnsavedChanges";
import { cardTitle } from "@/app/components/ui/formStyles";
import { CAMPAIGN_EMAIL_PREFS, type CampaignEmailPref } from "@/lib/shared/notificationText";

export type Prefs = {
  messages: boolean;
  /** El correo de un mensaje incluye lo que te han escrito. */
  messagePreview: boolean;
  social: boolean;
  campaignTypes: Record<CampaignEmailPref, boolean>;
};

const checkbox = "mt-1 h-4 w-4 shrink-0 accent-brand";

function Option({
  checked,
  onChange,
  title,
  desc,
  inputRef,
  disabled = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  desc: string;
  inputRef?: React.Ref<HTMLInputElement>;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-start gap-3 rounded-md p-2 transition-colors ${disabled ? "opacity-60" : "cursor-pointer hover:bg-surface"}`}>
      <input ref={inputRef} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className={checkbox} />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{desc}</span>
      </span>
    </label>
  );
}

export default function NotificationPrefsForm({ initial }: { initial: Prefs }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Prefs>(initial);
  const [baseline, setBaseline] = useState<Prefs>(initial);
  const dirty = JSON.stringify(prefs) !== JSON.stringify(baseline);
  useUnsavedChanges(dirty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const allRef = useRef<HTMLInputElement>(null);

  const types = Object.values(prefs.campaignTypes);
  const all = types.every(Boolean);
  const some = types.some(Boolean);

  // "Campañas" marca o desmarca todos los tipos; si solo hay algunos, se ve a medias
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = some && !all;
  }, [some, all]);

  function setAll(v: boolean) {
    setPrefs((p) => ({
      ...p,
      campaignTypes: Object.fromEntries(CAMPAIGN_EMAIL_PREFS.map(({ key }) => [key, v])) as Prefs["campaignTypes"],
    }));
    setSaved(false);
  }

  function set<K extends "messages" | "messagePreview" | "social">(key: K, v: boolean) {
    setPrefs((p) => ({ ...p, [key]: v }));
    setSaved(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSaved(false);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "notifications", ...prefs }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
      setBaseline(prefs);
      setSaved(true);
      router.refresh();
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={save} className="rounded-xl border border-line bg-panel p-5 sm:p-6">
      <h2 className={cardTitle}>Notificaciones por correo</h2>
      <p className="mb-3 text-sm text-muted">Elige qué avisos quieres recibir también por correo.</p>
      <p className="mb-5 flex gap-2 rounded-lg border border-line bg-surface p-3 text-sm text-fg">
        <BellRing size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
        Desactivar un correo no quita el aviso: lo seguirás viendo en la campana de notificaciones de Roll2Go.
      </p>

      <div className="space-y-1">
        <fieldset>
          <legend className="sr-only">Campañas</legend>
          <Option
            inputRef={allRef}
            checked={all}
            onChange={setAll}
            title="Campañas"
            desc="Todos los avisos de tus campañas. También puedes elegir solo algunos."
          />
          <div className="ml-4 space-y-0.5 border-l-2 border-line pl-4">
            {CAMPAIGN_EMAIL_PREFS.map(({ key, title, desc }) => (
              <Option
                key={key}
                checked={prefs.campaignTypes[key]}
                onChange={(v) => {
                  setPrefs((p) => ({ ...p, campaignTypes: { ...p.campaignTypes, [key]: v } }));
                  setSaved(false);
                }}
                title={title}
                desc={desc}
              />
            ))}
          </div>
        </fieldset>
        <Option
          checked={prefs.messages}
          onChange={(v) => set("messages", v)}
          title="Mensajes"
          desc="Cuando un amigo te escribe un mensaje directo."
        />
        <div className="ml-4 border-l-2 border-line pl-4">
          <Option
            checked={prefs.messages && prefs.messagePreview}
            disabled={!prefs.messages}
            onChange={(v) => set("messagePreview", v)}
            title="Incluir el texto del mensaje"
            desc="Si lo desactivas, el correo solo dice quién te ha escrito, sin lo que te ha dicho."
          />
        </div>
        <Option checked={prefs.social} onChange={(v) => set("social", v)} title="Social" desc="Solicitudes de amistad y aceptaciones." />
      </div>

      <SaveBar dirty={dirty} loading={loading} saved={saved && !dirty} error={error} label="Guardar preferencias" onDiscard={() => setPrefs(baseline)} />
    </form>
  );
}
