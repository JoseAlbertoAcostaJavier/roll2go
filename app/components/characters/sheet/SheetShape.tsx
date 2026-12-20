/* Siluetas de las cajas de la hoja, como las de Roll20 (dibujadas aquí, no copiadas):
   · `ticket`: rectángulo con las esquinas cóncavas (el modificador de cada característica).
   · `notch`: rectángulo con las esquinas achaflanadas (la salvación).
   El relleno y el trazo salen de las clases (`fill-*`, `stroke-*`), así siguen los tokens del tema. Se estira a la caja
   que la contiene sin deformar el grosor del trazo. */
const PATHS = {
  ticket: { viewBox: "0 0 82 76", d: "M1 9C5.78 9 9.65 5.42 9.65 1H72.35C72.35 5.42 76.22 9 81 9V67C76.22 67 72.35 70.58 72.35 75H9.65C9.65 70.58 5.78 67 1 67V9Z" },
  notch: { viewBox: "0 0 42 42", d: "M8 1H34L41 8V34L34 41H8L1 34V8Z" },
} as const;

export default function SheetShape({ kind, className = "" }: { kind: keyof typeof PATHS; className?: string }) {
  const { viewBox, d } = PATHS[kind];
  return (
    <svg aria-hidden="true" viewBox={viewBox} preserveAspectRatio="none" className={`pointer-events-none absolute inset-0 size-full ${className}`}>
      <path d={d} vectorEffect="non-scaling-stroke" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
