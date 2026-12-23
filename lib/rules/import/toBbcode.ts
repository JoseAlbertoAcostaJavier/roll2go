// Conversión del texto de 5etools (`entries` y etiquetas `{@tag ...}`) al BBCode de la aplicación.

const DEFAULT_SOURCE = "xphb";

// Etiquetas que se convierten en una referencia `[ref=tipo:clave]`
const REF_TAGS: Record<string, string> = {
  spell: "spell",
  item: "item",
  feat: "feat",
  condition: "condition",
  race: "race",
  skill: "skill",
  sense: "sense",
  action: "action",
  variantrule: "variantrule",
  itemmastery: "itemMastery",
  itemproperty: "itemProperty",
  creature: "creature",
  status: "status",
  hazard: "hazard",
  table: "table",
  book: "book",
  filter: "filter",
  "5etools": "5etools",
};

const ATTACK_TYPES: Record<string, string> = {
  mw: "Ataque con arma cuerpo a cuerpo",
  rw: "Ataque con arma a distancia",
  ms: "Ataque de conjuro cuerpo a cuerpo",
  rs: "Ataque de conjuro a distancia",
};

// Etiquetas de los perfiles de 2024 (`{@atkr m,r}`, `{@actSave dex}`, `{@actSaveFail}`…)
const ATTACK_ROLLS: Record<string, string> = { m: "cuerpo a cuerpo", r: "a distancia" };
const SAVE_FAILS: Record<string, string> = { 1: "Primer fallo:", 2: "Segundo fallo:" };

const ABILITIES: Record<string, string> = {
  str: "Fuerza",
  dex: "Destreza",
  con: "Constitución",
  int: "Inteligencia",
  wis: "Sabiduría",
  cha: "Carisma",
};

// En estas etiquetas los segmentos tras el primero son parámetros (`level=0`, capítulos…), no el texto a mostrar
const FIRST_SEGMENT_TAGS = new Set(["filter", "book", "5etools"]);

const bold = (s: string) => `[b]${s}[/b]`;

function convertTag(name: string, rawArgs: string): string {
  const args = rawArgs.split("|").map((a) => a.trim());
  const first = args[0] ?? "";
  const tag = name.toLowerCase();

  switch (tag) {
    case "b":
    case "bold":
      return `[b]${rawArgs}[/b]`;
    case "i":
    case "italic":
    case "note":
      return `[i]${rawArgs}[/i]`;
    case "dice":
    case "damage":
    case "d":
      return bold(args[1] || first);
    case "dc":
      return bold(args[1] || `CD ${first}`);
    case "chance":
      return bold(args[1] || `${first} %`);
    case "hit":
      return bold(args[1] || `${/^[+-]/.test(first) ? "" : "+"}${first}`);
    case "scaledamage":
    case "scaledice":
      return bold(args[2] || first);
    case "h":
      return "Impacto: ";
    case "atk":
      return `${first.split(",").map((t) => ATTACK_TYPES[t.trim()]).filter(Boolean).join(" o ") || "Ataque"}: `;
    case "atkr":
      return `Ataque ${first.split(",").map((t) => ATTACK_ROLLS[t.trim()]).filter(Boolean).join(" o ")}`.trim() + ":";
    case "actsave":
      return `Salvación de ${ABILITIES[first] ?? first}:`;
    case "actsavefail":
      return SAVE_FAILS[first] ?? "Fallo:";
    case "actsavefailby":
      return `Fallo por ${first} o más:`;
    case "actsavesuccess":
      return "Éxito:";
    case "actsavesuccessorfail":
      return "Fallo o éxito:";
    case "acttrigger":
      return "Desencadenante:";
    case "actresponse":
      return "Respuesta:";
    case "recharge":
      return !first || first === "6" ? "(recarga 6)" : `(recarga ${first}-6)`;
  }

  const type = REF_TAGS[tag];
  if (type && first) {
    const source = (args[1] || DEFAULT_SOURCE).toLowerCase();
    // La clave va dentro de [ref=...], que no admite ] ni saltos de línea
    const key = `${first.toLowerCase()}|${source}`.replace(/[\]\n]/g, "");
    const shown = FIRST_SEGMENT_TAGS.has(tag) ? first : args[2] || first;
    return `[ref=${type}:${key}]${shown}[/ref]`;
  }

  return first; // etiqueta desconocida: texto plano
}

/**
 * Sustituye las etiquetas `{@tag args}` de dentro hacia fuera; las que `convert` no conoce (`null`) y las llaves sueltas se quedan
 * como están. Recorre el texto una sola vez: buscar desde el principio tras cada etiqueta bloquearía el servidor con un archivo
 * preparado para ello.
 */
export function replaceTags(s: string, convert: (name: string, args: string | undefined) => string | null): string {
  if (!s.includes("{@")) return s;
  // Lo abierto y sin cerrar. `literal`: lleva dentro una llave que no es de una etiqueta, así que ya no puede serlo
  const open: { text: string; literal: boolean }[] = [{ text: "", literal: false }];
  for (const part of s.split(/([{}])/)) {
    const top = open[open.length - 1];
    if (part === "{") open.push({ text: "", literal: false });
    else if (part !== "}" || open.length === 1) top.text += part;
    else {
      open.pop();
      const parent = open[open.length - 1];
      const m = top.literal ? null : /^@(\w+)(?:\s+([^]*))?$/.exec(top.text);
      const done = m && convert(m[1], m[2]);
      parent.text += done ?? `{${top.text}}`;
      if (done === null) parent.literal = true;
    }
  }
  return open.map((o) => o.text).join("{");
}

