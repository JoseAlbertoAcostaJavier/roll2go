// Esqueleto de texto que se está cargando (descripciones, listas de rasgos): barras grises con un pulso suave en vez de un
// spinner en mitad del contenido. Anuncia la carga a los lectores de pantalla con `label`.
export default function TextSkeleton({ label, lines = 3, className = "" }: { label: string; lines?: number; className?: string }) {
  const widths = ["w-full", "w-11/12", "w-4/5", "w-2/3", "w-3/4"];
  return (
    <div role="status" className={`space-y-2 ${className}`}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} aria-hidden="true" className={`block h-3 animate-pulse rounded-md bg-line/70 ${i === lines - 1 ? "w-1/2" : widths[i % widths.length]}`} />
      ))}
    </div>
  );
}
