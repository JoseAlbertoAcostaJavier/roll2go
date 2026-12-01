/* Sello de «Reglas básicas»: la entrada forma parte del SRD 5.2.1 (las reglas gratuitas y abiertas), como el
   verificado de Nivel20. Es el icono de public/assets/icons/verified-symbol-icon.svg pintado en línea: el sello en el rojo de
   marca (`brand-soft`) y la marca en blanco (como máscara se perdía la marca interior). Con `label`, se acompaña del texto;
   sin él, es solo el icono con su nombre accesible y un título al pasar el ratón. */
const SEAL = "61.37 8.24 80.43 0 90.88 17.79 111.15 22.32 109.15 42.85 122.88 58.43 109.2 73.87 111.15 94.55 91 99 80.43 116.87 61.51 108.62 42.45 116.87 32 99.08 11.73 94.55 13.73 74.01 0 58.43 13.68 42.99 11.73 22.32 31.88 17.87 42.45 0 61.37 8.24 61.37 8.24";
const CHECK =
  "M37.92,65c-6.07-6.53,3.25-16.26,10-10.1,2.38,2.17,5.84,5.34,8.24,7.49L74.66,39.66C81.1,33,91.27,42.78,84.91,49.48L61.67,77.2a7.13,7.13,0,0,1-9.9.44C47.83,73.89,42.05,68.5,37.92,65Z";

function Seal({ size, title }: { size: number; title?: string }) {
  return (
    <svg
      viewBox="0 0 122.88 116.87"
      width={size}
      height={size}
      className="shrink-0"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      {title && <title>{title}</title>}
      <polygon points={SEAL} fill="currentColor" />
      <path d={CHECK} fill="#fff" />
    </svg>
  );
}

export default function BasicRulesBadge({ label = false, size = 16 }: { label?: boolean; size?: number }) {
  if (label) {
    return (
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-soft">
        <Seal size={size} />
        Reglas básicas
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 text-brand-soft">
      <Seal size={size} title="Reglas básicas" />
    </span>
  );
}
