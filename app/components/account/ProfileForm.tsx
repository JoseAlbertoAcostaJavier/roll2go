"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ImageOff, LoaderCircle, Shuffle, X } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import { card, cardTitle, errorClass, field, labelClass, primaryButton, successClass } from "@/app/components/ui/formStyles";
import { BANNER_NONE, BANNER_ROTATE, FIRST_YEAR, PRIVACY_FIELDS, VISIBILITIES, type ProfileBanner, type ProfilePrivacy, type Visibility } from "@/lib/shared/profile";
import { system as rpgSystems } from "@/lib/utils/systems";

const SIZE = 256;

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
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [pronouns, setPronouns] = useState(initial.pronouns);
  const [location, setLocation] = useState(initial.location);
  const [bio, setBio] = useState(initial.bio);
  const [lookingForGroup, setLookingForGroup] = useState(initial.lookingForGroup);
  const [favoriteSystems, setFavoriteSystems] = useState<string[]>(initial.favoriteSystems);
  const [playingSince, setPlayingSince] = useState(initial.playingSince ? String(initial.playingSince) : "");
  const [privacy, setPrivacy] = useState<ProfilePrivacy>(initial.privacy);
  const [banner, setBanner] = useState<ProfileBanner>(initial.banner);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const previewRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const shown = preview ?? (removeAvatar ? null : avatarUrl);

  function discardNew() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    setPreview(null);
    setAvatar(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return discardNew();
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      discardNew();
      setErrors((p) => ({ ...p, avatar: "Usa una imagen PNG, JPG o WebP de menos de 8 MB." }));
      return;
    }
    try {
      const square = await squareAvatar(file);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = URL.createObjectURL(square);
      setPreview(previewRef.current);
      setAvatar(square);
      setRemoveAvatar(false);
      setErrors((p) => ({ ...p, avatar: undefined }));
    } catch {
      discardNew();
      setErrors((p) => ({ ...p, avatar: "No se pudo procesar la imagen." }));
    }
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setFormError("");
    setSaved(false);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.set("displayName", displayName);
      fd.set("pronouns", pronouns);
      fd.set("location", location);
      fd.set("bio", bio);
      fd.set("lookingForGroup", String(lookingForGroup));
      fd.set("favoriteSystems", favoriteSystems.join(","));
      fd.set("playingSince", playingSince);
      fd.set("privacyCharacters", privacy.characters);
      fd.set("privacyFriends", privacy.friends);
      fd.set("privacyLocation", privacy.location);
      fd.set("banner", banner);
      fd.set("removeAvatar", String(removeAvatar));
      if (avatar) fd.set("avatar", avatar);

      const res = await fetch("/api/profile", { method: "PATCH", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) setErrors(data.errors);
        else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setErrors({});
      setSaved(true);
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  const linkButton = "mt-2 flex items-center gap-1 text-sm text-brand-soft hover:underline";

  return (
    <form onSubmit={handleSubmit} noValidate className={card}>
      <h2 className={cardTitle}>Perfil público</h2>

      <div className="mb-6">
        <label htmlFor="avatar" className={labelClass}>Foto de perfil</label>
        <div className="flex items-center gap-4">
          <Avatar url={shown} size={96} />
          <div className="min-w-0">
            <input
              ref={inputRef}
              id="avatar"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={pick}
              className="block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-line"
            />
            <p className="mt-1 text-xs text-muted">PNG, JPG o WebP. Se recorta el centro en forma cuadrada.</p>
            {preview && (
              <button type="button" onClick={discardNew} className={linkButton}>
                <X size={14} aria-hidden="true" /> Descartar la foto nueva
              </button>
            )}
            {!preview && shown && (
              <button type="button" onClick={() => setRemoveAvatar(true)} className={linkButton}>
                <X size={14} aria-hidden="true" /> Quitar foto
              </button>
            )}
            {!preview && removeAvatar && avatarUrl && (
              <button type="button" onClick={() => setRemoveAvatar(false)} className={linkButton}>
                Restaurar la foto actual
              </button>
            )}
            {errors.avatar && <p className={errorClass} role="alert">{errors.avatar}</p>}
          </div>
        </div>
      </div>

      <div className="mb-4">
        <label htmlFor="displayName" className={labelClass}>Nombre visible</label>
        <input id="displayName" type="text" maxLength={40} value={displayName} placeholder={username} onChange={(e) => setDisplayName(e.target.value)} className={field} />
        <p className="mt-1 text-xs text-muted">Si lo dejas vacío, se mostrará tu nombre de usuario (@{username}).</p>
        {errors.displayName && <p className={errorClass} role="alert">{errors.displayName}</p>}
      </div>

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pronouns" className={labelClass}>Pronombres</label>
          <input id="pronouns" type="text" maxLength={30} value={pronouns} placeholder="ella, él, elle..." onChange={(e) => setPronouns(e.target.value)} className={field} />
          {errors.pronouns && <p className={errorClass} role="alert">{errors.pronouns}</p>}
        </div>
        <div>
          <label htmlFor="location" className={labelClass}>Ubicación</label>
          <input id="location" type="text" maxLength={60} value={location} placeholder="Ciudad, país" onChange={(e) => setLocation(e.target.value)} className={field} />
          {errors.location && <p className={errorClass} role="alert">{errors.location}</p>}
        </div>
      </div>

      <div className="mb-6">
        <label htmlFor="bio" className={labelClass}>Biografía</label>
        <textarea id="bio" rows={5} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} className={field} />
        <p className="mt-1 text-right text-xs text-muted">{bio.length}/500</p>
        {errors.bio && <p className={errorClass} role="alert">{errors.bio}</p>}
      </div>

      {/* Como jugador: todo opcional; se enseña en «Sobre el jugador» del perfil */}
      <fieldset className="mb-6 border-t border-line pt-6">
        <legend className="sr-only">Como jugador</legend>
        <h3 className="mb-4 font-heading text-base font-bold text-fg">Como jugador</h3>

        <label className="mb-5 flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line bg-surface/40 p-4">
          <span>
            <span className="block font-semibold text-fg">Buscando grupo</span>
            <span className="block text-sm text-muted">Muestra en tu perfil que te interesa unirte a campañas y conocer jugadores.</span>
          </span>
          <input type="checkbox" role="switch" checked={lookingForGroup} onChange={(e) => setLookingForGroup(e.target.checked)} className="peer sr-only" />
          <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-panel transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
        </label>

        <div className="mb-5">
          <p className={labelClass} id="favorite-systems-label">Juegos favoritos</p>
          <div role="group" aria-labelledby="favorite-systems-label" className="flex flex-wrap gap-2">
            {rpgSystems.map((sys) => {
              const on = favoriteSystems.includes(sys.id);
              return (
                <label key={sys.id} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${on ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setFavoriteSystems((f) => (on ? f.filter((x) => x !== sys.id) : [...f, sys.id]))}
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
          <select id="playingSince" value={playingSince} onChange={(e) => setPlayingSince(e.target.value)} className={field}>
            <option value="">Sin indicar</option>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {errors.playingSince && <p className={errorClass} role="alert">{errors.playingSince}</p>}
        </div>
      </fieldset>

      {/* Portada: la imagen del fondo de la cabecera del perfil */}
      <fieldset className="mb-6 border-t border-line pt-6">
        <legend className="sr-only">Portada del perfil</legend>
        <h3 className="mb-1 font-heading text-base font-bold text-fg">Portada del perfil</h3>
        <p className="mb-4 text-sm text-muted">
          El retrato que aparece al fondo de tu perfil. Un personaje elegido se ve aunque tus personajes sean privados.
        </p>
        <div role="radiogroup" aria-label="Portada del perfil" className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
          {[
            { id: BANNER_ROTATE, name: "Ir rotando", hint: "Uno de tus personajes al azar en cada visita", portraitUrl: null },
            { id: BANNER_NONE, name: "Sin portada", hint: "Solo el fondo del panel", portraitUrl: null },
            ...initial.bannerOptions.map((o) => ({ ...o, hint: "" })),
          ].map((o) => {
            const on = banner === o.id;
            return (
              <label
                key={o.id}
                className={`relative flex aspect-[4/5] cursor-pointer flex-col justify-end overflow-hidden rounded-xl border-2 bg-surface p-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                  on ? "border-brand" : "border-line hover:border-line-strong"
                }`}
              >
                <input type="radio" name="banner" checked={on} onChange={() => setBanner(o.id)} className="sr-only" />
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
        {initial.bannerOptions.length === 0 && (
          <p className="mt-3 text-sm text-muted">Sube un retrato a alguno de tus personajes para poder elegirlo como portada.</p>
        )}
      </fieldset>

      {/* Privacidad: quién ve cada apartado del perfil (uno mismo lo ve siempre) */}
      <fieldset id="privacidad" className="mb-6 scroll-mt-24 border-t border-line pt-6">
        <legend className="sr-only">Privacidad</legend>
        <h3 className="mb-1 font-heading text-base font-bold text-fg">Privacidad</h3>
        <p className="mb-4 text-sm text-muted">Quién puede ver cada apartado de tu perfil. Tú siempre lo ves todo.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {PRIVACY_FIELDS.map((f) => (
            <div key={f.id}>
              <label htmlFor={`privacy-${f.id}`} className={labelClass}>{f.label}</label>
              <select
                id={`privacy-${f.id}`}
                value={privacy[f.id]}
                onChange={(e) => setPrivacy((p) => ({ ...p, [f.id]: e.target.value as Visibility }))}
                className={field}
              >
                {VISIBILITIES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </div>
          ))}
        </div>
      </fieldset>

      {formError && <p className="mb-4 text-sm text-danger" role="alert">{formError}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={loading} className={primaryButton}>
          {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          Guardar cambios
        </button>
        {saved && <span className={successClass} role="status">Perfil guardado.</span>}
        <Link href="/profile" className="text-sm text-muted hover:text-fg">Ver mi perfil</Link>
      </div>
    </form>
  );
}