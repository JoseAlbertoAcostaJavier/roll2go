/* Tablas escritas en línea dentro de las descripciones traducidas (es-descriptions.json): una cabecera en negrita con las
   columnas separadas por « · » y debajo una fila por línea con el mismo número de columnas. Por ejemplo, los linajes del
   elfo:

     [b]Linaje · Nivel 1 · Nivel 3 · Nivel 5[/b]
     Alto elfo · Conoces el truco prestidigitación… · Detectar magia · Paso brumoso
     Drow · …

   `splitInlineTables` separa esos bloques del resto del texto para pintarlos como tablas de verdad (auditoría UI/UX 30-11,
   COMP-03). Módulo puro. */

export type InlineTable = { head: string[]; rows: string[][] };
export type TextOrTable = { type: "text"; text: string } | { type: "table"; table: InlineTable };

const SEP = " · ";
const HEAD = /^\[b\](.+)\[\/b\]\s*$/;

/** Columnas de una línea; null si no tiene al menos dos. */
function cells(line: string): string[] | null {
  const parts = line.split(SEP).map((c) => c.trim());
  return parts.length >= 2 && parts.every(Boolean) ? parts : null;
}

export function splitInlineTables(source: string): TextOrTable[] {
  const lines = source.split("\n");
  const out: TextOrTable[] = [];
  let text: string[] = [];
  const flush = () => {
    if (text.length) out.push({ type: "text", text: text.join("\n") });
    text = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const head = HEAD.exec(lines[i].trim());
    const headCells = head ? cells(head[1]) : null;
    if (headCells) {
      const rows: string[][] = [];
      let j = i + 1;
      for (; j < lines.length; j++) {
        const row = cells(lines[j].trim());
        if (!row || row.length !== headCells.length) break;
        rows.push(row);
      }
      if (rows.length > 0) {
        flush();
        out.push({ type: "table", table: { head: headCells, rows } });
        i = j - 1;
        continue;
      }
    }
    text.push(lines[i]);
  }
  flush();
  return out;
}
