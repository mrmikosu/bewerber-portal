import { describe, expect, it } from "vitest";
import path from "path";
import {
  resolveProfileOwnedPath,
  resolveUploadsPath,
  toProfileRelative,
  toUploadsRelative,
} from "@/lib/safe-media";

describe("upload path resolver", () => {
  const profileId = "profile_test_1";
  const base = path.resolve(process.cwd(), "uploads", profileId);

  it("resolves relative profile paths", () => {
    const resolved = resolveProfileOwnedPath(profileId, "photo-abc.jpg");
    expect(resolved).toBe(path.join(base, "photo-abc.jpg"));
  });

  it("rejects path traversal", () => {
    expect(resolveProfileOwnedPath(profileId, "../other/secret.txt")).toBeNull();
    expect(resolveUploadsPath("../etc/passwd")).toBeNull();
  });

  it("accepts legacy absolute paths under uploads", () => {
    const abs = path.join(base, "docs", "a.pdf");
    expect(resolveProfileOwnedPath(profileId, abs)).toBe(abs);
  });

  it("round-trips relative storage", () => {
    const abs = path.join(base, "qr-logos", "logo.png");
    const rel = toProfileRelative(profileId, abs);
    expect(rel).toBe("qr-logos/logo.png");
    expect(resolveProfileOwnedPath(profileId, rel)).toBe(abs);
  });

  it("stores mappe paths relative to uploads/", () => {
    const abs = path.join(process.cwd(), "uploads", "mappen", "tok.html");
    expect(toUploadsRelative(abs)).toBe("mappen/tok.html");
    expect(resolveUploadsPath("mappen/tok.html")).toBe(abs);
  });
});
