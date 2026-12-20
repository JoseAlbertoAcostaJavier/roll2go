// Claves de Roll2Go (las de 5etools, en inglés) → claves de dnd5e.
import { normalize } from "../match/aliases";

const table = (text: string): Record<string, string> =>
  Object.fromEntries(text.trim().split(/\s*;\s*/).map((pair) => pair.split("=") as [string, string]));
const words = (text: string) => new Set(text.split(" "));

export const SKILLS = table(`acrobatics=acr; animal handling=ani; arcana=arc; athletics=ath; deception=dec; history=his; insight=ins;
  intimidation=itm; investigation=inv; medicine=med; nature=nat; perception=prc; performance=prf; persuasion=per; religion=rel;
  sleight of hand=slt; stealth=ste; survival=sur`);
export const ARMOR = table("light=lgt; medium=med; heavy=hvy; shield=shl");
export const WEAPONS = table("simple=sim; martial=mar");
export const SIZES = table("S=sm; M=med; L=lg");
export const SCHOOLS = table("A=abj; C=con; D=div; E=enc; V=evo; I=ill; N=nec; T=trs");
export const DAMAGE_CODES = table(`A=acid; B=bludgeoning; C=cold; F=fire; O=force; L=lightning; N=necrotic; P=piercing; I=poison; Y=psychic;
  R=radiant; S=slashing; T=thunder`);
export const WEAPON_PROPERTIES = table("F=fin; H=hvy; L=lgt; LD=lod; R=rch; T=thr; 2H=two; V=ver; A=amm; AF=amm; RLD=rel; S=spc");
export const DAMAGE_TYPES: ReadonlySet<string> = new Set(Object.values(DAMAGE_CODES));

const LANGUAGES = table("common sign language=sign; deep speech=deep; thieves' cant=cant");
const KNOWN_LANGUAGES = words("common draconic dwarvish elvish giant gnomish goblin halfling orc sign aarakocra abyssal cant celestial deep druidic gith gnoll infernal primordial sylvan undercommon");
const TOOLS = table(`dice set=dice; playing cards=card; dragonchess set=chess; disguise kit=disg; forgery kit=forg; herbalism kit=herb;
  navigator's tools=navg; poisoner's kit=pois; thieves' tools=thief; pan flute=panflute`);
const KNOWN_TOOLS = words("alchemist bagpipes brewer calligrapher carpenter cartographer cobbler cook drum dulcimer flute glassblower horn jeweler leatherworker lute lyre mason painter potter shawm smith tinker viol weaver woodcarver");
const CONDITIONS = words("blinded charmed deafened diseased exhaustion frightened grappled incapacitated invisible paralyzed petrified poisoned prone restrained stunned unconscious");
const WEAPON_NAMES: Record<string, string> = { crossbowhand: "handcrossbow", crossbowheavy: "heavycrossbow", crossbowlight: "lightcrossbow" };

/** «item:longsword|xphb» → «longsword». */
const bare = (key: string) => normalize(key.replace(/^[^:]*:/, "").split("|")[0]);

export function languageId(key: string): string | null {
  const name = bare(key);
  const id = LANGUAGES[name] ?? name;
  return KNOWN_LANGUAGES.has(id) ? id : null;
}

/** «calligrapher's supplies» → «calligrapher»; null si dnd5e no la tiene («anyGamingSet»: una elección sin hacer). */
export function toolId(name: string): string | null {
  const n = bare(name);
  if (TOOLS[n]) return TOOLS[n];
  const id = n.replace(/'?s'? (?:tools|supplies|utensils)$/, "");
  return KNOWN_TOOLS.has(id) ? id : null;
}

/** «item:hand crossbow|xphb» → «handcrossbow». */
export function weaponId(key: string): string {
  const id = bare(key).replace(/[^a-z]/g, "");
  return WEAPON_NAMES[id] ?? id;
}

export const conditionId = (name: string): string | null => (CONDITIONS.has(name) ? name : null);