// Convierte las etiquetas en línea al BBCode de la aplicación
export const inlineTags = (s: string): string => replaceTags(s, (name, args) => convertTag(name, args ?? ""));

type Entry = Record<string, unknown>;
const isObj = (e: unknown): e is Entry => typeof e === "object" && e !== null && !Array.isArray(e);
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

// Título en negrita; añade el punto final salvo que ya termine en puntuación
const heading = (name: string) => bold(/[.!?:]$/.test(name) ? name : `${name}.`);

function abilityList(attributes: unknown): string {
  const names = asArray(attributes).map((a) => ABILITIES[String(a)] ?? String(a));
  return names.join(" o ");
}

function cellText(cell: unknown): string {
  if (!isObj(cell)) return inlineTags(String(cell ?? ""));
  const roll = cell.roll;
  if (isObj(roll)) {
    if (typeof roll.exact === "number") return String(roll.exact);
    if (typeof roll.min === "number" && typeof roll.max === "number") return `${roll.min}-${roll.max}`;
  }
  if (cell.entry !== undefined) return cellText(cell.entry);
  return entriesToBbcode(asArray(cell.entries));
}

function tableToBbcode(t: Entry): string {
  const lines: string[] = [];
  if (typeof t.caption === "string") lines.push(bold(inlineTags(t.caption)));
  const labels = asArray(t.colLabels).map((l) => inlineTags(String(l)));
  if (labels.length) lines.push(bold(labels.join(" · ")));
  for (const row of asArray(t.rows)) {
    const cells = Array.isArray(row) ? row : isObj(row) ? asArray(row.row) : [];
    lines.push(cells.map(cellText).join(" · "));
  }
  return lines.join("\n");
}

function listToBbcode(l: Entry): string {
  const items = asArray(l.items)
    .map((it) => {
      if (isObj(it) && (it.type === "item" || it.type === "itemSub" || it.type === "itemSpell")) {
        const body = entriesToBbcode(asArray(it.entries ?? it.entry)).replace(/\n\n/g, "\n");
        const name = typeof it.name === "string" ? heading(inlineTags(it.name)) : "";
        return [name, body].filter(Boolean).join(" ");
      }
      return entryToBbcode(it).replace(/\n\n/g, "\n");
    })
    .filter((x) => x !== "")
    .map((x) => `[*]${x}`);
  return items.length ? `[list]\n${items.join("\n")}\n[/list]` : "";
}

// Bloque con nombre opcional: "[b]Nombre.[/b] texto" (en la misma línea si empieza por texto)
function namedBlock(e: Entry): string {
  const body = entriesToBbcode(asArray(e.entries));
  if (typeof e.name !== "string" || !e.name) return body;
  const head = heading(inlineTags(e.name));
  if (!body) return head;
  return `${head}${typeof asArray(e.entries)[0] === "string" ? " " : "\n\n"}${body}`;
}

function entryToBbcode(e: unknown): string {
  if (typeof e === "string") return inlineTags(e);
  if (typeof e === "number") return String(e);
  if (!isObj(e)) return "";

  switch (e.type) {
    case "list":
      return listToBbcode(e);
    case "table":
      return tableToBbcode(e);
    case "quote": {
      const text = entriesToBbcode(asArray(e.entries));
      const by = typeof e.by === "string" ? `\n— ${inlineTags(e.by)}` : "";
      return text ? `[i]${text}[/i]${by}` : "";
    }
    case "inline":
    case "inlineBlock":
      return asArray(e.entries).map(entryToBbcode).join("");
    case "refClassFeature":
    case "refSubclassFeature":
    case "refOptionalfeature":
    case "hr":
      return "";
    case "abilityDc":
      return `CD de salvación de conjuros = 8 + bonificador de competencia + modificador de ${abilityList(e.attributes)}`;
    case "abilityAttackMod":
      return `Modificador de ataque de conjuros = bonificador de competencia + modificador de ${abilityList(e.attributes)}`;
    case "item":
    case "itemSub":
    case "itemSpell": {
      // Fuera de una lista, un elemento con nombre se trata como un bloque con nombre
      const body = entriesToBbcode(asArray(e.entries ?? e.entry));
      const name = typeof e.name === "string" ? heading(inlineTags(e.name)) : "";
      return [name, body].filter(Boolean).join(" ");
    }
    default:
      // entries, section, inset, insetReadaloud, options y tipos desconocidos
      return namedBlock(e);
  }
}

// Convierte una lista de `entries` de 5etools en BBCode (bloques separados por una línea en blanco)
export function entriesToBbcode(entries: unknown[]): string {
  return entries
    .map(entryToBbcode)
    .filter((b) => b.trim() !== "")
    .join("\n\n");
}
