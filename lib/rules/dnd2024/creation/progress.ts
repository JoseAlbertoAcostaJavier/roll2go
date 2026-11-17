// Texto del avance del creador. Módulo puro.

/**
 * «Requisitos completados · 6 de 7» o, sin nada pendiente, «Todos los requisitos completos». Cuenta los pasos con
 * requisitos (no los de la barra, que incluye los opcionales como Información), para no confundirse con «Paso 7 de 8».
 */
export function requirementsText(progress: { done: number; total: number }, missing: number) {
  return missing === 0 ? "Todos los requisitos completos" : `Requisitos completados · ${Math.min(progress.done, progress.total)} de ${progress.total}`;
}
