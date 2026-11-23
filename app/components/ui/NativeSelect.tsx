import { ChevronDown } from "lucide-react";

/* Desplegable nativo con el aspecto de los combos de reglas (RuleSelect): la misma flecha, 44 px de alto para el dedo, foco
   visible con el teclado y, con algo elegido, el mismo resalte. Las flechas, la búsqueda por letra y el lector de pantalla
   siguen siendo los del navegador. */
export default function NativeSelect({ filled, className = "", children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & {
  /** Hay algo elegido (resalta el campo como RuleSelect). */
  filled?: boolean;
}) {
  return (
    <span className={`relative block min-w-0 ${className}`}>
      <select
        {...props}
        className={`min-h-11 w-full cursor-pointer appearance-none truncate rounded-md border bg-surface-inset py-2.5 pl-3 pr-9 text-fg transition-colors hover:border-fg/70 focus:border-brand focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft disabled:cursor-not-allowed disabled:opacity-60 [&>option]:bg-panel [&>option]:text-fg ${
          filled ? "border-brand-soft/50 bg-brand-soft/5 font-medium" : "border-line-strong"
        }`}
      >
        {children}
      </select>
      <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </span>
  );
}
