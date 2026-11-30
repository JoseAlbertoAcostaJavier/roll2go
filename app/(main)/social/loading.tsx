/* Carga de Social: el buscador y la lista de amigos a la izquierda, el estado a la derecha. */
export default function SocialLoading() {
  const bar = "animate-pulse rounded-xl bg-panel";
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-app space-y-6 px-4 py-8 sm:px-5 sm:py-10">
      <span className="sr-only">Cargando Social…</span>
      <div className="h-9 w-40 animate-pulse rounded-md bg-panel" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <div className={`${bar} h-24`} />
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${bar} h-16`} />
          ))}
        </div>
        <div className={`${bar} h-40`} />
      </div>
    </div>
  );
}
