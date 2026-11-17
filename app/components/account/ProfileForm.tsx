"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Eye, ImageOff, Info, Shuffle, Trash2, Undo2 } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import ImageCropper from "@/app/components/ui/ImageCropper";
import SaveBar from "@/app/components/account/SaveBar";
import useUnsavedChanges from "@/app/components/account/useUnsavedChanges";
import { errorClass, field, labelClass, secondaryButtonSm } from "@/app/components/ui/formStyles";
import {
  BANNER_NONE, BANNER_ROTATE, FIRST_YEAR, PRIVACY_FIELDS, VISIBILITIES,
  type ProfileBanner, type ProfilePrivacy, type Visibility,
} from "@/lib/shared/profile";
import { system as rpgSystems } from "@/lib/utils/systems";

const SIZE = 256;

// Reduce la foto (ya recortada en cuadrado) a 256×256 en WebP: pesa muy poco y el servidor no tiene que tratarla
async function squareAvatar(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.85));
  if (!blob) throw new Error("blob");
  return new File([blob], "avatar.webp", { type: blob.type });
}

type Errors = Partial<Record<"displayName" | "pronouns" | "location" | "bio" | "avatar" | "playingSince", string>>;
const YEARS = Array.from({ length: new Date().getFullYear() - FIRST_YEAR + 1 }, (_, i) => new Date().getFullYear() - i);

/** Bloques del formulario, con su ancla (el perfil enlaza a #privacidad). */
const SECTIONS = [
  { id: "publico", label: "Información pública" },
  { id: "jugador", label: "Perfil de jugador" },
  { id: "portada", label: "Apariencia" },
  { id: "privacidad", label: "Privacidad" },
] as const;

type Values = {
  displayName: string; pronouns: string; location: string; bio: string;
  lookingForGroup: boolean; favoriteSystems: string[]; playingSince: string; privacy: ProfilePrivacy; banner: ProfileBanner;
};

const block = "scroll-mt-24 rounded-xl border border-line bg-panel p-5 sm:p-6";
const blockTitle = "font-heading text-xl font-bold text-fg";
const blockHint = "mt-1 mb-5 text-sm text-muted";

