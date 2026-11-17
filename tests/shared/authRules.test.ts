import { describe, expect, it } from "vitest";
import { confirmError, emailError, passwordError, usernameError, validateSignUp } from "@/lib/shared/authRules";

describe("reglas del registro", () => {
  it("nombre de usuario: 3–20 letras, números o guion bajo", () => {
    expect(usernameError("Ana_99")).toBeUndefined();
    expect(usernameError("  Ana  ")).toBeUndefined();
    for (const bad of ["an", "a".repeat(21), "ana@x", "ana maria", ""]) expect(usernameError(bad)).toBeDefined();
  });

  it("correo: formato y longitud máxima", () => {
    expect(emailError("ana@x.es")).toBeUndefined();
    for (const bad of ["ana", "ana@", "ana@x", "a b@x.es", `${"a".repeat(250)}@x.es`]) expect(emailError(bad)).toBeDefined();
  });

  it("contraseña: al menos 8 caracteres, sin reglas de composición, y las frases largas valen", () => {
    expect(passwordError("corta")).toBe("Usa al menos 8 caracteres.");
    expect(passwordError("solominusculas")).toBeUndefined();
    expect(passwordError("el dragón duerme bajo la montaña de sal")).toBeUndefined();
    expect(passwordError("a".repeat(72))).toBeUndefined();
  });

  it("contraseña: el límite de bcrypt se mide en bytes, no en caracteres", () => {
    expect(passwordError("a".repeat(73))).toMatch(/demasiado larga/);
    expect(passwordError("ñ".repeat(37))).toMatch(/demasiado larga/); // 74 bytes
  });

  it("contraseña: rechaza las más usadas y el propio usuario o correo", () => {
    expect(passwordError("12345678")).toMatch(/más usadas/);
    expect(passwordError("Password")).toMatch(/más usadas/);
    expect(passwordError("AnaMaria99", { username: "anamaria99" })).toMatch(/nombre de usuario/);
    expect(passwordError("ana.garcia", { email: "ana.garcia@x.es" })).toMatch(/correo/);
  });

  it("confirmación: tiene que coincidir", () => {
    expect(confirmError("secreto123", "secreto123")).toBeUndefined();
    expect(confirmError("secreto123", "secreto124")).toBe("Las contraseñas no coinciden.");
  });

  it("validateSignUp: un error por campo; sin confirmación (servidor) no la comprueba", () => {
    expect(validateSignUp({ username: "Ana", email: "ana@x.es", password: "dado de veinte caras" })).toEqual({});
    expect(Object.keys(validateSignUp({ username: "a", email: "x", password: "1", confirm: "2" })).sort()).toEqual([
      "confirm", "email", "password", "username",
    ]);
  });
});
