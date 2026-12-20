"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Eye, ImageOff, ImagePlus, Info, Shuffle, Trash2, Undo2 } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import ImageCropper from "@/app/components/ui/ImageCropper";
import SaveBar from "@/app/components/account/SaveBar";
import useUnsavedChanges from "@/app/components/account/useUnsavedChanges";
import { BannerFraming, PrivacyPreview, ProfileHeaderPreview } from "@/app/components/account/ProfilePreview";
import { PROFILE_SECTIONS, useProfileSection, type ProfileSection } from "@/app/components/account/profileSections";
import { errorClass, field, labelClass, secondaryButtonSm } from "@/app/components/ui/formStyles";
import {
  BANNER_CUSTOM, BANNER_NONE, BANNER_ROTATE, DEFAULT_BANNER_FOCUS, FIRST_YEAR, MAX_FEATURED, PRIVACY_FIELDS, VISIBILITIES,
  type BannerFocus, type ProfileBanner, type ProfilePrivacy, type Visibility,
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

// Portada propia (imagen fija): como mucho 1920 px de ancho, en WebP, sin recortar (el encuadre se aplica al mostrarla)
const BANNER_WIDTH = 1920;
async function shrinkBanner(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, BANNER_WIDTH / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const encode = (q: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", q));
  let blob = await encode(0.85);
  if (blob && blob.size > 2 * 1024 * 1024) blob = await encode(0.7);
  if (!blob) throw new Error("blob");
  return new File([blob], "portada.webp", { type: blob.type });
}

type Errors =Partial<Record<"displayName" | "pronouns" | "location" | "bio" | "avatar" | "playingSince" | "banner", string>>;
const YEARS = Array.from({ length: new Date().getFullYear() - FIRST_YEAR + 1 }, (_, i) => new Date().getFullYear() - i);

type Values = {
  displayName: string; pronouns: string; location: string; bio: string;
  lookingForGroup: boolean; favoriteSystems: string[]; playingSince: string; privacy: ProfilePrivacy; banner: ProfileBanner;
  bannerFocus: BannerFocus;
  /** Personajes destacados, en orden. */
  featured: string[];
};

/** Campos de cada apartado: para abrir el apartado de un error y marcar los que tienen cambios. */
const FIELDS_OF: Record<ProfileSection, (keyof Errors)[]> = {
  publico: ["displayName", "pronouns", "location", "bio", "avatar"],
  jugador: ["playingSince"],
  portada: ["banner"],
  privacidad: [],
};

const block = "scroll-mt-24 border-t border-line pt-6";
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
    /** Imagen propia de portada ya subida (puede no estar elegida) y el encuadre guardado. */
    bannerImageUrl: string | null; bannerFocus: BannerFocus;
    /** Destacados elegidos y los personajes que se pueden destacar (no PNJ). */
    featured: string[]; featuredOptions: { id: string; name: string; portraitUrl: string | null }[];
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
    bannerFocus: initial.bannerFocus,
    featured: initial.featured,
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

  // Portada propia: la imagen nueva sin guardar (con su vista previa local), la ya guardada y si se va a quitar
  const [bannerFile, setBannerFile] = useState<{ file: File; url: string; animated: boolean } | null>(null);
  const [savedBannerUrl, setSavedBannerUrl] = useState<string | null>(initial.bannerImageUrl);
  const [removeBannerImage, setRemoveBannerImage] = useState(false);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [bannerBusy, setBannerBusy] = useState(false);
  const customUrl = bannerFile?.url ?? (removeBannerImage ? null : savedBannerUrl);

  const dirty = JSON.stringify(v) !== JSON.stringify(baseline) || avatar !== null || removeAvatar || bannerFile !== null || removeBannerImage;
  useUnsavedChanges(dirty);
  const section = useProfileSection();
  // Apartados con cambios sin guardar: se marcan en la navegación para no olvidarlos al cambiar de uno a otro
  const changed = (s: ProfileSection) =>
    s === "publico" ? avatar !== null || removeAvatar || FIELDS_OF.publico.some((f) => f !== "avatar" && v[f as keyof Values] !== baseline[f as keyof Values])
    : s === "jugador" ? v.lookingForGroup !== baseline.lookingForGroup || v.playingSince !== baseline.playingSince || v.favoriteSystems.join() !== baseline.favoriteSystems.join() || v.featured.join() !== baseline.featured.join()
    : s === "portada" ? v.banner !== baseline.banner || JSON.stringify(v.bannerFocus) !== JSON.stringify(baseline.bannerFocus) || bannerFile !== null || removeBannerImage
    : JSON.stringify(v.privacy) !== JSON.stringify(baseline.privacy);

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);
  const bannerUrlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (bannerUrlRef.current) URL.revokeObjectURL(bannerUrlRef.current);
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

  // Elegir otra portada empieza con el encuadre por defecto: el de la anterior no tiene por qué servir
  function chooseBanner(id: ProfileBanner) {
    setV((p) => (p.banner === id ? p : { ...p, banner: id, bannerFocus: id === baseline.banner ? baseline.bannerFocus : DEFAULT_BANNER_FOCUS }));
  }

  function clearBannerFile() {
    if (bannerUrlRef.current) URL.revokeObjectURL(bannerUrlRef.current);
    bannerUrlRef.current = null;
    setBannerFile(null);
    if (bannerInputRef.current) bannerInputRef.current.value = "";
  }

  /* Imagen propia: los GIF se suben tal cual (hasta 4 MB) para conservar la animación; el resto se reduce en el
     navegador a WebP de 1920 px de ancho como mucho, sin recortar (el encuadre se ajusta después y no la modifica). */
  async function pickBanner(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fail = (msg: string) => {
      if (bannerInputRef.current) bannerInputRef.current.value = "";
      setErrors((p) => ({ ...p, banner: msg }));
    };
    const gif = file.type === "image/gif";
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) return fail("Usa una imagen PNG, JPG, WebP o GIF.");
    if (gif && file.size > 4 * 1024 * 1024) return fail("Los GIF pueden pesar 4 MB como mucho.");
    if (!gif && file.size > 15 * 1024 * 1024) return fail("La imagen pesa demasiado (máximo 15 MB).");
    setErrors((p) => ({ ...p, banner: undefined }));
    setBannerBusy(true);
    try {
      const ready = gif ? file : await shrinkBanner(file);
      if (!gif && ready.size > 2 * 1024 * 1024) return fail("La imagen sigue siendo demasiado grande tras reducirla. Prueba con otra.");
      if (bannerUrlRef.current) URL.revokeObjectURL(bannerUrlRef.current);
      bannerUrlRef.current = URL.createObjectURL(ready);
      setBannerFile({ file: ready, url: bannerUrlRef.current, animated: gif });
      setRemoveBannerImage(false);
      setV((p) => ({ ...p, banner: BANNER_CUSTOM, bannerFocus: DEFAULT_BANNER_FOCUS }));
    } catch {
      fail("No se pudo procesar la imagen.");
    } finally {
      setBannerBusy(false);
    }
  }

  function removeCustomBanner() {
    clearBannerFile();
    if (savedBannerUrl) setRemoveBannerImage(true);
    if (v.banner === BANNER_CUSTOM) chooseBanner(BANNER_ROTATE);
  }

  function discardAll() {
    setV(baseline);
    discardNew();
    setRemoveAvatar(false);
    clearBannerFile();
    setRemoveBannerImage(false);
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
      fd.set("bannerFocus", JSON.stringify(v.bannerFocus));
      fd.set("featured", v.featured.join(","));
      fd.set("removeBannerImage", String(removeBannerImage));
      if (bannerFile) fd.set("bannerImage", bannerFile.file);
      if (avatar) fd.set("avatar", avatar);

      const res = await fetch("/api/profile", { method: "PATCH", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) {
          setErrors(data.errors);
          setFormError("Revisa los campos marcados.");
          // Los campos con error pueden estar en otro apartado: se abre el primero que tenga alguno
          const withError = PROFILE_SECTIONS.find((s) => FIELDS_OF[s.id].some((f) => data.errors[f]));
          if (withError && withError.id !== section) location.hash = withError.id;
        } else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setErrors({});
      setBaseline(v);
      // La foto ya es la del servidor: se deja de considerar un cambio pendiente
      if (avatar) setAvatar(null);
      // La portada subida ya es la del servidor: su vista previa local sigue valiendo hasta recargar
      if (bannerFile) {
        setSavedBannerUrl(bannerFile.url);
        bannerUrlRef.current = null; // ya no se revoca: la usa `savedBannerUrl`
        setBannerFile(null);
        if (bannerInputRef.current) bannerInputRef.current.value = "";
      }
      if (removeBannerImage) {
        setSavedBannerUrl(null);
        setRemoveBannerImage(false);
      }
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
  const chosenCharacter = v.banner !== BANNER_ROTATE && v.banner !== BANNER_NONE && v.banner !== BANNER_CUSTOM;
  const portraitWarning = chosenCharacter && v.privacy.characters !== "everyone";
  // Portada de la vista previa: con «ir rotando», un ejemplo (el primero); cada día puede tocar otro
  const previewBanner =
    v.banner === BANNER_NONE ? null
    : v.banner === BANNER_CUSTOM ? customUrl
    : v.banner === BANNER_ROTATE ? initial.bannerOptions[0]?.portraitUrl ?? null
    : initial.bannerOptions.find((o) => o.id === v.banner)?.portraitUrl ?? null;
  const headerPreview = (caption?: string, framing = false) => (
    <ProfileHeaderPreview
      avatarUrl={shown}
      displayName={v.displayName}
      username={username}
      pronouns={v.pronouns}
      location={v.location}
      lookingForGroup={v.lookingForGroup}
      bannerUrl={previewBanner}
      caption={caption}
      focus={v.bannerFocus}
      onFocusChange={framing ? (f) => set("bannerFocus", f) : undefined}
    />
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Apartados del perfil: en móvil, aquí; en escritorio están en la navegación lateral de Ajustes */}
      <nav aria-label="Apartados del perfil" className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
        <ul className="flex min-w-max gap-2">
          {PROFILE_SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={section === s.id ? "location" : undefined}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors ${
                  section === s.id ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
                }`}
              >
                {s.label}
                {changed(s.id) && <span className="size-1.5 rounded-full bg-warning" aria-label="(con cambios sin guardar)" />}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* Los apartados se ven de uno en uno: si hay cambios en otros, se recuerda aquí para no perderlos de vista */}
      {PROFILE_SECTIONS.some((s) => s.id !== section && changed(s.id)) && (
        <p role="status" className="mb-5 text-sm text-muted">
          También tienes cambios sin guardar en{" "}
          {PROFILE_SECTIONS.filter((s) => s.id !== section && changed(s.id)).map((s) => s.label.toLowerCase()).join(", ")}.
        </p>
      )}

      {/* 1. Información pública */}
      {section === "publico" && (
        <section aria-labelledby="publico-title" className={block}>
          <h2 id="publico-title" className={blockTitle}>Información pública</h2>
          <p className={blockHint}>Lo ve cualquiera que visite tu perfil, salvo la ubicación, que depende de tu privacidad.</p>

          <div className="mb-6">{headerPreview()}</div>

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
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="displayName" className={labelClass}>Nombre visible</label>
              <span className="text-xs tabular-nums text-muted">{v.displayName.length}/40</span>
            </div>
            <input id="displayName" type="text" maxLength={40} value={v.displayName} placeholder={username} onChange={(e) => set("displayName", e.target.value)} className={field} aria-invalid={!!errors.displayName} aria-describedby="displayName-help" />
            <p id="displayName-help" className="mt-1 text-xs text-muted">Si lo dejas vacío, se mostrará tu nombre de usuario (@{username}). También te encuentran por él en el buscador.</p>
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
              <input id="location" type="text" maxLength={60} value={v.location} placeholder="Ciudad, país" onChange={(e) => set("location", e.target.value)} className={field} aria-invalid={!!errors.location} aria-describedby="location-help" />
              <p id="location-help" className="mt-1 text-xs text-muted">
                La ven: {VISIBILITIES.find((o) => o.id === v.privacy.location)?.label.toLowerCase()}.{" "}
                <a href="#privacidad" className="font-semibold text-brand-soft hover:underline">Cambiar</a>
              </p>
              {errors.location && <p className={errorClass} role="alert">{errors.location}</p>}
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="bio" className={labelClass}>Biografía</label>
              <span className={`text-xs tabular-nums ${v.bio.length > 450 ? "text-warning" : "text-muted"}`}>{v.bio.length}/500</span>
            </div>
            <textarea id="bio" rows={5} maxLength={500} value={v.bio} onChange={(e) => set("bio", e.target.value)} className={field} aria-invalid={!!errors.bio} aria-describedby="bio-help" />
            <p id="bio-help" className="mt-1 text-xs text-muted">Cuéntale a otros jugadores quién eres y cómo te gusta jugar.</p>
            {errors.bio && <p className={errorClass} role="alert">{errors.bio}</p>}
          </div>
        </section>
      )}

      {/* 2. Perfil de jugador: todo opcional */}
      {section === "jugador" && (
        <section aria-labelledby="jugador-title" className={block}>
          <h2 id="jugador-title" className={blockTitle}>Perfil de jugador</h2>
          <p className={blockHint}>Todo es opcional. Ayuda a tu grupo a saber a qué te gusta jugar.</p>

          <div className="mb-6 rounded-lg border border-line bg-surface-inset p-4">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block font-semibold text-fg">Busco grupo</span>
                <span className="block text-sm text-muted">Haz saber que estás disponible para unirte a una campaña.</span>
              </span>
              <input type="checkbox" role="switch" checked={v.lookingForGroup} onChange={(e) => set("lookingForGroup", e.target.checked)} className="peer sr-only" />
              <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-panel transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
            </label>
            <p className="mt-3 flex gap-2 border-t border-line pt-3 text-sm text-muted">
              <Eye size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              Se ve en tu perfil (quien pueda visitarlo) y tus amigos te ven en su página Social. Nunca te muestra a desconocidos en listas ni en el buscador.
            </p>
          </div>

          <fieldset className="mb-6">
            <legend className="flex w-full items-baseline justify-between gap-2">
              <span className={labelClass}>Juegos favoritos</span>
              <span className="text-xs text-muted">{v.favoriteSystems.length === 0 ? "Ninguno elegido" : `${v.favoriteSystems.length} elegidos`}</span>
            </legend>
            <p className="mb-3 text-xs text-muted">Son públicos: aparecen en tu perfil y en el buscador de jugadores, donde se marcan los que tenéis en común.</p>
            <div className="flex flex-wrap gap-2">
              {rpgSystems.map((sys) => {
                const on = v.favoriteSystems.includes(sys.id);
                return (
                  <label key={sys.id} className={`flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${on ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => set("favoriteSystems", on ? v.favoriteSystems.filter((x) => x !== sys.id) : [...v.favoriteSystems, sys.id])}
                      className="sr-only"
                    />
                    {on && <Check size={14} strokeWidth={3} className="text-brand-soft" aria-hidden="true" />}
                    {sys.name}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="max-w-xs">
            <label htmlFor="playingSince" className={labelClass}>Juego desde</label>
            <select id="playingSince" value={v.playingSince} onChange={(e) => set("playingSince", e.target.value)} className={field} aria-invalid={!!errors.playingSince} aria-describedby="playingSince-help">
              <option value="">Sin indicar</option>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <p id="playingSince-help" className="mt-1 text-xs text-muted">Tu perfil lo muestra como experiencia («11 años jugando al rol»).</p>
            {errors.playingSince && <p className={errorClass} role="alert">{errors.playingSince}</p>}
          </div>

          {/* Destacados (auditoría UI/UX 30-11, PROF-02): hasta MAX_FEATURED, en el orden en que se marcan */}
          <fieldset className="mt-6">
            <legend className={labelClass}>Personajes destacados</legend>
            <p id="featured-help" className="mb-3 text-xs text-muted">
              Hasta {MAX_FEATURED}, en el orden en que los marques. Se ven en grande al principio de tu perfil, para quien pueda ver tus
              personajes{v.privacy.characters === "everyone" ? "" : ` (ahora: ${VISIBILITIES.find((o) => o.id === v.privacy.characters)?.label.toLowerCase()})`}. Sin destacados, se muestran los recientes.
            </p>
            {initial.featuredOptions.length === 0 ? (
              <p className="text-sm text-muted">Aún no tienes personajes que destacar.</p>
            ) : (
              <div className="flex flex-wrap gap-2" aria-describedby="featured-help">
                {initial.featuredOptions.map((c) => {
                  const pos = v.featured.indexOf(c.id);
                  const on = pos >= 0;
                  const full = !on && v.featured.length >= MAX_FEATURED;
                  return (
                    <label
                      key={c.id}
                      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-soft ${
                        on ? "border-brand bg-brand/10 text-fg" : full ? "cursor-not-allowed border-line text-muted opacity-60" : "border-line-strong text-muted hover:border-fg hover:text-fg"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        disabled={full}
                        onChange={() => set("featured", on ? v.featured.filter((id) => id !== c.id) : [...v.featured, c.id])}
                      />
                      <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-surface text-xs font-bold">
                        {on ? (
                          <span className="grid size-full place-items-center bg-brand text-white tabular-nums">{pos + 1}</span>
                        ) : c.portraitUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.portraitUrl} alt="" className="size-full object-cover" />
                        ) : (
                          c.name.charAt(0).toUpperCase()
                        )}
                      </span>
                      {c.name}
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        </section>
      )}

      {/* 3. Apariencia: la portada del fondo de la cabecera, con vista previa en vivo */}
      {section === "portada" && (
        <section aria-labelledby="portada-title" className={block}>
          <h2 id="portada-title" className={blockTitle}>Apariencia del perfil</h2>
          <p className={blockHint}>La portada es el retrato que aparece al fondo de la cabecera de tu perfil.</p>

          <div className="mb-4">
            {headerPreview(
              v.banner === BANNER_ROTATE && previewBanner
                ? "Vista previa: con «Ir rotando», cada día puede tocar otro retrato; el encuadre se aplica a todos."
                : previewBanner ? "Vista previa con los cambios sin guardar. Arrastra la portada para encuadrarla." : undefined,
              true,
            )}
          </div>
          {previewBanner && (
            <div className="mb-6">
              <BannerFraming focus={v.bannerFocus} onChange={(f) => set("bannerFocus", f)} />
            </div>
          )}

          <input
            ref={bannerInputRef}
            id="bannerImage"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => void pickBanner(e)}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />

          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
            <div role="radiogroup" aria-labelledby="portada-title" className="contents">
              {[
                { id: BANNER_ROTATE, name: "Ir rotando", hint: "Cambia cada día", portraitUrl: null },
                { id: BANNER_NONE, name: "Sin portada", hint: "Solo el fondo del panel", portraitUrl: null },
                ...(customUrl ? [{ id: BANNER_CUSTOM, name: "Imagen propia", hint: "", portraitUrl: customUrl }] : []),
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
                    <input type="radio" name="banner" checked={on} onChange={() => chooseBanner(o.id)} className="sr-only" />
                    {o.portraitUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={o.portraitUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
                    ) : (
                      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-muted">
                        {o.id === BANNER_ROTATE ? <Shuffle size={26} /> : <ImageOff size={26} />}
                      </span>
                    )}
                    <span className={`relative rounded-md px-1.5 py-1 text-xs font-bold leading-tight ${o.portraitUrl ? "bg-black/70 text-white" : "text-fg"}`}>
                      {o.name}
                      {o.hint && <span className="mt-0.5 block font-normal text-muted">{o.hint}</span>}
                      {on && <span className="sr-only"> (elegida)</span>}
                    </span>
                    {on && <span aria-hidden="true" className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-brand text-white"><Check size={14} strokeWidth={3} /></span>}
                  </label>
                );
              })}
            </div>
            {/* Subir una imagen propia (o cambiarla): no es una opción del grupo, es una acción */}
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              disabled={bannerBusy}
              className="flex aspect-[4/5] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong p-2 text-center text-muted transition-colors hover:border-fg hover:text-fg disabled:opacity-60"
            >
              <ImagePlus size={26} aria-hidden="true" />
              <span className="text-xs font-bold text-fg">{bannerBusy ? "Preparando…" : customUrl ? "Cambiar imagen propia" : "Subir imagen propia"}</span>
              <span className="text-xs">PNG, JPG, WebP o GIF</span>
            </button>
          </div>

          {errors.banner && <p className={errorClass} role="alert">{errors.banner}</p>}
          {customUrl && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <button type="button" onClick={removeCustomBanner} className={secondaryButtonSm}>
                <Trash2 size={15} aria-hidden="true" /> Quitar imagen propia
              </button>
              {bannerFile && <span className="text-muted">Nueva imagen sin guardar{bannerFile.animated ? " (GIF animado)" : ""}.</span>}
            </div>
          )}
          {removeBannerImage && !bannerFile && (
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              Tu imagen propia se borrará al guardar.
              <button type="button" onClick={() => setRemoveBannerImage(false)} className="font-semibold text-brand-soft hover:underline">Conservarla</button>
            </p>
          )}

          <div aria-live="polite">
            {v.banner === BANNER_ROTATE && (
              <p className="mt-4 flex gap-2 text-sm text-muted">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Un retrato de tus personajes, el mismo durante todo el día. Cada visitante solo ve retratos de los personajes que
                tu privacidad le deja ver: si no puede ver ninguno, no ve portada.
              </p>
            )}
            {v.banner === BANNER_CUSTOM && (
              <p role="status" className="mt-4 flex gap-2 rounded-lg border border-line-strong bg-surface p-3 text-sm text-fg">
                <Eye size={16} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
                <span>
                  Tu imagen propia la verá cualquiera que pueda visitar tu perfil. Usa solo imágenes que puedas compartir.
                  {(bannerFile?.animated ?? false) && " Los GIF no se muestran a quien tiene activado «reducir movimiento» en su sistema."}
                </span>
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
            <p className="mt-3 text-sm text-muted">Sube un retrato a alguno de tus personajes para poder elegirlo como portada, o usa una imagen propia.</p>
          )}
        </section>
      )}

      {/* 4. Privacidad: quién ve cada apartado del perfil (uno mismo lo ve siempre) y qué ve cada público */}
      {section === "privacidad" && (
        <section aria-labelledby="privacidad-title" className={block}>
          <h2 id="privacidad-title" className={blockTitle}>Privacidad</h2>
          <p className={blockHint}>
            Quién puede ver cada apartado de tu perfil. Tú siempre lo ves todo. Con alguien bloqueado (en cualquier sentido) nunca
            contáis como amigos.{" "}
            <Link href="/social?tab=circulo&bloqueados=1#bloqueados" className="font-semibold text-brand-soft hover:underline">
              Gestionar bloqueados
            </Link>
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

          <h3 className="mb-2 mt-8 font-heading text-base font-bold text-fg">Cómo te ve cada uno</h3>
          <p className="mb-3 text-sm text-muted">Con los cambios sin guardar. El servidor aplica estas mismas reglas.</p>
          <PrivacyPreview privacy={v.privacy} banner={v.banner} />
          <p className="mt-4 text-sm text-muted">
            <Link href="/profile?as=public" className="font-semibold text-brand-soft hover:underline">Ver como visitante</Link>
            {" "}o{" "}
            <Link href="/profile?as=friend" className="font-semibold text-brand-soft hover:underline">como amigo</Link>
            {" "}para comprobarlo en tu perfil real (con lo guardado).
          </p>
        </section>
      )}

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
