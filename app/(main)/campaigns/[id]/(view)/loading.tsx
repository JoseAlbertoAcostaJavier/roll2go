/* Mientras llega la pestaña pulsada: la cabecera y las pestañas son del layout y se quedan; aquí solo el contenido. */
export default function CampaignTabLoading() {
  const bar = "animate-pulse rounded-md bg-surface";
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <span className="sr-only">Cargando…</span>
      <div className={`${bar} h-6 w-48`} />
      <div className={`${bar} h-4 w-full max-w-xl`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${bar} h-24`} />
        ))}
      </div>
    </div>
  );
}
