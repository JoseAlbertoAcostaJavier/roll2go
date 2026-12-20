// Menciones «@usuario» en lo que escriben los usuarios (foro, diario…): se pintan como enlace al perfil
// (auditoría UI/UX 30-11, CAMP-10). Mismo patrón que los nombres de usuario (3–20 letras, números o «_»).

export type MentionPart = { type: "text"; text: string } | { type: "mention"; username: string };

// «@» al principio o tras algo que no sea letra, número, «_» o «.» (así «correo@dominio.com» no es una mención);
// el nombre no puede continuar con otra letra, número o «_»
const MENTION = /(^|[^\p{L}\p{N}_.])@([A-Za-z0-9_]{3,20})(?![\p{L}\p{N}_])/gu;

export function splitMentions(text: string): MentionPart[] {
  const parts: MentionPart[] = [];
  let last = 0;
  for (const m of text.matchAll(MENTION)) {
    const at = m.index + m[1].length;
    if (at > last) parts.push({ type: "text", text: text.slice(last, at) });
    parts.push({ type: "mention", username: m[2] });
    last = at + 1 + m[2].length;
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
  return parts;
}
