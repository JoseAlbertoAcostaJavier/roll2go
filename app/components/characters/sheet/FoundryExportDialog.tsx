"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, LoaderCircle } from "lucide-react";
import Dialog from "@/app/components/ui/Dialog";
import { ghostButton, labelClass, primaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";

const OFFLINE = "No se pudo conectar con el servidor.";
const serverError = (status: number) => `El servidor ha respondido con un error (${status}).`;

// Pregunta antes de que el enlace actual deje de valer
const CONFIRM = {
  POST: { open: "Generar otro", yes: "Sí, generar otro" },
  DELETE: { open: "Anular", yes: "Sí, anular" },
} as const;
type LinkChange = keyof typeof CONFIRM;

/** Enlace del personaje para importarlo en FoundryVTT: crearlo, copiarlo, cambiarlo o anularlo. Solo para el dueño. */
function FoundryLink({ characterId, name }: { characterId: string; name: string }) {
  const url = `/api/characters/${characterId}/foundry/keys`;
  // `undefined`: aún no se sabe; `null`: no hay enlace
  const [key, setKey] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<LinkChange | null>(null);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // Botón al que vuelve el foco al cancelar la pregunta
  const asked = useRef<LinkChange | null>(null);

  // Crear, cambiar, anular y cancelar quitan o desactivan el botón pulsado: sin esto el foco caería fuera de la ventana y ni Escape ni el
  // tabulador funcionarían
  useEffect(() => {
    if (busy || document.activeElement !== document.body) return;
    const back = asking ? null : box.current?.querySelector<HTMLElement>(`[data-change="${asked.current}"]`);
    (back ?? box.current?.querySelector<HTMLElement>("button"))?.focus();
    if (!asking) asked.current = null;
  }, [key, asking, busy]);

  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (res.ok) setKey(data?.key ?? null);
        else setError(data?.error ?? serverError(res.status));
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(OFFLINE);
      });
    return () => abort.abort();
  }, [url]);

  function ask(method: LinkChange) {
    asked.current = method;
    setAsking(method);
  }

  async function change(method: LinkChange) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? serverError(res.status));
        return;
      }
      asked.current = null;
      setKey(method === "POST" ? data.key : null);
      setAsking(null);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  const link = key ? `${window.location.origin}/characters/${characterId}#foundry=${key}` : "";

  return (
    <div ref={box}>
      {key === undefined && !error && <p className="text-sm text-muted">Cargando…</p>}
      {key === null && (
        <>
          <p className="mb-3 text-sm text-muted">Crea un enlace para importar a {name} en FoundryVTT.</p>
          <button type="button" onClick={() => change("POST")} disabled={busy} className={primaryButton}>
            {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            Crear enlace
          </button>
        </>
      )}
      {key && (
        <>
          <CopyField
            key={key} id="foundry-link" label={`Enlace de ${name}`} value={link} done="Enlace copiado"
            className={`${primaryButton} shrink-0 text-sm`} autoFocus onError={setError}
          />
          <p className="mt-3 text-sm text-muted">
            Quien tenga este enlace puede leer esta ficha, con el texto de sus rasgos y conjuros. Úsalo en tu mesa y no lo publiques.
          </p>
          <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
            {asking ? (
              <>
                <p className="w-full text-sm" role="alert">El enlace actual dejará de funcionar.</p>
                <button type="button" autoFocus onClick={() => change(asking)} disabled={busy} className={`${secondaryButtonSm} min-h-10`}>
                  {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                  {CONFIRM[asking].yes}
                </button>
                <button type="button" onClick={() => setAsking(null)} disabled={busy} className={ghostButton}>Cancelar</button>
              </>
            ) : (
              (Object.keys(CONFIRM) as LinkChange[]).map((method) => (
                <button key={method} type="button" data-change={method} onClick={(e) => ask(e.currentTarget.dataset.change as LinkChange)} className={method === "POST" ? `${secondaryButtonSm} min-h-10` : ghostButton}>
                  {CONFIRM[method].open}
                </button>
              ))
            )}
          </div>
        </>
      )}
      {error && <p className="mt-3 text-sm text-brand-soft" role="alert">{error}</p>}
    </div>
  );
}

/** Descarga del personaje. Con `fetch` y no con un enlace directo, para enseñar el error en lugar de guardarlo como archivo. */
function FoundryFile({ characterId, name }: { characterId: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/characters/${characterId}/foundry`);
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? serverError(res.status));
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.roll2go.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={download} disabled={busy} className={`${secondaryButtonSm} min-h-10`}>
        {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
        Descargar archivo
      </button>
      {error && <p className="mt-3 text-sm text-brand-soft" role="alert">{error}</p>}
    </div>
  );
}

/** Copia un texto y lo dice durante dos segundos. Devuelve false si el navegador no deja. */
function useCopy() {
  const [copied, setCopied] = useState(false);
  async function copy(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return false;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    return true;
  }
  return { copied, copy };
}

/** Dirección de solo lectura con su botón de copiar. */
function CopyField({ id, label, value, done, className, autoFocus, onError }: {
  id: string; label: string; value: string; done: string; className: string; autoFocus?: boolean; onError: (message: string) => void;
}) {
  const { copied, copy } = useCopy();
  return (
    <>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-surface-inset px-3 text-sm text-fg"
        />
        <button
          type="button"
          onClick={async () => onError((await copy(value)) ? "" : "No se pudo copiar. Selecciona el texto y cópialo a mano.")}
          data-autofocus={autoFocus || undefined}
          className={className}
        >
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>
      <span role="status" className="sr-only">{copied ? done : ""}</span>
    </>
  );
}

/** Pasos para poner el módulo en FoundryVTT, la primera vez. */
function FoundryInstall() {
  const [error, setError] = useState("");
  return (
    <details className="mt-5 border-t border-line pt-3">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Cómo instalar el módulo</summary>
      <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>En la pantalla de inicio de FoundryVTT, abre los módulos y pulsa «Install Module».</li>
        <li>Pega esta dirección en «Manifest URL» e instálalo.</li>
        <li>Entra en tu mundo de D&D 5e y activa Roll2Go Importer en la gestión de módulos.</li>
        <li>Abre una ficha de personaje vacía, pulsa el icono de Roll2Go y pega el enlace.</li>
      </ol>
      <CopyField
        id="foundry-manifest" label="Dirección del módulo" value={`${window.location.origin}/foundry/module.json`} done="Dirección copiada"
        className={`${secondaryButtonSm} h-11 shrink-0`} onError={setError}
      />
      {/^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) && (
        <p className="mt-2 text-sm text-muted">
          Esta dirección solo sirve en este ordenador. Si FoundryVTT está en otro, entra en Roll2Go con la dirección de tu red.
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-sm">{error}</p>}
    </details>
  );
}

/**
 * «Permitir actualizar esta ficha desde Foundry»: crea la clave que deja escribir desde el módulo y la enseña una sola vez.
 * Solo el dueño. Desmarcarla la anula.
 */
function FoundryUpdateKey({ characterId }: { characterId: string }) {
  const url = `/api/characters/${characterId}/foundry/update-key`;
  const [enabled, setEnabled] = useState<boolean | undefined>(undefined);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (res.ok) setEnabled(!!data?.enabled);
        else setError(data?.error ?? serverError(res.status));
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(OFFLINE);
      });
    return () => abort.abort();
  }, [url]);

  // Al cambiar, el control pulsado desaparece: el foco vuelve a la casilla para no salir de la ventana
  useEffect(() => {
    if (!busy && document.activeElement === document.body) box.current?.querySelector<HTMLElement>("input, button")?.focus();
  }, [busy, enabled, asking]);

  async function change(method: "POST" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? serverError(res.status));
        return;
      }
      setEnabled(method === "POST");
      setKey(method === "POST" ? data.key : "");
      setAsking(false);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  if (enabled === undefined) return error ? <p className="mt-5 text-sm text-brand-soft" role="alert">{error}</p> : null;
  return (
    <div ref={box} className="mt-5 border-t border-line pt-5">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox" checked={enabled} disabled={busy}
          onChange={(e) => (e.target.checked ? change("POST") : setAsking(true))}
          className="mt-0.5 size-4 shrink-0 accent-brand"
        />
        <span>
          <span className="font-semibold">Permitir actualizar esta ficha desde Foundry</span>
          <span className="block text-muted">PG, usos, espacios, estados, monedas, PX, conjuros preparados y equipo. Nunca nivel, clase ni rasgos.</span>
        </span>
      </label>
      {asking && (
        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
          <p className="w-full text-sm" role="alert">Desde Foundry ya no se podrá actualizar esta ficha.</p>
          <button type="button" autoFocus onClick={() => change("DELETE")} disabled={busy} className={`${secondaryButtonSm} min-h-10`}>
            {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
            Sí, desactivar
          </button>
          <button type="button" onClick={() => setAsking(false)} disabled={busy} className={ghostButton}>Cancelar</button>
        </div>
      )}
      {enabled && key && (
        <div className="mt-3">
          <CopyField
            id="foundry-update-key" label="Clave de actualización" value={key} done="Clave copiada"
            className={`${secondaryButtonSm} h-11 shrink-0`} onError={setError}
          />
          <p className="mt-2 text-sm text-muted">
            Pégala en la pestaña «Avanzado» del módulo. <strong className="text-fg">No se volverá a mostrar</strong>: si la pierdes, genera otra.
          </p>
        </div>
      )}
      {enabled && !key && !asking && (
        <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2">
          <p className="text-sm text-muted">La clave ya está creada y no se puede volver a ver.</p>
          <button type="button" onClick={() => change("POST")} disabled={busy} className={ghostButton}>Generar otra</button>
        </div>
      )}
      {error && <p className="mt-3 text-sm text-brand-soft" role="alert">{error}</p>}
    </div>
  );
}

/** «Exportar a FoundryVTT»: el enlace (solo el dueño) y el archivo (también el director de su campaña). */
export default function FoundryExportDialog({ characterId, name, isOwner, opener, onClose }: {
  characterId: string;
  name: string;
  isOwner: boolean;
  opener: HTMLElement | null;
  onClose: () => void;
}) {
  return (
    <Dialog title="Exportar a FoundryVTT" opener={opener} onClose={onClose}>
      {isOwner && <FoundryLink characterId={characterId} name={name} />}
      {isOwner && <FoundryUpdateKey characterId={characterId} />}
      <div className={isOwner ? "mt-5 border-t border-line pt-5" : ""}>
        <p className="mb-3 text-sm text-muted">
          {isOwner
            ? "¿Foundry no puede conectar con Roll2Go? Usa el archivo."
            : `Descarga a ${name} con el texto de sus rasgos y conjuros. Úsalo en tu mesa y no lo publiques.`}
        </p>
        <FoundryFile characterId={characterId} name={name} />
      </div>
      <FoundryInstall />
      <div className="mt-5 flex justify-end">
        <button type="button" onClick={onClose} className={ghostButton}>Cerrar</button>
      </div>
    </Dialog>
  );
}
