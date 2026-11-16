/* Carga de «Mis campañas» y de sus páginas (crear, editar): un esqueleto neutro que sirve para todas. */
export default function CampaignsLoading() {
  const bar = "animate-pulse rounded-md bg-panel";
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-280 space-y-6 px-5 py-10">
      <span className="sr-only">Cargando…</span>
      <div className={`${bar} h-9 w-56`} />
      <div className={`${bar} h-10 w-full`} />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${bar} h-72 rounded-xl`} />
        ))}
      </div>
    </div>
  );
}
