// Filas de la ventana «Añadir objetos» de la ficha y su filtro. Módulo puro.
import { isEdition2024 } from "@/lib/rules/dnd2024/optionFilters";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { itemUses } from "@/lib/rules/dnd2024/sheet/itemUse";
import { damageTypeId } from "@/lib/rules/dnd2024/sheet/labels";
import type { ItemData, Ref } from "@/lib/rules/types";
import { itemSearchAliases } from "./itemSearch";
import { matchesTextSearch, searchScore } from "./search";
import type { CatalogEntry } from "./types";

type Kind = {
  id: string;
  /** En el desplegable del filtro. */
  label: string;
  /** En la etiqueta de la fila. */
  tag: string;
  subs?: { id: string; label: string }[];
};

/** Tipos de objeto del filtro, en orden, con sus subtipos. */
export const ITEM_KINDS: Kind[] = [
  { id: "gear", label: "Equipo de aventurero", tag: "Equipo" },
  {
    id: "weapon", label: "Armas", tag: "Arma", subs: [
      { id: "simple", label: "Sencilla" }, { id: "martial", label: "Marcial" }, { id: "melee", label: "Cuerpo a cuerpo" },
      { id: "ranged", label: "A distancia" }, { id: "firearm", label: "De fuego" }, { id: "staff", label: "Bastón" },
    ],
  },
  {
    id: "armor", label: "Armaduras y escudos", tag: "Armadura", subs: [
      { id: "light", label: "Ligera" }, { id: "medium", label: "Intermedia" }, { id: "heavy", label: "Pesada" }, { id: "shield", label: "Escudo" },
    ],
  },
  { id: "ammo", label: "Munición", tag: "Munición" },
  {
    id: "tool", label: "Herramientas", tag: "Herramienta", subs: [
      { id: "artisan", label: "De artesano" }, { id: "instrument", label: "Instrumento" }, { id: "game", label: "Juego" }, { id: "other", label: "Otra" },
    ],
  },
  { id: "potion", label: "Pociones", tag: "Poción" },
  { id: "poison", label: "Venenos", tag: "Veneno" },
  { id: "scroll", label: "Pergaminos", tag: "Pergamino" },
  { id: "focus", label: "Canalizadores mágicos", tag: "Canalizador" },
  { id: "wand", label: "Varitas, varas y bastones mágicos", tag: "Varita o vara" },
  { id: "ring", label: "Anillos", tag: "Anillo" },
  { id: "wondrous", label: "Objetos maravillosos", tag: "Maravilloso" },
  { id: "treasure", label: "Gemas, arte y comercio", tag: "Tesoro" },
  { id: "vehicle", label: "Monturas y vehículos", tag: "Transporte" },
  { id: "other", label: "Otros", tag: "Objeto" },
];

export type ItemRow = {
  ref: Ref;
  name: string;
  nameEs: string | null;
  bookName: string;
  is2024: boolean;
  /** Ids de `ITEM_KINDS`; el primero es el principal (un bastón mágico es arma y bastón mágico). */
  kinds: string[];
  subs: string[];
  /** Libras y pc. */
  weight: number;
  value: number;
  rarity: string | null;
  attunement: boolean;
  /** Tiene usos o cargas. */
  charges: boolean;
  /** Daño del arma: tipo (`slashing`) y dado (`d8`). */
  damageType: string | null;
  die: string | null;
};

const KIND_OF_TYPE: Record<string, string> = {
  G: "gear", FD: "gear", EXP: "gear", A: "ammo", AF: "ammo", T: "tool", AT: "tool", GS: "tool", INS: "tool", P: "potion", SC: "scroll",
  SCF: "focus", WD: "wand", RD: "wand", RG: "ring", $G: "treasure", $A: "treasure", $C: "treasure", TG: "treasure", TB: "treasure",
  MNT: "vehicle", VEH: "vehicle", SHP: "vehicle", AIR: "vehicle", SPC: "vehicle", TAH: "vehicle",
};
const TOOL_SUBS: Record<string, string> = { AT: "artisan", INS: "instrument", GS: "game", T: "other" };
// 5etools guarda los venenos como equipo: se reconocen por su nombre en inglés
const POISON = /\b(?:poison|venom|assassin's blood|burnt othur fumes|crawler mucus|essence of ether|lolth's sting|malice|midnight tears|oil of taggit|pale tincture|torpor|truth serum)\b/;
const FIREARM = /\b(?:musket|pistol|rifle|shotgun|revolver|blunderbuss|pepperbox|firearm)\b/;
const STAFF = /staff\b/;

