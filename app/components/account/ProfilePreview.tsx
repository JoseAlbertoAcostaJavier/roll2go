"use client";

import { useRef } from "react";
import { Check, EyeOff, MapPin, Move, Swords, UserRound } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import {
  BANNER_MAX_ZOOM, BANNER_NONE, BANNER_ROTATE, DEFAULT_BANNER_FOCUS, bannerFocusOf, bannerImageStyle, canSee,
  type BannerFocus, type ProfileBanner, type ProfilePrivacy, type Viewer, type Visibility,
} from "@/lib/shared/profile";

/* Vista previa de la cabecera del perfil mientras se edita en Ajustes: los valores sin guardar, con la misma composición
   que la cabecera real (portada fundida a la derecha con su encuadre, avatar, nombre y metadatos). Es decorativa para
   lectores de pantalla salvo su pie: lo que muestra ya está en los campos.
   Con `onFocusChange`, la portada se puede encuadrar arrastrando sobre la vista previa (los controles accesibles están
   en `BannerFraming`). */
export function ProfileHeaderPreview({
  avatarUrl, displayName, username, pronouns, location, lookingForGroup, bannerUrl, caption,
  focus = DEFAULT_BANNER_FOCUS, onFocusChange,
}: {
  avatarUrl: string | null; displayName: string; username: string; pronouns: string; location: string;
  lookingForGroup: boolean; bannerUrl: string | null; caption?: string;
  focus?: BannerFocus; onFocusChange?: (f: BannerFocus) => void;
}) {
  const drag = useRef<{ x: number; y: number; start: BannerFocus; w: number; h: number } | null>(null);
  const editable = !!onFocusChange && !!bannerUrl;

  // Arrastrar a la derecha muestra más de la izquierda de la imagen: el punto de encuadre se mueve al revés que el ratón
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editable) return;
    const box = e.currentTarget.querySelector("[data-banner]")?.getBoundingClientRect();
    if (!box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, start: focus, w: box.width, h: box.height };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !onFocusChange) return;
    const k = 100 / d.start.zoom;
    onFocusChange(bannerFocusOf({
      x: d.start.x - ((e.clientX - d.x) / d.w) * k,
      y: d.start.y - ((e.clientY - d.y) / d.h) * k,
      zoom: d.start.zoom,
    }));
  };
  const end = () => { drag.current = null; };

  return (
    <figure className="m-0">
      <div
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        className={`relative isolate min-h-36 overflow-hidden rounded-xl border border-line bg-panel ${editable ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""}`}
      >
        {bannerUrl && (
          <div data-banner className="pointer-events-none absolute inset-y-0 right-0 w-3/5 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bannerUrl}
              alt=""
              draggable={false}
              style={bannerImageStyle(focus)}
              className="h-full w-full object-cover opacity-85 [mask-image:linear-gradient(to_right,transparent,black_50%)]"
            />
            {editable && (
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-xs font-semibold text-white">
                <Move size={12} /> Arrastra para encuadrar
              </span>
            )}
          </div>
        )}
        <div className="pointer-events-none relative flex min-h-36 items-center gap-4 p-4 sm:p-5">
          <span className={`block shrink-0 rounded-full p-0.5 ${lookingForGroup ? "bg-brand" : "bg-line-strong"}`}>
            <span className="block rounded-full border-2 border-panel">
              <Avatar url={avatarUrl} size={64} />
            </span>
          </span>
          <div className="min-w-0 max-w-[60%]">
            <p className="truncate font-heading text-xl font-extrabold text-fg">{displayName.trim() || username}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              <span>@{username}</span>
              {lookingForGroup && (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand bg-brand/10 px-2 py-px font-bold text-fg">
                  <Swords size={11} className="text-brand-soft" /> Buscando grupo
                </span>
              )}
            </p>
            {(pronouns.trim() || location.trim()) && (
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                {pronouns.trim() && <span className="inline-flex items-center gap-1"><UserRound size={12} /> {pronouns}</span>}
                {location.trim() && <span className="inline-flex items-center gap-1"><MapPin size={12} /> {location}</span>}
              </p>
            )}
          </div>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-muted">{caption ?? "Vista previa con los cambios sin guardar."}</figcaption>
    </figure>
  );
}