export default function ProfileForm({
  username,
  avatarUrl,
  initial,
}: {
  username: string;
  avatarUrl: string | null;
  initial: {
    displayName: string; pronouns: string; location: string; bio: string;
    lookingForGroup: boolean; favoriteSystems: string[]; playingSince: number | null; privacy: ProfilePrivacy;
    /** Portada elegida (`ProfileBanner`) y los personajes con retrato que se pueden elegir. */
    banner: ProfileBanner; bannerOptions: { id: string; name: string; portraitUrl: string }[];
  };
}) {
  const router = useRouter();
  const start = useMemo<Values>(() => ({
    displayName: initial.displayName,
    pronouns: initial.pronouns,
    location: initial.location,
    bio: initial.bio,
    lookingForGroup: initial.lookingForGroup,
    favoriteSystems: initial.favoriteSystems,
    playingSince: initial.playingSince ? String(initial.playingSince) : "",
    privacy: initial.privacy,
    banner: initial.banner,
  }), [initial]);
  // Lo último guardado: con ello se sabe si hay cambios pendientes
  const [baseline, setBaseline] = useState<Values>(start);
  const [v, setV] = useState<Values>(start);
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setV((p) => ({ ...p, [key]: value }));

  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [cropping, setCropping] = useState<{ src: string; name: string } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const previewRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // El botón que abrió el recortador: recupera el foco al cerrarlo
  const [opener, setOpener] = useState<HTMLElement | null>(null);

  const dirty = JSON.stringify(v) !== JSON.stringify(baseline) || avatar !== null || removeAvatar;
  useUnsavedChanges(dirty);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);
  // La confirmación de guardado se va sola
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 5000);
    return () => clearTimeout(t);
  }, [saved]);

  const shown = preview ?? (removeAvatar ? null : avatarUrl);

  function discardNew() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPreview(null);
    setAvatar(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function closeCropper() {
    if (cropping) URL.revokeObjectURL(cropping.src);
    setCropping(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  // Elegir una foto abre el recortador; la parte elegida se reduce a 256×256
  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      if (inputRef.current) inputRef.current.value = "";
      setErrors((p) => ({ ...p, avatar: "Usa una imagen PNG, JPG o WebP de menos de 8 MB." }));
      return;
    }
    setErrors((p) => ({ ...p, avatar: undefined }));
    setCropping({ src: URL.createObjectURL(file), name: file.name });
  }

  async function accept(file: File) {
    try {
      const square = await squareAvatar(file);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = URL.createObjectURL(square);
      setPreview(previewRef.current);
      setAvatar(square);
      setRemoveAvatar(false);
    } catch {
      discardNew();
      setErrors((p) => ({ ...p, avatar: "No se pudo procesar la imagen." }));
    }
  }

  function discardAll() {
    setV(baseline);
    discardNew();
    setRemoveAvatar(false);
    setErrors({});
    setFormError("");
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setFormError("");
    setSaved(false);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.set("displayName", v.displayName);
      fd.set("pronouns", v.pronouns);
      fd.set("location", v.location);
      fd.set("bio", v.bio);
      fd.set("lookingForGroup", String(v.lookingForGroup));
      fd.set("favoriteSystems", v.favoriteSystems.join(","));
      fd.set("playingSince", v.playingSince);
      fd.set("privacyCharacters", v.privacy.characters);
      fd.set("privacyFriends", v.privacy.friends);
      fd.set("privacyLocation", v.privacy.location);
      fd.set("banner", v.banner);
      fd.set("removeAvatar", String(removeAvatar));
      if (avatar) fd.set("avatar", avatar);

      const res = await fetch("/api/profile", { method: "PATCH", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) {
          setErrors(data.errors);
          setFormError("Revisa los campos marcados.");
        } else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setErrors({});
      setBaseline(v);
      // La foto ya es la del servidor: se deja de considerar un cambio pendiente
      if (avatar) setAvatar(null);
      setRemoveAvatar(false);
      setSaved(true);
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  // El personaje elegido como portada se ve aunque la privacidad no deje ver sus personajes al visitante
  const chosenCharacter = v.banner !== BANNER_ROTATE && v.banner !== BANNER_NONE;
  const portraitWarning = chosenCharacter && v.privacy.characters !== "everyone";

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Índice del formulario y vista previa */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Apartados del perfil" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="font-semibold text-muted transition-colors hover:text-fg">
              {s.label}
            </a>
          ))}
        </nav>
        <Link href="/profile?as=public" className={secondaryButtonSm}>
          <Eye size={15} aria-hidden="true" /> Ver como visitante
        </Link>
      </div>

      <div className="space-y-6">
        {/* 1. Información pública */}
        <section id="publico" aria-labelledby="publico-title" className={block}>
          <h2 id="publico-title" className={blockTitle}>Información pública</h2>
          <p className={blockHint}>Lo ve cualquiera que visite tu perfil, salvo la ubicación, que depende de tu privacidad.</p>

          <div className="mb-6">
            <p className={labelClass} id="avatar-label">Foto de perfil</p>
            <div className="flex flex-wrap items-center gap-4" role="group" aria-labelledby="avatar-label">
              <Avatar url={shown} size={88} />
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={inputRef}
                    id="avatar"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={pick}
                    className="sr-only"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      setOpener(e.currentTarget);
                      inputRef.current?.click();
                    }}
                    className={secondaryButtonSm}
                  >
                    <Camera size={15} aria-hidden="true" /> {shown ? "Cambiar foto" : "Subir foto"}
                  </button>
                  {preview && (
                    <button type="button" onClick={discardNew} className={secondaryButtonSm}>
                      <Undo2 size={15} aria-hidden="true" /> Descartar la nueva
                    </button>
                  )}
                  {!preview && shown && (
                    <button type="button" onClick={() => setRemoveAvatar(true)} className={secondaryButtonSm}>
                      <Trash2 size={15} aria-hidden="true" /> Quitar foto
                    </button>
                  )}
                  {!preview && removeAvatar && avatarUrl && (
                    <button type="button" onClick={() => setRemoveAvatar(false)} className={secondaryButtonSm}>
                      <Undo2 size={15} aria-hidden="true" /> Restaurar la actual
                    </button>
                  )}
                </div>
                <p className="text-xs text-muted">PNG, JPG o WebP de hasta 8 MB. Podrás elegir la parte cuadrada que se ve.</p>
                {errors.avatar && <p className={errorClass} role="alert">{errors.avatar}</p>}
              </div>
            </div>
          </div>

          <div className="mb-4">
            <label htmlFor="displayName" className={labelClass}>Nombre visible</label>
            <input id="displayName" type="text" maxLength={40} value={v.displayName} placeholder={username} onChange={(e) => set("displayName", e.target.value)} className={field} aria-invalid={!!errors.displayName} />
            <p className="mt-1 text-xs text-muted">Si lo dejas vacío, se mostrará tu nombre de usuario (@{username}).</p>
            {errors.displayName && <p className={errorClass} role="alert">{errors.displayName}</p>}
          </div>

          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pronouns" className={labelClass}>Pronombres</label>
              <input id="pronouns" type="text" maxLength={30} value={v.pronouns} placeholder="ella, él, elle..." onChange={(e) => set("pronouns", e.target.value)} className={field} aria-invalid={!!errors.pronouns} />
              {errors.pronouns && <p className={errorClass} role="alert">{errors.pronouns}</p>}
            </div>
            <div>
              <label htmlFor="location" className={labelClass}>Ubicación</label>
              <input id="location" type="text" maxLength={60} value={v.location} placeholder="Ciudad, país" onChange={(e) => set("location", e.target.value)} className={field} aria-invalid={!!errors.location} />
              {errors.location && <p className={errorClass} role="alert">{errors.location}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="bio" className={labelClass}>Biografía</label>
            <textarea id="bio" rows={5} maxLength={500} value={v.bio} onChange={(e) => set("bio", e.target.value)} className={field} aria-invalid={!!errors.bio} />
            <p className="mt-1 text-right text-xs text-muted">{v.bio.length}/500</p>
            {errors.bio && <p className={errorClass} role="alert">{errors.bio}</p>}
          </div>
        </section>

        {/* 2. Perfil de jugador: todo opcional */}
        <section id="jugador" aria-labelledby="jugador-title" className={block}>
          <h2 id="jugador-title" className={blockTitle}>Perfil de jugador</h2>
          <p className={blockHint}>Todo es opcional. Ayuda a tu grupo a saber a qué te gusta jugar.</p>

          <label className="mb-5 flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line bg-surface/40 p-4">
            <span>
              <span className="block font-semibold text-fg">Buscando grupo</span>
              <span className="block text-sm text-muted">
                Se ve en tu perfil, y tus amigos te verán en su página Social. No te muestra a desconocidos en ninguna lista.
              </span>
            </span>
            <input type="checkbox" role="switch" checked={v.lookingForGroup} onChange={(e) => set("lookingForGroup", e.target.checked)} className="peer sr-only" />
            <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-panel transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
          </label>

          <div className="mb-5">
            <p className={labelClass} id="favorite-systems-label">Juegos favoritos</p>
            <div role="group" aria-labelledby="favorite-systems-label" className="flex flex-wrap gap-2">
              {rpgSystems.map((sys) => {
                const on = v.favoriteSystems.includes(sys.id);
                return (
                  <label key={sys.id} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${on ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => set("favoriteSystems", on ? v.favoriteSystems.filter((x) => x !== sys.id) : [...v.favoriteSystems, sys.id])}
                      className="sr-only"
                    />
                    {sys.name}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="max-w-xs">
            <label htmlFor="playingSince" className={labelClass}>Juego desde</label>
            <select id="playingSince" value={v.playingSince} onChange={(e) => set("playingSince", e.target.value)} className={field} aria-invalid={!!errors.playingSince}>
              <option value="">Sin indicar</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            {errors.playingSince && <p className={errorClass} role="alert">{errors.playingSince}</p>}
          </div>
        </section>

        {/* 3. Apariencia: la portada del fondo de la cabecera */}
        <section id="portada" aria-labelledby="portada-title" className={block}>
          <h2 id="portada-title" className={blockTitle}>Apariencia del perfil</h2>
          <p className={blockHint}>La portada es el retrato que aparece al fondo de la cabecera de tu perfil.</p>

          <div role="radiogroup" aria-labelledby="portada-title" className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
            {[
              { id: BANNER_ROTATE, name: "Ir rotando", hint: "Cambia cada día", portraitUrl: null },
              { id: BANNER_NONE, name: "Sin portada", hint: "Solo el fondo del panel", portraitUrl: null },
              ...initial.bannerOptions.map((o) => ({ ...o, hint: "" })),
            ].map((o) => {
              const on = v.banner === o.id;
              return (
                <label
                  key={o.id}
                  className={`relative flex aspect-[4/5] cursor-pointer flex-col justify-end overflow-hidden rounded-xl border-2 bg-surface p-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                    on ? "border-brand" : "border-line hover:border-line-strong"
                  }`}
                >
                  <input type="radio" name="banner" checked={on} onChange={() => set("banner", o.id)} className="sr-only" />
                  {o.portraitUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.portraitUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                  ) : (
                    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-muted">
                      {o.id === BANNER_ROTATE ? <Shuffle size={26} /> : <ImageOff size={26} />}
                    </span>
                  )}
                  <span className={`relative rounded-md px-1.5 py-1 text-xs font-bold leading-tight ${o.portraitUrl ? "bg-black/65 text-white" : "text-fg"}`}>
                    {o.name}
                    {o.hint && <span className="mt-0.5 block font-normal text-muted">{o.hint}</span>}
                  </span>
                  {on && <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-brand text-white"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>}
                </label>
              );
            })}
          </div>

          <div aria-live="polite">
            {v.banner === BANNER_ROTATE && (
              <p className="mt-4 flex gap-2 text-sm text-muted">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Un retrato de tus personajes, el mismo durante todo el día. Cada visitante solo ve retratos de los personajes que
                tu privacidad le deja ver: si no puede ver ninguno, no ve portada.
              </p>
            )}
            {portraitWarning && (
              <p role="status" className="mt-4 flex gap-2 rounded-lg border border-line-strong bg-surface p-3 text-sm text-fg">
                <Eye size={16} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
                Esta ilustración será visible para quienes puedan visitar tu perfil, aunque la ficha del personaje sea privada.
              </p>
            )}
          </div>
          {initial.bannerOptions.length === 0 && (
            <p className="mt-3 text-sm text-muted">Sube un retrato a alguno de tus personajes para poder elegirlo como portada.</p>
          )}
        </section>

        {/* 4. Privacidad: quién ve cada apartado del perfil (uno mismo lo ve siempre) */}
        <section id="privacidad" aria-labelledby="privacidad-title" className={block}>
          <h2 id="privacidad-title" className={blockTitle}>Privacidad</h2>
          <p className={blockHint}>
            Quién puede ver cada apartado de tu perfil. Tú siempre lo ves todo. Con alguien bloqueado (en cualquier sentido) nunca
            contáis como amigos.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            {PRIVACY_FIELDS.map((f) => (
              <div key={f.id}>
                <label htmlFor={`privacy-${f.id}`} className={labelClass}>{f.label}</label>
                <select
                  id={`privacy-${f.id}`}
                  value={v.privacy[f.id]}
                  onChange={(e) => set("privacy", { ...v.privacy, [f.id]: e.target.value as Visibility })}
                  className={field}
                >
                  {VISIBILITIES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">
            <Link href="/profile?as=public" className="font-semibold text-brand-soft hover:underline">Ver como visitante</Link>
            {" "}para comprobar cómo queda (con lo guardado).
          </p>
        </section>
      </div>

      <SaveBar dirty={dirty} loading={loading} saved={saved && !dirty} error={formError} onDiscard={discardAll}>
        <Link href="/profile" className="text-sm text-muted hover:text-fg">Ver mi perfil</Link>
      </SaveBar>

      {cropping && (
        <ImageCropper
          src={cropping.src}
          fileName={cropping.name}
          opener={opener}
          title="Recortar la foto de perfil"
          onCancel={closeCropper}
          onDone={(file) => {
            closeCropper();
            void accept(file);
          }}
        />
      )}
    </form>
  );
}