function classify(d: ItemData, name: string): Pick<ItemRow, "kinds" | "subs"> {
  const magicStaff = !!d.rarity && STAFF.test(name);
  if (d.weapon || d.type === "M" || d.type === "R") {
    const w = d.weapon;
    const ranged = d.type === "R" || (d.type !== "M" && !!w?.properties.some((p) => p === "A" || p === "AF"));
    return {
      kinds: ["weapon", ...(magicStaff ? ["wand"] : [])],
      subs: [
        ...(w?.category === "simple" || w?.category === "martial" ? [w.category] : []), ranged ? "ranged" : "melee",
        ...(w?.properties.includes("AF") || FIREARM.test(name) ? ["firearm"] : []), ...(STAFF.test(name) ? ["staff"] : []),
      ],
    };
  }
  if (d.armor) return { kinds: ["armor"], subs: [d.armor.category] };
  if (magicStaff) return { kinds: ["wand"], subs: [] };
  if (d.type === "G" && POISON.test(name)) return { kinds: ["poison"], subs: [] };
  const kind = KIND_OF_TYPE[d.type] ?? (d.rarity ? "wondrous" : "other");
  return { kinds: [kind], subs: kind === "tool" ? [TOOL_SUBS[d.type]] : [] };
}

export function itemRowOf(e: CatalogEntry): ItemRow {
  const d = e.data as ItemData;
  return {
    ref: e.ref, name: e.name, nameEs: e.nameEs, bookName: e.bookName, is2024: isEdition2024(e.ref.key), ...classify(d, bareName(e.ref.key)),
    weight: d.weight, value: d.value, rarity: d.rarity ?? null, attunement: !!d.attunement, charges: itemUses(e) !== null,
    damageType: d.weapon?.damageType ? damageTypeId(d.weapon.damageType) || null : null,
    die: /d\d+/.exec(d.weapon?.damage ?? "")?.[0] ?? null,
  };
}

// «+1 Amulet…» va con la A, no antes que todo lo demás
const sortName = (r: ItemRow) => (r.nameEs ?? r.name).replace(/^\+\d+\s+/, "");
/** Orden alfabético en español, sin contar el «+1» de delante. */
export const compareItemRows = (a: ItemRow, b: ItemRow) =>
  sortName(a).localeCompare(sortName(b), "es") || (a.nameEs ?? a.name).localeCompare(b.nameEs ?? b.name, "es") || Number(a.is2024) - Number(b.is2024);

/** Etiquetas de la fila: el tipo y su primer subtipo («Arma», «Marcial»). */
export function itemRowTags(r: ItemRow): string[] {
  const kind = ITEM_KINDS.find((k) => k.id === r.kinds[0]);
  const sub = kind?.subs?.find((s) => s.id === r.subs[0]);
  return [...(kind ? [kind.tag] : []), ...(sub ? [sub.label] : [])];
}

/** `null` = da igual. */
export type ItemFilters = {
  is2024: boolean | null;
  attunement: boolean | null;
  charges: boolean | null;
  /** Deja fuera lo que ya lleva el personaje. */
  excludeOwned: boolean;
  book: string | null;
  kind: string | null;
  sub: string | null;
  /** Rareza, o `none` para los objetos no mágicos. */
  rarity: string | null;
  damageType: string | null;
  die: string | null;
};
export const NO_ITEM_FILTERS: ItemFilters = {
  is2024: null, attunement: null, charges: null, excludeOwned: false, book: null, kind: null, sub: null, rarity: null, damageType: null, die: null,
};
/** Cuántos filtros hay puestos. */
export const activeItemFilters = (f: ItemFilters) => Object.values(f).filter((v) => v !== null && v !== "").length - (f.excludeOwned ? 0 : 1);

/** Filas que pasan la búsqueda y los filtros; con búsqueda, primero las que más se parecen. `owned`: claves que ya lleva. */
export function filterItemRows(rows: ItemRow[], q: string, f: ItemFilters, owned: ReadonlySet<string>): ItemRow[] {
  const passes = <T>(want: T | null, has: T) => want === null || want === has;
  const found = rows.filter((r) => passes(f.is2024, r.is2024) && passes(f.attunement, r.attunement) && passes(f.charges, r.charges)
    && passes(f.book, r.bookName) && passes(f.rarity, r.rarity ?? "none") && passes(f.damageType, r.damageType) && passes(f.die, r.die)
    && (f.kind === null || r.kinds.includes(f.kind)) && (f.sub === null || r.subs.includes(f.sub))
    && !(f.excludeOwned && owned.has(r.ref.key))
    && (!q.trim() || matchesTextSearch(q, r.nameEs, r.name) || itemSearchAliases(r.ref.key).some((a) => matchesTextSearch(q, a))));
  if (!q.trim()) return found;
  return found.map((r) => ({ r, score: searchScore(q, r.nameEs, r.name) })).sort((a, b) => a.score - b.score).map((x) => x.r);
}
