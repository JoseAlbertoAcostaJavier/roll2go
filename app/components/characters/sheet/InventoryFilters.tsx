"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import { field } from "@/app/components/ui/formStyles";
import { INVENTORY_SECTIONS } from "@/lib/rules/dnd2024/sheet/inventoryTable";
import ShowSelect from "./ShowSelect";
import { useSetSheetParams } from "./SheetTabContext";

// Búsqueda y filtro «Mostrar» de la pestaña Inventario. La búsqueda (`q`) espera 300 ms antes de aplicarse (como la tabla de
// conjuros); «Mostrar» elige la sección. Ninguno navega ni va al servidor: el inventario ya está en la página y
// se filtra en el navegador. Nada de esto se imprime.
export default function InventoryFilters({ q: urlQ, action }: {
  /** Botón junto al buscador (el de «Gestionar inventario» para el dueño). */
  action?: ReactNode;
  /** Búsqueda que viene de la URL. */
  q: string;
}) {
  const setSheetParams = useSetSheetParams();
  const [q, setQ] = useState(urlQ);
  // Hay una búsqueda tecleada que aún no se ha enviado a la URL
  const [typing, setTyping] = useState(false);
  // Si la URL trae otra búsqueda (p. ej. al navegar atrás), se adopta, salvo mientras se está escribiendo
  const [seen, setSeen] = useState(urlQ);
  if (seen !== urlQ) {
    setSeen(urlQ);
    if (!typing && urlQ !== q.trim()) setQ(urlQ);
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function onSearch(value: string) {
    setQ(value);
    setTyping(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setTyping(false);
      // Sobre la dirección del momento, para no pisar un chip pulsado durante la espera
      setSheetParams({ q: value.trim() || null });
    }, 300);
  }

  return (
    <div className="space-y-3 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            aria-label="Buscar en el inventario"
            placeholder="Buscar por nombre, tipo, rareza o propiedades"
            className={`${field} py-2! pl-9 text-sm`}
          />
        </div>
        <ShowSelect label="Mostrar del inventario" param="seccion" options={[...INVENTORY_SECTIONS]} />
        {action}
      </div>
    </div>
  );
}