const AUDIENCES: { id: Viewer; label: string }[] = [
  { id: "other", label: "Desconocidos" },
  { id: "friend", label: "Amigos" },
  { id: "self", label: "Tú" },
];

/* Qué ve cada público de tu perfil con la privacidad elegida (sin guardar). Lo mismo decide el servidor
   (`canSee` en lib/shared/profile): esta tabla solo lo explica. */
export function PrivacyPreview({ privacy, banner }: { privacy: ProfilePrivacy; banner: ProfileBanner }) {
  const always: Visibility = "everyone";
  // La portada: «ir rotando» sigue a los personajes; un personaje elegido se ve siempre; sin portada, nadie
  const cover: Visibility | "never" = banner === BANNER_NONE ? "never" : banner === BANNER_ROTATE ? privacy.characters : always;
  const rows: { label: string; v: Visibility | "never" }[] = [
    { label: "Nombre, foto, biografía y juegos", v: always },
    { label: "«Buscando grupo»", v: always },
    { label: "Ubicación", v: privacy.location },
    { label: "Personajes", v: privacy.characters },
    { label: "Amigos", v: privacy.friends },
    { label: "Portada", v: cover },
  ];
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-md text-sm">
        <caption className="sr-only">Qué ve cada público de tu perfil</caption>
        <thead className="bg-surface-inset text-left">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-semibold text-muted">Apartado</th>
            {AUDIENCES.map((a) => (
              <th key={a.id} scope="col" className="px-3 py-2.5 text-center font-semibold text-fg">{a.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="px-4 py-2.5 text-left font-normal text-fg">{r.label}</th>
              {AUDIENCES.map((a) => {
                const visible = r.v === "never" ? false : canSee(r.v, a.id);
                return (
                  <td key={a.id} className="px-3 py-2.5 text-center">
                    {visible ? (
                      <span className="inline-flex items-center gap-1 text-success"><Check size={15} aria-hidden="true" /><span className="text-xs">Lo ve</span></span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-muted"><EyeOff size={15} aria-hidden="true" /><span className="text-xs">Oculto</span></span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Controles accesibles del encuadre (teclado y lectores de pantalla): posición horizontal, vertical y zoom, y volver al
   encuadre por defecto. Arrastrar sobre la vista previa hace lo mismo. */
export function BannerFraming({ focus, onChange }: { focus: BannerFocus; onChange: (f: BannerFocus) => void }) {
  const slider = (key: keyof BannerFocus, label: string, min: number, max: number, step: number, text: string) => (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={`banner-${key}`} className="text-sm font-semibold text-fg">{label}</label>
        <span className="text-xs tabular-nums text-muted">{text}</span>
      </div>
      <input
        id={`banner-${key}`}
        type="range"
        min={min}
        max={max}
        step={step}
        value={focus[key]}
        aria-valuetext={text}
        onChange={(e) => onChange(bannerFocusOf({ ...focus, [key]: Number(e.target.value) }))}
        className="h-11 w-full cursor-pointer accent-brand"
      />
    </div>
  );
  const isDefault = JSON.stringify(focus) === JSON.stringify(DEFAULT_BANNER_FOCUS);
  return (
    <fieldset className="rounded-lg border border-line bg-surface-inset p-4">
      <legend className="px-1 text-sm font-semibold text-fg">Encuadre de la portada</legend>
      <div className="grid gap-x-5 sm:grid-cols-3">
        {slider("x", "Horizontal", 0, 100, 1, focus.x <= 33 ? `Izquierda (${focus.x} %)` : focus.x >= 67 ? `Derecha (${focus.x} %)` : `Centro (${focus.x} %)`)}
        {slider("y", "Vertical", 0, 100, 1, focus.y <= 33 ? `Arriba (${focus.y} %)` : focus.y >= 67 ? `Abajo (${focus.y} %)` : `Centro (${focus.y} %)`)}
        {slider("zoom", "Zoom", 1, BANNER_MAX_ZOOM, 0.05, `${Math.round(focus.zoom * 100)} %`)}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">No recorta la imagen: puedes volver a ajustarlo cuando quieras.</p>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_BANNER_FOCUS)}
          disabled={isDefault}
          className="inline-flex min-h-10 items-center rounded-md px-3 text-sm font-semibold text-muted transition-colors hover:bg-panel hover:text-fg disabled:opacity-50"
        >
          Restablecer
        </button>
      </div>
    </fieldset>
  );
}
