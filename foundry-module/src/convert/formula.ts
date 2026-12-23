// Fórmulas que puede llevar un personaje importado: números, dados, datos del personaje y unas pocas funciones. Se comprueban
// (y comentarios entre corchetes, como «[on hit]») aunque FoundryVTT tenga su propio analizador: el archivo lo puede haber escrito cualquiera.
const TOKEN = /\s+|\d*d\d+(?:(?:r|rr|min|max|kh|kl)\d*)*|\d+(?:\.\d+)?|@[A-Za-z][\w-]*(?:\.[\w-]+)*|(?:max|min|floor|ceil|round|clamp|pow|abs)(?=\()|d(?=[(@])|[-+*/(),]|\[[\w ,'-]{1,40}\]/y;
const MAX_LENGTH = 200;

export type FormulaProblem = "formula" | "scale";

/** `null` si vale; si no, por qué. `scales`: las que tienen las clases del personaje. */
export function formulaProblem(formula: string, scales: ReadonlySet<string>): FormulaProblem | null {
  if (formula.length > MAX_LENGTH) return "formula";
  let depth = 0;
  for (let at = 0; at < formula.length;) {
    TOKEN.lastIndex = at;
    const token = TOKEN.exec(formula)?.[0];
    if (!token) return "formula";
    if (token === "(") depth++;
    else if (token === ")" && --depth < 0) return "formula";
    const scale = /^@scale\.([\w-]+\.[\w-]+)/.exec(token)?.[1];
    if (scale && !scales.has(scale)) return "scale";
    at += token.length;
  }
  return depth === 0 ? null : "formula";
}
