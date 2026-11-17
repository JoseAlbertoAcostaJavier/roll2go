/* Carga de «Mis personajes»: título, buscador, filtros y la rejilla de tarjetas, con la forma de la página real. */
export default function CharactersLoading() {
  const bar = "animate-pulse rounded-md bg-panel";
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-320 space-y-6 px-5 py-10">
      <span className="sr-only">Cargando tus personajes…</span>
      <div className="flex items-center justify-between gap-4">
        <div className={`${bar} h-9 w-56`} />
        <div className={`${bar} h-10 w-40`} />
      </div>
      <div className={`${bar} h-10 w-full`} />
      <div className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${bar} h-7 w-20 rounded-full`} />
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${bar} h-28 rounded-xl`} />
        ))}
      </div>
    </div>
  );
}
