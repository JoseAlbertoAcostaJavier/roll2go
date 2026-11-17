"use client";

import { useMemo, useState } from "react";
import type { EntryOption } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import { backgroundFacets, filterGroups, matchesFilters, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import OptionFilterBar from "./OptionFilterBar";
import RuleSelect from "./RuleSelect";

// Trasfondo del creador: el desplegable de siempre (se busca escribiendo en él) y, en su misma fila, los filtros por libro,
// habilidades, características que mejora y dote de origen
export default function BackgroundPicker({ options, value, onChange }: {
  options: EntryOption[];
  value: Ref | null;
  onChange: (ref: Ref | null) => void;
}) {
  const [filters, setFilters] = useState<FilterState>({});
  const rows = useMemo(() => options.map((option) => ({ option, facets: backgroundFacets(option) })), [options]);
  const groups = useMemo(() => filterGroups("background", rows.map((r) => r.facets)), [rows]);
  const visible = rows.filter((r) => matchesFilters(r.facets, filters)).map((r) => r.option);

  const select = <RuleSelect id="background" label="Trasfondo" options={visible} value={value} onChange={onChange} showEdition placeholder="Busca un trasfondo" />;
  if (groups.length === 0) return select;
  return (
    <OptionFilterBar
      placeholder="Filtros"
      groups={groups}
      filters={filters}
      onFilters={setFilters}
      shown={visible.length}
      total={options.length}
      field={select}
    />
  );
}
