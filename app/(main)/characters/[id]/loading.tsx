/* Carga de la ficha (y de sus páginas: editar, subir de nivel, PDF): la cabecera con PV y las características, para que
   al pulsar un personaje se vea al instante que la ficha está llegando. */
export default function CharacterSheetLoading() {
  const bar = "animate-pulse rounded-xl bg-panel";
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-app space-y-4 px-4 py-8 sm:px-5 xl:max-w-operate">
      <span className="sr-only">Cargando la ficha…</span>
      <div className="h-5 w-20 animate-pulse rounded-md bg-panel" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${bar} h-44`} />
        <div className={`${bar} h-44`} />
      </div>
      <div className={`${bar} h-36`} />
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)_16rem]">
        <div className={`${bar} h-96`} />
        <div className={`${bar} h-96`} />
        <div className={`${bar} h-96 max-lg:hidden`} />
      </div>
    </div>
  );
}
