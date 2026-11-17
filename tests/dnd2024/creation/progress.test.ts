import { expect, test } from "vitest";
import { requirementsText } from "@/lib/rules/dnd2024/creation/progress";

test("el avance habla de requisitos, no de pasos", () => {
  expect(requirementsText({ done: 6, total: 7 }, 1)).toBe("Requisitos completados · 6 de 7");
  expect(requirementsText({ done: 0, total: 6 }, 9)).toBe("Requisitos completados · 0 de 6");
  // Sin nada pendiente (aunque algún paso válido por defecto no se haya abierto)
  expect(requirementsText({ done: 5, total: 7 }, 0)).toBe("Todos los requisitos completos");
});
