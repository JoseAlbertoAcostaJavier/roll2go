import { describe, expect, it } from "vitest";
import { BOOK_ACCESS, canReadBook, isBookAccess, type BookAccess } from "@/lib/shared/bookAccess";

const read = (access: BookAccess, id: string | null, sharedWithMe = false) => canReadBook({ access, ownerId: "autor" }, { id, sharedWithMe });

describe("canReadBook", () => {
  it.each(BOOK_ACCESS)("el autor siempre ve el suyo (%s)", (access) => {
    expect(read(access, "autor")).toBe(true);
  });

  it.each([["private", false], ["link", true], ["friends", true], ["public", true]] as const)(
    "%s: con la dirección, un ajeno y un visitante: %s", (access, expected) => {
      expect(read(access, "otro")).toBe(expected);
      expect(read(access, null)).toBe(expected);
    });

  it("uno privado lo ve quien está en una campaña que lo comparte", () => {
    expect(read("private", "otro", true)).toBe(true);
  });

  it("un oficial privado no lo ve nadie, tampoco un visitante sin id", () => {
    expect(canReadBook({ access: "private", ownerId: null }, { id: null, sharedWithMe: false })).toBe(false);
  });

  it("solo valen los cuatro accesos", () => {
    expect(isBookAccess("friends")).toBe(true);
    expect(isBookAccess("todos")).toBe(false);
    expect(isBookAccess(undefined)).toBe(false);
  });
});
