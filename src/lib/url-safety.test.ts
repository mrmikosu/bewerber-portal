import { describe, expect, it } from "vitest";
import { normalizeExternalUrl, safeHref } from "@/lib/url-safety";

describe("url-safety", () => {
  it("normalizes bare domains to https", () => {
    const res = normalizeExternalUrl("example.com/x");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value).toBe("https://example.com/x");
  });

  it("rejects non-http schemes", () => {
    const res = normalizeExternalUrl("javascript:alert(1)");
    expect(res.ok).toBe(false);
  });

  it("safeHref returns null for junk", () => {
    expect(safeHref("not a url ::")).toBeNull();
    expect(safeHref("https://ok.example")).toBe("https://ok.example/");
  });
});
