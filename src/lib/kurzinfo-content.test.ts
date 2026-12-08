import { describe, expect, it } from "vitest";
import {
  clampQuantity,
  makeCopyCode,
  MAX_KURZINFO_COPIES,
} from "@/lib/kurzinfo-content";

describe("kurzinfo-content", () => {
  it("clamps quantity into 1..MAX", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(3)).toBe(3);
    expect(clampQuantity(999)).toBe(MAX_KURZINFO_COPIES);
    expect(clampQuantity("nope")).toBe(1);
  });

  it("builds unique-looking copy codes", () => {
    const a = makeCopyCode(1, (n) => Buffer.alloc(n, 1));
    const b = makeCopyCode(2, (n) => Buffer.alloc(n, 2));
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(4);
  });
});
