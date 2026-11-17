/* Carga de la sección Sistemas (índice, portada de un sistema y su catálogo): título y tarjetas grandes. */
export default function SystemsLoading() {
  const bar = "animate-pulse rounded-md bg-panel";
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-300 space-y-6 px-5 py-10">
      <span className="sr-only">Cargando el catálogo…</span>
      <div className={`${bar} h-9 w-64`} />
      <div className={`${bar} h-10 w-full max-w-md`} />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className={`${bar} h-64 rounded-xl`} />
        ))}
      </div>
    </div>
  );
}
