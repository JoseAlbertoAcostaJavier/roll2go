import "server-only";

/* Lee el cuerpo JSON de una petición y exige que sea un objeto. `null`, un número o una lista son JSON válido, pero
   las rutas leen campos del cuerpo (`body.campo`): sin esta comprobación, `null` acabaría en un error 500. Lanza un
   error si no es un objeto, igual que `req.json()` con JSON mal formado, así que el `catch` de cada ruta responde 400.
   El tipo lo pone la variable donde se guarda; cada campo se comprueba después en la ruta. */
export async function readJsonObject<T extends object = Record<string, unknown>>(req: Request): Promise<T> {
  const value: unknown = await req.json();
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("El cuerpo de la petición debe ser un objeto JSON.");
  }
  return value as T;
}
